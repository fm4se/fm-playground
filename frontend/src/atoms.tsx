import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { createStore } from 'jotai';
import { fmpConfig } from './ToolMaps';

export const jotaiStore = createStore();

const rawStringStorage = {
    getItem(key: string) {
        const val = localStorage.getItem(key);
        return val ?? '';
    },
    setItem(key: string, value: string) {
        localStorage.setItem(key, value);
    },
    removeItem(key: string) {
        localStorage.removeItem(key);
    },
};
const defaultLanguage = Object.entries(fmpConfig.tools).map(([key, tool]) => ({
    id: key,
    value: tool.extension,
    label: tool.name,
    short: tool.shortName,
}))[0];

// getOnInit reads the stored theme on the first render, so dark-mode users don't see a light flash.
export const isDarkThemeAtom = atomWithStorage('isDarkTheme', false, undefined, { getOnInit: true });
// Monaco theme name, derived from the app theme (the single source of truth).
export const editorThemeAtom = atom((get) => (get(isDarkThemeAtom) ? 'vs-dark' : 'vs'));
export const editorValueAtom = atom('');
export const languageAtom = atomWithStorage('language', defaultLanguage);
export const permalinkAtom = atom<{ check: string | null; permalink: string | null }>({ check: null, permalink: null });
export const isExecutingAtom = atom(false);
export const lineToHighlightAtom = atom<number[]>([]);
export const greenHighlightAtom = atom<number[]>([]); // For greenish highlighting (explain redundancy)
export const cursorLineAtom = atom<number>(1); // Current cursor line number (1-based)
export const cursorColumnAtom = atom<number>(1); // Current cursor column number (1-based)
export const selectedTextAtom = atom<string>(''); // Currently selected text in editor
export const selectionRangeAtom = atom<{
    startLine: number;
    startColumn: number;
    endLine: number;
    endColumn: number;
} | null>(null); // Current selection range in editor
export const targetAssertionRangeAtom = atom<{
    startLine: number;
    startColumn: number;
    endLine: number;
    endColumn: number;
} | null>(null);
export const minimalSetRangesAtom = atom<
    Array<{ startLine: number; startColumn: number; endLine: number; endColumn: number }>
>([]);
export const outputAtom = atom<string>('');
export const isFullScreenAtom = atom(false);
export const enableLspAtom = atom(true);
// True on phone-sized screens; kept in sync with the viewport while any component uses it.
const MOBILE_QUERY = '(max-width: 767.98px)';
export const isMobileViewportAtom = atom(typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches);
isMobileViewportAtom.onMount = (set) => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const update = () => set(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
};
// Editor height (px) that keeps the tool options and Run on screen; measured by InputArea on
// desktop. null until measured (and on phones, where Run sits in a fixed bar instead).
export const fittedPanelHeightAtom = atom<number | null>(null);
// Height of the editor and of the output box, so the Input and Output panels always line up.
export const panelHeightAtom = atom<string>((get) => {
    if (get(isFullScreenAtom)) return '80vh';
    if (get(isMobileViewportAtom)) return '50vh';
    const fitted = get(fittedPanelHeightAtom);
    return fitted !== null ? `${fitted}px` : '60vh';
});
export const outputPreviewHeightAtom = atom<string | number>((get) => get(panelHeightAtom));
export const isLoadingPermalinkAtom = atom(false);
export const isDiffViewModeAtom = atom(
    typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('check')?.endsWith('Diff'))
);
export const isDiffAnalyzeModeAtom = atom(false);
export const originalCodeAtom = atomWithStorage('originalCode', '', rawStringStorage);
export const diffComparisonCodeAtom = atom('');
export const diffComparisonHistoryIdAtom = atom<number | null>(null);
/** Where a side of the Compare view came from, shown in its header (e.g. "Traffic v1 · 2 h ago"). */
export interface CompareSource {
    label: string;
    detail?: string;
    /** History entry id when the content is a saved spec; null for the editor or an uploaded file. */
    historyId: number | null;
    /** The content as it was loaded, to tell whether it has been edited since. */
    code: string;
}
export const diffComparisonSourceAtom = atom<CompareSource | null>(null); // left side (Previous)
export const diffCurrentSourceAtom = atom<CompareSource | null>(null); // right side (Current), null = the editor
/**
 * A spec to load into one side of the Compare view, requested from outside it (e.g. the History
 * drawer). The Compare view picks it up, loads it like its own Load menu does, and clears it.
 */
export const compareLoadRequestAtom = atom<{
    target: 'previous' | 'current';
    spec: { code: string; label: string; detail?: string; historyId: number | null };
} | null>(null);
export const historyRefreshTriggerAtom = atom(0); // Incremented to trigger history refresh

export const spectraCliOptionsAtom = atom('check-realizability');
export const limbooleCliOptionsAtom = atom({ value: '1', label: 'satisfiability' });
export const smtCliOptionsAtom = atom({ value: 'execute-z3', label: 'Execute SMT' });
export const dafnyCliOptionsAtom = atom({ value: 'verify', label: 'Verify' });

export const alloyCliOptionsAtom = atom({ value: 'execute-alloy', label: 'Execute Alloy' });
export const alloySelectedCmdAtom = atom(0);
export const alloyInstanceAtom = atom<any[]>([]);
export const alloyCmdOptionsAtom = atom<{ value: number; label: string }[]>([]);

export const smtDiffOptionsAtom = atom('common-witness');
export const smtDiffWitnessAtom = atom<any>(null);
export const smtDiffFilterAtom = atom('');

export const limbooleDiffOptionsAtom = atom('common-witness');
export const limbooleDiffWitnessAtom = atom<any>(null);
export const limbooleDiffFilterAtom = atom('');

export const alloyDiffOptionsAtom = atom('common-witness');
export const alloyDiffCmd1Atom = atom<{ value: number; label: string }>({ value: -1, label: 'Global (No Command)' });
export const alloyDiffCmd2Atom = atom<{ value: number; label: string }>({ value: -1, label: 'Global (No Command)' });
export const alloyDiffWitnessAtom = atom<any>(null);

export const smtModelAtom = atom<any>(null);
export const limbooleResultAtom = atom<{ formula: string; checkMode: string; output: string } | null>(null);

jotaiStore.sub(editorValueAtom, () => {});
jotaiStore.sub(languageAtom, () => {});
jotaiStore.sub(lineToHighlightAtom, () => {});
jotaiStore.sub(greenHighlightAtom, () => {});
jotaiStore.sub(cursorLineAtom, () => {});
jotaiStore.sub(cursorColumnAtom, () => {});
jotaiStore.sub(selectedTextAtom, () => {});
jotaiStore.sub(selectionRangeAtom, () => {});
jotaiStore.sub(targetAssertionRangeAtom, () => {});
jotaiStore.sub(minimalSetRangesAtom, () => {});
jotaiStore.sub(enableLspAtom, () => {});
jotaiStore.sub(isLoadingPermalinkAtom, () => {});
jotaiStore.sub(isDiffViewModeAtom, () => {});
jotaiStore.sub(originalCodeAtom, () => {});
jotaiStore.sub(diffComparisonCodeAtom, () => {});
jotaiStore.sub(spectraCliOptionsAtom, () => {});
jotaiStore.sub(limbooleCliOptionsAtom, () => {});
jotaiStore.sub(alloySelectedCmdAtom, () => {});
jotaiStore.sub(alloyInstanceAtom, () => {});
jotaiStore.sub(alloyCmdOptionsAtom, () => {});
jotaiStore.sub(alloyCliOptionsAtom, () => {});
jotaiStore.sub(alloyDiffOptionsAtom, () => {});
jotaiStore.sub(alloyDiffWitnessAtom, () => {});
