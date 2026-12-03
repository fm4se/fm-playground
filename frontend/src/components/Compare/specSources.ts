import { getCodeByParmalink } from '@/api/playgroundApi';

/** A specification chosen in the spec picker, ready to put into one side of the Compare view. */
export interface PickedSpec {
    code: string;
    label: string;
    detail?: string;
    /** History entry id when the spec is saved on the server; null otherwise. */
    historyId: number | null;
}

/** "SAT" for the old VAL/QBF check names (merged into SAT in v2.0.0). */
function normaliseCheck(check: string): string {
    return check === 'VAL' || check === 'QBF' ? 'SAT' : check;
}

/** Reads `check` and `p` from a playground link; a bare permalink uses the current tool. */
export function parseSpecLink(input: string, currentCheck: string): { check: string; permalink: string } | null {
    const text = input.trim();
    if (!text) return null;
    const fromQuery = (search: string) => {
        const params = new URLSearchParams(search);
        const permalink = params.get('p');
        return permalink ? { check: normaliseCheck(params.get('check') ?? currentCheck), permalink } : null;
    };
    try {
        return fromQuery(new URL(text).search);
    } catch {
        if (text.includes('p=')) return fromQuery(text.slice(text.indexOf('?') + 1));
        // A permalink on its own, e.g. "fringe-lapdog-scale-among"
        return /^[\w-]+$/.test(text) ? { check: currentCheck, permalink: text } : null;
    }
}

/** Loads a saved spec by its permalink. */
export async function loadSpecByPermalink(
    check: string,
    permalink: string
): Promise<{ code: string; historyId: number }> {
    const res = await getCodeByParmalink(check, permalink);
    if (!res || typeof res.code !== 'string') throw new Error('Specification not found.');
    return { code: res.code, historyId: res.data_id };
}

/** First non-empty line of a spec, as a fallback title. */
export function firstLine(code: string): string {
    const line = code.split('\n').find((l) => l.trim()) ?? '';
    return line.trim().slice(0, 60) || '(empty)';
}

/** "just now", "10 min ago", "2 h ago", "3 days ago", or the date. */
export function relativeTime(iso?: string | null, fallback?: string): string {
    if (!iso) return fallback ?? '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return fallback ?? '';
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
    return date.toLocaleDateString();
}
