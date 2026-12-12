import * as vscode from 'vscode';
import type { Middleware } from 'vscode-languageclient';

// Same episode model as the SMT and Alloy telemetry. The nuXmv server has no code actions,
// signature help or formatter, so those sections are left out.

export type NuxmvDiagnosticCategory = 'syntax' | 'linking' | 'naming' | 'type' | 'rule';

export type NuxmvDiagnosticCategoryCounts = Record<NuxmvDiagnosticCategory, number>;

export interface NuxmvLspEpisodeStats {
    /** Total wall-clock duration (ms) of this episode until execution/flush */
    episodeDurationMs: number;
    /** Duration (ms) from first document edit in this episode until flush (0 if no edits) */
    activeEditSpanMs: number;
    /** Number of textDocument/didChange events during this episode */
    documentChanges: number;
    /** Code completion telemetry */
    completions: {
        requested: number;
        shown: number;
        itemsOfferedTotal: number;
        accepted: number;
        acceptedByKind: Record<string, number>;
    };
    /** Hover tooltip telemetry */
    hovers: {
        requested: number;
        shown: number;
    };
    /** Code navigation & symbol features */
    navigation: {
        definitions: number;
        references: number;
        documentSymbols: number;
        documentHighlights: number;
        renames: number;
    };
    /**
     * Diagnostic lifecycle metrics.
     * Stabilized diagnostics are debounced (1.2s) to filter out transient mid-keystroke errors.
     * Keys are line-shift invariant so adding lines above an error does not falsely mark it resolved.
     */
    diagnostics: {
        stabilizedTotal: number;
        stabilizedErrors: number;
        stabilizedWarnings: number;
        stabilizedByCategory: NuxmvDiagnosticCategoryCounts;
        resolvedPreExecTotal: number;
        resolvedPreExecErrors: number;
        resolvedPreExecWarnings: number;
        resolvedByCategory: NuxmvDiagnosticCategoryCounts;
        meanTimeToResolveMs: number | null;
        activeAtExecution: {
            errors: number;
            warnings: number;
            byCategory: NuxmvDiagnosticCategoryCounts;
        };
    };
}

interface TrackedDiagnostic {
    key: string;
    category: NuxmvDiagnosticCategory;
    isError: boolean;
    stabilizedAt: number;
}

const STABILIZE_DEBOUNCE_MS = 1200;
const CMD_COMPLETION_ACCEPTED = 'nuxmv.lsp.telemetry.completionAccepted';

// Kinds the nuXmv completion provider emits (see nu-xmv-completion.js), plus Langium's keywords.
const COMPLETION_KIND_NAMES: Record<number, string> = {
    [vscode.CompletionItemKind.Text]: 'text',
    [vscode.CompletionItemKind.Module]: 'module',
    [vscode.CompletionItemKind.Variable]: 'variable',
    [vscode.CompletionItemKind.Function]: 'defineOrFunction',
    [vscode.CompletionItemKind.Constant]: 'constant',
    [vscode.CompletionItemKind.EnumMember]: 'enumValue',
    [vscode.CompletionItemKind.Keyword]: 'keyword',
    [vscode.CompletionItemKind.Reference]: 'reference',
};

function emptyCategoryCounts(): NuxmvDiagnosticCategoryCounts {
    return { syntax: 0, linking: 0, naming: 0, type: 0, rule: 0 };
}

export function categorizeNuxmvDiagnostic(diag: vscode.Diagnostic): NuxmvDiagnosticCategory {
    const rawData = (diag as unknown as { data?: { code?: string } }).data;
    const code = rawData?.code ?? (typeof diag.code === 'object' ? diag.code?.value : diag.code);

    if (code === 'lexing-error' || code === 'parsing-error') {
        return 'syntax';
    }
    if (code === 'linking-error') {
        return 'linking';
    }

    const msg = diag.message || '';
    if (msg.startsWith("Missing ';'")) {
        return 'syntax';
    }
    if (/^Unknown (symbol|function) /.test(msg) || msg.startsWith('No module named ')) {
        return 'linking';
    }
    if (/^Duplicate (declaration|enumeration value|module) /.test(msg)) {
        return 'naming';
    }
    if (
        /, found /.test(msg) ||
        /does not match element type/.test(msg) ||
        /^Incompatible result types/.test(msg) ||
        /^Invalid .+: cannot assign /.test(msg)
    ) {
        return 'type';
    }
    // Model rules: next()/input/frozen usage, temporal operator context, circularity, ranges, timed features.
    return 'rule';
}

class NuxmvLspTelemetryCollector {
    private episodeStartMs: number = Date.now();
    private firstEditMs: number | null = null;
    private documentChanges = 0;

    private completionsRequested = 0;
    private completionsShown = 0;
    private completionItemsOfferedTotal = 0;
    private completionsAccepted = 0;
    private completionsAcceptedByKind: Record<string, number> = {};

    private hoversRequested = 0;
    private hoversShown = 0;

    private definitionsCount = 0;
    private referencesCount = 0;
    private documentSymbolsCount = 0;
    private documentHighlightsCount = 0;
    private renamesCount = 0;

    private stabilizedTotal = 0;
    private stabilizedErrors = 0;
    private stabilizedWarnings = 0;
    private stabilizedByCategory = emptyCategoryCounts();

    private resolvedPreExecTotal = 0;
    private resolvedPreExecErrors = 0;
    private resolvedPreExecWarnings = 0;
    private resolvedByCategory = emptyCategoryCounts();
    private totalResolveTimeMs = 0;
    private resolvedTimedCount = 0;

    private activeStabilizedMap = new Map<string, TrackedDiagnostic>();
    private latestDiagnostics: vscode.Diagnostic[] = [];
    private stabilizeTimer: ReturnType<typeof setTimeout> | null = null;
    private commandsRegistered = false;

    public ensureCommandsRegistered(): void {
        if (this.commandsRegistered) return;
        try {
            if (vscode?.commands?.registerCommand) {
                vscode.commands.registerCommand(CMD_COMPLETION_ACCEPTED, (kind?: number) => {
                    this.recordCompletionAccepted(kind);
                });
                this.commandsRegistered = true;
            }
        } catch {
            this.commandsRegistered = true;
        }
    }

    public recordDocumentChange(): void {
        if (this.firstEditMs === null) {
            this.firstEditMs = Date.now();
        }
        this.documentChanges++;
    }

    public recordCompletionResult(items: vscode.CompletionItem[]): void {
        this.completionsRequested++;
        if (items.length > 0) {
            this.completionsShown++;
            this.completionItemsOfferedTotal += items.length;
        }
    }

    public recordCompletionAccepted(kind?: number): void {
        this.completionsAccepted++;
        const kindKey = kind !== undefined ? (COMPLETION_KIND_NAMES[kind] ?? `kind_${kind}`) : 'unknown';
        this.completionsAcceptedByKind[kindKey] = (this.completionsAcceptedByKind[kindKey] ?? 0) + 1;
    }

    public recordHoverResult(hasHover: boolean): void {
        this.hoversRequested++;
        if (hasHover) {
            this.hoversShown++;
        }
    }

    /**
     * Builds line-shift-invariant keys for a list of diagnostics so editing lines
     * above an existing diagnostic does not falsely mark it as resolved.
     */
    private buildDiagnosticKeys(
        diagnostics: vscode.Diagnostic[]
    ): Map<string, { category: NuxmvDiagnosticCategory; isError: boolean }> {
        const occurrenceCounts = new Map<string, number>();
        const keyed = new Map<string, { category: NuxmvDiagnosticCategory; isError: boolean }>();

        for (const diag of diagnostics) {
            if (
                diag.severity !== vscode.DiagnosticSeverity.Error &&
                diag.severity !== vscode.DiagnosticSeverity.Warning
            ) {
                continue;
            }
            const category = categorizeNuxmvDiagnostic(diag);
            const isError = diag.severity === vscode.DiagnosticSeverity.Error;
            const baseKey = `${category}:${isError ? 'E' : 'W'}:${diag.message}`;
            const occ = (occurrenceCounts.get(baseKey) ?? 0) + 1;
            occurrenceCounts.set(baseKey, occ);
            keyed.set(`${baseKey}#${occ}`, { category, isError });
        }

        return keyed;
    }

    public onDiagnosticsPublished(diagnostics: vscode.Diagnostic[]): void {
        this.latestDiagnostics = diagnostics;
        const currentKeyed = this.buildDiagnosticKeys(diagnostics);
        const now = Date.now();

        for (const [key, tracked] of this.activeStabilizedMap.entries()) {
            if (!currentKeyed.has(key)) {
                this.activeStabilizedMap.delete(key);
                this.resolvedPreExecTotal++;
                if (tracked.isError) {
                    this.resolvedPreExecErrors++;
                } else {
                    this.resolvedPreExecWarnings++;
                }
                this.resolvedByCategory[tracked.category]++;
                this.totalResolveTimeMs += Math.max(0, now - tracked.stabilizedAt);
                this.resolvedTimedCount++;
            }
        }

        if (this.stabilizeTimer) {
            clearTimeout(this.stabilizeTimer);
        }
        this.stabilizeTimer = setTimeout(() => {
            this.stabilizeCurrentDiagnostics();
        }, STABILIZE_DEBOUNCE_MS);
    }

    private stabilizeCurrentDiagnostics(): void {
        const currentKeyed = this.buildDiagnosticKeys(this.latestDiagnostics);
        const now = Date.now();

        for (const [key, info] of currentKeyed.entries()) {
            if (!this.activeStabilizedMap.has(key)) {
                this.activeStabilizedMap.set(key, {
                    key,
                    category: info.category,
                    isError: info.isError,
                    stabilizedAt: now,
                });
                this.stabilizedTotal++;
                if (info.isError) {
                    this.stabilizedErrors++;
                } else {
                    this.stabilizedWarnings++;
                }
                this.stabilizedByCategory[info.category]++;
            }
        }
    }

    private computeActiveDiagnosticsSnapshot(): NuxmvLspEpisodeStats['diagnostics']['activeAtExecution'] {
        let errors = 0;
        let warnings = 0;
        const byCategory = emptyCategoryCounts();

        for (const diag of this.latestDiagnostics) {
            if (diag.severity === vscode.DiagnosticSeverity.Error) {
                errors++;
                byCategory[categorizeNuxmvDiagnostic(diag)]++;
            } else if (diag.severity === vscode.DiagnosticSeverity.Warning) {
                warnings++;
                byCategory[categorizeNuxmvDiagnostic(diag)]++;
            }
        }

        return { errors, warnings, byCategory };
    }

    /**
     * Returns a snapshot of the current episode's LSP telemetry and resets episode counters.
     * Active unresolved diagnostics remain tracked for the next episode so cross-execution
     * fixes are still captured.
     */
    public flushEpisodeStats(): NuxmvLspEpisodeStats {
        if (this.stabilizeTimer) {
            clearTimeout(this.stabilizeTimer);
            this.stabilizeTimer = null;
        }

        const now = Date.now();
        const stats: NuxmvLspEpisodeStats = {
            episodeDurationMs: Math.max(0, now - this.episodeStartMs),
            activeEditSpanMs: this.firstEditMs !== null ? Math.max(0, now - this.firstEditMs) : 0,
            documentChanges: this.documentChanges,
            completions: {
                requested: this.completionsRequested,
                shown: this.completionsShown,
                itemsOfferedTotal: this.completionItemsOfferedTotal,
                accepted: this.completionsAccepted,
                acceptedByKind: { ...this.completionsAcceptedByKind },
            },
            hovers: {
                requested: this.hoversRequested,
                shown: this.hoversShown,
            },
            navigation: {
                definitions: this.definitionsCount,
                references: this.referencesCount,
                documentSymbols: this.documentSymbolsCount,
                documentHighlights: this.documentHighlightsCount,
                renames: this.renamesCount,
            },
            diagnostics: {
                stabilizedTotal: this.stabilizedTotal,
                stabilizedErrors: this.stabilizedErrors,
                stabilizedWarnings: this.stabilizedWarnings,
                stabilizedByCategory: { ...this.stabilizedByCategory },
                resolvedPreExecTotal: this.resolvedPreExecTotal,
                resolvedPreExecErrors: this.resolvedPreExecErrors,
                resolvedPreExecWarnings: this.resolvedPreExecWarnings,
                resolvedByCategory: { ...this.resolvedByCategory },
                meanTimeToResolveMs:
                    this.resolvedTimedCount > 0 ? Math.round(this.totalResolveTimeMs / this.resolvedTimedCount) : null,
                activeAtExecution: this.computeActiveDiagnosticsSnapshot(),
            },
        };

        this.resetEpisodeCounters(now);
        return stats;
    }

    public hasUnflushedActivity(): boolean {
        return (
            this.documentChanges > 0 ||
            this.completionsAccepted > 0 ||
            this.hoversShown > 0 ||
            this.resolvedPreExecTotal > 0 ||
            this.definitionsCount > 0 ||
            this.referencesCount > 0
        );
    }

    public resetEpisodeCounters(now: number = Date.now()): void {
        this.episodeStartMs = now;
        this.firstEditMs = null;
        this.documentChanges = 0;

        this.completionsRequested = 0;
        this.completionsShown = 0;
        this.completionItemsOfferedTotal = 0;
        this.completionsAccepted = 0;
        this.completionsAcceptedByKind = {};

        this.hoversRequested = 0;
        this.hoversShown = 0;

        this.definitionsCount = 0;
        this.referencesCount = 0;
        this.documentSymbolsCount = 0;
        this.documentHighlightsCount = 0;
        this.renamesCount = 0;

        this.stabilizedTotal = 0;
        this.stabilizedErrors = 0;
        this.stabilizedWarnings = 0;
        this.stabilizedByCategory = emptyCategoryCounts();

        this.resolvedPreExecTotal = 0;
        this.resolvedPreExecErrors = 0;
        this.resolvedPreExecWarnings = 0;
        this.resolvedByCategory = emptyCategoryCounts();
        this.totalResolveTimeMs = 0;
        this.resolvedTimedCount = 0;
    }

    public createMiddleware(): Middleware {
        return {
            didChange: async (event, next) => {
                this.ensureCommandsRegistered();
                this.recordDocumentChange();
                return next(event);
            },
            provideCompletionItem: async (document, position, context, token, next) => {
                this.ensureCommandsRegistered();
                const res = await next(document, position, context, token);
                const items = Array.isArray(res) ? res : (res?.items ?? []);
                this.recordCompletionResult(items);

                for (const item of items) {
                    if (!item.command) {
                        item.command = { command: CMD_COMPLETION_ACCEPTED, title: '', arguments: [item.kind] };
                    }
                }
                return res;
            },
            provideHover: async (document, position, token, next) => {
                this.ensureCommandsRegistered();
                const res = await next(document, position, token);
                const hasContents = Boolean(
                    res && Array.isArray(res.contents) ? res.contents.length > 0 : res?.contents
                );
                this.recordHoverResult(hasContents);
                return res;
            },
            provideDefinition: async (document, position, token, next) => {
                const res = await next(document, position, token);
                if (res && (!Array.isArray(res) || res.length > 0)) {
                    this.definitionsCount++;
                }
                return res;
            },
            provideReferences: async (document, position, options, token, next) => {
                const res = await next(document, position, options, token);
                if (res && res.length > 0) {
                    this.referencesCount++;
                }
                return res;
            },
            provideDocumentSymbols: async (document, token, next) => {
                const res = await next(document, token);
                if (res && res.length > 0) {
                    this.documentSymbolsCount++;
                }
                return res;
            },
            provideDocumentHighlights: async (document, position, token, next) => {
                const res = await next(document, position, token);
                if (res && res.length > 0) {
                    this.documentHighlightsCount++;
                }
                return res;
            },
            provideRenameEdits: async (document, position, newName, token, next) => {
                const res = await next(document, position, newName, token);
                if (res) {
                    this.renamesCount++;
                }
                return res;
            },
            handleDiagnostics: (uri, diagnostics, next) => {
                const path = uri.toString();
                if (path.endsWith('.smv') || path.endsWith('.xmv')) {
                    this.onDiagnosticsPublished(diagnostics);
                }
                next(uri, diagnostics);
            },
        };
    }
}

export const nuxmvLspTelemetry = new NuxmvLspTelemetryCollector();
