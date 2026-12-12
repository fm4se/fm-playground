import { describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';

vi.mock('vscode', () => ({ CompletionItemKind: {}, DiagnosticSeverity: { Error: 0, Warning: 1 } }));

const { categorizeNuxmvDiagnostic } = await import('./nuxmvLspTelemetry');

const diag = (message: string, code?: string) =>
    ({ message, ...(code ? { data: { code } } : {}) }) as unknown as vscode.Diagnostic;

describe('categorizeNuxmvDiagnostic', () => {
    it.each([
        ['syntax', diag("Expecting token of type ':=' but found `x`.", 'parsing-error')],
        ['syntax', diag("Missing ';' at the end of this assignment.")],
        ['linking', diag("Could not resolve reference to Module named 'foo'.", 'linking-error')],
        ['linking', diag("Unknown symbol 'y'.")],
        ['linking', diag("Unknown function 'f'.")],
        ['linking', diag("No module named 'main': nuXmv starts from the module 'main'.")],
        ['naming', diag("Duplicate declaration of 'x' in module 'main'.")],
        ['naming', diag("Duplicate enumeration value 'a'.")],
        ['type', diag('Specification expression must be boolean, found integer.')],
        ['type', diag('Invalid assignment: cannot assign boolean to integer.')],
        ['type', diag('Incompatible result types in case expression: integer and boolean.')],
        ['rule', diag("Input variable 'i' cannot be used inside next().")],
        ['rule', diag('Combinatorial loop in assignments: a, b.')],
        [
            'rule',
            diag("The 'process' keyword is not supported by nuXmv (only synchronous systems are); it is NuSMV only."),
        ],
    ])('%s: %o', (expected, d) => {
        expect(categorizeNuxmvDiagnostic(d)).toBe(expected);
    });
});
