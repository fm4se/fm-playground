// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/api/playgroundApi', () => ({
    getHistoryByPage: vi.fn(),
    getPinnedHistory: vi.fn(),
    searchUserHistory: vi.fn(),
    getCodeById: vi.fn(),
    updateHistoryTitle: vi.fn(),
    updateHistoryTags: vi.fn(),
    updateHistoryPinned: vi.fn(),
}));

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'jotai';
import { getCodeById, getHistoryByPage, getPinnedHistory } from '@/api/playgroundApi';
import { jotaiStore } from '@/atoms';
import HistoryDrawer from './HistoryDrawer';
import type { HistoryItemDTO } from './types';

const spec: HistoryItemDTO = { id: 11, check: 'SMT', permalink: 'dog-v2', code: '; v2...', title: 'Dog v2', time: '' };
const comparison: HistoryItemDTO = {
    id: 12,
    check: 'SMTSemDiff',
    permalink: 'cmp-1',
    code: '...',
    title: 'A comparison',
    time: '',
};

// Same rule as the header (Nav): saved comparisons get no extra buttons.
const compareActions = (item: HistoryItemDTO) =>
    item.check.endsWith('Diff')
        ? []
        : [
              { id: 'previous', label: 'Load as Previous' },
              { id: 'current', label: 'Load as Current' },
          ];

function renderDrawer(clickActionId?: string) {
    const props = { onClose: vi.fn(), onItemSelect: vi.fn(), onItemAction: vi.fn() };
    render(
        <Provider store={jotaiStore}>
            <HistoryDrawer
                isOpen
                isLoggedIn={false}
                selectedTool='SMT'
                itemActions={compareActions}
                clickActionId={clickActionId}
                {...props}
            />
        </Provider>
    );
    return props;
}

beforeEach(() => {
    vi.mocked(getHistoryByPage).mockResolvedValue({ history: [spec, comparison], has_more_data: false });
    vi.mocked(getPinnedHistory).mockResolvedValue({ history: [] });
    vi.mocked(getCodeById).mockImplementation(async (id) =>
        id === 11
            ? { check: 'SMT', permalink: 'dog-v2', code: '; v2\n(check-sat)' }
            : { check: 'SMTSemDiff', permalink: 'cmp-1', code: '; compared' }
    );
});

describe('HistoryDrawer actions (Compare view)', () => {
    it('shows Load as Previous / Current on specs, not on saved comparisons', async () => {
        renderDrawer();
        await screen.findByText('Dog v2');
        expect(screen.getAllByRole('button', { name: 'Load as Previous' })).toHaveLength(1);
        expect(screen.getAllByRole('button', { name: 'Load as Current' })).toHaveLength(1);
    });

    it('hands the full code to the action and closes the drawer', async () => {
        const { onItemAction, onItemSelect, onClose } = renderDrawer();
        await userEvent.click(await screen.findByRole('button', { name: 'Load as Current' }));
        await waitFor(() => expect(onItemAction).toHaveBeenCalledWith('current', spec, '; v2\n(check-sat)'));
        expect(onItemSelect).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it('runs the click action when an entry itself is clicked in Compare', async () => {
        const { onItemAction, onItemSelect } = renderDrawer('previous');
        await userEvent.click(await screen.findByText('Dog v2'));
        await waitFor(() => expect(onItemAction).toHaveBeenCalledWith('previous', spec, '; v2\n(check-sat)'));
        expect(onItemSelect).not.toHaveBeenCalled();
    });

    it('still opens a saved comparison as a whole', async () => {
        const { onItemAction, onItemSelect } = renderDrawer('previous');
        await userEvent.click(await screen.findByText('A comparison'));
        await waitFor(() => expect(onItemSelect).toHaveBeenCalledWith('SMTSemDiff', 'cmp-1', '; compared', 12));
        expect(onItemAction).not.toHaveBeenCalled();
    });
});
