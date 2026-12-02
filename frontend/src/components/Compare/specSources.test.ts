import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/playgroundApi', () => ({ getCodeByParmalink: vi.fn() }));

import { getCodeByParmalink } from '@/api/playgroundApi';
import { firstLine, loadSpecByPermalink, parseSpecLink, relativeTime } from './specSources';

describe('parseSpecLink (the "Paste a link or permalink" field)', () => {
    it('reads check and permalink from a full playground link', () => {
        expect(parseSpecLink('https://play.formal-methods.net/?check=ALS&p=fringe-lapdog-scale-among', 'SMT')).toEqual({
            check: 'ALS',
            permalink: 'fringe-lapdog-scale-among',
        });
    });

    it('accepts a bare permalink and uses the current tool', () => {
        expect(parseSpecLink('  fringe-lapdog-scale-among ', 'SMT')).toEqual({
            check: 'SMT',
            permalink: 'fringe-lapdog-scale-among',
        });
    });

    it('accepts a query string without the host', () => {
        expect(parseSpecLink('?check=SMT&p=dog-v2', 'ALS')).toEqual({ check: 'SMT', permalink: 'dog-v2' });
    });

    it('maps the old VAL and QBF checks to SAT', () => {
        expect(parseSpecLink('https://x.org/?check=VAL&p=a-b', 'SMT')?.check).toBe('SAT');
        expect(parseSpecLink('https://x.org/?check=QBF&p=a-b', 'SMT')?.check).toBe('SAT');
    });

    it('rejects input that is neither a link nor a permalink', () => {
        expect(parseSpecLink('', 'SMT')).toBeNull();
        expect(parseSpecLink('not a permalink!', 'SMT')).toBeNull();
        expect(parseSpecLink('https://example.org/no-permalink-here', 'SMT')).toBeNull();
    });
});

describe('firstLine (label for history entries without a title)', () => {
    it('returns the first non-empty line, trimmed', () => {
        expect(firstLine('\n\n  ; Dog, Cat, Mouse v2  \n(check-sat)')).toBe('; Dog, Cat, Mouse v2');
    });

    it('shortens long lines and labels empty specs', () => {
        expect(firstLine('x'.repeat(100))).toHaveLength(60);
        expect(firstLine('  \n ')).toBe('(empty)');
    });
});

describe('relativeTime (shown next to recent specs)', () => {
    afterEach(() => vi.useRealTimers());

    it('describes recent times relative to now', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
        expect(relativeTime('2026-12-02T11:59:40Z')).toBe('just now');
        expect(relativeTime('2026-12-02T11:50:00Z')).toBe('10 min ago');
        expect(relativeTime('2026-12-02T10:00:00Z')).toBe('2 h ago');
        expect(relativeTime('2026-12-01T12:00:00Z')).toBe('1 day ago');
        expect(relativeTime('2026-11-29T12:00:00Z')).toBe('3 days ago');
    });

    it('respects the UTC offset the backend now sends with history times', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
        // 13:00 at UTC+1 is 12:00 UTC: just saved, not "1 h ago".
        expect(relativeTime('2026-12-02T13:00:00+01:00')).toBe('just now');
    });

    it('falls back to the formatted server time when there is no ISO time', () => {
        expect(relativeTime(null, '02 Dec 26 11:57 AM')).toBe('02 Dec 26 11:57 AM');
        expect(relativeTime('not a date', 'fallback')).toBe('fallback');
    });
});

describe('loadSpecByPermalink', () => {
    it('returns the code and the history id of a saved spec', async () => {
        vi.mocked(getCodeByParmalink).mockResolvedValueOnce({ code: '(check-sat)', data_id: 42 });
        await expect(loadSpecByPermalink('SMT', 'dog-v2')).resolves.toEqual({ code: '(check-sat)', historyId: 42 });
        expect(getCodeByParmalink).toHaveBeenCalledWith('SMT', 'dog-v2');
    });

    it('fails with a readable message when the spec does not exist', async () => {
        vi.mocked(getCodeByParmalink).mockResolvedValueOnce(undefined);
        await expect(loadSpecByPermalink('SMT', 'missing')).rejects.toThrow('Specification not found.');
    });
});
