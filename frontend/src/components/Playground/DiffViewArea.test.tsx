// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/api/playgroundApi', () => ({
    saveCode: vi.fn(),
    getHistoryByPage: vi.fn().mockResolvedValue({ history: [] }),
}));
// The real diff editor and analysis output need Monaco and the analysis services.
vi.mock('./LspDiffEditor', () => ({ default: () => <div data-testid='diff-editor' /> }));
vi.mock('./DiffOutput', () => ({ default: () => <div>analysis output</div> }));
// MDB's modal animates with timers that can fire after this file's jsdom is gone
// ("window is not defined", which fails the run); a plain stand-in shows the same message.
vi.mock('@/components/Utils/Modals/MessageModal', () => ({
    default: ({
        isErrorMessageModalOpen,
        title,
        errorMessage,
    }: {
        isErrorMessageModalOpen: boolean;
        title: string;
        errorMessage: string;
    }) =>
        isErrorMessageModalOpen ? (
            <div role='dialog' aria-label={title}>
                {errorMessage}
            </div>
        ) : null,
}));

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import { saveCode } from '@/api/playgroundApi';
import { toolExecutionMap } from '@/ToolMaps';
import {
    diffComparisonCodeAtom,
    diffComparisonHistoryIdAtom,
    diffComparisonSourceAtom,
    diffCurrentSourceAtom,
    editorValueAtom,
    isDiffAnalyzeModeAtom,
    isExecutingAtom,
    jotaiStore,
    languageAtom,
    permalinkAtom,
} from '@/atoms';
import { setViewportWidth } from '@/test/setup';
import DiffViewArea from './DiffViewArea';

const runSmtDiff = vi.fn(async () => {});
(toolExecutionMap as Record<string, () => Promise<void>>).SMTDiff = runSmtDiff;

function renderCompare() {
    const onBack = vi.fn();
    render(
        <Provider store={jotaiStore}>
            <DiffViewArea editorTheme='vs' onBackToEditingClick={onBack} onFullScreenButtonClick={vi.fn()} />
        </Provider>
    );
    return { onBack };
}

function setPrevious(code: string, historyId: number | null) {
    jotaiStore.set(diffComparisonCodeAtom, code);
    jotaiStore.set(diffComparisonHistoryIdAtom, historyId);
    jotaiStore.set(diffComparisonSourceAtom, { label: 'Previous spec', historyId, code });
}

beforeEach(() => {
    setViewportWidth(1280);
    vi.mocked(saveCode).mockReset();
    runSmtDiff.mockClear();
    jotaiStore.set(languageAtom, { id: 'smt2', value: 'smt2', label: 'SMT', short: 'SMT' });
    jotaiStore.set(editorValueAtom, '; current');
    jotaiStore.set(permalinkAtom, { check: null, permalink: null });
    jotaiStore.set(isDiffAnalyzeModeAtom, false);
    jotaiStore.set(isExecutingAtom, false);
    jotaiStore.set(diffComparisonSourceAtom, null);
    jotaiStore.set(diffCurrentSourceAtom, null);
    setPrevious('', null);
});

describe('Compare view', () => {
    it('opens on Differences, with Previous and Current headers', () => {
        renderCompare();
        expect(screen.getByRole('radio', { name: 'Differences' }).getAttribute('aria-checked')).toBe('true');
        const roles = screen.getAllByText(/^(Previous|Current)$/, { selector: '.fmp-compare-side__role' });
        expect(roles.map((role) => role.textContent)).toEqual(['Previous', 'Current']);
        expect(screen.queryByRole('button', { name: /toggle diff view/i })).toBeNull();
    });

    it('shows a hint in Results until the first analysis', async () => {
        renderCompare();
        await userEvent.click(screen.getByRole('radio', { name: 'Results' }));
        expect(screen.getByText('Run Semantic Analysis to see the results here.')).toBeTruthy();
        expect(screen.queryByText('analysis output')).toBeNull();
    });

    it('asks for a Previous spec before analysing', async () => {
        renderCompare();
        await userEvent.click(screen.getByRole('button', { name: 'Semantic Analysis' }));
        expect(await screen.findByText(/no specification to compare with yet/)).toBeTruthy();
        expect(runSmtDiff).not.toHaveBeenCalled();
        expect(saveCode).not.toHaveBeenCalled();
    });

    it('saves an uploaded Previous first, then analyses and shows the results', async () => {
        vi.mocked(saveCode).mockResolvedValue({ data: { check: 'SMT', permalink: 'p-100', id: 100 } } as never);
        setPrevious('; uploaded', null);
        renderCompare();

        await userEvent.click(screen.getByRole('button', { name: 'Semantic Analysis' }));

        await waitFor(() => expect(runSmtDiff).toHaveBeenCalledOnce());
        expect(saveCode).toHaveBeenCalledWith('; uploaded', 'SMT', null, { comparePrevious: true });
        // The analysis then saves the comparison with leftSideCodeId = 100.
        expect(jotaiStore.get(diffComparisonHistoryIdAtom)).toBe(100);
        expect(screen.getByRole('radio', { name: 'Results' }).getAttribute('aria-checked')).toBe('true');
        expect(screen.getByText('analysis output')).toBeTruthy();
    });

    it('does not save again when Previous is already a saved spec', async () => {
        setPrevious('; v2', 11);
        renderCompare();
        await userEvent.click(screen.getByRole('button', { name: 'Semantic Analysis' }));
        await waitFor(() => expect(runSmtDiff).toHaveBeenCalledOnce());
        expect(saveCode).not.toHaveBeenCalled();
    });

    it('copies a link that reopens the comparison', async () => {
        const user = userEvent.setup();
        vi.mocked(saveCode).mockResolvedValue({ data: { check: 'SMTSynDiff', permalink: 'cmp-1', id: 101 } } as never);
        setPrevious('; v2', 11);
        renderCompare();

        await user.click(screen.getByRole('button', { name: 'Copy comparison link' }));

        expect(await screen.findByText('Comparison link copied')).toBeTruthy();
        expect(saveCode).toHaveBeenCalledWith('; current', 'SMTSynDiff', null, { leftSideCodeId: 11 });
        expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/?check=SMTSynDiff&p=cmp-1`);
    });

    it('explains that a link needs a Previous spec', async () => {
        renderCompare();
        await userEvent.click(screen.getByRole('button', { name: 'Copy comparison link' }));
        expect(await screen.findByText('Load a spec into Previous first.')).toBeTruthy();
        expect(saveCode).not.toHaveBeenCalled();
    });

    it('goes back to the editor', async () => {
        const { onBack } = renderCompare();
        await userEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(onBack).toHaveBeenCalledOnce();
    });

    it('explains itself in a "How Compare works" popover', async () => {
        renderCompare();
        await userEvent.click(screen.getByRole('button', { name: 'How Compare works' }));
        expect(screen.getByRole('link', { name: /video tutorial/ })).toBeTruthy();
    });
});
