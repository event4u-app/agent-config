#!/usr/bin/env tsx
/**
 * `check_roadmap_estate_section` — a roadmap lands with its estate reconciled.
 *
 * WHY THIS EXISTS
 * ---------------
 * A plan looks outward by nature: what to add.
 * `contexts/execution/estate-reconciliation.md` makes every roadmap producer
 * (`produces_roadmap: true`, held to it by `lint_roadmap_producers`) turn
 * inward, and `analysis_validate` checks the section inside the validate stage
 * and under `--estate`. But a producer that drafts its roadmap by hand runs a
 * check only if an instruction is followed. This gate needs no instruction,
 * and no signal from the producer beyond what it leaves in the file:
 *
 *   - a PRODUCED roadmap a change ADDS is checked —
 *     one whose frontmatter declares `origin: <cluster>:<sub>`, that carries
 *     `ENC1:` provenance, names a producer command, or already carries the
 *     section. The signal is wide on purpose: a producer that forgets
 *     `origin:` still cites itself. A roadmap that names a producer but plans
 *     nothing declares `estate_exempt: <reason, ≥ 20 chars>`, visible in the
 *     diff;
 *   - a hand-written roadmap that names no producer, and an automatic
 *     `-carried` follow-up (`parent_roadmap:`), are not this gate's business:
 *     the follow-up carries work its parent already reconciled;
 *   - a produced roadmap a change MODIFIES is checked when the change adds a
 *     phase, adds steps, or touches the section — so a merge-into-existing or
 *     an arrival round is read too. Existing roadmaps are never retro-fitted.
 *
 * The change is read from the merge base to the WORKING TREE, untracked files
 * included, so local `task ci` sees a roadmap the agent drafted and nobody has
 * committed. A rename or a move (to `later/` and back) is diffed against the
 * file's OLD content, so a pure move adds no line and is not checked.
 * Archived, skipped and stub roadmaps and READMEs are out of scope.
 *
 * Exit codes: 0 pass, 1 violation, 2 nothing could be read (no base ref, git
 * failed) — a diff gate with no diff would pass every tree.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { ESTATE_HEADING, estateFailures, trackedPaths } from './_lib/estate_reconciliation.js';
import { parseGateArgs } from './_lib/gate_args.js';
import { GateLedger } from './_lib/gate_ledger.js';
import { runGateCli, runSelfTest, type SelfTestCase } from './_lib/gate_self_test.js';
import { resolveBaseRef } from './_lib/ratchet_base_ref.js';
import { DeadScopeError, reportScanned } from './_lib/scan_scope.js';

const GATE = 'check_roadmap_estate_section';
const ROADMAPS_REL = 'agents/roadmaps';
const SCRIPT_REL = 'src/scripts/check_roadmap_estate_section.ts';
const SCRIPT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXEMPT_RE = /^estate_exempt:\s*(\S.{19,})$/m;
const PHASE_ID_RE = /^## Phase (\d+)/;
const STEP_ID_RE = /^- \[[ x~-]\] \*\*(\d+\.\d+)/;
const SELF_TEST_MIN_CASES = 16;
const SELF_TEST_MIN_REJECT = 9;
/**
 * The roadmap producers by name: the colon names are distinctive on their own,
 * the two bare names count only as a slash command.
 */
const PRODUCER_RE =
    /\b(?:analyze:(?:reference|and-optimize|inbox|conformance|post|roadmap-repos)|feature:(?:plan|roadmap)|roadmap:(?:create|materialize)|challenge-me:founder)\b|\/(?:implement-ticket|jira-ticket)\b/;
const ORIGIN_RE = /^origin:\s*\S/m;
const CARRIED_RE = /^parent_roadmap:\s*\S/m;

function frontmatter(body: string): string {
    if (!body.startsWith('---\n')) return '';
    const end = body.indexOf('\n---', 3);
    return end < 0 ? '' : body.slice(0, end);
}

/** A roadmap a producer wrote, or one already carrying the section. */
export function isPlanningRoadmap(body: string): boolean {
    return (
        ORIGIN_RE.test(frontmatter(body)) ||
        /\bENC1:/.test(body) ||
        PRODUCER_RE.test(body) ||
        body.split('\n').some((l) => l.trimEnd() === ESTATE_HEADING)
    );
}

function ids(body: string, re: RegExp): Set<string> {
    const out = new Set<string>();
    for (const l of body.split('\n')) {
        const m = re.exec(l);
        if (m !== null) out.add(m[1] as string);
    }
    return out;
}

/** The section's text, or null; a change touches it when this differs. */
function sectionText(body: string): string | null {
    const lines = body.split('\n');
    const start = lines.findIndex((l) => l.trimEnd() === ESTATE_HEADING);
    if (start < 0) return null;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => l.startsWith('## '));
    return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

export interface ChangedRoadmap {
    rel: string;
    status: 'A' | 'M';
    body: string;
    /**
     * The body at the merge base — under the OLD path for a rename or a move —
     * or null for a roadmap the change adds.
     */
    prev: string | null;
}

export function classify(c: ChangedRoadmap): 'check' | 'exempt' | 'out_of_scope' {
    if (!c.rel.endsWith('.md') || /\/(?:archive|skipped|stubs)\//.test(c.rel) || path.basename(c.rel).toLowerCase() === 'readme.md') {
        return 'out_of_scope';
    }
    if (!isPlanningRoadmap(c.body) || (c.status === 'A' && CARRIED_RE.test(c.body))) return 'out_of_scope';
    if (EXEMPT_RE.test(c.body)) return 'exempt';
    if (c.status === 'A' || c.prev === null) return 'check';
    const prev = c.prev;
    // Extension is judged by identity, not by diff lines: a ticked checkbox or a
    // reworded step keeps its id, and a moved file keeps all of them.
    const grew = (re: RegExp): boolean => {
        const before = ids(prev, re);
        return [...ids(c.body, re)].some((id) => !before.has(id));
    };
    return grew(PHASE_ID_RE) || grew(STEP_ID_RE) || sectionText(c.body) !== sectionText(prev) ? 'check' : 'out_of_scope';
}

export interface FileResult {
    rel: string;
    verdict: 'checked' | 'exempt' | 'out_of_scope';
    failures: string[];
}

/** The gate's whole decision. Pure apart from the callbacks. */
export function checkChanged(
    changed: readonly ChangedRoadmap[],
    exists: (relPath: string) => boolean,
    paths: readonly string[] | null,
    read: (relPath: string) => string | null = () => null,
): FileResult[] {
    const verdicts = changed.map((c) => [c, classify(c)] as const);
    const siblings = new Map(verdicts.filter(([, v]) => v === 'check').map(([c]) => [path.basename(c.rel), c.body] as const));
    return verdicts.map(([c, v]) => {
        if (v !== 'check') return { rel: c.rel, verdict: v, failures: [] };
        const failures = estateFailures(c.body, path.basename(c.rel), { siblings, exists, read, ...(paths === null ? {} : { paths }) });
        return { rel: c.rel, verdict: 'checked', failures };
    });
}

function repoRootFrom(start: string): string {
    let dir = path.resolve(start);
    for (;;) {
        if (fs.existsSync(path.join(dir, ROADMAPS_REL))) return dir;
        const up = path.dirname(dir);
        if (up === dir) return path.resolve(start);
        dir = up;
    }
}

/** The roadmaps changed between the merge base of `ref` and the working tree; null when git fails. */
function readChange(root: string, ref: string): ChangedRoadmap[] | null {
    const git = (args: string[]) => spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const mb = git(['merge-base', ref, 'HEAD']);
    if (mb.status !== 0) return null;
    const base = mb.stdout.trim();
    const diff = git(['diff', '--name-status', '--find-renames', '--diff-filter=ADMR', base, '--', ROADMAPS_REL]);
    const untracked = git(['ls-files', '--others', '--exclude-standard', '--', ROADMAPS_REL]);
    if (diff.status !== 0 || untracked.status !== 0) return null;
    const atBase = (rel: string): string | null => {
        const r = git(['show', `${base}:${rel}`]);
        return r.status === 0 ? r.stdout : null;
    };
    const load = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8');
    const added: string[] = [];
    const deleted = new Map<string, string>(); // basename → path at base, for a move git did not pair
    const out: ChangedRoadmap[] = [];
    for (const line of diff.stdout.split('\n')) {
        const cols = line.split('\t');
        const code = cols[0] ?? '';
        if (code === 'D') {
            if (cols[1] !== undefined) deleted.set(path.basename(cols[1]), cols[1]);
            continue;
        }
        const rel = code.startsWith('R') ? cols[2] : cols[1];
        if (rel === undefined || !fs.existsSync(path.join(root, rel))) continue;
        if (code === 'A') {
            added.push(rel);
            continue;
        }
        const prev = atBase(code.startsWith('R') ? (cols[1] as string) : rel);
        out.push({ rel, status: 'M', body: load(rel), prev });
    }
    added.push(...untracked.stdout.split('\n').filter((l) => l !== ''));
    for (const rel of added) {
        // A move git did not pair as a rename (a plain `mv`, or an edit too large
        // for its similarity score) is still a move when a roadmap of the same
        // name left another folder: compare with that old content.
        const from = deleted.get(path.basename(rel));
        const prev = from === undefined ? null : atBase(from);
        out.push({ rel, status: prev === null ? 'A' : 'M', body: load(rel), prev });
    }
    return out;
}

// --- self-test -------------------------------------------------------------

const VALID = [
    '---',
    'origin: analyze:inbox',
    '---',
    '# Road to loop tidy',
    '',
    '## Phase 1 — Tidy',
    '',
    '- [ ] **1.1** Sharpen `src/skills/loop-a/SKILL.md`',
    '',
    ESTATE_HEADING,
    '',
    'Scope terms: `loop`',
    'Net estate: +0 -0 (net 0)',
    '',
    '| Artefact | Kind | Why it exists | Disposition | Evidence |',
    '|---|---|---|---|---|',
    '| `src/skills/loop-a/SKILL.md` | skill | the loop checklist | optimize | read: `src/skills/loop-a/SKILL.md:1` |',
    '| `src/rules/loop-guard.md` | rule | refuses unbounded loops | keep | read: `src/rules/loop-guard.md:1` |',
    '',
].join('\n');
/** An existing produced roadmap that predates the section (as every roadmap in the tree does). */
const HAND = '---\norigin: analyze:inbox\n---\n# Road to hand\n\n## Phase 1 — x\n\n- [ ] **1.1** y\n';
const HAND_REL = `${ROADMAPS_REL}/road-to-hand.md`;

function fixture(change: Readonly<Record<string, string>>, opts: { commit: boolean; base?: string; remove?: readonly string[] }): number {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'estate-section-'));
    try {
        const run = (...args: string[]): void => {
            const r = spawnSync('git', args, { cwd: dir, encoding: 'utf-8' });
            if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
        };
        const write = (rel: string, body: string): void => {
            const abs = path.join(dir, rel);
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, body, 'utf-8');
        };
        run('init', '-q', '-b', 'main');
        run('config', 'user.email', 'estate@test.local');
        run('config', 'user.name', 'estate');
        run('config', 'commit.gpgsign', 'false');
        write('src/skills/loop-a/SKILL.md', '# loop a\n');
        write('src/rules/loop-guard.md', '# Loop guard\n');
        write(HAND_REL, HAND);
        run('add', '-A');
        run('commit', '-qm', 'base');
        run('checkout', '-qb', 'feat/change');
        for (const rel of opts.remove ?? []) fs.rmSync(path.join(dir, rel));
        for (const [rel, body] of Object.entries(change)) write(rel, body);
        if (opts.commit) {
            run('add', '-A');
            run('commit', '-qm', 'change');
        }
        return runGateCli(SCRIPT_ROOT, SCRIPT_REL, ['--base', opts.base ?? 'main'], dir);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

function selfTest(): number {
    const tidy = `${ROADMAPS_REL}/road-to-loop-tidy.md`;
    const cases: SelfTestCase[] = [
        {
            name: 'added produced roadmap without the section → reject',
            expect: 'reject',
            names: /carries no "## Estate reconciliation" section/,
            run: () => fixture({ [tidy]: '---\norigin: analyze:inbox\n---\n# Road to loop tidy\n\n## Phase 1 — x\n\n- [ ] **1.1** y\n' }, { commit: true }),
        },
        {
            name: 'added roadmap stamped origin: feature:plan without the section → reject (every producer, not only analysis)',
            expect: 'reject',
            names: /road-to-loop-tidy\.md: carries no "## Estate reconciliation" section/,
            run: () => fixture({ [tidy]: '---\norigin: feature:plan\n---\n# Road to loop tidy\n\n## Phase 1 — x\n\n- [ ] **1.1** y\n' }, { commit: true }),
        },
        {
            name: 'an owner-decides row no deferred step carries → reject',
            expect: 'reject',
            names: /is owner-decides, but no deferred step/,
            run: () =>
                fixture({ [tidy]: VALID.replace('the loop checklist | optimize', 'the loop checklist | owner-decides (proposes: fold into the loop guard)') }, { commit: true }),
        },
        {
            name: 'the same owner-decides row carried by a [~] step held on an owner blocker → accept',
            expect: 'accept',
            run: () =>
                fixture(
                    {
                        [tidy]: VALID.replace('the loop checklist | optimize', 'the loop checklist | owner-decides (proposes: fold into the loop guard)').replace(
                            '- [ ] **1.1** Sharpen `src/skills/loop-a/SKILL.md`',
                            [
                                '- [~] **1.1** The owner decides on `src/skills/loop-a/SKILL.md`',
                                '      <!-- blocked-by: owner-loop-a | asked: no — put to the owner at the next task boundary -->',
                                '',
                                '## Blockers',
                                '',
                                '### blocker: owner-loop-a',
                                '',
                                '- **Status:** open',
                                '- **Owner:** owner',
                                '- **Blocks:** 1.1',
                                '- **What to do:** decide whether the checklist folds into the guard',
                                '- **Resolved when:** the owner has answered',
                            ].join('\n'),
                        ),
                    },
                    { commit: true },
                ),
        },
        {
            name: 'added hand-written roadmap that names no producer → accept (not this gate’s business)',
            expect: 'accept',
            run: () => fixture({ [`${ROADMAPS_REL}/road-to-chores.md`]: '# Road to chores\n\n## Phase 1 — x\n\n- [ ] **1.1** y\n' }, { commit: true }),
        },
        {
            name: 'a step deleting an artefact its row keeps → reject',
            expect: 'reject',
            names: /step 1\.1 deletes `src\/skills\/loop-a\/SKILL\.md`, but its row says optimize/,
            run: () => fixture({ [tidy]: VALID.replace('Sharpen `src/skills/loop-a/SKILL.md`', 'Delete `src/skills/loop-a/SKILL.md`') }, { commit: true }),
        },
        {
            name: 'added roadmap reconciling every path its scope term matches → accept',
            expect: 'accept',
            run: () => fixture({ [tidy]: VALID }, { commit: true }),
        },
        {
            name: 'a path matching the scope term left out of the table → reject',
            expect: 'reject',
            names: /`src\/rules\/loop-guard\.md` matches a scope term and is not reconciled/,
            run: () => fixture({ [tidy]: VALID.replace(/\| `src\/rules\/loop-guard\.md`[^\n]*\n/, '') }, { commit: true }),
        },
        {
            name: 'a guard proposed for removal → reject',
            expect: 'reject',
            names: /is a guard/,
            run: () =>
                fixture({ [tidy]: VALID.replace('refuses unbounded loops | keep', 'refuses unbounded loops | owner-decides (proposes: remove)') }, { commit: true }),
        },
        {
            name: 'added roadmap declaring a reasoned exemption → accept',
            expect: 'accept',
            run: () =>
                fixture({ [`${ROADMAPS_REL}/road-to-note.md`]: '---\nestate_exempt: a retro note that only cites the inbox door\n---\n# Road to note\n\nAfter /analyze:inbox.\n' }, { commit: true }),
        },
        {
            name: 'a phase added to an existing produced roadmap without the section → reject',
            expect: 'reject',
            names: /road-to-hand\.md: carries no "## Estate reconciliation" section/,
            run: () => fixture({ [HAND_REL]: `${HAND}\n## Phase 2 — z\n\n- [ ] **2.1** w\n` }, { commit: true }),
        },
        {
            name: 'an edit and a ticked checkbox on an existing produced roadmap → accept',
            expect: 'accept',
            run: () => fixture({ [HAND_REL]: HAND.replace('- [ ] **1.1** y', '- [x] **1.1** y.') }, { commit: true }),
        },
        {
            name: 'an existing produced roadmap parked in later/ with git mv → accept (a move adds nothing)',
            expect: 'accept',
            run: () => fixture({ [`${ROADMAPS_REL}/later/road-to-hand.md`]: HAND }, { commit: true, remove: [HAND_REL] }),
        },
        {
            name: 'the same park as a plain, uncommitted mv → accept (paired with the deleted path)',
            expect: 'accept',
            run: () => fixture({ [`${ROADMAPS_REL}/later/road-to-hand.md`]: HAND }, { commit: false, remove: [HAND_REL] }),
        },
        {
            name: 'an uncommitted draft without the section → reject (the working tree is read)',
            expect: 'reject',
            names: /road-to-loop-tidy\.md: carries no "## Estate reconciliation" section/,
            run: () => fixture({ [tidy]: '---\norigin: analyze:inbox\n---\n# Road to loop tidy\n' }, { commit: false }),
        },
        {
            name: 'a base ref that does not resolve → refuse',
            expect: 'refuse',
            run: () => fixture({}, { commit: false, base: 'no-such-ref' }),
        },
    ];
    return runSelfTest({ gate: GATE, cases, exit: { finding: 1, cannot_run: 2 }, minCases: SELF_TEST_MIN_CASES, minRejectCases: SELF_TEST_MIN_REJECT });
}

// --- main ------------------------------------------------------------------

export function main(argv: readonly string[] = process.argv.slice(2)): number {
    const parsed = parseGateArgs(GATE, argv, { 'self-test': { type: 'boolean' }, base: { type: 'string' } });
    if (!parsed.ok) {
        process.stderr.write(`❌  ${parsed.message}\n`);
        return 2;
    }
    if (parsed.values['self-test'] === true) return selfTest();
    const root = repoRootFrom(process.cwd());
    const ref = parsed.values.base ?? resolveBaseRef(root);
    if (ref === null) {
        process.stderr.write(`❌  ${GATE}: no base ref resolved — name one with --base origin/main.\n`);
        return 2;
    }
    const changed = readChange(root, ref);
    if (changed === null) {
        process.stderr.write(`❌  ${GATE}: git could not diff against ${ref} — nothing was checked.\n`);
        return 2;
    }
    const read = (rel: string): string | null => {
        try {
            return fs.readFileSync(path.join(root, rel), 'utf8');
        } catch {
            return null;
        }
    };
    const results = checkChanged(changed, (rel) => fs.existsSync(path.join(root, rel)), trackedPaths(root), read);

    const ledger = new GateLedger(GATE);
    if (results.length > 0) ledger.plan(results.map((r) => r.rel));
    for (const r of results) {
        if (r.verdict === 'out_of_scope') ledger.outOfScope(r.rel, 'not_applicable_kind');
        else if (r.verdict === 'exempt') ledger.skip(r.rel, 'declared_exemption');
        else if (r.failures.length > 0) ledger.fail(r.rel, `${String(r.failures.length)} estate finding(s)`);
        else ledger.complete(r.rel);
    }
    try {
        reportScanned({
            gate: GATE,
            scanned: results.filter((r) => r.verdict === 'checked').length,
            units: 'added or extended produced roadmap(s)',
            roots: [ROADMAPS_REL],
            allowEmpty: 'EMPTY_VALID: a change that adds or extends no produced roadmap has nothing to check',
        });
    } catch (err) {
        if (err instanceof DeadScopeError) {
            process.stderr.write(`❌  ${GATE}: ${err.message}\n`);
            return 2;
        }
        throw err;
    }
    ledger.report((chunk) => process.stderr.write(chunk));
    const failures = results.flatMap((r) => r.failures);
    if (failures.length === 0) {
        process.stdout.write(`✅  ${GATE}: every added or extended produced roadmap reconciles its estate.\n`);
        return 0;
    }
    for (const f of failures) process.stderr.write(`❌  ${f}\n`);
    process.stderr.write(
        `\n    See contexts/execution/estate-reconciliation.md for the section's shape. A roadmap that names a\n    producer but plans nothing declares \`estate_exempt: <reason>\` in its frontmatter instead.\n`,
    );
    return 1;
}

function isCliEntry(): boolean {
    const entry = process.argv[1];
    if (entry === undefined) return false;
    return pathToFileURL(path.resolve(entry)).href === pathToFileURL(fileURLToPath(import.meta.url)).href;
}

if (isCliEntry()) process.exit(main());
