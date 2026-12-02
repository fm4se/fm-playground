// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/ToolMaps', () => import('@/test/toolMapsMock'));

import { createStore } from 'jotai';
import {
    editorThemeAtom,
    fittedPanelHeightAtom,
    isDarkThemeAtom,
    isFullScreenAtom,
    isMobileViewportAtom,
    panelHeightAtom,
} from '@/atoms';

describe('editorThemeAtom (derived from the app theme instead of a separate copy)', () => {
    it('follows the dark-mode setting', () => {
        const store = createStore();
        store.set(isDarkThemeAtom, false);
        expect(store.get(editorThemeAtom)).toBe('vs');
        store.set(isDarkThemeAtom, true);
        expect(store.get(editorThemeAtom)).toBe('vs-dark');
    });
});

describe('panelHeightAtom (one height for the editor and the output box)', () => {
    it('is 60vh until the editor has been fitted to the window', () => {
        const store = createStore();
        store.set(isMobileViewportAtom, false);
        expect(store.get(panelHeightAtom)).toBe('60vh');
    });

    it('uses the fitted height on desktop, so Run stays on screen', () => {
        const store = createStore();
        store.set(isMobileViewportAtom, false);
        store.set(fittedPanelHeightAtom, 412);
        expect(store.get(panelHeightAtom)).toBe('412px');
    });

    it('is a fixed 50vh on phones, where Run lives in the bottom bar', () => {
        const store = createStore();
        store.set(isMobileViewportAtom, true);
        store.set(fittedPanelHeightAtom, 412);
        expect(store.get(panelHeightAtom)).toBe('50vh');
    });

    it('fills 80vh in fullscreen on any screen', () => {
        const store = createStore();
        store.set(isFullScreenAtom, true);
        store.set(isMobileViewportAtom, true);
        expect(store.get(panelHeightAtom)).toBe('80vh');
    });
});
