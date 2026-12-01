#!/usr/bin/env tsx
/**
 * check_kernel_rule_bundle — Phase 4.2 of road-to-always-budget-relief.
 *
 * Ported from the retired Python `src/scripts/check_kernel_rule_bundle.py` (ADR-200,
 * Phase 4 / Wave 4c). The CLI contract is pinned — `--base-ref`
 * / `--label` / `--event-path` / `--files` flags, exit codes (0 pass,
 * 1 fail, 3 internal error), stdout/stderr split, byte-identical finding
 * messages, base-ref candidate order, and PR-label parsing from the GitHub
 * event JSON. Two deliberate departures, both because CI reads the changed
 * files from git through this script: the diff runs with `--no-renames`, so a
 * kernel rule renamed away is listed under its old path too, and a failed
 * diff exits 3 instead of passing on an empty list.
 *
 * Fails when a single PR (or commit range) modifies more than one
 * kernel rule under `src/rules/`. Override via the
 * PR label `bundled-always-rules-acknowledged`.
 *
 * Kernel set is the locked 9-rule list in
 * `docs/contracts/rule-classification.md` § 3.1, mirrored as
 * `KERNEL_RULES` below.
 *
 * Inputs:
 *   --base-ref REF   git ref to diff against (default: origin/main, then main)
 *   --label NAME     PR label that overrides the gate (default:
 *                    bundled-always-rules-acknowledged)
 *   --event-path P   GitHub event JSON (defaults to $GITHUB_EVENT_PATH)
 *   --files F [F …]  override changed-file list (testing only)
 *
 * Exit codes: 0 = pass · 1 = fail (> 1 kernel rule, no override) ·
 * 3 = internal error.
 *
 * Source: `agents/settings/contexts/adr-always-budget-relief-strategy.md`.
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KERNEL_RULE_FILENAMES } from './_lib/kernel_rules.js';
import { runCountedProbe } from './_lib/counted_probe.js';
import { assertWatchlistResolves, DeadScopeError } from './_lib/scan_scope.js';

const KERNEL_RULES: ReadonlySet<string> = KERNEL_RULE_FILENAMES;

/**
 * Kernel-rule source directory.
 *
 * This gate was watching a retired tree — the pre-ADR-051 source root — and a
 * directory that no longer exists can never match a changed path. So the
 * one-kernel-rule-per-PR slow-rollout guarantee reported "no kernel rule
 * touched" for every kernel-rule edit, silently and indefinitely. Found by
 * editing a kernel rule and noticing the gate stayed green.
 *
 * The first fix kept the old path as a fallback; CI's ADR-051 guard rejected
 * that, correctly. Retaining a dead path is the bug, not the safety net — a
 * second root that cannot exist is exactly what made this gate inert.
 */
const KERNEL_DIR = 'src/rules';
const DEFAULT_LABEL = 'bundled-always-rules-acknowledged';
// src/scripts/check_kernel_rule_bundle.ts → two levels up is the repo root.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function _git_changed_files(base_ref: string): string[] | null {
    // Bounded read: a truncated diff would shrink the change set and let the
    // bundle guard pass on files it never saw. Rename detection off: a rename
    // reported under its destination alone hides the kernel rule it moved.
    const res = runCountedProbe('git', ['diff', '--relative', '--no-renames', '--name-only', `${base_ref}...HEAD`]);
    if (!res.ok) {
        const combined = `${res.stdout ?? ''}${res.stderr ?? ''}`;
        process.stderr.write(`❌  git diff failed: ${combined.trim()}\n`);
        return null;
    }
    return (res.stdout ?? '').split('\n').filter((line) => line.trim() !== '');
}

function _resolve_base_ref(explicit: string | null): string {
    if (explicit) {
        return explicit;
    }
    for (const candidate of ['origin/main', 'origin/master', 'main', 'master']) {
        const res = spawnSync('git', ['rev-parse', '--verify', candidate], {
            stdio: ['ignore', 'ignore', 'ignore'],
        });
        if (res.status === 0) {
            return candidate;
        }
    }
    return 'HEAD~1';
}

function _pr_labels(event_path: string | null): string[] {
    const p = event_path ?? process.env['GITHUB_EVENT_PATH'] ?? null;
    if (!p || !_exists(p)) {
        return [];
    }
    let data: unknown;
    try {
        data = JSON.parse(fs.readFileSync(p, 'utf-8'));
    } catch {
        return [];
    }
    const obj = (data ?? {}) as Record<string, unknown>;
    const pr = (obj['pull_request'] ?? {}) as Record<string, unknown>;
    const labels = (pr['labels'] ?? []) as Array<Record<string, unknown>>;
    if (!Array.isArray(labels)) {
        return [];
    }
    const out: string[] = [];
    for (const lbl of labels) {
        const name = (lbl as Record<string, unknown>)['name'];
        if (typeof name === 'string' && name) {
            out.push(name);
        }
    }
    return out;
}

function _exists(p: string): boolean {
    try {
        fs.statSync(p);
        return true;
    } catch {
        return false;
    }
}

function _kernel_changes(files: readonly string[]): string[] {
    const hits: string[] = [];
    for (const p of files) {
        if (!p.startsWith(`${KERNEL_DIR}/`)) {
            continue;
        }
        const name = _basename(p);
        if (KERNEL_RULES.has(name)) {
            hits.push(p);
        }
    }
    // sorted(set(hits)) — dedupe + sort.
    return [...new Set(hits)].sort();
}

function _basename(p: string): string {
    const norm = p.replace(/[/\\]+$/, '');
    const idx = Math.max(norm.lastIndexOf('/'), norm.lastIndexOf('\\'));
    return idx === -1 ? norm : norm.slice(idx + 1);
}

interface Args {
    base_ref: string | null;
    label: string;
    event_path: string | null;
    files: string[] | null;
}

function parse_args(argv: readonly string[]): Args {
    const args: Args = {
        base_ref: null,
        label: DEFAULT_LABEL,
        event_path: null,
        files: null,
    };
    let i = 0;
    while (i < argv.length) {
        const arg = argv[i] as string;
        if (arg === '--base-ref') {
            args.base_ref = (argv[++i] as string) ?? null;
        } else if (arg === '--label') {
            args.label = (argv[++i] as string) ?? DEFAULT_LABEL;
        } else if (arg === '--event-path') {
            args.event_path = (argv[++i] as string) ?? null;
        } else if (arg === '--files') {
            // nargs="*": consume all following non-flag tokens.
            const collected: string[] = [];
            while (i + 1 < argv.length && !(argv[i + 1] as string).startsWith('--')) {
                collected.push(argv[++i] as string);
            }
            args.files = collected;
        } else if (arg === '-h' || arg === '--help') {
            process.stdout.write('usage: check_kernel_rule_bundle [-h] ...\n');
            process.exit(0);
        } else {
            process.stderr.write(`check_kernel_rule_bundle: error: unrecognized arguments: ${arg}\n`);
            process.exit(2);
        }
        i++;
    }
    return args;
}

export function main(argv?: readonly string[]): number {
    const args = parse_args(argv ?? process.argv.slice(2));

    // This gate has no corpus — it matches changed paths against a fixed set of
    // 9 kernel rules, so its scope IS that watch list. It has already been
    // inert once for exactly this reason (see KERNEL_DIR above): a prefix that
    // no longer exists never matches, and every kernel-rule edit scored
    // "no kernel rule touched". Exit 3 (internal error) over 1 (bundle
    // violated) — a phantom watch list means the gate could not run.
    try {
        assertWatchlistResolves({
            gate: 'check_kernel_rule_bundle',
            candidates: [...KERNEL_RULES].sort().map((name) => `${KERNEL_DIR}/${name}`),
            repoRoot: REPO,
        });
    } catch (exc) {
        if (exc instanceof DeadScopeError) {
            process.stderr.write(`❌  ${exc.message}\n`);
            return 3;
        }
        throw exc;
    }

    // Python: args.files or _git_changed_files(...). An empty list from
    // `--files` (no values) is falsy in Python → falls through to git diff.
    const files =
        args.files && args.files.length > 0
            ? args.files
            : _git_changed_files(_resolve_base_ref(args.base_ref));
    if (files === null) {
        // An unreadable change set is not an empty one.
        return 3;
    }
    const hits = _kernel_changes(files);

    if (hits.length <= 1) {
        if (hits.length) {
            process.stdout.write(`✅  OK  kernel-rule bundle: 1 rule touched (${hits[0]})\n`);
        } else {
            process.stdout.write('✅  OK  kernel-rule bundle: no kernel rule touched\n');
        }
        return 0;
    }

    const labels = _pr_labels(args.event_path);
    if (labels.includes(args.label)) {
        process.stdout.write(
            `✅  OK  kernel-rule bundle: ${hits.length} rules touched but ` +
                `label '${args.label}' present\n`,
        );
        for (const h of hits) {
            process.stdout.write(`   · ${h}\n`);
        }
        return 0;
    }

    process.stderr.write(
        `❌  FAIL  kernel-rule bundle: ${hits.length} kernel rules touched in ` +
            'one PR — slow-rollout requires one-rule-per-PR.\n',
    );
    process.stderr.write('   Touched:\n');
    for (const h of hits) {
        process.stderr.write(`   · ${h}\n`);
    }
    process.stderr.write(
        `   Override: add the label '${args.label}' on the PR and ` +
            'document the bundle rationale in the PR body.\n',
    );
    process.stderr.write(
        '   Source: agents/settings/contexts/adr-always-budget-relief-strategy.md ' +
            '(Phase 4.2).\n',
    );
    return 1;
}

const _HERE = fileURLToPath(import.meta.url);
function _isCliEntry(): boolean {
    if (process.argv[1] === undefined) {
        return false;
    }
    const argvUrl = pathToFileURL(path.resolve(process.argv[1])).href;
    if (import.meta.url === argvUrl) {
        return true;
    }
    // A symlinked invocation (e.g. via an installed `.augment/` projection,
    // or macOS /var → /private/var temp dirs) makes the raw URLs differ:
    // import.meta.url is the resolved real path while argv[1] keeps the
    // symlink path. Compare realpaths so the entry guard still fires
    // (without this the CLI silently no-ops when run through a symlink).
    try {
        const here = fs.realpathSync(fileURLToPath(import.meta.url));
        const argv = fs.realpathSync(path.resolve(process.argv[1]));
        return here === argv;
    } catch {
        return false;
    }
}

if (_isCliEntry() || process.argv[1] === _HERE) {
    process.exit(main());
}

export { KERNEL_RULES, KERNEL_DIR, DEFAULT_LABEL, _kernel_changes };
