/** True on macOS and iOS, where shortcuts use ⌘ instead of Ctrl. */
export const isApplePlatform: boolean =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

/** Label of the Run shortcut for this platform. */
export const runShortcutLabel = isApplePlatform ? '⌘S' : 'Ctrl+S';
