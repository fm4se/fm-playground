import { useSyncExternalStore } from 'react';

/** Width (px) below which the playground switches to its stacked phone layout. */
export const MOBILE_BREAKPOINT = 768;

/**
 * True while the CSS media query matches. Reads the current value on the first
 * render (no flash of the wrong layout) and updates when the query flips, without
 * re-rendering on every resize event.
 */
export function useMediaQuery(query: string): boolean {
    return useSyncExternalStore(
        (onChange) => {
            const mql = window.matchMedia(query);
            mql.addEventListener('change', onChange);
            return () => mql.removeEventListener('change', onChange);
        },
        () => window.matchMedia(query).matches,
        () => false
    );
}

/** True when the viewport is narrower than `breakpoint` (same as `window.innerWidth < breakpoint`). */
export function useIsMobile(breakpoint: number = MOBILE_BREAKPOINT): boolean {
    return useMediaQuery(`(max-width: ${breakpoint - 0.02}px)`);
}
