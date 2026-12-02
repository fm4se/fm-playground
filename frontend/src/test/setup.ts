/**
 * Shared setup for all Vitest files. Only does something in files that run in jsdom
 * (`// @vitest-environment jsdom`); Node-only tests are unaffected.
 */
import { afterEach } from 'vitest';

if (typeof window !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    // Unmount what a test rendered, so tests don't see each other's DOM.
    afterEach(() => cleanup());

    // jsdom's File/Blob lack text(), which every current browser has (used to read uploaded specs).
    if (!Blob.prototype.text) {
        Blob.prototype.text = function text(this: Blob) {
            return new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(reader.error);
                reader.readAsText(this);
            });
        };
    }

    // jsdom has no layout, so these observers never fire; components only need them to exist.
    class InertObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
            return [];
        }
    }
    window.ResizeObserver ??= InertObserver as unknown as typeof ResizeObserver;
    window.IntersectionObserver ??= InertObserver as unknown as typeof IntersectionObserver;

    // jsdom has no matchMedia; tests change the reported viewport with setViewportWidth().
    if (!window.matchMedia) {
        window.matchMedia = (query: string) => {
            // Only `max-width` queries can match; e.g. `(pointer: coarse)` is false (a desktop).
            const maxWidth = /max-width:\s*([\d.]+)px/.exec(query);
            const matches = maxWidth ? window.innerWidth <= Number(maxWidth[1]) : false;
            return {
                matches,
                media: query,
                onchange: null,
                addEventListener: () => {},
                removeEventListener: () => {},
                addListener: () => {},
                removeListener: () => {},
                dispatchEvent: () => false,
            } as MediaQueryList;
        };
    }
}

/** Sets the width the fake matchMedia compares `max-width` queries against. */
export function setViewportWidth(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}
