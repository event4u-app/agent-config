#!/usr/bin/env tsx
/**
 * `check_nested_layout` — the package behaves the same from a subfolder.
 *
 * WHY THIS EXISTS (road-to-agent-config-in-the-platform, Phase 3.1, D1): this
 * package is going to live at `apps/agent-config/` of a larger repository. A
 * probe that copied the tracked tree there found that typecheck, tests and the
 * packed file list are identical, but that gates silently assume the package
 * root IS the git toplevel — `git diff --name-only` without `--relative`, `git
 * show <ref>:<path>` with package-relative paths, `--show-toplevel` read as
 * "this package". The failure shape is the dangerous one: three gates abort,
 * but others keep passing while their ratchet does not run or while they scan
 * nothing.
 *
 * So this gate builds BOTH layouts from the same tracked tree, each a fresh
 * git repository with the same two commits (a base and a change commit, the
 * base also published as `origin/main` so diff-based gates have something to
 * diff), runs one gate list in each, and fails on:
 *
 *   - a different exit code (an abort in one layout only is the loud case);
 *   - a different normalised output with the same exit code (a ratchet that did
 *     not run, a warning that went missing);
 *   - a scan count that is zero in one layout and not in the other.
 *
 * The nested repository also carries a commit outside the package, so a gate
 * that reads the whole repository's diff instead of the package's is visible;
 * an `origin` of its own, so a gate that takes "the repository's" name for the
 * package's is visible; and a host's worth of files beside the package, so a
 * whole-repository read with Node's default 1 MiB buffer is visible. The root
 * repository's `origin` is the package's own repository, as at its real root.
 * Neither remote is reachable: `protocol.allow=never` refuses every fetch.
 *
 * The gate list is the leaf tasks of `task ci` minus the exclusions in
 * `src/config/nested-layout-gates.json`, each with its reason, plus the test
 * files listed there, each run by vitest in both layouts.
 *
 * Usage:
 *   ./scripts-run src/scripts/check_nested_layout [--gates a,b] [--shard k/n]
 *       [--hoist] [--keep] [--list] [--calibrate] [--timeout <s>] [--jobs <n>]
 *
 *   --shard k/n  run every n-th gate of the list, starting at the k-th — CI
 *                splits the list over n runners
 *
 *   --hoist      put node_modules at the outer repository's root, not in the
 *                package (the shape a workspace with hoisting produces)
 *   --calibrate  run the ROOT layout twice instead of root + nested, to find
 *                gates whose output is not reproducible run to run
 *
 * Exit codes: 0 both layouts agree · 1 a gate differs · 2 usage / environment.
 */
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { parse as parseYaml } from 'yaml';

import { asOf } from './_lib/as_of.js';
import { gitEnv } from './_lib/git_env.js';
import { resolveRepoRoot } from './_lib/repo_root.js';
import { assertScanned, DeadScopeError } from './_lib/scan_scope.js';

/** Where the package sits inside the outer repository. */
export const NESTED_PREFIX = 'apps/agent-config';

/** Files the change commit adds inside the package (both layouts). */
export const PROBE_FILES: Readonly<Record<string, string>> = {
    'src/shared/nested_layout_probe.ts': 'export const nestedLayoutProbe = 1;\n',
    'tests/shared/nested_layout_probe.test.ts':
        "import { describe, expect, it } from 'vitest';\n\n" +
        "import { nestedLayoutProbe } from '../../src/shared/nested_layout_probe.js';\n\n" +
        "describe('nestedLayoutProbe', () => {\n    it('is one', () => {\n        expect(nestedLayoutProbe).toBe(1);\n    });\n});\n",
};

/** A file the change commit adds OUTSIDE the package (nested layout only). */
export const OUTSIDE_FILE = { path: 'apps/other/src/outside.ts', body: 'export const outside = 1;\n' };

/**
 * `origin` of the outer repository. A real host repository has one, and a gate
 * that reads the identity of "the repository" from it reports the host's name
 * where it meant the package's — the scratch repository without a remote hid
 * exactly that (check-portability, 881 findings in the real import).
 */
export const OUTER_ORIGIN = 'git@github.com:example/parent-platform.git';

/**
 * Files the outer repository carries besides the package, so a whole-repository
 * listing, diff or archive is the size a real host produces: a child `git` read
 * with the default 1 MiB `maxBuffer` dies with ENOBUFS there, and the scratch
 * repository with one extra file never showed it.
 */
export const OUTER_FILLER = { dir: 'apps/filler/src', count: 20_000 };

/** `origin` of the root layout: the package's own repository, as at its real root. */
export function packageOrigin(repoRoot: string): string | null {
    try {
        const repo = (JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as { repository?: unknown }).repository;
        const url = typeof repo === 'string' ? repo : typeof (repo as { url?: unknown } | undefined)?.url === 'string' ? (repo as { url: string }).url : '';
        return url === '' ? null : url.replace(/^git\+/, '');
    } catch {
        return null;
    }
}

export interface GateConfig {
    root_task: string;
    exclude: Record<string, string>;
    exit_only: Record<string, string>;
    /** Test files run in both layouts as gates of their own (`test:<file>`), compared by exit code. */
    test_files?: Record<string, string>;
}

/** Prefix of a gate that is one vitest file, not a task. */
export const TEST_GATE_PREFIX = 'test:';

/** The gate name of a test file. */
export function testGate(file: string): string {
    return `${TEST_GATE_PREFIX}${file}`;
}

export interface GateRun {
    code: number | null;
    timedOut: boolean;
    output: string;
}

export interface Finding {
    gate: string;
    kind: 'exit' | 'output' | 'empty-scan';
    detail: string;
}

// ---------------------------------------------------------------------------
// Gate list
// ---------------------------------------------------------------------------

type TaskDef = { cmds?: unknown[]; cmd?: unknown; deps?: unknown[] };

/** All tasks of Taskfile.yml and its includes, flattened by name. */
export function loadTasks(repoRoot: string): Map<string, TaskDef> {
    const tasks = new Map<string, TaskDef>();
    const read = (file: string): void => {
        const doc = parseYaml(fs.readFileSync(file, 'utf8')) as {
            includes?: Record<string, string | { taskfile: string }>;
            tasks?: Record<string, TaskDef>;
        };
        for (const [name, def] of Object.entries(doc.tasks ?? {})) tasks.set(name, def ?? {});
        for (const inc of Object.values(doc.includes ?? {})) {
            const rel = typeof inc === 'string' ? inc : inc.taskfile;
            read(path.resolve(path.dirname(file), rel));
        }
    };
    read(path.join(repoRoot, 'Taskfile.yml'));
    return tasks;
}

function taskRefs(def: TaskDef): string[] {
    const out: string[] = [];
    for (const c of [...(def.cmds ?? []), ...(def.deps ?? [])]) {
        if (c !== null && typeof c === 'object' && typeof (c as { task?: unknown }).task === 'string') {
            out.push((c as { task: string }).task);
        } else if (typeof c === 'string' && /^\w[\w:-]*$/.test(c) && (def.deps ?? []).includes(c)) {
            out.push(c);
        }
    }
    return out;
}

/**
 * The gate tasks reachable from `rootTask`, in first-seen order: every task
 * with a command of its own. An aggregate that only calls other tasks is
 * expanded, not run; one that also runs its own commands (`consistency` diffs
 * the tree after regenerating it) is run as well, at the cost of re-running
 * what it calls.
 */
export function leafTasks(tasks: Map<string, TaskDef>, rootTask: string): string[] {
    const seen = new Set<string>();
    const leaves: string[] = [];
    const walk = (name: string): void => {
        if (seen.has(name)) return;
        seen.add(name);
        const def = tasks.get(name);
        if (def === undefined) return;
        const refs = taskRefs(def);
        const own = [...(def.cmds ?? []), ...(def.cmd === undefined ? [] : [def.cmd])].some(
            (c) => !(c !== null && typeof c === 'object' && 'task' in (c as object)) && !(typeof c === 'object' && c !== null && 'defer' in (c as object)),
        );
        if (own || refs.length === 0) leaves.push(name);
        for (const r of refs) walk(r);
    };
    walk(rootTask);
    return leaves.filter((n) => !n.startsWith('_'));
}

export function loadConfig(repoRoot: string): GateConfig {
    return JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/config/nested-layout-gates.json'), 'utf8')) as GateConfig;
}

// ---------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------

function git(cwd: string, args: string[]): string {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv(), maxBuffer: 256 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${r.stderr}`);
    return r.stdout;
}

/** Tracked files that exist in the working tree, so local edits are tested too. */
export function trackedFiles(repoRoot: string): string[] {
    return git(repoRoot, ['ls-files', '-z'])
        .split('\0')
        .filter((p) => p !== '' && !Object.hasOwn(PROBE_FILES, p))
        .filter((p) => {
            try {
                fs.lstatSync(path.join(repoRoot, p));
                return true;
            } catch {
                return false;
            }
        });
}

function copyTree(repoRoot: string, files: string[], dest: string): void {
    for (const rel of files) {
        const from = path.join(repoRoot, rel);
        const to = path.join(dest, rel);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        const st = fs.lstatSync(from);
        if (st.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(from), to);
        else if (st.isFile()) {
            fs.copyFileSync(from, to);
            // The source's mtime, not the copy's: gates that compare a projection's
            // age with its source's would otherwise read the order of this loop.
            fs.utimesSync(to, st.atime, st.mtime);
        }
    }
}

function writeFile(file: string, body: string): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
}

export interface Layout {
    name: 'root' | 'nested';
    top: string;
    pkg: string;
}

/**
 * Build one layout: a fresh repository, base commit = the tracked tree,
 * change commit = {@link PROBE_FILES} (plus {@link OUTSIDE_FILE} when nested),
 * `origin/main` = the base commit, HEAD on a feature branch.
 */
export function buildLayout(
    repoRoot: string,
    files: string[],
    top: string,
    nested: boolean,
    hoist: boolean,
): Layout {
    const pkg = nested ? path.join(top, NESTED_PREFIX) : top;
    fs.mkdirSync(pkg, { recursive: true });
    copyTree(repoRoot, files, pkg);
    if (nested) {
        writeFile(path.join(top, 'package.json'), '{ "name": "nested-layout-host", "private": true }\n');
        writeFile(path.join(top, 'README.md'), '# host repository of the nested-layout check\n');
        const filler = path.join(top, OUTER_FILLER.dir);
        fs.mkdirSync(filler, { recursive: true });
        for (let i = 0; i < OUTER_FILLER.count; i++) {
            fs.writeFileSync(path.join(filler, `host_module_${String(i).padStart(5, '0')}.ts`), `export const m${i} = ${i};\n`);
        }
    }
    const modules = path.join(repoRoot, 'node_modules');
    if (fs.existsSync(modules)) fs.symlinkSync(modules, path.join(hoist && nested ? top : pkg, 'node_modules'));

    git(top, ['init', '-q', '-b', 'main']);
    for (const [k, v] of [
        ['user.name', 'nested-layout'],
        ['user.email', 'nested-layout@example.invalid'],
        ['commit.gpgsign', 'false'],
        ['tag.gpgsign', 'false'],
        ['core.hooksPath', '/dev/null'],
        // No detached auto-gc after the 20,000-file commit: it keeps writing into
        // .git while the scratch tree is being removed (ENOTEMPTY on macOS).
        ['gc.auto', '0'],
        ['maintenance.auto', 'false'],
        // The remote below is a name, never a place: no gate may reach the network.
        ['protocol.allow', 'never'],
        ['protocol.file.allow', 'always'],
    ] as const) {
        git(top, ['config', k, v]);
    }
    const origin = nested ? OUTER_ORIGIN : packageOrigin(repoRoot);
    if (origin !== null) git(top, ['remote', 'add', 'origin', origin]);
    git(top, ['add', '-A']);
    git(top, ['commit', '-q', '--no-verify', '-m', 'chore: base']);
    const base = git(top, ['rev-parse', 'HEAD']).trim();
    git(top, ['update-ref', 'refs/remotes/origin/main', base]);
    git(top, ['checkout', '-q', '-b', 'feat/nested-layout-probe']);
    for (const [rel, body] of Object.entries(PROBE_FILES)) writeFile(path.join(pkg, rel), body);
    if (nested) writeFile(path.join(top, OUTSIDE_FILE.path), OUTSIDE_FILE.body);
    git(top, ['add', '-A']);
    git(top, ['commit', '-q', '--no-verify', '-m', 'feat: nested-layout probe change']);
    return { name: nested ? 'nested' : 'root', top, pkg };
}

// ---------------------------------------------------------------------------
// Running and comparing
// ---------------------------------------------------------------------------

/**
 * The environment every gate runs in: pinned clock, no inherited git or CI
 * event, and no forge. The two `origin`s name different repositories — one of
 * them real — so a gate that asks GitHub about "this repository" would get two
 * different answers for a reason that is not the layout. With no token and an
 * empty gh configuration both layouts get the same "gh could not answer".
 */
export function gateEnv(asOf: string, base: NodeJS.ProcessEnv = process.env, ghConfigDir?: string): NodeJS.ProcessEnv {
    const env = gitEnv(base);
    for (const k of Object.keys(env)) if (k.startsWith('GITHUB_')) delete env[k];
    for (const k of ['GH_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN']) delete env[k];
    if (ghConfigDir !== undefined) env.GH_CONFIG_DIR = ghConfigDir;
    env.GH_PROMPT_DISABLED = '1';
    env.AC_AS_OF = asOf;
    env.LINT_BASE = 'origin/main';
    env.NO_COLOR = '1';
    env.FORCE_COLOR = '0';
    return env;
}

export function runGate(layout: Layout, gate: string, env: NodeJS.ProcessEnv, timeoutS: number): Promise<GateRun> {
    return new Promise((resolve) => {
        // A test-file gate runs vitest through npx, which finds the binary in a hoisted node_modules too.
        const [cmd, args]: [string, string[]] = gate.startsWith(TEST_GATE_PREFIX)
            ? ['npx', ['--no-install', 'vitest', 'run', gate.slice(TEST_GATE_PREFIX.length)]]
            : ['task', [gate]];
        const child = spawn(cmd, args, { cwd: layout.pkg, env, stdio: ['ignore', 'pipe', 'pipe'] });
        // Each stream on its own: interleaved as they arrive, a chunk of one could
        // land inside a line of the other, and where it landed was the race, not
        // the gate (check-source-size-budget, one long stderr line split in CI).
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d: Buffer) => (stdout += d.toString('utf8')));
        child.stderr.on('data', (d: Buffer) => (stderr += d.toString('utf8')));
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            child.kill('SIGKILL');
        }, timeoutS * 1000);
        child.on('close', (code) => {
            clearTimeout(timer);
            resolve({ code, timedOut, output: stderr === '' ? stdout : `${stdout}\n${stderr}` });
        });
        child.on('error', (err) => {
            clearTimeout(timer);
            resolve({ code: null, timedOut: false, output: String(err) });
        });
    });
}

function escapeRe(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Both spellings of a path on hosts whose temp dir is a symlink (/tmp vs /private/tmp). */
function spellings(p: string): string[] {
    const out = new Set([p]);
    try {
        out.add(fs.realpathSync(p));
    } catch {
        /* not there */
    }
    return [...out].sort((a, b) => b.length - a.length);
}

/**
 * Remove what legitimately differs between two runs of the same gate: the
 * layout's own paths, temp paths, commit ids, durations, timestamps, colour.
 * What remains is what the gate decided.
 */
/**
 * Both sides of an output difference, each line cut on its own. A single
 * whole-string cut let one long root line (a baseline note runs past 1,000
 * chars) push every `nested:` line out of the report, so the side that
 * differed was the side nobody could read. A line pair that differs late is
 * shown from just before its first differing character.
 */
export function outputDiffDetail(onlyA: readonly string[], onlyB: readonly string[], width = 300): string {
    let from = 0;
    if (onlyA.length === 1 && onlyB.length === 1) {
        const [a, b] = [onlyA[0]!, onlyB[0]!];
        let i = 0;
        while (i < a.length && i < b.length && a[i] === b[i]) i++;
        from = Math.max(0, i - 60);
    }
    const cut = (l: string): string => (from > 0 ? '…' : '') + l.slice(from, from + width) + (l.length > from + width ? '…' : '');
    const lines = [...onlyA.map((l) => `root:   ${cut(l)}`), ...onlyB.map((l) => `nested: ${cut(l)}`)];
    if (onlyB.length === 0) lines.push('nested: (no line the root lacks)');
    if (onlyA.length === 0) lines.push('root:   (no line the nested run lacks)');
    return lines.join('\n      ');
}

export function normalise(text: string, layout: Pick<Layout, 'pkg' | 'top'>, repoRoot: string): string {
    let t = text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
    for (const p of spellings(layout.pkg)) t = t.replace(new RegExp(escapeRe(p), 'g'), '<PKG>');
    if (layout.top !== layout.pkg) for (const p of spellings(layout.top)) t = t.replace(new RegExp(escapeRe(p), 'g'), '<TOP>');
    for (const p of spellings(repoRoot)) t = t.replace(new RegExp(escapeRe(p), 'g'), '<SRC>');
    t = t.replace(/(?:\/private)?\/(?:tmp|var\/folders)\/[^\s'"`),:]+/g, '<TMP>');
    t = t.replace(/\b[0-9a-f]{7,40}\b/g, '<SHA>');
    t = t.replace(/\bpid([:=]\s*)\d+/gi, 'pid$1<PID>');
    t = t.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g, '<TS>');
    t = t.replace(/\b\d+(?:\.\d+)?\s?(?:ms|s|sec|seconds|m)\b/g, '<DUR>');
    t = t.replace(/\b\d+m\s?<DUR>/g, '<DUR>');
    return t
        .split('\n')
        .map((l) => l.replace(/[ \t]+/g, ' ').trim())
        .filter((l) => l !== '' && !/task: \[[^\]]+\] /.test(l))
        .join('\n');
}

const SCAN_RE = /\b(scanned|checked|planned|files?|targets?|tickets?)\s*[=:]\s*(\d+)/gi;

/** `word=N` / `word: N` scan counts, keyed by word and position. */
export function scanCounts(text: string): Map<string, number> {
    const out = new Map<string, number>();
    let i = 0;
    for (const m of text.matchAll(SCAN_RE)) out.set(`${(m[1] ?? '').toLowerCase()}#${i++}`, Number(m[2]));
    return out;
}

export function compareRuns(gate: string, a: GateRun, aNorm: string, b: GateRun, bNorm: string, exitOnly: boolean): Finding[] {
    const findings: Finding[] = [];
    const codeOf = (r: GateRun): string => (r.timedOut ? 'timeout' : String(r.code));
    if (codeOf(a) !== codeOf(b)) {
        findings.push({ gate, kind: 'exit', detail: `root rc=${codeOf(a)}, nested rc=${codeOf(b)}` });
        return findings;
    }
    if (exitOnly) return findings;
    const ca = scanCounts(aNorm);
    const cb = scanCounts(bNorm);
    for (const [k, va] of ca) {
        const vb = cb.get(k);
        if (vb !== undefined && (va === 0) !== (vb === 0)) {
            findings.push({ gate, kind: 'empty-scan', detail: `${k.split('#')[0]}: root ${va}, nested ${vb}` });
        }
    }
    // Line order is not a decision: a gate that lists its slowest children by
    // measured time orders them differently on every run.
    const sorted = (t: string): string => t.split('\n').sort().join('\n');
    if (sorted(aNorm) !== sorted(bNorm)) {
        const al = aNorm.split('\n');
        const bl = bNorm.split('\n');
        const onlyA = al.filter((l) => !bl.includes(l)).slice(0, 3);
        const onlyB = bl.filter((l) => !al.includes(l)).slice(0, 3);
        findings.push({
            gate,
            kind: 'output',
            detail: outputDiffDetail(onlyA, onlyB),
        });
    }
    return findings;
}

/** Every n-th gate starting at k (1-based), so each shard gets a mix of slow and fast gates. */
export function shardOf(gates: readonly string[], k: number, n: number): string[] {
    return gates.filter((_, i) => i % n === k - 1);
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>): Promise<void> {
    let i = 0;
    await Promise.all(
        Array.from({ length: Math.max(1, n) }, async () => {
            while (i < items.length) await fn(items[i++] as T);
        }),
    );
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

interface Args {
    gates: string[] | null;
    shard: [number, number] | null;
    hoist: boolean;
    keep: boolean;
    list: boolean;
    calibrate: boolean;
    timeout: number;
    jobs: number;
}

export function parseArgs(argv: string[]): Args {
    const a: Args = { gates: null, shard: null, hoist: false, keep: false, list: false, calibrate: false, timeout: 300, jobs: 1 };
    for (let i = 0; i < argv.length; i++) {
        const v = argv[i];
        if (v === '--gates') a.gates = (argv[++i] ?? '').split(',').filter(Boolean);
        else if (v === '--shard') {
            const m = /^(\d+)\/(\d+)$/.exec(argv[++i] ?? '');
            if (m === null || Number(m[1]) < 1 || Number(m[1]) > Number(m[2])) throw new Error('--shard takes <k>/<n> with 1 <= k <= n');
            a.shard = [Number(m[1]), Number(m[2])];
        } else if (v === '--hoist') a.hoist = true;
        else if (v === '--keep') a.keep = true;
        else if (v === '--list') a.list = true;
        else if (v === '--calibrate') a.calibrate = true;
        else if (v === '--timeout') a.timeout = Number(argv[++i]);
        else if (v === '--jobs') a.jobs = Number(argv[++i]);
        else throw new Error(`unknown argument: ${v}`);
    }
    return a;
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
    let args: Args;
    try {
        args = parseArgs(argv);
    } catch (e) {
        process.stderr.write(`check_nested_layout: ${(e as Error).message}\n`);
        return 2;
    }
    const repoRoot = resolveRepoRoot(path.dirname(fileURLToPath(import.meta.url)));
    const config = loadConfig(repoRoot);
    const all = leafTasks(loadTasks(repoRoot), config.root_task);
    for (const g of Object.keys(config.exclude)) {
        if (!all.includes(g)) {
            process.stderr.write(`check_nested_layout: excluded gate '${g}' is not in '${config.root_task}' — stale config\n`);
            return 2;
        }
    }
    const testFiles = Object.keys(config.test_files ?? {});
    for (const f of testFiles) {
        if (!fs.existsSync(path.join(repoRoot, f))) {
            process.stderr.write(`check_nested_layout: test file '${f}' does not exist — stale config\n`);
            return 2;
        }
    }
    const listed = args.gates ?? [...all.filter((g) => !Object.hasOwn(config.exclude, g)), ...testFiles.map(testGate)];
    const gates = args.shard === null ? listed : shardOf(listed, args.shard[0], args.shard[1]);
    try {
        assertScanned({ gate: 'check_nested_layout', scanned: gates.length, units: 'gate(s)', roots: [`task ${config.root_task}`] });
    } catch (e) {
        if (!(e instanceof DeadScopeError)) throw e;
        process.stderr.write(`${e.message}\n`);
        return 2;
    }
    if (args.list) {
        process.stdout.write(gates.join('\n') + '\n');
        return 0;
    }

    // Real path: vitest resolves a file filter against its real root, so /var/… (a symlink on macOS) would match no file.
    const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ac-nested-layout-')));
    const files = trackedFiles(repoRoot);
    const left = buildLayout(repoRoot, files, path.join(scratch, 'root'), false, false);
    const right = args.calibrate
        ? buildLayout(repoRoot, files, path.join(scratch, 'root2'), false, false)
        : buildLayout(repoRoot, files, path.join(scratch, 'nested'), true, args.hoist);
    // Both layouts read one pinned clock, so a dated verdict cannot differ between them.
    const ghConfig = path.join(scratch, 'gh-config');
    fs.mkdirSync(ghConfig);
    const env = gateEnv(asOf().toISOString(), process.env, ghConfig);
    process.stdout.write(
        `check_nested_layout: ${gates.length} gate(s), ${files.length} tracked file(s), ` +
            `${args.calibrate ? 'calibrate (root twice)' : `nested at ${NESTED_PREFIX}${args.hoist ? ', node_modules hoisted' : ''}`}\n`,
    );

    const findings: Finding[] = [];
    const timings: Array<[string, number]> = [];
    let done = 0;
    await pool(gates, args.jobs, async (gate) => {
        const started = Date.now(); // wall-clock-required: reports how long each gate pair ran, not a verdict
        const [a, b] = await Promise.all([runGate(left, gate, env, args.timeout), runGate(right, gate, env, args.timeout)]);
        timings.push([gate, Date.now() - started]); // wall-clock-required: the same elapsed-time report
        const f = compareRuns(
            gate,
            a,
            normalise(a.output, left, repoRoot),
            b,
            normalise(b.output, right, repoRoot),
            Object.hasOwn(config.exit_only, gate) || gate.startsWith(TEST_GATE_PREFIX),
        );
        findings.push(...f);
        done++;
        if (f.length > 0 || process.env.AGENT_SCRIPT_VERBOSITY === 'verbose') {
            process.stdout.write(`[${done}/${gates.length}] ${gate}: ${f.length === 0 ? 'same' : f.map((x) => x.kind).join(', ')}\n`);
        }
    });

    if (args.keep) process.stdout.write(`kept: ${scratch}\n`);
    else {
        try {
            fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
        } catch (e) {
            process.stderr.write(`check_nested_layout: could not remove ${scratch}: ${(e as Error).message}\n`);
        }
    }

    timings.sort((x, y) => y[1] - x[1]);
    process.stdout.write(
        `slowest: ${timings
            .slice(0, 8)
            .map(([g, ms]) => `${g} ${(ms / 1000).toFixed(0)}s`)
            .join(', ')}\n`,
    );
    const byGate = new Map<string, Finding[]>();
    for (const f of findings) byGate.set(f.gate, [...(byGate.get(f.gate) ?? []), f]);
    if (byGate.size === 0) {
        process.stdout.write(`✅ ${gates.length} gate(s) behave the same at the root and nested at ${NESTED_PREFIX}\n`);
        return 0;
    }
    process.stdout.write(`\n❌ ${byGate.size} of ${gates.length} gate(s) behave differently when the package is nested:\n`);
    for (const g of [...byGate.keys()].sort()) {
        for (const f of byGate.get(g) ?? []) process.stdout.write(`  ${g} [${f.kind}] ${f.detail}\n`);
    }
    return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().then(
        (code) => process.exit(code),
        (err) => {
            process.stderr.write(`check_nested_layout: ${(err as Error).stack ?? String(err)}\n`);
            process.exit(2);
        },
    );
}
