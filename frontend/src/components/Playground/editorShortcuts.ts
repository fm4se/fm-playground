type ZoomActionId = 'editor.action.fontZoomIn' | 'editor.action.fontZoomOut' | 'editor.action.fontZoomReset';

interface MonacoKeyEvent {
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    browserEvent?: KeyboardEvent;
    preventDefault: () => void;
    stopPropagation: () => void;
}

interface ZoomableEditor {
    onKeyDown: (listener: (e: MonacoKeyEvent) => void) => { dispose: () => void };
    trigger: (source: string | null | undefined, handlerId: string, payload: unknown) => void;
}

function getFontZoomAction(e: MonacoKeyEvent): ZoomActionId | null {
    // Ignore AltGr combinations (on Windows German keyboards, AltGr sets ctrlKey + altKey,
    // e.g. AltGr++ = '~' and AltGr+0 = '}').
    if (!(e.ctrlKey || e.metaKey) || e.altKey) {
        return null;
    }

    const key = e.browserEvent?.key;
    const code = e.browserEvent?.code;

    // Increase: Ctrl/Cmd + '+' (German & shifted US), Ctrl/Cmd + '=' (US unshifted), or Ctrl/Cmd + Numpad+
    if (key === '+' || (key === '=' && !e.shiftKey) || code === 'NumpadAdd') {
        return 'editor.action.fontZoomIn';
    }
    // Decrease: Ctrl/Cmd + '-' (German & US) or Ctrl/Cmd + Numpad-
    if ((key === '-' && !e.shiftKey) || code === 'NumpadSubtract') {
        return 'editor.action.fontZoomOut';
    }
    // Reset: Ctrl/Cmd + '0' (German & US) or Ctrl/Cmd + Numpad0
    if ((key === '0' && !e.shiftKey) || code === 'Numpad0') {
        return 'editor.action.fontZoomReset';
    }

    return null;
}

/**
 * Intercepts Ctrl/Cmd + (+ / = / - / 0) while the editor has focus so it zooms
 * the editor font size instead of the browser page, across German (QWERTZ) and US layouts.
 */
export function attachFontZoomShortcuts(editor: ZoomableEditor): { dispose: () => void } {
    return editor.onKeyDown((e) => {
        const actionId = getFontZoomAction(e);
        if (!actionId) return;
        e.preventDefault();
        e.stopPropagation();
        editor.trigger('keyboard', actionId, null);
    });
}
