/**
 * `check_nested_layout` — the pieces that decide what "behaves the same" means.
 * The full comparison runs in its own CI job; these hold the parts a wrong
 * edit would silently weaken: which tasks are gates, what normalisation
 * removes, and what counts as a difference.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
    outputDiffDetail,
    NESTED_PREFIX,
    OUTER_FILLER,
    OUTER_ORIGIN,
    OUTSIDE_FILE,
    packageOrigin,
    buildLayout,
    compareRuns,
    gateEnv,
    leafTasks,
    loadConfig,
    loadTasks,
    normalise,
    scanCounts,
    shardOf,
    testGate,
    TEST_GATE_PREFIX,
    type GateRun,
} from '../../src/scripts/check_nested_layout.js';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

const run = (code: number, output = ''): GateRun => ({ code, timedOut: false, output });

let tmp: string;
afterEach(() => {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe('gate list', () => {
    it('expands aggregates, keeps tasks with commands of their own, drops internal ones', () => {
        const tasks = new Map<string, { cmds?: unknown[]; cmd?: unknown }>([
            ['ci', { cmds: [{ task: '_start' }, { task: 'group' }, { task: 'b' }, { defer: { task: '_end' } }] }],
            ['group', { cmds: [{ task: 'a' }, 'git diff --quiet'] }],
            ['a', { cmd: './scripts-run a' }],
            ['b', { cmds: ['./scripts-run b'] }],
            ['_start', { cmd: 'date' }],
        ]);
        expect(leafTasks(tasks, 'ci')).toEqual(['group', 'a', 'b']);
    });

    it('the configured exclusions name tasks that are in the chain', () => {
        const config = loadConfig(REPO_ROOT);
        const all = leafTasks(loadTasks(REPO_ROOT), config.root_task);
        expect(all.length).toBeGreaterThan(100);
        for (const g of [...Object.keys(config.exclude), ...Object.keys(config.exit_only)]) expect(all).toContain(g);
        for (const reason of [...Object.values(config.exclude), ...Object.values(config.exit_only)]) {
            expect(reason.length).toBeGreaterThan(20);
        }
    });

    it('the configured test files exist, carry a reason, and run as gates of their own', () => {
        const files = Object.entries(loadConfig(REPO_ROOT).test_files ?? {});
        expect(files.length).toBeGreaterThan(0);
        for (const [file, reason] of files) {
            expect(fs.existsSync(path.join(REPO_ROOT, file)), file).toBe(true);
            expect(reason.length).toBeGreaterThan(20);
            expect(testGate(file)).toBe(`${TEST_GATE_PREFIX}${file}`);
        }
    });

    it('shards partition the list', () => {
        const gates = ['a', 'b', 'c', 'd', 'e'];
        const parts = [1, 2, 3].map((k) => shardOf(gates, k, 3));
        expect(parts.flat().sort()).toEqual(gates);
        expect(parts[0]).toEqual(['a', 'd']);
    });
});

describe('normalisation', () => {
    it('removes layout paths, commit ids, timestamps and durations, keeps what the gate decided', () => {
        const layout = { pkg: '/s/nested/apps/agent-config', top: '/s/nested' };
        const text =
            '\u001b[32m✅\u001b[0m read /s/nested/apps/agent-config/src/a.ts at abc1234def in 12ms\n' +
            'as-of 2026-12-01T03:11:15.413Z\n' +
            'top /s/nested/README.md\n' +
            'pid: 62005,\n';
        expect(normalise(text, layout, '/origin-checkout')).toBe('✅ read <PKG>/src/a.ts at <SHA> in <DUR>\nas-of <TS>\ntop <TOP>/README.md\npid: <PID>,');
    });
});

describe('comparison', () => {
    it('an exit code that differs is reported, and wins over output', () => {
        const f = compareRuns('g', run(0, 'x'), 'x', run(201, 'y'), 'y', false);
        expect(f).toEqual([{ gate: 'g', kind: 'exit', detail: 'root rc=0, nested rc=201' }]);
    });

    it('the same exit code with a different decision is reported', () => {
        const f = compareRuns('g', run(0), 'floor from main: 1\nok', run(0), 'no floor: the ratchet did not run\nok', false);
        expect(f.map((x) => x.kind)).toEqual(['output']);
        expect(f[0]?.detail).toContain('the ratchet did not run');
    });

    it('a scan of nothing in one layout only is named as such', () => {
        expect(scanCounts('ledger: scanned=1 planned=2').get('scanned#0')).toBe(1);
        const f = compareRuns('g', run(0), 'scanned=1', run(0), 'scanned=0', false);
        expect(f.map((x) => x.kind)).toEqual(['empty-scan', 'output']);
    });

    it('identical runs, and exit-only gates with different text, are the same', () => {
        expect(compareRuns('g', run(1), 'same', run(1), 'same', false)).toEqual([]);
        expect(compareRuns('g', run(0), 'a', run(0), 'b', true)).toEqual([]);
    });

    it('a timeout is an exit of its own', () => {
        const f = compareRuns('g', run(0), '', { code: null, timedOut: true, output: '' }, '', false);
        expect(f[0]?.detail).toBe('root rc=0, nested rc=timeout');
    });
});

describe('layouts', () => {
    it('builds the nested layout with a base, a change and a commit outside the package', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nested-layout-')));
        const src = path.join(tmp, 'src-repo');
        fs.mkdirSync(src);
        fs.writeFileSync(path.join(src, 'package.json'), '{"name":"@event4u/agent-config"}\n');
        const layout = buildLayout(src, ['package.json'], path.join(tmp, 'nested'), true, false);
        expect(layout.pkg).toBe(path.join(tmp, 'nested', NESTED_PREFIX));
        const git = (...args: string[]): string => spawnSync('git', args, { cwd: layout.pkg, encoding: 'utf-8' }).stdout.trim();
        expect(git('rev-parse', '--show-prefix')).toBe(`${NESTED_PREFIX}/`);
        expect(git('rev-parse', 'origin/main')).toBe(git('rev-parse', 'HEAD~1'));
        const changed = git('diff', '--name-only', 'origin/main...HEAD').split('\n');
        expect(changed).toContain(OUTSIDE_FILE.path);
        expect(git('diff', '--relative', '--name-only', 'origin/main...HEAD').split('\n')).not.toContain(OUTSIDE_FILE.path);
        // The host has a remote of its own, and a host's worth of files beside the package.
        expect(git('remote', 'get-url', 'origin')).toBe(OUTER_ORIGIN);
        const listing = spawnSync('git', ['ls-files'], { cwd: path.join(tmp, 'nested'), encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 });
        expect(listing.stdout.split('\n').filter((l) => l.startsWith(`${OUTER_FILLER.dir}/`))).toHaveLength(OUTER_FILLER.count);
        // The name is never a place: a fetch is refused before it reaches the network.
        expect(spawnSync('git', ['fetch', '-q', 'origin'], { cwd: layout.pkg, encoding: 'utf-8' }).stderr).toMatch(/not allowed/);
    }, 120_000);

    it('gives the root layout the package\u2019s own repository as origin, as at its real root', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nested-layout-')));
        const src = path.join(tmp, 'src-repo');
        fs.mkdirSync(src);
        fs.writeFileSync(
            path.join(src, 'package.json'),
            '{"name":"@event4u/agent-config","repository":{"type":"git","url":"git+https://github.com/acme/pkg.git"}}\n',
        );
        expect(packageOrigin(src)).toBe('https://github.com/acme/pkg.git');
        const layout = buildLayout(src, ['package.json'], path.join(tmp, 'root'), false, false);
        const r = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: layout.pkg, encoding: 'utf-8' });
        expect(r.stdout.trim()).toBe('https://github.com/acme/pkg.git');
    });
});

describe('gateEnv', () => {
    it('gives no gate a forge to ask: no token, an empty gh configuration, no prompt', () => {
        const env = gateEnv('2026-12-01T00:00:00Z', { GITHUB_TOKEN: 't', GH_TOKEN: 't', GITHUB_EVENT_NAME: 'pull_request', PATH: '/bin' }, '/tmp/gh');
        expect(env.GITHUB_TOKEN).toBeUndefined();
        expect(env.GH_TOKEN).toBeUndefined();
        expect(env.GITHUB_EVENT_NAME).toBeUndefined();
        expect(env.GH_CONFIG_DIR).toBe('/tmp/gh');
        expect(env.GH_PROMPT_DISABLED).toBe('1');
        expect(env.PATH).toBe('/bin');
    });
});

describe('outputDiffDetail', () => {
    it('keeps the nested side readable when the root line is longer than any whole-report cut', () => {
        const long = `⚠️ gate: 5 at baseline. ${'note '.repeat(400)}`;
        const detail = outputDiffDetail([`${long}A`], [`${long}B`]);
        expect(detail).toMatch(/nested: .*B/);
        expect(detail).toMatch(/root: .*A/);
    });

    it('says so when one side has no differing line at all', () => {
        expect(outputDiffDetail(['only at root'], [])).toMatch(/nested: \(no line the root lacks\)/);
    });
});
