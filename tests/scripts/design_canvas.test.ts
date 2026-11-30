// road-to-a-design-canvas-that-round-trips 2.1–2.4 — `design_canvas status|provenance|lease`.
import { execFileSync, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
    acquireLease,
    canvasStatus,
    parseProvenance,
    POINTER_RELATIVE,
    provenanceBlock,
    renderProvenance,
    readLease,
    releaseLease,
} from '../../src/scripts/design_canvas.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const CLI = path.join(REPO_ROOT, 'src', 'scripts', 'design_canvas.ts');
const TSX = path.join(REPO_ROOT, 'node_modules', '.bin', 'tsx');

const POINTER = {
    canvas_url: 'https://claude.ai/artifact/example',
    account_hint: 'test account',
    canonical_branch: 'main',
    design_branch_pattern: 'feat/design-*',
    entry_file: 'project/Main.dc.html',
    build_command: 'true',
};

interface Fixture {
    work: string;
    git: (...args: string[]) => string;
    commit: (file: string, body: string) => string;
}

function fixture(withPointer = true): Fixture {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'design-canvas-'));
    const origin = path.join(base, 'origin.git');
    const work = path.join(base, 'work');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
    execFileSync('git', ['clone', '-q', origin, work], { stdio: 'ignore' });
    const git = (...args: string[]): string => execFileSync('git', args, { cwd: work, encoding: 'utf-8' }).trim();
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('checkout', '-q', '-b', 'main');
    const commit = (file: string, body: string): string => {
        fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
        fs.writeFileSync(path.join(work, file), body);
        git('add', '-A');
        git('commit', '-q', '-m', `edit ${file}`);
        return git('rev-parse', 'HEAD');
    };
    if (withPointer) commit(POINTER_RELATIVE, JSON.stringify(POINTER));
    else commit('README.md', 'x');
    git('push', '-q', '-u', 'origin', 'main');
    return { work, git, commit };
}

/** A design branch pushed to origin, the way the online design session leaves its work. */
function pushDesignBranch(f: Fixture, name: string): string {
    f.git('checkout', '-q', '-b', name);
    const sha = f.commit(`design/${name.replace(/\W/g, '_')}.txt`, name);
    f.git('push', '-q', 'origin', name);
    f.git('checkout', '-q', 'main');
    f.git('branch', '-q', '-D', name);
    f.git('fetch', '-q', 'origin');
    return sha;
}

describe('design_canvas status', () => {
    it('blocks when the pointer file is missing, and names it', () => {
        const f = fixture(false);
        const s = canvasStatus(f.work);
        expect(s.blocking).toBe(true);
        expect(s.reasons.join('\n')).toContain(POINTER_RELATIVE);
    });

    it('is clean when every design branch is merged into HEAD', () => {
        const f = fixture();
        pushDesignBranch(f, 'feat/design-a');
        f.git('merge', '-q', '--no-edit', 'origin/feat/design-a');
        f.git('push', '-q');
        const s = canvasStatus(f.work);
        expect(s.reasons).toEqual([]);
        expect(s.blocking).toBe(false);
        expect(s.design_branches.map((b) => [b.name, b.unmerged])).toEqual([['feat/design-a', 0]]);
    });

    it('blocks on a remote design branch HEAD does not contain — the PR #207 case', () => {
        const f = fixture();
        pushDesignBranch(f, 'feat/design-a');
        pushDesignBranch(f, 'feat/design-b');
        f.git('merge', '-q', '--no-edit', 'origin/feat/design-a');
        const s = canvasStatus(f.work);
        expect(s.blocking).toBe(true);
        const b = s.design_branches.find((x) => x.name === 'feat/design-b');
        expect(b?.unmerged).toBe(1);
        expect(s.reasons.join('\n')).toContain('feat/design-b');
    });

    it('ignores branches outside the pattern', () => {
        const f = fixture();
        pushDesignBranch(f, 'feat/other');
        expect(canvasStatus(f.work).design_branches).toEqual([]);
    });

    it('blocks when the canvas provenance names a commit HEAD does not contain — the clobber case', () => {
        const f = fixture();
        f.git('checkout', '-q', '-b', 'scratch');
        const foreign = f.commit('foreign.txt', 'built elsewhere');
        f.git('checkout', '-q', 'main');
        const page = `<html>${renderProvenance({ canonical_branch: 'main', canonical_sha: foreign, head_sha: foreign, design_branches: {}, writer: 'other', built_at: 'x' })}</html>`;
        const file = path.join(f.work, '..', 'canvas-entry.html');
        fs.writeFileSync(file, page);
        const s = canvasStatus(f.work, { canvasEntryFile: file });
        expect(s.blocking).toBe(true);
        expect(s.reasons.join('\n')).toContain(foreign.slice(0, 12));
    });

    it('blocks on an unknown provenance sha instead of guessing', () => {
        const f = fixture();
        const file = path.join(f.work, '..', 'canvas-entry.html');
        fs.writeFileSync(file, renderProvenance({ canonical_branch: 'main', canonical_sha: 'f'.repeat(40), head_sha: 'f'.repeat(40), design_branches: {}, writer: 'x', built_at: 'x' }));
        const s = canvasStatus(f.work, { canvasEntryFile: file });
        expect(s.blocking).toBe(true);
    });

    it('reports a canvas entry with no provenance block as unknown, without blocking on it alone', () => {
        const f = fixture();
        const file = path.join(f.work, '..', 'canvas-entry.html');
        fs.writeFileSync(file, '<html>no block</html>');
        const s = canvasStatus(f.work, { canvasEntryFile: file });
        expect(s.provenance).toBe('absent');
        expect(s.blocking).toBe(false);
    });
});

describe('design_canvas provenance', () => {
    it('refuses a dirty tree', () => {
        const f = fixture();
        fs.writeFileSync(path.join(f.work, 'wip.txt'), 'uncommitted');
        expect(() => provenanceBlock(f.work, 'me')).toThrow(/uncommitted/);
    });

    it('refuses a HEAD no remote branch contains', () => {
        const f = fixture();
        f.commit('local.txt', 'not pushed');
        expect(() => provenanceBlock(f.work, 'me')).toThrow(/pushed/);
    });

    it('records canonical, HEAD and every merged design branch, and round-trips through parse', () => {
        const f = fixture();
        const a = pushDesignBranch(f, 'feat/design-a');
        f.git('merge', '-q', '--no-edit', 'origin/feat/design-a');
        f.git('push', '-q');
        const head = f.git('rev-parse', 'HEAD');
        const block = provenanceBlock(f.work, 'session-1');
        const parsed = parseProvenance(`<html>\n${block}\n</html>`);
        expect(parsed?.head_sha).toBe(head);
        expect(parsed?.design_branches).toEqual({ 'feat/design-a': a });
        expect(parsed?.writer).toBe('session-1');
        // The block it writes is the block status accepts.
        const file = path.join(f.work, '..', 'entry.html');
        fs.writeFileSync(file, block);
        expect(canvasStatus(f.work, { canvasEntryFile: file }).blocking).toBe(false);
    });
});

describe('design_canvas lease', () => {
    const T0 = Date.parse('2026-11-30T10:00:00Z');
    const MIN = 60_000;

    it('serialises writers: a second session is refused while the lease is live', () => {
        const f = fixture();
        expect(acquireLease(f.work, 'A', 30, T0).ok).toBe(true);
        const b = acquireLease(f.work, 'B', 30, T0 + 5 * MIN);
        expect(b.ok).toBe(false);
        expect(b.message).toContain('A');
    });

    it('lets the holder renew and another session take over after expiry', () => {
        const f = fixture();
        acquireLease(f.work, 'A', 30, T0);
        expect(acquireLease(f.work, 'A', 30, T0 + MIN).ok).toBe(true);
        expect(acquireLease(f.work, 'B', 30, T0 + 40 * MIN).ok).toBe(true);
        expect(readLease(f.work)?.session).toBe('B');
    });

    it('only the holder releases', () => {
        const f = fixture();
        acquireLease(f.work, 'A', 30, T0);
        expect(releaseLease(f.work, 'B').ok).toBe(false);
        expect(releaseLease(f.work, 'A').ok).toBe(true);
        expect(readLease(f.work)).toBeNull();
    });

    it('lives outside the working tree, so it is never committed', () => {
        const f = fixture();
        acquireLease(f.work, 'A', 30, T0);
        expect(f.git('status', '--porcelain')).toBe('');
    });
});

describe('design_canvas CLI', () => {
    const run = (cwd: string, ...args: string[]) => spawnSync(TSX, [CLI, ...args, '--scope-root', cwd], { encoding: 'utf-8' });

    it('exits 1 with the reason on a blocking status, 0 on a clean one, 2 on a bad verb', () => {
        const f = fixture();
        pushDesignBranch(f, 'feat/design-a');
        const red = run(f.work, 'status');
        expect(red.status).toBe(1);
        expect(red.stdout).toContain('feat/design-a');
        f.git('merge', '-q', '--no-edit', 'origin/feat/design-a');
        f.git('push', '-q');
        expect(run(f.work, 'status').status).toBe(0);
        expect(run(f.work, 'nonsense').status).toBe(2);
    });

    it('prints a provenance block on a clean pushed tree', () => {
        const f = fixture();
        const r = run(f.work, 'provenance', '--writer', 'cli');
        expect(r.status).toBe(0);
        expect(parseProvenance(r.stdout)?.writer).toBe('cli');
    });
});
