#!/usr/bin/env tsx
/**
 * `design_canvas status|provenance|lease` — the mechanical half of the
 * `design-canvas-roundtrip` skill (road-to-a-design-canvas-that-round-trips
 * Phase 2).
 *
 * A Claude Design canvas (a Design-type artifact) shows a BUILD; its source is
 * code in the canonical branch plus the branches the online design session
 * pushes. Every failure this exists for came from publishing a build that did
 * not contain what the canvas already showed. This script answers that one
 * question from git alone. It never touches the network or the canvas: the
 * caller saves the canvas entry file it read and passes it in.
 *
 * CLI:
 *
 *   design_canvas status     [--canvas-entry <file>] [--json] [--scope-root <dir>]
 *   design_canvas provenance [--writer <id>] [--scope-root <dir>]
 *   design_canvas lease acquire|release|show [--session <id>] [--ttl-minutes <n>] [--scope-root <dir>]
 *
 * Exit codes: 0 — clear · 1 — a publish now would drop work, the tree is not
 * publishable, or the lease is held by another session · 2 — argument error ·
 * 3 — internal error.
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GIT_MAX_BUFFER } from './_lib/git_env.js';

export const POINTER_RELATIVE = '.claude/design-canvas.json';
const LEASE_FILE = 'design-canvas.lease.json';
const MARKER = 'design-canvas-provenance';

export interface Pointer {
    canvas_url: string;
    account_hint?: string;
    canonical_branch: string;
    design_branch_pattern: string;
    entry_file?: string;
    build_command?: string;
}

export interface Provenance {
    canonical_branch: string;
    canonical_sha: string;
    head_sha: string;
    design_branches: Record<string, string>;
    writer: string;
    built_at: string;
}

export interface BranchState {
    name: string;
    sha: string;
    /** Commits on the branch that HEAD does not contain. */
    unmerged: number;
}

export interface Status {
    pointer: Pointer | null;
    head_sha: string;
    dirty: boolean;
    pushed: boolean;
    design_branches: BranchState[];
    provenance: 'not-checked' | 'absent' | 'contained' | 'not-contained';
    reasons: string[];
    warnings: string[];
    blocking: boolean;
}

export interface LeaseRecord {
    session: string;
    head_sha: string;
    acquired_at: string;
    expires_at: string;
}

function git(root: string, ...args: string[]): { ok: boolean; out: string } {
    const r = spawnSync('git', ['-C', root, ...args], { maxBuffer: GIT_MAX_BUFFER, encoding: 'utf-8' });
    return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
}

function isAncestor(root: string, ancestor: string, of: string): boolean {
    return spawnSync('git', ['-C', root, 'merge-base', '--is-ancestor', ancestor, of]).status === 0;
}

function commitExists(root: string, sha: string): boolean {
    return git(root, 'cat-file', '-e', `${sha}^{commit}`).ok;
}

export function readPointer(root: string): Pointer | null {
    const file = path.join(root, POINTER_RELATIVE);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<Pointer>;
    if (!data.canvas_url || !data.canonical_branch || !data.design_branch_pattern) {
        throw new Error(`${POINTER_RELATIVE} needs canvas_url, canonical_branch and design_branch_pattern`);
    }
    return data as Pointer;
}

function globToRegExp(glob: string): RegExp {
    const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${escaped}$`);
}

/** Branch name → every ref carrying it (local and remote-tracking), remote first. */
function matchingRefs(root: string, pattern: string): Map<string, string[]> {
    const re = globToRegExp(pattern);
    const refs = git(root, 'for-each-ref', '--format=%(refname)', 'refs/remotes', 'refs/heads').out.split('\n').filter(Boolean);
    const byName = new Map<string, string[]>();
    for (const ref of refs) {
        let name: string;
        if (ref.startsWith('refs/heads/')) name = ref.slice('refs/heads/'.length);
        else {
            const rest = ref.slice('refs/remotes/'.length);
            name = rest.slice(rest.indexOf('/') + 1);
        }
        if (name === 'HEAD' || !re.test(name)) continue;
        byName.set(name, [...(byName.get(name) ?? []), ref]);
    }
    return byName;
}

function canonicalRef(root: string, branch: string): string | null {
    for (const ref of [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`]) if (git(root, 'rev-parse', '--verify', '-q', ref).ok) return ref;
    return null;
}

function designBranches(root: string, pattern: string): BranchState[] {
    const out: BranchState[] = [];
    for (const [name, refs] of [...matchingRefs(root, pattern)].sort(([a], [b]) => a.localeCompare(b))) {
        let unmerged = 0;
        for (const ref of refs) unmerged = Math.max(unmerged, Number(git(root, 'rev-list', '--count', `HEAD..${ref}`).out || '0'));
        out.push({ name, sha: git(root, 'rev-parse', refs[0] as string).out, unmerged });
    }
    return out;
}

export function renderProvenance(p: Provenance): string {
    return `<!-- ${MARKER} ${JSON.stringify(p)} -->`;
}

export function parseProvenance(text: string): Provenance | null {
    const m = new RegExp(`<!--\\s*${MARKER}\\s+(\\{[\\s\\S]*?\\})\\s*-->`).exec(text);
    if (!m) return null;
    try {
        return JSON.parse(m[1] as string) as Provenance;
    } catch {
        return null;
    }
}

export function canvasStatus(root: string, opts: { canvasEntryFile?: string } = {}): Status {
    const reasons: string[] = [];
    const warnings: string[] = [];
    const pointer = readPointer(root);
    const head = git(root, 'rev-parse', 'HEAD').out;
    const dirty = git(root, 'status', '--porcelain').out !== '';
    const pushed = git(root, 'branch', '-r', '--contains', 'HEAD').out !== '';
    if (dirty) warnings.push('working tree has uncommitted changes — a build from it is not reproducible');
    if (!pushed) warnings.push('HEAD is on no remote branch — a build from it runs code no one else can fetch');

    let branches: BranchState[] = [];
    if (!pointer) {
        reasons.push(`${POINTER_RELATIVE} is missing — ask for the canvas URL once and create it`);
    } else {
        const canon = canonicalRef(root, pointer.canonical_branch);
        if (!canon) reasons.push(`canonical branch ${pointer.canonical_branch} not found locally or on origin`);
        else if (!isAncestor(root, canon, 'HEAD')) {
            const n = git(root, 'rev-list', '--count', `HEAD..${canon}`).out;
            reasons.push(`HEAD lacks ${n} commit(s) of ${canon.replace(/^refs\/(remotes|heads)\//, '')} — merge it before building`);
        }
        branches = designBranches(root, pointer.design_branch_pattern);
        for (const b of branches) if (b.unmerged > 0) reasons.push(`design branch ${b.name} has ${b.unmerged} commit(s) HEAD does not contain — pull it first`);
    }

    let provenance: Status['provenance'] = 'not-checked';
    if (opts.canvasEntryFile) {
        const block = parseProvenance(fs.readFileSync(opts.canvasEntryFile, 'utf-8'));
        if (!block) {
            provenance = 'absent';
            warnings.push('canvas entry carries no provenance block — what it was built from is unknown; compare boards by rendering');
        } else {
            const shas = [block.canonical_sha, block.head_sha, ...Object.values(block.design_branches ?? {})];
            const missing = shas.filter((s) => !commitExists(root, s) || !isAncestor(root, s, 'HEAD'));
            provenance = missing.length ? 'not-contained' : 'contained';
            for (const s of [...new Set(missing)]) {
                reasons.push(commitExists(root, s)
                    ? `the canvas was built from ${s.slice(0, 12)}, which HEAD does not contain — a publish now drops it`
                    : `the canvas was built from ${s.slice(0, 12)}, unknown here — fetch the branch that carries it first`);
            }
        }
    }
    return { pointer, head_sha: head, dirty, pushed, design_branches: branches, provenance, reasons, warnings, blocking: reasons.length > 0 };
}

/** The block a PUSH writes into the canvas entry file. Refuses an unreproducible tree. */
export function provenanceBlock(root: string, writer: string): string {
    const pointer = readPointer(root);
    if (!pointer) throw new Error(`${POINTER_RELATIVE} is missing`);
    if (git(root, 'status', '--porcelain').out !== '') throw new Error('working tree has uncommitted changes — commit them on a pushed branch first');
    if (git(root, 'branch', '-r', '--contains', 'HEAD').out === '') throw new Error('HEAD is not pushed to any remote branch — push it first');
    const head = git(root, 'rev-parse', 'HEAD').out;
    const canon = canonicalRef(root, pointer.canonical_branch);
    const design: Record<string, string> = {};
    for (const b of designBranches(root, pointer.design_branch_pattern)) if (b.unmerged === 0) design[b.name] = b.sha;
    return renderProvenance({
        canonical_branch: pointer.canonical_branch,
        canonical_sha: canon ? git(root, 'rev-parse', canon).out : head,
        head_sha: head,
        design_branches: design,
        writer,
        built_at: new Date().toISOString(),
    });
}

function leasePath(root: string): string {
    const common = git(root, 'rev-parse', '--git-common-dir').out;
    return path.join(path.resolve(root, common), LEASE_FILE);
}

export function readLease(root: string): LeaseRecord | null {
    const file = leasePath(root);
    return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf-8')) as LeaseRecord) : null;
}

export function acquireLease(root: string, session: string, ttlMinutes: number, now = Date.now()): { ok: boolean; message: string } {
    const held = readLease(root);
    if (held && held.session !== session && Date.parse(held.expires_at) > now) {
        return { ok: false, message: `canvas lease held by session ${held.session} until ${held.expires_at} (tree ${held.head_sha.slice(0, 12)}) — wait or ask the owner` };
    }
    const record: LeaseRecord = {
        session,
        head_sha: git(root, 'rev-parse', 'HEAD').out,
        acquired_at: new Date(now).toISOString(),
        expires_at: new Date(now + ttlMinutes * 60_000).toISOString(),
    };
    fs.writeFileSync(leasePath(root), `${JSON.stringify(record, null, 2)}\n`);
    return { ok: true, message: `lease acquired by ${session} until ${record.expires_at}` };
}

export function releaseLease(root: string, session: string): { ok: boolean; message: string } {
    const held = readLease(root);
    if (!held) return { ok: true, message: 'no lease held' };
    if (held.session !== session) return { ok: false, message: `lease is held by ${held.session}, not ${session}` };
    fs.rmSync(leasePath(root));
    return { ok: true, message: `lease released by ${session}` };
}

class ArgError extends Error {}

const out = (line: string): void => {
    process.stdout.write(`${line}\n`);
};

function flags(argv: string[]): Map<string, string> {
    const out = new Map<string, string>();
    for (let i = 0; i < argv.length; i++) {
        const k = argv[i] as string;
        if (k === '--json') { out.set(k, 'true'); continue; }
        if (!['--scope-root', '--canvas-entry', '--writer', '--session', '--ttl-minutes'].includes(k)) throw new ArgError(`unrecognized argument: ${k}`);
        const v = argv[i + 1];
        if (v === undefined) throw new ArgError(`argument ${k}: expected one argument`);
        out.set(k, v);
        i += 1;
    }
    return out;
}

export function main(argv: string[]): number {
    try {
        const [verb, ...rest] = argv;
        if (verb === 'lease') {
            const [action, ...more] = rest;
            const f = flags(more);
            const root = f.get('--scope-root') ?? process.cwd();
            const session = f.get('--session') ?? process.env.CLAUDE_SESSION_ID ?? process.env.USER ?? 'unknown';
            if (action === 'show') { out(JSON.stringify(readLease(root), null, 2)); return 0; }
            const ttl = Number(f.get('--ttl-minutes') ?? '30');
            if (!Number.isFinite(ttl) || ttl <= 0) throw new ArgError('--ttl-minutes must be a positive number');
            const r = action === 'acquire' ? acquireLease(root, session, ttl) : action === 'release' ? releaseLease(root, session) : null;
            if (!r) throw new ArgError('lease needs acquire, release or show');
            out(r.message);
            return r.ok ? 0 : 1;
        }
        if (verb !== 'status' && verb !== 'provenance') throw new ArgError('the first argument must be status, provenance or lease');
        const f = flags(rest);
        const root = f.get('--scope-root') ?? process.cwd();
        if (verb === 'provenance') {
            try {
                out(provenanceBlock(root, f.get('--writer') ?? process.env.CLAUDE_SESSION_ID ?? process.env.USER ?? 'unknown'));
                return 0;
            } catch (e) {
                out(`refused: ${(e as Error).message}`);
                return 1;
            }
        }
        const entry = f.get('--canvas-entry');
        const s = canvasStatus(root, entry ? { canvasEntryFile: entry } : {});
        if (f.has('--json')) out(JSON.stringify(s, null, 2));
        else {
            out(`canvas: ${s.pointer?.canvas_url ?? '(no pointer)'} · HEAD ${s.head_sha.slice(0, 12)} · provenance: ${s.provenance}`);
            for (const b of s.design_branches) out(`  ${b.unmerged ? '✗' : '✓'} ${b.name} ${b.sha.slice(0, 12)}${b.unmerged ? ` (+${b.unmerged} unmerged)` : ''}`);
            for (const w of s.warnings) out(`  ⚠ ${w}`);
            for (const r of s.reasons) out(`  ✗ ${r}`);
            out(s.blocking ? 'BLOCKED — a publish now would drop work or has no target.' : 'clear — the build tree contains everything the canvas and the design branches carry.');
        }
        return s.blocking ? 1 : 0;
    } catch (e) {
        if (e instanceof ArgError) {
            console.error(`design_canvas: ${e.message}`);
            return 2;
        }
        console.error(`design_canvas: ${(e as Error).message}`);
        return 3;
    }
}

const _HERE = fileURLToPath(import.meta.url);
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === pathToFileURL(_HERE).href) {
    process.exit(main(process.argv.slice(2)));
}
