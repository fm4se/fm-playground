/** primary: the main action; light: secondary actions; danger: destructive confirmations. */
export type ButtonVariant = 'primary' | 'light' | 'danger';

/** Class names for a button; also used for links that look like buttons (e.g. Login). */
export function buttonClassName(variant: ButtonVariant = 'light', block = false, extra?: string): string {
    return ['fmp-btn', `fmp-btn--${variant}`, block ? 'fmp-btn--block' : '', extra ?? ''].filter(Boolean).join(' ');
}
