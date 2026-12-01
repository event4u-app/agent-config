// A family is "unavailable" only when a probe said so; silence is unknown.

import { describe, expect, it } from 'vitest';

import { availableFamilies, probeFamilies, type ProbeExec } from '../../../src/scripts/_lib/model_family_probe.js';

const profiles = (rows: { provider: string; disabled?: boolean }[]): string =>
    JSON.stringify(rows.map((r, i) => ({ provider: r.provider, name: `p${i}`, disabled: r.disabled ?? false })));

function exec(table: Record<string, { status: number | null; stdout?: string; stderr?: string; missing?: boolean }>): ProbeExec {
    return (cmd, args) => {
        const hit = table[[cmd, ...args].join(' ')];
        return hit === undefined ? { status: null, stdout: '', stderr: '', missing: true } : { stdout: '', stderr: '', ...hit };
    };
}

describe('probeFamilies', () => {
    it('reads every family agent-switch holds an enabled profile for', () => {
        const r = probeFamilies(exec({ 'agent-switch list --json': { status: 0, stdout: profiles([{ provider: 'claude' }, { provider: 'codex' }, { provider: 'antigravity', disabled: true }]) } }), {});
        expect(availableFamilies(r)).toEqual(['anthropic', 'openai']);
        expect(r.find((f) => f.family === 'openai')!.evidence).toMatch(/agent-switch: 1 enabled codex profile/);
        expect(r.find((f) => f.family === 'openai')!.source).toBe('agent-switch');
        expect(r.find((f) => f.family === 'google')!.state).toBe('unknown');
    });

    it('asks agent-nexus first and does not consult agent-switch once nexus answered', () => {
        const r = probeFamilies(
            exec({
                'agent-nexus list --json': { status: 0, stdout: profiles([{ provider: 'claude' }]) },
                'agent-switch list --json': { status: 0, stdout: profiles([{ provider: 'claude' }, { provider: 'codex' }]) },
            }),
            {},
        );
        expect(r.find((f) => f.family === 'anthropic')!.evidence).toMatch(/^agent-nexus:/);
        expect(r.find((f) => f.family === 'openai')!.source).not.toBe('agent-switch');
    });

    it('uses agent-switch when agent-nexus is not installed', () => {
        const r = probeFamilies(exec({ 'agent-switch list --json': { status: 0, stdout: profiles([{ provider: 'codex' }]) } }), {});
        expect(r.find((f) => f.family === 'openai')).toMatchObject({ state: 'available', source: 'agent-switch' });
    });

    it('falls back to the codex login probe when neither account manager is installed', () => {
        const r = probeFamilies(exec({ 'codex login status': { status: 0, stdout: 'Logged in using ChatGPT\n' } }), {});
        expect(r.find((f) => f.family === 'openai')).toMatchObject({ state: 'available', source: 'cli' });
    });

    it('reports a logged-out codex as unavailable, not unknown', () => {
        const r = probeFamilies(exec({ 'codex login status': { status: 1, stdout: 'Not logged in\n' } }), {});
        expect(r.find((f) => f.family === 'openai')).toMatchObject({ state: 'unavailable', source: 'cli' });
    });

    it('counts the host it runs inside as available', () => {
        const r = probeFamilies(exec({}), { CLAUDECODE: '1' });
        expect(r.find((f) => f.family === 'anthropic')).toMatchObject({ state: 'available', source: 'host' });
    });

    it('never turns a silent probe into "unavailable"', () => {
        const r = probeFamilies(exec({}), {});
        expect(r.every((f) => f.state === 'unknown')).toBe(true);
        expect(availableFamilies(r)).toEqual([]);
    });
});
