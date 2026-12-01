#!/usr/bin/env node
/**
 * PreToolUse guard: refuse a git command that would commit a local-only agent
 * artefact (owner directive 2026-11-30).
 *
 * Agents write a lot under `agents/` — evidence, council and arena runs,
 * reviews, ratification prompts, analysis, maps, drafts, archived roadmaps.
 * The consumer `.gitignore` block (`src/config/gitignore-block.txt`) turns
 * `agents/` into an allowlist, which stops `git add -A` from picking those up.
 * It does not stop three paths that still reach a commit, and this guard
 * closes exactly those:
 *
 *   1. `git add -f` / `--force` over an ignored agent artefact;
 *   2. `git add` (any form) of a modification to an agent artefact that was
 *      committed before the ignore entry existed — git stages changes to a
 *      tracked file whatever `.gitignore` says;
 *   3. `git commit` while the index (or, with `-a` / pathspecs, the working
 *      tree it is about to take) holds an added, copied, modified or renamed
 *      agent artefact the repository ignores.
 *
 * The policy is the REPOSITORY'S OWN `.gitignore`, read with
 * `git check-ignore --no-index`, never a list compiled into this file. That
 * keeps one source of truth (the block), lets a team deliberately share a file
 * through a reviewed `!` re-include, and means a repository whose ignore file
 * does not declare a path local-only is never refused here. Only paths with an
 * `agents` directory segment are considered — this is an agent-artefact guard,
 * not a general ignore enforcer.
 *
 * Deletions always pass: `git rm --cached` of a leaked artefact is the cleanup
 * this guard asks for, and refusing it would wedge the fix.
 *
 * No kill switch, deliberately: the legitimate way to commit a file under
 * `agents/` that the block marks local-only is a `!` re-include in
 * `.gitignore`, which is a reviewed diff. `fail_closed: false` in the
 * manifest — a DETECTED artefact refuses; a malformed envelope, a command
 * this file cannot attribute to a repository, or a git failure allows, because
 * a guard that wedges every commit on a shape defect gets switched off. The
 * allowlist and `check_tracked_but_ignored` stay in force behind it.
 *
 * `--pathspec-from-file` is read (bounded, relative to the command's
 * directory, NUL- or line-separated); when the list cannot be read before git
 * runs — stdin, a missing or oversized file — the whole repository is checked.
 *
 * What this guard does not see: a command word that only exists at runtime
 * (`G=git; $G commit`), a script file that runs git, and git invoked by a
 * tool other than the shell. Those are the same limits `block_no_verify.ts`
 * states for itself.
 *
 * Exit codes (docs/contracts/hook-architecture-v1.md): 0 allow · 1 block.
 */

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { extractCommand, invokedSegments } from './git_command_classifier.js';
import { readHookStdin } from './hook_stdin.js';

const _HERE = fileURLToPath(import.meta.url);

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
type JsonObject = { [k: string]: JsonValue };

const GIT_TIMEOUT_MS = 2000;
const MAX_LISTED = 8;

function isObject(v: JsonValue | undefined): v is JsonObject {
    return v !== null && v !== undefined && typeof v === 'object' && !Array.isArray(v);
}

/** True when the repo-relative path has an `agents` directory segment. */
export function isAgentPath(p: string): boolean {
    const segments = p.replace(/\\/g, '/').split('/').filter(Boolean);
    return segments.slice(0, -1).includes('agents');
}

/** Words of one shell segment, quotes removed. Not a full shell parser. */
export function words(segment: string): string[] {
    const out: string[] = [];
    const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(segment)) !== null) {
        out.push(m[1] ?? m[2] ?? m[3] ?? '');
    }
    return out;
}

export interface GitCall {
    /** Directories from `-C`, in order; relative ones resolve against the previous. */
    dirs: string[];
    sub: 'add' | 'commit';
    force: boolean;
    all: boolean;
    pathspecs: string[];
    /** `--pathspec-from-file` value (`-` = stdin), or null. */
    pathspecFile: string | null;
    /** `--pathspec-file-nul`: the file is NUL-separated instead of line-separated. */
    pathspecNul: boolean;
}

// Global git options that take a separate value word.
const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
// Short flags of `git commit` whose value is the next word when they end a cluster.
const COMMIT_VALUE_SHORT = new Set(['m', 'F', 'c', 'C', 't', 'S']);
const COMMIT_VALUE_LONG = new Set(['--message', '--file', '--reuse-message', '--reedit-message', '--template', '--author', '--date', '--fixup', '--squash', '--cleanup', '--trailer', '--pathspec-from-file']);
const ADD_VALUE_LONG = new Set(['--chmod', '--pathspec-from-file']);

/** Parse one invoked segment into the git call this guard cares about, or null. */
export function parseGitCall(segment: string): GitCall | null {
    const w = words(segment);
    if (w.length === 0 || path.basename(w[0] as string) !== 'git') return null;
    const dirs: string[] = [];
    let i = 1;
    for (; i < w.length; i++) {
        const t = w[i] as string;
        if (!t.startsWith('-')) break;
        if (t === '-C') {
            const d = w[i + 1];
            if (d !== undefined) dirs.push(d);
            i++;
        } else if (GLOBAL_WITH_VALUE.has(t)) {
            i++;
        }
    }
    const sub = w[i];
    if (sub !== 'add' && sub !== 'commit') return null;
    let force = false;
    let all = false;
    const pathspecs: string[] = [];
    let pathspecFile: string | null = null;
    let pathspecNul = false;
    let literal = false;
    for (let j = i + 1; j < w.length; j++) {
        const t = w[j] as string;
        if (literal) {
            pathspecs.push(t);
            continue;
        }
        if (t === '--') {
            literal = true;
            continue;
        }
        if (t.startsWith('--')) {
            const name = t.split('=')[0] as string;
            if (name === '--force' && sub === 'add') force = true;
            if (name === '--pathspec-file-nul') pathspecNul = true;
            if (name === '--pathspec-from-file') {
                const eq = t.indexOf('=');
                pathspecFile = eq >= 0 ? t.slice(eq + 1) : (w[j + 1] ?? null);
            }
            // `--no-ignore-removal` is git's documented synonym of `--all` for `git add`.
            if (name === '--all' || (sub === 'add' && (name === '--update' || name === '--no-ignore-removal'))) all = true;
            const valued = sub === 'commit' ? COMMIT_VALUE_LONG : ADD_VALUE_LONG;
            if (valued.has(name) && !t.includes('=')) j++;
            continue;
        }
        if (t.startsWith('-') && t.length > 1) {
            const letters = t.slice(1);
            if (sub === 'add') {
                if (letters.includes('f')) force = true;
                if (letters.includes('A') || letters.includes('u')) all = true;
            } else {
                // A commit cluster: letters up to the first value-taking flag.
                for (let k = 0; k < letters.length; k++) {
                    const ch = letters[k] as string;
                    if (ch === 'a') all = true;
                    if (COMMIT_VALUE_SHORT.has(ch)) {
                        if (k === letters.length - 1) j++;
                        break;
                    }
                }
            }
            continue;
        }
        pathspecs.push(t);
    }
    return { dirs, sub, force, all, pathspecs, pathspecFile, pathspecNul };
}

const PATHSPEC_FILE_MAX_BYTES = 1024 * 1024;

/**
 * The pathspecs a `--pathspec-from-file` names, read from the file relative to
 * `dir`, or `[':/']` (the whole repository) when they cannot be read before git
 * runs: stdin (`-`), a missing or oversized file. Over-approximating there means
 * a commit that would carry an artefact is still seen; it can refuse a command
 * whose stdin list held none, which is the side to err on for this guard.
 */
export function pathspecsFromFile(file: string, dir: string, nul: boolean): string[] {
    if (file === '-') return [':/'];
    try {
        const abs = path.resolve(dir, file);
        if (fs.statSync(abs).size > PATHSPEC_FILE_MAX_BYTES) return [':/'];
        const text = fs.readFileSync(abs, 'utf-8');
        // Entries are taken verbatim (git does not trim them); only a CRLF's
        // `\r` is dropped. A line git would C-unquote (`"…"`) is not decoded
        // here — the whole repository is checked instead.
        const entries = nul ? text.split('\0') : text.split('\n').map((l) => l.replace(/\r$/, ''));
        if (!nul && entries.some((l) => l.startsWith('"'))) return [':/'];
        return entries.filter((l) => l !== '');
    } catch {
        return [':/'];
    }
}

function git(cwd: string, args: string[], input?: string): string {
    return execFileSync('git', args, {
        cwd,
        encoding: 'utf-8',
        input,
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['pipe', 'pipe', 'ignore'],
    });
}

function nulList(out: string): string[] {
    return out.split('\0').filter(Boolean);
}

/** The subset of `paths` (repo-relative) that the repository's own ignore rules mark local-only. */
function ignoredByRepo(root: string, paths: readonly string[]): string[] {
    const agentPaths = [...new Set(paths)].filter(isAgentPath);
    if (agentPaths.length === 0) return [];
    let out: string;
    try {
        out = git(root, ['check-ignore', '--no-index', '-z', '--stdin'], agentPaths.join('\0') + '\0');
    } catch (err) {
        // Exit 1 = none ignored; anything else propagates to the allow path.
        const status = (err as { status?: number }).status;
        if (status === 1) return [];
        throw err;
    }
    return nulList(out);
}

/** Agent artefacts this git call would put into a commit, as repo-relative paths. */
export function artefactsFor(call: GitCall, cwd: string): string[] {
    let dir = cwd;
    for (const d of call.dirs) dir = path.resolve(dir, d);
    const root = git(dir, ['rev-parse', '--show-toplevel']).trim();
    // Pathspecs are relative to `dir`, so the listings run from there; every
    // listing prints repo-root-relative paths (`diff` by default, pinned with
    // diff.relative=false; `ls-files` via --full-name).
    const named = [...call.pathspecs];
    if (call.pathspecFile !== null) named.push(...pathspecsFromFile(call.pathspecFile, dir, call.pathspecNul));
    if (call.pathspecFile !== null && named.length === 0) return [];
    const spec = named.length > 0 ? ['--', ...named] : [];
    const candidates: string[] = [];
    const listTrackedModified = (extra: string[]): void => {
        candidates.push(...nulList(git(dir, ['-c', 'diff.relative=false', 'diff', '--name-only', '-z', '--diff-filter=M', ...extra])));
    };

    if (call.sub === 'add') {
        const effective = named.length > 0 ? spec : call.all ? ['--', ':/'] : null;
        if (effective === null) return [];
        if (call.force) {
            const out = git(dir, ['ls-files', '-z', '--full-name', '--others', '--ignored', '--exclude-standard', ...effective]);
            candidates.push(...nulList(out));
        }
        listTrackedModified(effective);
    } else {
        candidates.push(...nulList(git(root, ['-c', 'diff.relative=false', 'diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'])));
        if (call.all) listTrackedModified([]);
        if (named.length > 0) listTrackedModified(spec);
    }
    return ignoredByRepo(root, candidates).sort();
}

export function denyMessage(found: readonly string[]): string {
    const listed = found.slice(0, MAX_LISTED).map((p) => `    ${p}`).join('\n');
    const more = found.length > MAX_LISTED ? `\n    … and ${found.length - MAX_LISTED} more` : '';
    return (
        `block-agent-artifact-commits: BLOCKED — ${found.length} local-only agent artefact(s) would be committed:\n` +
        `${listed}${more}\n` +
        '  This repository\'s .gitignore marks them local-only (evidence, council/arena runs, reviews,\n' +
        '  analysis, maps, drafts, archived roadmaps …). Unstage a new file with `git restore --staged <path>`;\n' +
        '  untrack one committed before the ignore entry with `git rm -r --cached <path>` (deletions pass).\n' +
        '  To share such a file on purpose, add a `!` re-include to .gitignore in a reviewed change.\n' +
        '  Contract: docs/contracts/agents-layout.md § Local-only agent artefacts\n'
    );
}

/** Pure-ish entry for tests: the refusal for one envelope, or null to allow. */
export function verdictFor(envelope: JsonObject, fallbackCwd: string = process.cwd()): string[] | null {
    const command = extractCommand(envelope);
    if (command === null || !/\bgit\b/.test(command)) return null;
    const payload = isObject(envelope['payload']) ? envelope['payload'] : envelope;
    const cwdVal = payload['cwd'] ?? envelope['cwd'];
    const cwd = typeof cwdVal === 'string' && cwdVal !== '' ? cwdVal : fallbackCwd;
    const found = new Set<string>();
    for (const segment of invokedSegments(command)) {
        const call = parseGitCall(segment);
        if (call === null) continue;
        for (const p of artefactsFor(call, cwd)) found.add(p);
    }
    return found.size > 0 ? [...found].sort() : null;
}

export function main(): number {
    let envelope: JsonObject;
    try {
        const raw = readHookStdin();
        if (!raw.trim()) return 0;
        const parsed = JSON.parse(raw) as JsonValue;
        if (!isObject(parsed)) return 0;
        envelope = parsed;
    } catch {
        return 0;
    }
    let found: string[] | null;
    try {
        found = verdictFor(envelope);
    } catch {
        return 0;
    }
    if (found === null) return 0;
    process.stderr.write(denyMessage(found));
    return 1;
}

// Bundle-safety: never auto-run when inlined into an esbuild bundle.
declare const __AGENT_CONFIG_BUNDLE__: boolean | undefined;
function _isCliEntry(): boolean {
    if (typeof __AGENT_CONFIG_BUNDLE__ !== 'undefined' && __AGENT_CONFIG_BUNDLE__) return false;
    if (process.argv[1] === undefined) return false;
    if (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) return true;
    try {
        return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
    } catch {
        return false;
    }
}

if (_isCliEntry() || (typeof __AGENT_CONFIG_BUNDLE__ === 'undefined' && process.argv[1] === _HERE)) {
    process.exitCode = main();
}
