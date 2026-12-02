// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
vi.mock('@/api/playgroundApi', () => ({ getHistoryByPage: vi.fn().mockResolvedValue({ history: [] }) }));

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CompareSideHeaders from './CompareSideHeaders';
import type { CompareSides } from './useCompareSides';

function sides(overrides: Partial<CompareSides> = {}): CompareSides {
    return {
        hasPrevious: false,
        previousLabel: 'Load a spec to compare with',
        currentLabel: 'Your editor',
        loadPrevious: vi.fn(),
        loadCurrent: vi.fn(),
        swap: vi.fn(),
        ensurePreviousSaved: vi.fn(),
        createComparisonLink: vi.fn(),
        confirmReplaceCurrent: null,
        ...overrides,
    } as CompareSides;
}

describe('CompareSideHeaders', () => {
    it('names both sides and where their content came from', () => {
        render(<CompareSideHeaders sides={sides({ hasPrevious: true, previousLabel: 'Dog v2 · 10 min ago' })} />);
        expect(screen.getByText('Previous')).toBeTruthy();
        expect(screen.getByText('Dog v2 · 10 min ago')).toBeTruthy();
        expect(screen.getByText('Current')).toBeTruthy();
        expect(screen.getByText('Your editor')).toBeTruthy();
    });

    it("highlights Previous's Load button and disables Swap while Previous is empty", () => {
        render(<CompareSideHeaders sides={sides()} />);
        const load = screen.getByRole('button', { name: 'Load a specification into Previous' });
        expect(load.className).toContain('fmp-compare-side__load--emphasis');
        expect((screen.getByRole('button', { name: 'Swap Previous and Current' }) as HTMLButtonElement).disabled).toBe(
            true
        );
    });

    it('swaps once Previous has content', async () => {
        const s = sides({ hasPrevious: true, previousLabel: 'Dog v2' });
        render(<CompareSideHeaders sides={s} />);
        const load = screen.getByRole('button', { name: 'Load a specification into Previous' });
        expect(load.className).not.toContain('emphasis');
        await userEvent.click(screen.getByRole('button', { name: 'Swap Previous and Current' }));
        expect(s.swap).toHaveBeenCalledOnce();
    });

    it('opens the Load menu for the chosen side', async () => {
        render(<CompareSideHeaders sides={sides()} />);
        await userEvent.click(screen.getByRole('button', { name: 'Load a specification into Current' }));
        expect(screen.getByRole('group', { name: 'Load into Current' })).toBeTruthy();
        expect(screen.getByRole('textbox', { name: /permalink/ })).toBeTruthy();
    });
});
