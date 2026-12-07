// egress-content: fixed-corpus — a bodyless GET of the Anthropic /v1/models listing; sends only the api key header, never session content
/**
 * Band aliases for the Anthropic API transport.
 *
 * `fable`, `opus`, `sonnet` and `haiku` are the `claude` CLI's documented
 * "latest model in its band" aliases, and the council config already accepts
 * them (`seating.ts::ADMISSIBLE_SENTINELS`). The CLI resolves them itself; the
 * Messages API does not and returns 404 for a bare alias. Without this module a
 * member on the API transport had to carry a dated id, which went stale the day
 * the next model shipped — `claude-sonnet-4-5` was the default here and 404'd.
 *
 * Resolution order: a fresh cache (24 h) → a live `GET /v1/models` → a stale
 * cache → the shipped table below. The live list is the source of truth; the
 * table only keeps an offline machine working, so its age is stated beside it.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import * as user_global_paths from '../_lib/user_global_paths.js';
import { curlJsonGet } from './api_transport.js';

/** Smallest → largest, matching `_lib/model_tier.ts` (lite → frontier). */
export const CLAUDE_BANDS = ['haiku', 'sonnet', 'opus', 'fable'] as const;
export type ClaudeBand = (typeof CLAUDE_BANDS)[number];

/** Offline fallback, from the Claude API reference's model table cached 2026-11-03. */
export const CLAUDE_BAND_FALLBACK: Readonly<Record<ClaudeBand, string>> = Object.freeze({
    haiku: 'claude-haiku-5-5',
    sonnet: 'claude-sonnet-5-5',
    opus: 'claude-opus-5-5',
    fable: 'claude-fable-5-2',
});
export const CLAUDE_BAND_FALLBACK_AS_OF = '2026-11-03';

export const MODEL_LIST_TTL_MS = 24 * 60 * 60 * 1000;

/** Where the API transport caches `GET /v1/models`. */
export const ANTHROPIC_MODEL_CACHE_PATH = user_global_paths.write_target(path.join('cache', 'anthropic-models.json'));

/**
 * Resolve a ladder for the size-fit gate. A CLI member carries the alias itself,
 * so its ladder of aliases matches as written. An API member was resolved to a
 * concrete id at construction; its alias rungs are resolved from the same cache
 * (no network here), so the member's model is found on its own ladder again.
 */
export function resolveLadder(memberModel: string, ladder: readonly string[], deps: Omit<ResolveDeps, 'fetchModels'>): string[] {
    if (ladder.includes(memberModel)) {
        return [...ladder];
    }
    return ladder.map((rung) => resolveClaudeModel(rung, { ...deps, fetchModels: null }).id);
}

export interface ModelRow {
    readonly id: string;
    readonly created_at: string;
}

export type ResolveSource = 'passthrough' | 'live' | 'cache' | 'fallback';

export interface ResolvedModel {
    readonly id: string;
    readonly source: ResolveSource;
}

export interface ResolveDeps {
    /** Live model list; `null` = cache-only, never touch the network. */
    readonly fetchModels: (() => ModelRow[]) | null;
    /** Cache file; `null` disables caching. */
    readonly cachePath: string | null;
    readonly now: () => number;
    readonly ttlMs?: number;
}

export function isClaudeBand(model: string): model is ClaudeBand {
    return (CLAUDE_BANDS as readonly string[]).includes(model);
}

/**
 * Newest id of the `claude-<band>-…` shape. The legacy version-first shape
 * (`claude-3-5-sonnet-…`) is excluded on purpose: those models are retired, and
 * matching them would let a wrong `created_at` pick one.
 */
export function newestInBand(models: readonly ModelRow[], band: ClaudeBand): string | null {
    const prefix = `claude-${band}-`;
    let best: ModelRow | null = null;
    let bestAt = -Infinity;
    for (const m of models) {
        if (typeof m?.id !== 'string' || !m.id.startsWith(prefix)) {
            continue;
        }
        const at = Date.parse(m.created_at);
        if (Number.isFinite(at) && at > bestAt) {
            best = m;
            bestAt = at;
        }
    }
    return best === null ? null : best.id;
}

interface CacheFile {
    readonly fetched_at: number;
    readonly models: ModelRow[];
}

function readCache(cachePath: string | null): CacheFile | null {
    if (cachePath === null) {
        return null;
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf-8')) as CacheFile;
        if (typeof parsed?.fetched_at === 'number' && Array.isArray(parsed.models)) {
            return parsed;
        }
    } catch {
        // missing or unreadable — treated as no cache
    }
    return null;
}

function writeCache(cachePath: string | null, file: CacheFile): void {
    if (cachePath === null) {
        return;
    }
    try {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        const tmp = `${cachePath}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(file));
        fs.renameSync(tmp, cachePath);
    } catch {
        // a cache that cannot be written costs one extra fetch next time, nothing more
    }
}

export function resolveClaudeModel(model: string, deps: ResolveDeps): ResolvedModel {
    if (!isClaudeBand(model)) {
        return { id: model, source: 'passthrough' };
    }
    const ttl = deps.ttlMs ?? MODEL_LIST_TTL_MS;
    const now = deps.now();
    const cache = readCache(deps.cachePath);

    if (cache !== null && now - cache.fetched_at < ttl) {
        const hit = newestInBand(cache.models, model);
        if (hit !== null) {
            return { id: hit, source: 'cache' };
        }
    }
    if (deps.fetchModels !== null) {
        try {
            const models = deps.fetchModels();
            writeCache(deps.cachePath, { fetched_at: now, models });
            const hit = newestInBand(models, model);
            if (hit !== null) {
                return { id: hit, source: 'live' };
            }
        } catch {
            // offline or API error — fall through to the stale cache, then the table
        }
    }
    if (cache !== null) {
        const hit = newestInBand(cache.models, model);
        if (hit !== null) {
            return { id: hit, source: 'cache' };
        }
    }
    return { id: CLAUDE_BAND_FALLBACK[model], source: 'fallback' };
}

/** Live `GET /v1/models` listing, every page. */
export function fetchAnthropicModels(api_key: string): ModelRow[] {
    const rows: ModelRow[] = [];
    let after: string | null = null;
    for (let page = 0; page < 10; page += 1) {
        const url = `https://api.anthropic.com/v1/models?limit=1000${after ? `&after_id=${encodeURIComponent(after)}` : ''}`;
        const body = curlJsonGet(url, [`x-api-key: ${api_key}`, 'anthropic-version: 2023-06-01']) as {
            data?: ModelRow[];
            has_more?: boolean;
            last_id?: string | null;
        };
        rows.push(...(body.data ?? []));
        if (!body.has_more || !body.last_id) {
            break;
        }
        after = body.last_id;
    }
    return rows;
}

/**
 * The API transport's resolver: `/v1/messages` 404s a bare alias, so the id that
 * is priced, recorded and sent is resolved once, at client construction.
 */
export function resolveAnthropicApiModel(model: string, api_key: string | null): string {
    return resolveClaudeModel(model, {
        fetchModels: api_key === null ? null : () => fetchAnthropicModels(api_key),
        cachePath: ANTHROPIC_MODEL_CACHE_PATH,
        now: () => Date.now(),
    }).id;
}
