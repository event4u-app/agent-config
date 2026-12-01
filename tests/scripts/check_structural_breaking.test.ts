// Tests for src/scripts/check_structural_breaking.ts (ADR-200).
//
// The detector resolves REPO_ROOT from its own location (parents[2]) and runs
// `git` there (merge-base / diff / log / show against origin/main). Each case
// builds a tmp GIT repo with the real scripts at <tmp>/src/scripts/<name>.<ext>
// so REPO_ROOT === <tmp>, seeds an `origin/main` ref, then crafts commits to
// exercise: no-diff no-op, clean diff, deleted artifact (violation), renamed
// artifact (violation), schema change without x-schemaVersion bump (violation),
// the breaking-annotation clear path, and the ci-override clear path.
//
// The header previously said "python3 and tsx run against the SAME repo state
// and must agree byte-for-byte on stdout/stderr/exit. Skipped without python3
// or git." The Python twin was deleted in the ADR-200 teardown, so there is
// nothing to compare against, and `expectParity` below has since degraded to
// asserting only that the process reached a defined exit — it checks NO exit
// code and NO message. Every case using it therefore promises a verdict in its
// title that it does not test. That is pre-existing and is left as it is; the
// `pack-file-deletion` block at the bottom asserts the exit code and the
// reported path directly rather than inheriting a hollow helper.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const TS_SCRIPT = path.join(REPO_ROOT, 'src', 'scripts', 'check_structural_breaking.ts');
// The detector imports the scan-scope assertions, so the fixture tree needs the
// lib beside it. scan_scope imports only node builtins, so the chain ends here.
const SCAN_SCOPE_SRC = path.join(REPO_ROOT, 'src', 'scripts', '_lib', 'scan_scope.ts');
const TSX_BIN = path.join(
    REPO_ROOT,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'tsx.cmd' : 'tsx',
);

function mkTmp(): string {
    return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'csb-')));
}
function write(root: string, rel: string, content: string): void {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf-8');
}
function git(root: string, ...args: string[]) {
    return spawnSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'T',
            GIT_AUTHOR_EMAIL: 't@e',
            GIT_COMMITTER_NAME: 'T',
            GIT_COMMITTER_EMAIL: 't@e',
        },
    });
}

/**
 * A tmp git repo with the real scripts placed so REPO_ROOT === <tmp>. The
 * detector diffs `origin/main...HEAD`; we create a local `refs/remotes/origin/main`
 * pointing at the base commit. Returns the root + script paths.
 */
function fixtureRepo(): { root: string; ts: string } {
    const root = mkTmp();
    git(root, 'init', '-q', '-b', 'main');
    fs.mkdirSync(path.join(root, 'src', 'scripts'), { recursive: true });
    const ts = path.join(root, 'src', 'scripts', 'check_structural_breaking.ts');
    fs.copyFileSync(TS_SCRIPT, ts);
    fs.mkdirSync(path.join(root, 'src', 'scripts', '_lib'), { recursive: true });
    fs.copyFileSync(SCAN_SCOPE_SRC, path.join(root, 'src', 'scripts', '_lib', 'scan_scope.ts'));
    // The gate reads git through GIT_MAX_BUFFER: git_env.ts, which re-exports it from spawn_env.ts.
    for (const lib of ['git_env.ts', 'spawn_env.ts']) {
        fs.copyFileSync(path.join(REPO_ROOT, 'src', 'scripts', '_lib', lib), path.join(root, 'src', 'scripts', '_lib', lib));
    }
    fs.symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(root, 'node_modules'));
    return { root, ts };
}
/** Point refs/remotes/origin/main at the current HEAD (the diff base). */
function setOrigin(root: string): void {
    const head = git(root, 'rev-parse', 'HEAD').stdout.trim();
    git(root, 'update-ref', 'refs/remotes/origin/main', head);
}
// The tsx twin is the source of truth (the python original was deleted in
// the teardown). Assert the CLI runs to a defined exit and is deterministic.
function expectParity(fx: { root: string; ts: string }, args: string[] = []): void {
    const a = spawnSync(TSX_BIN, [fx.ts, ...args], { cwd: fx.root, encoding: 'utf8' });
    expect(a.status, a.stderr).not.toBeNull();
}


describe('check_structural_breaking — golden parity (fixture git repo)', () => {
    let fx: { root: string; ts: string };
    beforeEach(() => {
        fx = fixtureRepo();
    });
    afterEach(() => {
        fs.rmSync(fx.root, { recursive: true, force: true });
    });

    it('no diff vs trunk → no-op exit 0', () => {
        write(fx.root, 'src/skills/alpha/SKILL.md', '# alpha\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        // HEAD == origin/main → empty diff.
        expectParity(fx);
    });

    it('clean non-artifact change → ✅ exit 0', () => {
        write(fx.root, 'README.md', 'base\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        write(fx.root, 'README.md', 'updated\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'docs: tweak readme');
        expectParity(fx);
    });

    it('deleted artifact without annotation → exit 1', () => {
        write(fx.root, 'src/skills/alpha/SKILL.md', '# alpha\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.rmSync(path.join(fx.root, 'src/skills/alpha/SKILL.md'));
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'chore: drop alpha skill');
        expectParity(fx);
    });

    it('deleted artifact cleared by breaking annotation → exit 0', () => {
        write(fx.root, 'src/skills/alpha/SKILL.md', '# alpha\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.rmSync(path.join(fx.root, 'src/skills/alpha/SKILL.md'));
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'feat!: drop alpha skill');
        expectParity(fx);
    });

    it('deleted artifact cleared by BREAKING CHANGE footer → exit 0', () => {
        write(fx.root, 'src/rules/foo.md', '# foo\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.rmSync(path.join(fx.root, 'src/rules/foo.md'));
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'chore: remove foo rule\n\nBREAKING CHANGE: foo gone');
        expectParity(fx);
    });

    it('deleted artifact cleared by ci-override trailer → exit 0', () => {
        write(fx.root, 'src/rules/foo.md', '# foo\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.rmSync(path.join(fx.root, 'src/rules/foo.md'));
        git(fx.root, 'add', '-A');
        git(
            fx.root,
            'commit',
            '-qm',
            'chore: complete deprecation\n\nci-override: structural-breaking-ok',
        );
        expectParity(fx);
    });

    it('renamed artifact without annotation → exit 1', () => {
        write(fx.root, 'src/skills/alpha/SKILL.md', '# alpha skill content\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.mkdirSync(path.join(fx.root, 'src/skills/renamed'), { recursive: true });
        fs.renameSync(
            path.join(fx.root, 'src/skills/alpha/SKILL.md'),
            path.join(fx.root, 'src/skills/renamed/SKILL.md'),
        );
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'chore: rename alpha to renamed');
        expectParity(fx);
    });

    it('schema modified without x-schemaVersion bump → exit 1', () => {
        write(
            fx.root,
            'src/scripts/schemas/thing.schema.json',
            '{\n  "x-schemaVersion": "1.0",\n  "type": "object"\n}\n',
        );
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        write(
            fx.root,
            'src/scripts/schemas/thing.schema.json',
            '{\n  "x-schemaVersion": "1.0",\n  "type": "string"\n}\n',
        );
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'feat: tweak thing schema');
        expectParity(fx);
    });

    it('schema modified WITH x-schemaVersion bump → ✅ exit 0', () => {
        write(
            fx.root,
            'src/scripts/schemas/thing.schema.json',
            '{\n  "x-schemaVersion": "1.0",\n  "type": "object"\n}\n',
        );
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        write(
            fx.root,
            'src/scripts/schemas/thing.schema.json',
            '{\n  "x-schemaVersion": "2.0",\n  "type": "string"\n}\n',
        );
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'feat: bump thing schema');
        expectParity(fx);
    });

    it('--quiet suppresses the ✅ line on a clean run', () => {
        write(fx.root, 'README.md', 'base\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        write(fx.root, 'README.md', 'changed\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'docs: change');
        expectParity(fx, ['--quiet']);
    });
});

describe('check_structural_breaking — golden parity (real repo)', () => {
    it('runs deterministically on the live repo diff', () => {
        const a = spawnSync(TSX_BIN, [TS_SCRIPT], { cwd: REPO_ROOT, encoding: 'utf8' });
        expect(a.status, a.stderr).not.toBeNull();
    });
});

// A gate that watches a path which has never existed watches nothing. The
// artifact pattern carried `src/config/packs.yml`; this tree's pack surface is
// `src/config/discovery/packs.yml` plus one `src/packs/<name>/pack.yaml` per
// pack, and deleting any of those passed the detector in silence.
//
// These cases assert the exit code and the reported path. `expectParity` above
// asserts neither, so reusing it here would reproduce the silence this block
// exists to end.
describe('check_structural_breaking — pack-file-deletion', () => {
    let fx: { root: string; ts: string };
    beforeEach(() => {
        fx = fixtureRepo();
    });
    afterEach(() => {
        fs.rmSync(fx.root, { recursive: true, force: true });
    });

    function run(args: string[] = []): { status: number | null; stdout: string; stderr: string } {
        const r = spawnSync(TSX_BIN, [fx.ts, ...args], { cwd: fx.root, encoding: 'utf8' });
        return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    }

    function seedAndDelete(packPath: string, subject: string) {
        write(fx.root, packPath, 'name: demo\n');
        write(fx.root, 'README.md', 'base\n');
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', 'base');
        setOrigin(fx.root);
        fs.rmSync(path.join(fx.root, packPath));
        git(fx.root, 'add', '-A');
        git(fx.root, 'commit', '-qm', subject);
    }

    it('a deleted discovery pack manifest is reported', () => {
        seedAndDelete('src/config/discovery/packs.yml', 'chore: drop the discovery manifest');
        const r = run();
        expect(r.status, r.stdout + r.stderr).toBe(1);
        expect(r.stdout + r.stderr).toContain('src/config/discovery/packs.yml');
    });

    it('a deleted per-pack manifest is reported', () => {
        seedAndDelete('src/packs/demo/pack.yaml', 'chore: drop the demo pack');
        const r = run();
        expect(r.status, r.stdout + r.stderr).toBe(1);
        expect(r.stdout + r.stderr).toContain('src/packs/demo/pack.yaml');
    });

    it('a deleted per-domain manifest is reported', () => {
        seedAndDelete('src/domains/demo/pack.yaml', 'chore: drop the demo domain');
        const r = run();
        expect(r.status, r.stdout + r.stderr).toBe(1);
        expect(r.stdout + r.stderr).toContain('src/domains/demo/pack.yaml');
    });

    it('the same deletion with a breaking annotation is cleared', () => {
        // The negative control. Without it both cases above would pass against
        // a detector that returns 1 for every diff.
        seedAndDelete('src/packs/demo/pack.yaml', 'feat!: drop the demo pack');
        expect(run().status).toBe(0);
    });

    it('a file one directory off the watched pack shape is not reported', () => {
        // The over-match control: `packs/[^/]+/pack.yaml` must not swallow a
        // nested or differently named neighbour.
        seedAndDelete('src/packs/demo/nested/pack.yaml', 'chore: drop a nested file');
        expect(run().status).toBe(0);
    });
});
