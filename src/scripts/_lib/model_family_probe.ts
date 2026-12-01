/**
 * Which paid model families can take a seat right now — measured, never assumed.
 *
 * An agent that writes "only one family is available" without looking spends
 * the user's trust and skips the cross-family check the seat was for. So every
 * availability statement a bracket, panel or council step makes is read from
 * here, and `unknown` is never rounded down to `unavailable`.
 *
 * Order of sources, first answer per family wins:
 *   1. agent-nexus `list --json`   — preferred when installed
 *   2. agent-switch `list --json`  — only when agent-nexus gave no answer at all
 *   3. per-CLI login probes        — `codex login status`
 *   4. the host itself             — running inside Claude Code means anthropic is signed in
 * Neither account manager is required; either may be absent.
 */
import { spawnSync } from 'node:child_process';

import { hardenedSpawnEnv } from './spawn_env.js';

export type ModelFamily = 'anthropic' | 'openai' | 'google';
export const MODEL_FAMILIES: readonly ModelFamily[] = ['anthropic', 'openai', 'google'];

export type ProbeSource = 'agent-nexus' | 'agent-switch' | 'cli' | 'host' | 'none';

export interface FamilyReading {
    readonly family: ModelFamily;
    readonly state: 'available' | 'unavailable' | 'unknown';
    readonly source: ProbeSource;
    readonly evidence: string;
}

export interface ProbeResult {
    readonly status: number | null;
    readonly stdout: string;
    readonly stderr: string;
    readonly missing?: boolean;
}

export type ProbeExec = (cmd: string, args: readonly string[]) => ProbeResult;

const PROVIDER_FAMILY: Readonly<Record<string, ModelFamily>> = { claude: 'anthropic', codex: 'openai', antigravity: 'google' };
const PROBE_TIMEOUT_MS = 8000;

const defaultExec: ProbeExec = (cmd, args) => {
    const r = spawnSync(cmd, [...args], { encoding: 'utf-8', timeout: PROBE_TIMEOUT_MS, env: hardenedSpawnEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    if (r.error) return { status: null, stdout: '', stderr: '', missing: (r.error as NodeJS.ErrnoException).code === 'ENOENT' };
    return { status: r.status, stdout: String(r.stdout ?? ''), stderr: String(r.stderr ?? '') };
};

/** Enabled profiles per provider from an account manager, or `null` when it gave no usable answer. */
function accountManager(exec: ProbeExec, bin: 'agent-nexus' | 'agent-switch'): Map<string, number> | null {
    const r = exec(bin, ['list', '--json']);
    if (r.status !== 0) return null;
    let rows: unknown;
    try {
        rows = JSON.parse(r.stdout);
    } catch {
        return null;
    }
    if (!Array.isArray(rows)) return null;
    const counts = new Map<string, number>();
    for (const row of rows) {
        if (row === null || typeof row !== 'object') continue;
        const { provider, disabled } = row as { provider?: unknown; disabled?: unknown };
        if (typeof provider !== 'string' || disabled === true) continue;
        counts.set(provider, (counts.get(provider) ?? 0) + 1);
    }
    return counts;
}

function codexLogin(exec: ProbeExec): FamilyReading | null {
    const r = exec('codex', ['login', 'status']);
    if (r.missing === true || r.status === null) return null;
    const text = `${r.stdout}\n${r.stderr}`;
    if (/not logged in/i.test(text)) return { family: 'openai', state: 'unavailable', source: 'cli', evidence: 'codex login status: not logged in' };
    if (r.status === 0 && /logged in/i.test(text)) return { family: 'openai', state: 'available', source: 'cli', evidence: `codex login status: ${text.trim().split('\n')[0]}` };
    return null;
}

export function probeFamilies(exec: ProbeExec = defaultExec, env: Readonly<Record<string, string | undefined>> = process.env): FamilyReading[] {
    const found = new Map<ModelFamily, FamilyReading>();
    let bin: 'agent-nexus' | 'agent-switch' = 'agent-nexus';
    let counts = accountManager(exec, bin);
    if (counts === null) {
        bin = 'agent-switch';
        counts = accountManager(exec, bin);
    }
    if (counts !== null) {
        for (const [provider, n] of counts) {
            const family = PROVIDER_FAMILY[provider];
            if (family === undefined || n === 0 || found.has(family)) continue;
            found.set(family, { family, state: 'available', source: bin, evidence: `${bin}: ${n} enabled ${provider} profile${n === 1 ? '' : 's'}` });
        }
    }
    if (!found.has('openai')) {
        const c = codexLogin(exec);
        if (c !== null) found.set('openai', c);
    }
    if (!found.has('anthropic') && env['CLAUDECODE'] === '1') {
        found.set('anthropic', { family: 'anthropic', state: 'available', source: 'host', evidence: 'running inside Claude Code' });
    }
    return MODEL_FAMILIES.map((family) => found.get(family) ?? { family, state: 'unknown', source: 'none', evidence: 'no probe answered' });
}

export function availableFamilies(readings: readonly FamilyReading[]): ModelFamily[] {
    return readings.filter((r) => r.state === 'available').map((r) => r.family);
}

export function describeReadings(readings: readonly FamilyReading[]): string {
    return readings.map((r) => `${r.family}: ${r.state} (${r.evidence})`).join('; ');
}
