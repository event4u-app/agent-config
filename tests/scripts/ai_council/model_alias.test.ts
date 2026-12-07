// `ai_council/model_alias.ts` — a band alias (`haiku` / `sonnet` / `opus` /
// `fable`) resolves to the newest concrete id in that band on the API transport,
// where the Messages API would 404 the bare alias.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    CLAUDE_BAND_FALLBACK,
    CLAUDE_BANDS,
    isClaudeBand,
    newestInBand,
    resolveClaudeModel,
    resolveLadder,
    type ModelRow,
} from '../../../src/scripts/ai_council/model_alias.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-06T12:00:00Z');

function rows(...pairs: Array<[string, string]>): ModelRow[] {
    return pairs.map(([id, created_at]) => ({ id, created_at }));
}

const LIVE = rows(
    ['claude-opus-5-5', '2026-10-01T00:00:00Z'],
    ['claude-opus-5', '2026-06-01T00:00:00Z'],
    ['claude-sonnet-5-5', '2026-10-02T00:00:00Z'],
    ['claude-haiku-5-5', '2026-10-03T00:00:00Z'],
    ['claude-fable-5-2', '2026-11-01T00:00:00Z'],
    ['claude-fable-5-1', '2026-09-01T00:00:00Z'],
    ['claude-3-5-sonnet-20241022', '2024-10-22T00:00:00Z'],
);

let dir: string;
let cachePath: string;

beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'model-alias-'));
    cachePath = path.join(dir, 'anthropic-models.json');
});
afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
});

describe('isClaudeBand', () => {
    it('accepts exactly the four bands, smallest to largest', () => {
        expect([...CLAUDE_BANDS]).toEqual(['haiku', 'sonnet', 'opus', 'fable']);
        for (const b of CLAUDE_BANDS) {
            expect(isClaudeBand(b)).toBe(true);
        }
        for (const other of ['claude-opus-5-5', 'Opus', '', 'mythos', 'codex-default']) {
            expect(isClaudeBand(other)).toBe(false);
        }
    });
});

describe('newestInBand', () => {
    it('picks the newest id by created_at, not by list order', () => {
        const shuffled = [...LIVE].reverse();
        expect(newestInBand(shuffled, 'fable')).toBe('claude-fable-5-2');
        expect(newestInBand(shuffled, 'opus')).toBe('claude-opus-5-5');
    });

    it('ignores the legacy version-first id shape', () => {
        expect(newestInBand(rows(['claude-3-5-sonnet-20241022', '2027-01-01T00:00:00Z']), 'sonnet')).toBeNull();
    });

    it('returns null for an empty or band-free list', () => {
        expect(newestInBand([], 'haiku')).toBeNull();
        expect(newestInBand(rows(['claude-opus-5-5', '2026-10-01T00:00:00Z']), 'haiku')).toBeNull();
    });
});

describe('resolveClaudeModel', () => {
    it('passes a concrete id through untouched, without fetching', () => {
        let calls = 0;
        const r = resolveClaudeModel('claude-opus-4-8', {
            fetchModels: () => {
                calls += 1;
                return LIVE;
            },
            cachePath,
            now: () => NOW,
        });
        expect(r).toEqual({ id: 'claude-opus-4-8', source: 'passthrough' });
        expect(calls).toBe(0);
    });

    it('resolves live and writes the cache', () => {
        const r = resolveClaudeModel('opus', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        expect(r).toEqual({ id: 'claude-opus-5-5', source: 'live' });
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
        expect(cached.fetched_at).toBe(NOW);
        expect(cached.models).toHaveLength(LIVE.length);
    });

    it('serves a fresh cache without fetching', () => {
        resolveClaudeModel('opus', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        let calls = 0;
        const r = resolveClaudeModel('fable', {
            fetchModels: () => {
                calls += 1;
                return [];
            },
            cachePath,
            now: () => NOW + DAY - 1,
        });
        expect(r).toEqual({ id: 'claude-fable-5-2', source: 'cache' });
        expect(calls).toBe(0);
    });

    it('refetches a stale cache and picks up a newer model', () => {
        resolveClaudeModel('opus', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        const newer = [...LIVE, { id: 'claude-opus-6', created_at: '2026-12-01T00:00:00Z' }];
        const r = resolveClaudeModel('opus', { fetchModels: () => newer, cachePath, now: () => NOW + DAY + 1 });
        expect(r).toEqual({ id: 'claude-opus-6', source: 'live' });
    });

    it('falls back to a stale cache when the fetch fails', () => {
        resolveClaudeModel('sonnet', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        const r = resolveClaudeModel('sonnet', {
            fetchModels: () => {
                throw new Error('HTTP 503');
            },
            cachePath,
            now: () => NOW + 30 * DAY,
        });
        expect(r).toEqual({ id: 'claude-sonnet-5-5', source: 'cache' });
    });

    it('falls back to the shipped table with no cache and no network', () => {
        for (const band of CLAUDE_BANDS) {
            const r = resolveClaudeModel(band, {
                fetchModels: () => {
                    throw new Error('offline');
                },
                cachePath,
                now: () => NOW,
            });
            expect(r).toEqual({ id: CLAUDE_BAND_FALLBACK[band], source: 'fallback' });
        }
    });

    it('treats fetchModels: null as cache-only (no network)', () => {
        const r = resolveClaudeModel('haiku', { fetchModels: null, cachePath, now: () => NOW });
        expect(r).toEqual({ id: CLAUDE_BAND_FALLBACK.haiku, source: 'fallback' });
    });

    it('survives a corrupt cache file', () => {
        fs.writeFileSync(cachePath, '{not json');
        const r = resolveClaudeModel('opus', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        expect(r).toEqual({ id: 'claude-opus-5-5', source: 'live' });
    });

    it('falls back when the live list carries no model of that band', () => {
        const r = resolveClaudeModel('haiku', {
            fetchModels: () => rows(['claude-opus-5-5', '2026-10-01T00:00:00Z']),
            cachePath,
            now: () => NOW,
        });
        expect(r).toEqual({ id: CLAUDE_BAND_FALLBACK.haiku, source: 'fallback' });
    });
});

describe('resolveLadder', () => {
    const LADDER = ['haiku', 'sonnet', 'opus', 'fable'];

    it('keeps an alias ladder as written when the member carries the alias (CLI)', () => {
        expect(resolveLadder('opus', LADDER, { cachePath, now: () => NOW })).toEqual(LADDER);
    });

    it('resolves alias rungs from the cache when the member carries a concrete id (API)', () => {
        resolveClaudeModel('opus', { fetchModels: () => LIVE, cachePath, now: () => NOW });
        const r = resolveLadder('claude-opus-5-5', LADDER, { cachePath, now: () => NOW });
        expect(r).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-2']);
        expect(r).toContain('claude-opus-5-5');
    });

    it('passes concrete rungs through', () => {
        expect(resolveLadder('x', ['claude-haiku-4-5', 'sonnet'], { cachePath, now: () => NOW })).toEqual([
            'claude-haiku-4-5',
            CLAUDE_BAND_FALLBACK.sonnet,
        ]);
    });
});
