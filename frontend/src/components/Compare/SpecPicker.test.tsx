// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/api/playgroundApi', () => ({ getHistoryByPage: vi.fn(), getCodeByParmalink: vi.fn() }));

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import { getCodeByParmalink, getHistoryByPage } from '@/api/playgroundApi';
import { jotaiStore, languageAtom } from '@/atoms';
import SpecPicker from './SpecPicker';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const history = [
    { id: 11, check: 'SMT', permalink: 'dog-v2', code: '; v2...', title: 'Dog v2', time_iso: ago(10), time: '' },
    {
        id: 12,
        check: 'SMTSemDiff',
        permalink: 'cmp-1',
        code: '...',
        title: 'A comparison',
        time_iso: ago(20),
        time: '',
    },
    { id: 10, check: 'SMT', permalink: 'dog-v1', code: '; v1...', title: null, time_iso: ago(130), time: '' },
    ...[1, 2, 3, 4].map((n) => ({
        id: n,
        check: 'SMT',
        permalink: `old-${n}`,
        code: `; old ${n}`,
        title: `Old ${n}`,
        time_iso: ago(2000 + n),
        time: '',
    })),
];

function renderPicker() {
    const onPick = vi.fn();
    render(
        <Provider store={jotaiStore}>
            <SpecPicker onPick={onPick} />
        </Provider>
    );
    return onPick;
}

beforeEach(() => {
    vi.mocked(getHistoryByPage).mockReset().mockResolvedValue({ history, has_more_data: false });
    vi.mocked(getCodeByParmalink).mockReset();
    jotaiStore.set(languageAtom, { id: 'smt2', value: 'smt2', label: 'SMT', short: 'SMT' });
});

describe('SpecPicker (Load menu of the Compare view)', () => {
    it('offers a link field and file upload first, then the recent specs', async () => {
        renderPicker();
        const link = screen.getByRole('textbox', { name: 'Paste a playground link or permalink' });
        const upload = screen.getByRole('button', { name: /Upload a file/ });
        const recent = screen.getByText('Recent');
        // Document order: link, upload, then the Recent section.
        expect(link.compareDocumentPosition(upload) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(upload.compareDocumentPosition(recent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        await screen.findByRole('button', { name: /Dog v2/ });
    });

    it('lists the five latest specs of the current tool, without saved comparisons', async () => {
        renderPicker();
        await screen.findByRole('button', { name: /Dog v2/ });
        expect(getHistoryByPage).toHaveBeenCalledWith(1, 'SMT');
        expect(screen.queryByText('A comparison')).toBeNull();
        expect(screen.getAllByRole('button', { name: /min ago|h ago|day|\// })).toHaveLength(5);
        expect(screen.getByText('10 min ago')).toBeTruthy();
    });

    it('loads a recent spec with its title, age and history id', async () => {
        vi.mocked(getCodeByParmalink).mockResolvedValue({ code: '; v2\n(check-sat)', data_id: 11 });
        const onPick = renderPicker();
        await userEvent.click(await screen.findByRole('button', { name: /Dog v2/ }));
        await waitFor(() =>
            expect(onPick).toHaveBeenCalledWith({
                code: '; v2\n(check-sat)',
                label: 'Dog v2',
                detail: '10 min ago',
                historyId: 11,
            })
        );
        expect(getCodeByParmalink).toHaveBeenCalledWith('SMT', 'dog-v2');
    });

    it('loads a pasted bare permalink for the current tool', async () => {
        vi.mocked(getCodeByParmalink).mockResolvedValue({ code: '(check-sat)', data_id: 7 });
        const onPick = renderPicker();
        await userEvent.type(screen.getByRole('textbox', { name: /permalink/ }), 'fringe-lapdog-scale-among');
        await userEvent.click(screen.getByRole('button', { name: 'Load' }));
        await waitFor(() =>
            expect(onPick).toHaveBeenCalledWith({
                code: '(check-sat)',
                label: 'fringe-lapdog-scale-among',
                detail: 'from a link',
                historyId: 7,
            })
        );
    });

    it('explains what went wrong for something that is not a link', async () => {
        const onPick = renderPicker();
        await userEvent.type(screen.getByRole('textbox', { name: /permalink/ }), 'not a link!{Enter}');
        expect((await screen.findByRole('alert')).textContent).toContain('does not look like a playground link');
        expect(onPick).not.toHaveBeenCalled();
    });

    it('loads an uploaded file without a history id (it is not saved yet)', async () => {
        const onPick = renderPicker();
        const input = document.querySelector('input[type=file]') as HTMLInputElement;
        expect(input.accept).toBe('.smt2');
        await userEvent.upload(input, new File(['; uploaded'], 'spec.smt2', { type: 'text/plain' }));
        await waitFor(() =>
            expect(onPick).toHaveBeenCalledWith({
                code: '; uploaded',
                label: 'spec.smt2',
                detail: 'uploaded',
                historyId: null,
            })
        );
    });

    it('says so when nothing has been saved yet', async () => {
        vi.mocked(getHistoryByPage).mockResolvedValue({ history: [], has_more_data: false });
        renderPicker();
        expect(await screen.findByText(/Nothing saved yet/)).toBeTruthy();
    });
});
