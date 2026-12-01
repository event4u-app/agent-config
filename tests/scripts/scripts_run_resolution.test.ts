/**
 * `./scripts-run` finds tsx the way node finds a package — in `node_modules/`
 * of its own directory or of the nearest ancestor — so it works when a
 * workspace hoists dependencies above the package (road-to-agent-config-in-the-
 * platform 3.4). A stub `tsx` records which binary ran and with what.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { nodeBin } from '../../src/scripts/_lib/node_bin.js';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

let tmp: string;
afterEach(() => {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

function stubTsx(dir: string, label: string): void {
    const bin = path.join(dir, 'node_modules', '.bin');
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(bin, 'tsx'), `#!/usr/bin/env bash\necho "${label} $*"\n`, { mode: 0o755 });
}

function pkgAt(dir: string): string {
    fs.mkdirSync(path.join(dir, 'src', 'scripts'), { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, 'scripts-run'), path.join(dir, 'scripts-run'));
    fs.chmodSync(path.join(dir, 'scripts-run'), 0o755);
    fs.writeFileSync(path.join(dir, 'src', 'scripts', 'probe.ts'), '');
    return dir;
}

describe('scripts-run resolves tsx through node_modules of the package or an ancestor', () => {
    it('uses the package’s own node_modules when it has one', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scripts-run-')));
        const pkg = pkgAt(path.join(tmp, 'apps', 'agent-config'));
        stubTsx(tmp, 'hoisted');
        stubTsx(pkg, 'own');
        const r = spawnSync(path.join(pkg, 'scripts-run'), ['src/scripts/probe', '--x'], { encoding: 'utf-8' });
        expect(r.status, r.stderr).toBe(0);
        expect(r.stdout.trim()).toBe(`own ${path.join(pkg, 'src/scripts/probe.ts')} --x`);
    });

    it('uses a hoisted node_modules above the package', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scripts-run-')));
        const pkg = pkgAt(path.join(tmp, 'apps', 'agent-config'));
        stubTsx(tmp, 'hoisted');
        const r = spawnSync(path.join(pkg, 'scripts-run'), ['src/scripts/probe'], { encoding: 'utf-8' });
        expect(r.status, r.stderr).toBe(0);
        expect(r.stdout.trim()).toBe(`hoisted ${path.join(pkg, 'src/scripts/probe.ts')}`);
    });

    it('says what is missing when no node_modules has tsx', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scripts-run-')));
        const pkg = pkgAt(path.join(tmp, 'apps', 'agent-config'));
        const r = spawnSync(path.join(pkg, 'scripts-run'), ['src/scripts/probe'], { encoding: 'utf-8' });
        expect(r.status).toBe(127);
        expect(r.stderr).toMatch(/tsx not found/);
    });
});

describe('nodeBin — the same walk for gates that spawn a dependency binary', () => {
    it('prefers the package, falls back to a hoisted ancestor, and names the package path when neither has it', () => {
        tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'node-bin-')));
        const pkg = path.join(tmp, 'apps', 'agent-config');
        fs.mkdirSync(pkg, { recursive: true });
        expect(nodeBin('vitest', pkg)).toBe(path.join(pkg, 'node_modules', '.bin', 'vitest'));
        stubTsx(tmp, 'hoisted');
        expect(nodeBin('tsx', pkg)).toBe(path.join(tmp, 'node_modules', '.bin', 'tsx'));
        stubTsx(pkg, 'own');
        expect(nodeBin('tsx', pkg)).toBe(path.join(pkg, 'node_modules', '.bin', 'tsx'));
    });
});
