// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { setViewportWidth } from '@/test/setup';
import ResizableSplitter from './ResizableSplitter';

const STORAGE_KEY = 'test.splitter';

function renderSplitter(storageKey?: string) {
    render(
        <ResizableSplitter
            leftChild={<div>Input</div>}
            rightChild={<div>Output</div>}
            initialLeftWidth={50}
            minLeftWidth={25}
            maxLeftWidth={75}
            storageKey={storageKey}
        />
    );
    return screen.queryByRole('separator', { name: 'Resize Input and Output' });
}

const value = (separator: HTMLElement) => Number(separator.getAttribute('aria-valuenow'));

beforeEach(() => {
    localStorage.clear();
    setViewportWidth(1280);
});

describe('ResizableSplitter', () => {
    it('can be moved with the arrow keys, within its limits', () => {
        const separator = renderSplitter()!;
        expect(value(separator)).toBe(50);
        fireEvent.keyDown(separator, { key: 'ArrowRight' });
        expect(value(separator)).toBe(52);
        fireEvent.keyDown(separator, { key: 'ArrowLeft' });
        fireEvent.keyDown(separator, { key: 'ArrowLeft' });
        expect(value(separator)).toBe(48);
        fireEvent.keyDown(separator, { key: 'Home' });
        expect(value(separator)).toBe(25);
        fireEvent.keyDown(separator, { key: 'End' });
        expect(value(separator)).toBe(75);
    });

    it('goes back to the initial width on double-click', () => {
        const separator = renderSplitter()!;
        fireEvent.keyDown(separator, { key: 'End' });
        fireEvent.doubleClick(separator);
        expect(value(separator)).toBe(50);
    });

    it('remembers the width between visits', () => {
        const separator = renderSplitter(STORAGE_KEY)!;
        fireEvent.keyDown(separator, { key: 'ArrowLeft' });
        expect(localStorage.getItem(STORAGE_KEY)).toBe('48');
    });

    it('starts from a remembered width', () => {
        localStorage.setItem(STORAGE_KEY, '30');
        expect(value(renderSplitter(STORAGE_KEY)!)).toBe(30);
    });

    it('ignores a remembered width outside the limits', () => {
        localStorage.setItem(STORAGE_KEY, '95');
        expect(value(renderSplitter(STORAGE_KEY)!)).toBe(50);
    });

    it('stacks the panels without a divider on phones', () => {
        setViewportWidth(390);
        expect(renderSplitter()).toBeNull();
        expect(screen.getByText('Input')).toBeTruthy();
        expect(screen.getByText('Output')).toBeTruthy();
    });
});
