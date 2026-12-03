// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/utils/codeExecutionUtils', () => ({
    saveCodeAndRefreshHistory: vi.fn(async () => ({ data: { check: 'SATSemDiff', permalink: 'p-1', id: 1 } })),
}));
vi.mock('axios', async (importOriginal) => {
    const actual = await importOriginal<typeof import('axios')>();
    return { default: { ...actual.default, get: vi.fn(), isAxiosError: actual.default.isAxiosError } };
});

import axios from 'axios';
import { jotaiStore, languageAtom, limbooleDiffOptionsAtom, limbooleDiffWitnessAtom } from '@/atoms';
import { executeLimbooleDiffTool } from './limbooleDiffExecutor';

function failWith(status: number, detail: unknown) {
    vi.mocked(axios.get).mockRejectedValue(
        Object.assign(new Error(`Request failed with status code ${status}`), {
            response: { status, data: { detail } },
        })
    );
}

beforeEach(() => {
    jotaiStore.set(languageAtom, { id: 'limboole', value: 'limboole', label: 'Limboole', short: 'SAT' });
    jotaiStore.set(limbooleDiffOptionsAtom, 'not-current-but-previous');
});

describe('Limboole diff run errors', () => {
    it('names the formula that does not parse', async () => {
        failWith(400, { code: 'parse_error', message: "1:4: expected variable or '('", script: 'current' });

        await executeLimbooleDiffTool();

        expect(jotaiStore.get(limbooleDiffWitnessAtom)).toEqual({
            error: "Error in the current formula: 1:4: expected variable or '('",
        });
    });

    it('still reports an empty region as no witnesses', async () => {
        failWith(404, 'No diff witnesses found');

        await executeLimbooleDiffTool();

        expect(jotaiStore.get(limbooleDiffWitnessAtom)).toEqual({ error: 'No witnesses found' });
    });
});
