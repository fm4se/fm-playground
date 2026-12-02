// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HistoryItem from './HistoryItem';
import type { HistoryItemDTO } from './types';

const item: HistoryItemDTO = {
    id: 11,
    check: 'SMT',
    permalink: 'dog-v2',
    code: '; Dog v2...',
    title: 'Dog v2',
    time: '02 Dec 26 11:57 AM',
    tags: '["week 3"]',
};

function renderItem(actions?: { id: string; label: string }[]) {
    const onSelect = vi.fn();
    const onAction = vi.fn();
    const noop = vi.fn(async () => {});
    render(
        <ul>
            <HistoryItem
                item={item}
                isSelected={false}
                onSelect={onSelect}
                onHover={vi.fn()}
                onTitleChange={noop}
                onTagsChange={noop}
                onPinToggle={noop}
                isDarkTheme={false}
                actions={actions}
                onAction={onAction}
            />
        </ul>
    );
    return { onSelect, onAction };
}

describe('HistoryItem', () => {
    it('shows title, code preview and tags, but no longer the tool name', () => {
        renderItem();
        expect(screen.getByText('Dog v2')).toBeTruthy();
        expect(screen.getByText('; Dog v2...')).toBeTruthy();
        expect(screen.getByText('week 3')).toBeTruthy();
        expect(screen.queryByText('SMT')).toBeNull();
    });

    it('shows no action buttons unless the drawer provides some', () => {
        renderItem();
        expect(screen.queryByRole('button', { name: /Load as|Compare with/ })).toBeNull();
    });

    it('runs an action without also selecting the entry', async () => {
        const { onSelect, onAction } = renderItem([
            { id: 'previous', label: 'Load as Previous' },
            { id: 'current', label: 'Load as Current' },
        ]);
        await userEvent.click(screen.getByRole('button', { name: 'Load as Current' }));
        expect(onAction).toHaveBeenCalledWith('current');
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('still selects the entry when the entry itself is clicked', async () => {
        const { onSelect, onAction } = renderItem([{ id: 'compare', label: 'Compare with current' }]);
        await userEvent.click(screen.getByText('Dog v2'));
        expect(onSelect).toHaveBeenCalledWith(item);
        expect(onAction).not.toHaveBeenCalled();
    });
});
