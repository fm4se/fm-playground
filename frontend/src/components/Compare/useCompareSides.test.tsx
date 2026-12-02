// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/api/playgroundApi', () => ({ saveCode: vi.fn() }));

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import { saveCode } from '@/api/playgroundApi';
import {
    compareLoadRequestAtom,
    diffComparisonCodeAtom,
    diffComparisonHistoryIdAtom,
    diffComparisonSourceAtom,
    diffCurrentSourceAtom,
    editorValueAtom,
    jotaiStore,
    languageAtom,
    permalinkAtom,
} from '@/atoms';
import { useCompareSides, type CompareSides } from './useCompareSides';

const SMT = { id: 'smt2', value: 'smt2', label: 'SMT', short: 'SMT' };
const v1 = { code: '; v1\n(check-sat)', label: 'Dog v1', detail: '2 h ago', historyId: 10 };
const v2 = { code: '; v2\n(check-sat)', label: 'Dog v2', detail: '10 min ago', historyId: 11 };

/** Renders the hook (and its confirmation dialog) and exposes its latest result. */
function renderSides() {
    const latest: { current: CompareSides | null } = { current: null };
    const Harness = () => {
        const sides = useCompareSides();
        latest.current = sides;
        return sides.confirmReplaceCurrent;
    };
    render(
        <Provider store={jotaiStore}>
            <Harness />
        </Provider>
    );
    return () => latest.current!;
}

beforeEach(() => {
    vi.mocked(saveCode).mockReset();
    jotaiStore.set(languageAtom, SMT);
    jotaiStore.set(editorValueAtom, '');
    jotaiStore.set(permalinkAtom, { check: null, permalink: null });
    jotaiStore.set(diffComparisonCodeAtom, '');
    jotaiStore.set(diffComparisonHistoryIdAtom, null);
    jotaiStore.set(diffComparisonSourceAtom, null);
    jotaiStore.set(diffCurrentSourceAtom, null);
    jotaiStore.set(compareLoadRequestAtom, null);
});

describe('loading into Previous', () => {
    it('shows the spec on the left with where it came from', () => {
        const sides = renderSides();
        expect(sides().hasPrevious).toBe(false);
        expect(sides().previousLabel).toBe('Load a spec to compare with');

        act(() => sides().loadPrevious(v2));

        expect(jotaiStore.get(diffComparisonCodeAtom)).toBe(v2.code);
        expect(jotaiStore.get(diffComparisonHistoryIdAtom)).toBe(11);
        expect(sides().previousLabel).toBe('Dog v2 · 10 min ago');
    });

    it('does not save anything (the old UI saved a comparison on every load)', () => {
        const sides = renderSides();
        act(() => sides().loadPrevious(v2));
        expect(saveCode).not.toHaveBeenCalled();
    });
});

describe('loading into Current', () => {
    it('replaces an empty editor right away', () => {
        const sides = renderSides();
        act(() => sides().loadCurrent(v1));
        expect(jotaiStore.get(editorValueAtom)).toBe(v1.code);
        expect(sides().currentLabel).toBe('Dog v1 · 2 h ago');
    });

    it('asks before replacing code the student wrote, and keeps it on Cancel', async () => {
        jotaiStore.set(editorValueAtom, '; my own work');
        const sides = renderSides();
        act(() => sides().loadCurrent(v1));

        expect(jotaiStore.get(editorValueAtom)).toBe('; my own work');
        expect(screen.getByText('Replace your code?')).toBeTruthy();
        await userEvent.click(screen.getByRole('button', { name: /close/i }));
        expect(jotaiStore.get(editorValueAtom)).toBe('; my own work');
    });

    it('replaces the code once the student confirms', async () => {
        jotaiStore.set(editorValueAtom, '; my own work');
        const sides = renderSides();
        act(() => sides().loadCurrent(v1));
        await userEvent.click(screen.getByRole('button', { name: /confirm/i }));
        expect(jotaiStore.get(editorValueAtom)).toBe(v1.code);
    });

    it('marks Current as edited once the loaded code changes', () => {
        const sides = renderSides();
        act(() => sides().loadCurrent(v1));
        act(() => jotaiStore.set(editorValueAtom, v1.code + '\n(get-model)'));
        expect(sides().currentLabel).toBe('Dog v1 · edited');
    });
});

describe('swap', () => {
    it('exchanges both sides together with their labels', () => {
        const sides = renderSides();
        act(() => sides().loadPrevious(v2));
        act(() => sides().loadCurrent(v1));
        act(() => sides().swap());

        expect(jotaiStore.get(diffComparisonCodeAtom)).toBe(v1.code);
        expect(jotaiStore.get(diffComparisonHistoryIdAtom)).toBe(10);
        expect(jotaiStore.get(editorValueAtom)).toBe(v2.code);
        expect(sides().previousLabel).toBe('Dog v1 · 2 h ago');
        expect(sides().currentLabel).toBe('Dog v2 · 10 min ago');
    });

    it('treats edited editor code as unsaved when it becomes Previous', () => {
        jotaiStore.set(editorValueAtom, '; my own work');
        const sides = renderSides();
        act(() => sides().loadPrevious(v2));
        act(() => sides().swap());
        expect(jotaiStore.get(diffComparisonHistoryIdAtom)).toBeNull();
        expect(sides().previousLabel).toBe('Your editor · swapped');
    });
});

describe('saving only on purpose', () => {
    it('saves an uploaded Previous once and remembers its id', async () => {
        vi.mocked(saveCode).mockResolvedValue({ data: { check: 'SMT', permalink: 'p-100', id: 100 } } as never);
        const sides = renderSides();
        act(() =>
            sides().loadPrevious({ code: '; uploaded', label: 'spec.smt2', detail: 'uploaded', historyId: null })
        );

        let id: number | null = null;
        await act(async () => {
            id = await sides().ensurePreviousSaved();
        });
        expect(id).toBe(100);
        expect(saveCode).toHaveBeenCalledWith('; uploaded', 'SMT', null, { comparePrevious: true });
        expect(jotaiStore.get(diffComparisonHistoryIdAtom)).toBe(100);

        await act(async () => {
            await sides().ensurePreviousSaved();
        });
        expect(saveCode).toHaveBeenCalledTimes(1);
    });

    it('does not save a Previous that is already a saved spec', async () => {
        const sides = renderSides();
        act(() => sides().loadPrevious(v2));
        await act(async () => {
            expect(await sides().ensurePreviousSaved()).toBe(11);
        });
        expect(saveCode).not.toHaveBeenCalled();
    });

    it('creates a comparison link that points to Previous', async () => {
        vi.mocked(saveCode).mockResolvedValue({ data: { check: 'SMTSynDiff', permalink: 'cmp-1', id: 101 } } as never);
        jotaiStore.set(editorValueAtom, '; current');
        const sides = renderSides();
        act(() => sides().loadPrevious(v2));

        let link: string | null = null;
        await act(async () => {
            link = await sides().createComparisonLink();
        });

        expect(saveCode).toHaveBeenCalledWith('; current', 'SMTSynDiff', null, { leftSideCodeId: 11 });
        expect(link).toBe(`${window.location.origin}/?check=SMTSynDiff&p=cmp-1`);
    });

    it('has no link to give while Previous is empty', async () => {
        const sides = renderSides();
        await act(async () => {
            expect(await sides().createComparisonLink()).toBeNull();
        });
        expect(saveCode).not.toHaveBeenCalled();
    });
});

describe('loads requested from the History drawer', () => {
    it('go through the same path and are cleared afterwards', () => {
        const sides = renderSides();
        act(() => jotaiStore.set(compareLoadRequestAtom, { target: 'previous', spec: v2 }));
        expect(sides().previousLabel).toBe('Dog v2 · 10 min ago');
        expect(jotaiStore.get(compareLoadRequestAtom)).toBeNull();
        expect(saveCode).not.toHaveBeenCalled();
    });
});
