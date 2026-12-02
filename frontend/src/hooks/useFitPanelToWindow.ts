import { useLayoutEffect, type RefObject } from 'react';
import { useSetAtom } from 'jotai';
import { fittedPanelHeightAtom } from '@/atoms';

// Never smaller than this, never taller than this share of the window,
// and this much room left under the controls below the editor.
const MIN_EDITOR_HEIGHT = 240;
const MAX_EDITOR_SHARE = 0.75;
const GAP_BELOW_CONTROLS = 16;

/**
 * Sizes the editor (and with it the output box, via panelHeightAtom) so that the controls below
 * the editor (tool options, Run / Semantic Analysis) stay on screen on short laptop windows.
 *
 * @param editorRef element whose top is where the editor starts
 * @param belowRef  element holding everything under the editor that must stay visible (optional)
 * @param enabled   false on phones, where the panel height is fixed instead
 */
export function useFitPanelToWindow(
    editorRef: RefObject<HTMLElement | null>,
    belowRef: RefObject<HTMLElement | null>,
    enabled: boolean
) {
    const setFittedHeight = useSetAtom(fittedPanelHeightAtom);

    useLayoutEffect(() => {
        if (!enabled) {
            setFittedHeight(null);
            return;
        }
        const fit = () => {
            const editor = editorRef.current;
            if (!editor) return;
            const editorTop = editor.getBoundingClientRect().top + window.scrollY;
            const belowHeight = belowRef.current?.offsetHeight ?? 0;
            const available = window.innerHeight - editorTop - belowHeight - GAP_BELOW_CONTROLS;
            const height = Math.min(Math.max(available, MIN_EDITOR_HEIGHT), window.innerHeight * MAX_EDITOR_SHARE);
            setFittedHeight(Math.round(height));
        };
        fit();
        // Option rows appear and disappear with the tool and the selected check.
        const observer = new ResizeObserver(fit);
        if (belowRef.current) observer.observe(belowRef.current);
        window.addEventListener('resize', fit);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', fit);
        };
    }, [enabled, editorRef, belowRef, setFittedHeight]);
}
