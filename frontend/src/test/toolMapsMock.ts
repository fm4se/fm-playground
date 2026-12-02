/**
 * Stand-in for '@/ToolMaps' in tests: just the tool list. The real module also imports every
 * tool's components and executors (Monaco, WebAssembly loaders, ...), which tests don't need.
 *
 * Use with: vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
 */
export const fmpConfig = {
    title: 'FM Playground',
    repository: 'https://github.com/fm4se/fm-playground',
    issues: 'https://github.com/fm4se/fm-playground/issues',
    tools: {
        smt2: { name: 'SMT', extension: 'smt2', shortName: 'SMT' },
        als: { name: 'Alloy', extension: 'als', shortName: 'ALS' },
    },
};

export const toolExecutionMap = {};
export const toolOutputMap = {};
export const additionalInputAreaUiMap = {};
export const additonalOutputAreaUiMap = {};
export const diffToolInputUIMap = {};
export const lspSupportMap = {};
