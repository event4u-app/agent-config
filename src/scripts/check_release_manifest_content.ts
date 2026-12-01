#!/usr/bin/env tsx
/**
 * Release-manifest content check — the content half beside
 * `check_release_pr_shape`.
 *
 * The shape check lets a release PR carry `package.json`, `package-lock.json`
 * and the plugin and extension manifests, and it reads only their NAMES. Smoke is
 * skipped on release heads (`docs/contracts/release-pr-gating.md`), so an added
 * script, a new dependency or a changed `bin` path could ride a release PR with
 * no gate reading it. This compares each manifest against the base and fails on
 * any difference outside the version fields the release writes.
 *
 * Version fields are named per file, never matched by key name anywhere: in
 * `package-lock.json` every dependency also has a `version`, and a key-name
 * rule would wave a dependency bump through as a version bump.
 *
 * Usage: check_release_manifest_content [--base REF] [--root DIR]
 *   --base REF   ref the head is compared against (default: origin/main)
 *   --root DIR   repository root to read the head and run git in (testing)
 *
 * Exit codes: 0 = only version fields differ · 1 = other difference · 2 = usage/env.
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CONSUMER_IMPACT_VALUES } from './_lib/consumer_impact.js';
import { PINNED_PACKAGE_ARG_RE } from './_lib/listing_manifests.js';
import { DeadScopeError, reportScanned } from './_lib/scan_scope.js';
import { GIT_MAX_BUFFER } from './_lib/git_env.js';

const _HERE = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(_HERE), '..', '..');

type Segment = string;
/** A JSON path pattern; `*` matches any array index. */
type Pattern = readonly Segment[];

/** The manifests a release PR may carry, and the fields the release writes in each. */
export const VERSION_FIELDS: Readonly<Record<string, readonly Pattern[]>> = {
    'package.json': [['version']],
    'package-lock.json': [['version'], ['packages', '', 'version']],
    '.claude-plugin/marketplace.json': [['version'], ['metadata', 'version'], ['plugins', '*', 'version']],
    '.augment-plugin/plugin.json': [['version']],
    '.augment-plugin/marketplace.json': [['version'], ['metadata', 'version'], ['plugins', '*', 'version']],
    '.github/plugin/plugin.json': [['version'], ['mcpServers', 'agent-config', 'args', '*']],
    'gemini-extension.json': [['version'], ['mcpServers', 'agent-config', 'args', '*']],
};

/**
 * Patterns admitted only as a re-pin: an `npx` argument may move from one
 * `@event4u/agent-config@X.Y.Z` to another, never to any other string — the
 * arguments around it are the command a crawler runs.
 */
const PINNED_ARG_PATTERN: Pattern = ['mcpServers', 'agent-config', 'args', '*'];

function _matches(p: readonly Segment[], pat: Pattern): boolean {
    if (p.length !== pat.length) return false;
    return pat.every((seg, i) => seg === p[i] || (seg === '*' && /^\d+$/u.test(p[i] ?? '')));
}

function _render(p: readonly Segment[]): string {
    return p.length === 0 ? '(root)' : p.map((s) => (/^\d+$/u.test(s) ? `[${s}]` : JSON.stringify(s))).join('.');
}

function _isObject(v: unknown): v is Record<string, unknown> {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Every JSON path at which `a` and `b` differ, leaf-first where both are containers. */
function _diffPaths(a: unknown, b: unknown, at: Segment[] = []): Segment[][] {
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return [at];
        return a.flatMap((v, i) => _diffPaths(v, b[i], [...at, String(i)]));
    }
    if (_isObject(a) && _isObject(b)) {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        const out: Segment[][] = [];
        for (const k of keys) {
            if (!(k in a) || !(k in b)) {
                out.push([...at, k]);
                continue;
            }
            out.push(..._diffPaths(a[k], b[k], [...at, k]));
        }
        return out;
    }
    return JSON.stringify(a) === JSON.stringify(b) ? [] : [at];
}

function _isImpactEntry(v: unknown): boolean {
    if (!_isObject(v)) return false;
    const keys = Object.keys(v);
    return (
        (CONSUMER_IMPACT_VALUES as readonly unknown[]).includes(v['impact']) &&
        keys.every((k) => k === 'impact' || (k === 'security' && v[k] === true))
    );
}

/**
 * `head` without the one `agentConfig.impact` entry the release itself writes:
 * keyed to the version being cut, absent at the base, in the trailer
 * vocabulary. Containers the removal empties go too when the base lacked them,
 * so any other difference still surfaces at its own path.
 */
function _withoutReleaseImpactEntry(base: unknown, head: unknown): unknown {
    if (!_isObject(base) || !_isObject(head) || !_isObject(head['agentConfig'])) return head;
    const version = head['version'];
    const impact = head['agentConfig']['impact'];
    const baseConfig = _isObject(base['agentConfig']) ? base['agentConfig'] : undefined;
    const baseImpact = baseConfig && _isObject(baseConfig['impact']) ? baseConfig['impact'] : undefined;
    if (typeof version !== 'string' || !_isObject(impact) || !_isImpactEntry(impact[version])) return head;
    if (baseImpact && version in baseImpact) return head;
    const { [version]: _written, ...restImpact } = impact;
    const config: Record<string, unknown> = { ...head['agentConfig'], impact: restImpact };
    if (Object.keys(restImpact).length === 0 && !baseImpact) delete config['impact'];
    const out: Record<string, unknown> = { ...head, agentConfig: config };
    if (Object.keys(config).length === 0 && !baseConfig) delete out['agentConfig'];
    return out;
}

/**
 * The differences between `base` and `head` text of one manifest that are NOT a
 * version-string change in a declared version field. Empty means in shape.
 */
export function manifestDifferences(file: string, base: string | null, head: string | null): string[] {
    if (base === null && head === null) return [];
    if (base === null) return [`${file}: added — absent at the base`];
    if (head === null) return [`${file}: removed — present at the base`];
    let a: unknown;
    let b: unknown;
    try {
        a = JSON.parse(base);
        b = JSON.parse(head);
    } catch (err) {
        return [`${file}: not parseable JSON (${(err as Error).message})`];
    }
    if (file === 'package.json') b = _withoutReleaseImpactEntry(a, b);
    const allowed = VERSION_FIELDS[file] ?? [];
    const out: string[] = [];
    for (const p of _diffPaths(a, b)) {
        const atVersion = allowed.some((pat) => _matches(p, pat));
        let before: unknown = a;
        let after: unknown = b;
        for (const s of p) {
            before = (before as Record<string, unknown> | undefined)?.[s];
            after = (after as Record<string, unknown> | undefined)?.[s];
        }
        const pinOnly = _matches(p, PINNED_ARG_PATTERN);
        const inShape =
            typeof before === 'string' &&
            typeof after === 'string' &&
            (!pinOnly || (PINNED_PACKAGE_ARG_RE.test(before) && PINNED_PACKAGE_ARG_RE.test(after)));
        if (atVersion && inShape) continue;
        out.push(`${file}: ${_render(p)} differs outside the version fields`);
    }
    return out;
}

/** The shipped workflow templates a release may re-pin, and their dist twins. */
export const WORKFLOW_TEMPLATE_DIRS = [
    'src/agent-src/templates/github-workflows',
    'dist/agent-src/templates/github-workflows',
] as const;

/** A bare-major pin: `@event4u/agent-config@19`, not `@19.0.0`, not another package. */
const MAJOR_PIN_RE = /(@event4u\/agent-config@)\d+(?![\w.-])/g;

/**
 * The differences between `base` and `head` of one workflow template beyond a
 * re-pin of its bare-major `@event4u/agent-config@<N>` references. The shape
 * check admits these files by name so the cut can re-pin them; this keeps that
 * admission from waving through a changed trigger, permission or command.
 */
export function workflowTemplateDifferences(file: string, base: string | null, head: string | null): string[] {
    if (base === null && head === null) return [];
    if (base === null) return [`${file}: added — absent at the base`];
    if (head === null) return [`${file}: removed — present at the base`];
    const normalise = (t: string): string => t.replace(MAJOR_PIN_RE, '$1<major>');
    return normalise(base) === normalise(head) ? [] : [`${file}: differs beyond its \`@event4u/agent-config@<major>\` pins`];
}

function _git(args: readonly string[], cwd: string): { status: number; stdout: string } {
    const r = spawnSync('git', args, { maxBuffer: GIT_MAX_BUFFER, cwd, encoding: 'utf8' });
    return { status: r.status ?? 1, stdout: r.stdout ?? '' };
}

function _readHead(root: string, file: string): string | null {
    const abs = path.join(root, file);
    return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
}

export function main(argv: readonly string[] = process.argv.slice(2)): number {
    let base = 'origin/main';
    let root = REPO_ROOT;
    for (let i = 0; i < argv.length; i += 1) {
        const a = argv[i];
        if (a === '--base' || a === '--root') {
            const v = argv[i + 1];
            if (v === undefined || v === '') {
                process.stderr.write(`error: ${a} needs a value\n`);
                return 2;
            }
            if (a === '--base') base = v;
            else root = path.resolve(v);
            i += 1;
            continue;
        }
        process.stderr.write(`error: unknown argument ${String(a)}\n`);
        return 2;
    }
    if (_git(['rev-parse', '--verify', `${base}^{commit}`], root).status !== 0) {
        process.stderr.write(`error: base \`${base}\` does not resolve to a commit in ${root}\n`);
        return 2;
    }

    const findings: string[] = [];
    let scanned = 0;
    for (const file of Object.keys(VERSION_FIELDS)) {
        const shown = _git(['show', `${base}:./${file}`], root);
        const before = shown.status === 0 ? shown.stdout : null;
        const after = _readHead(root, file);
        if (before !== null || after !== null) scanned += 1;
        findings.push(...manifestDifferences(file, before, after));
    }
    for (const dir of WORKFLOW_TEMPLATE_DIRS) {
        const listed = _git(['ls-tree', '--full-tree', '--name-only', `${base}:./${dir}`], root);
        const atBase = listed.status === 0 ? listed.stdout.split('\n').filter((n) => n.endsWith('.yml')) : [];
        const headDir = path.join(root, dir);
        const atHead = fs.existsSync(headDir) ? fs.readdirSync(headDir).filter((n) => n.endsWith('.yml')) : [];
        for (const name of new Set([...atBase, ...atHead])) {
            const file = `${dir}/${name}`;
            const shown = _git(['show', `${base}:./${file}`], root);
            scanned += 1;
            findings.push(...workflowTemplateDifferences(file, shown.status === 0 ? shown.stdout : null, _readHead(root, file)));
        }
    }
    try {
        reportScanned({ gate: 'check_release_manifest_content', scanned, units: 'manifests', roots: [root] });
    } catch (err) {
        if (err instanceof DeadScopeError) {
            process.stderr.write(`${err.message}\n`);
            return 2;
        }
        throw err;
    }
    if (findings.length > 0) {
        process.stdout.write(
            `❌  release manifests differ from ${base} outside their version fields:\n` +
                findings.map((f) => `  · ${f}`).join('\n') +
                '\n  A release PR carries version bumps only. Land the other change on main via its own PR.\n',
        );
        return 1;
    }
    process.stdout.write(`✅  release manifests differ from ${base} in version fields only (${String(scanned)} read)\n`);
    return 0;
}

function _isCliEntry(): boolean {
    if (process.argv[1] === undefined) return false;
    if (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) return true;
    try {
        return fs.realpathSync(_HERE) === fs.realpathSync(path.resolve(process.argv[1]));
    } catch {
        return false;
    }
}

if (_isCliEntry()) {
    process.exit(main());
}
