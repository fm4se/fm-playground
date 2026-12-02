// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionMenuItem, IconButton, OptionRow, PanelHeader, SegmentedControl, buttonClassName } from '@/components/ui';

describe('buttonClassName', () => {
    it('builds the class list for each variant', () => {
        expect(buttonClassName()).toBe('fmp-btn fmp-btn--light');
        expect(buttonClassName('primary', true)).toBe('fmp-btn fmp-btn--primary fmp-btn--block');
        expect(buttonClassName('danger', false, 'extra')).toBe('fmp-btn fmp-btn--danger extra');
    });
});

describe('IconButton', () => {
    it('is named by its label and shows it as the playground tooltip', () => {
        render(
            <IconButton label='New spec'>
                <svg />
            </IconButton>
        );
        const button = screen.getByRole('button', { name: 'New spec' });
        expect(button.getAttribute('data-tooltip-id')).toBe('playground-tooltip');
        expect(button.getAttribute('data-tooltip-content')).toBe('New spec');
    });

    it('falls back to a native title tooltip when no tooltip id is given', () => {
        render(
            <IconButton label='Close' tooltipId={null}>
                <svg />
            </IconButton>
        );
        expect(screen.getByRole('button', { name: 'Close' }).getAttribute('title')).toBe('Close');
    });

    it('can act as a toggle (e.g. syntax checking)', async () => {
        const onClick = vi.fn();
        render(
            <IconButton label='Syntax checking: on' aria-pressed onClick={onClick}>
                <svg />
            </IconButton>
        );
        const button = screen.getByRole('button', { name: 'Syntax checking: on' });
        expect(button.getAttribute('aria-pressed')).toBe('true');
        await userEvent.click(button);
        expect(onClick).toHaveBeenCalledOnce();
    });
});

describe('SegmentedControl (Differences | Results)', () => {
    const options = [
        { value: 'differences', label: 'Differences' },
        { value: 'results', label: 'Results' },
    ] as const;

    it('marks the selected option and reports a new choice', async () => {
        const onChange = vi.fn();
        render(<SegmentedControl label='View' options={[...options]} value='differences' onChange={onChange} />);
        expect(screen.getByRole('radiogroup', { name: 'View' })).toBeTruthy();
        expect(screen.getByRole('radio', { name: 'Differences' }).getAttribute('aria-checked')).toBe('true');
        expect(screen.getByRole('radio', { name: 'Results' }).getAttribute('aria-checked')).toBe('false');
        await userEvent.click(screen.getByRole('radio', { name: 'Results' }));
        expect(onChange).toHaveBeenCalledWith('results');
    });
});

describe('PanelHeader', () => {
    it('shows the title with controls after it and on the right', () => {
        render(
            <PanelHeader
                title='Compare'
                titleId='t'
                leading={<button>How Compare works</button>}
                actions={<button>Back</button>}
            />
        );
        expect(screen.getByRole('heading', { name: 'Compare' }).id).toBe('t');
        const lead = screen.getByRole('heading', { name: 'Compare' }).parentElement!;
        expect(lead.contains(screen.getByRole('button', { name: 'How Compare works' }))).toBe(true);
        expect(lead.contains(screen.getByRole('button', { name: 'Back' }))).toBe(false);
    });
});

describe('OptionRow', () => {
    it('shows the label next to its control', () => {
        render(
            <OptionRow label='Check:' labelId='check-label'>
                <select aria-labelledby='check-label' />
            </OptionRow>
        );
        expect(screen.getByRole('combobox', { name: 'Check:' })).toBeTruthy();
    });
});

describe('ActionMenuItem', () => {
    it('can be disabled with a reason (e.g. Copy permalink before the first run)', () => {
        render(<ActionMenuItem label='Copy permalink' description='Available after you run the spec' disabled />);
        const item = screen.getByRole('button', { name: /Copy permalink/ });
        expect((item as HTMLButtonElement).disabled).toBe(true);
        expect(item.textContent).toContain('Available after you run the spec');
    });
});
