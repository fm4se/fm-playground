// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { setViewportWidth } from '@/test/setup';
import { MOBILE_BREAKPOINT, useIsMobile } from './useMediaQuery';

describe('useIsMobile (replaces the per-component resize listeners)', () => {
    it('is true below the breakpoint and false at or above it', () => {
        setViewportWidth(MOBILE_BREAKPOINT - 1);
        expect(renderHook(() => useIsMobile()).result.current).toBe(true);
        setViewportWidth(MOBILE_BREAKPOINT);
        expect(renderHook(() => useIsMobile()).result.current).toBe(false);
    });

    it('accepts another breakpoint', () => {
        setViewportWidth(900);
        expect(renderHook(() => useIsMobile(992)).result.current).toBe(true);
    });
});
