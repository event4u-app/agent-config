import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { emitRound, type Finding } from '../../src/scripts/analysis_emit.js';
import { createRun, legalNext, transition, type ForwardState, type RunRecord } from '../../src/scripts/analysis_run.js';
import {
    VALIDATION_GATES,
    contentFailures,
    scriptGateRunner,
    validateEmitted,
    type GateRunner,
} from '../../src/scripts/analysis_validate.js';
import { estateFailures } from '../../src/scripts/_lib/estate_reconciliation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

let root: string;

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'analysis-validate-'));
});

afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
});

const FINDING: Finding = {
    id: 'f-scope',
    title: 'Doors print their scope',
    claim: 'No door resolves its scope before reading.',
    anchor: 'src/a.ts:1',
    tier: 'read',
    steps: [{ text: 'Print the scope line first', verify: '`npx vitest run tests/x.test.ts` -> 0' }],
};

const CHANGE_ROW = '| `src/b.ts` | script | an earlier scope printer, ADR-288 | optimize | read: `src/b.ts:1` |';

const SECTION = [
    '## Estate reconciliation',
    '',
    'Scope terms: `analysis`',
    'Net estate: +0 -0 (net 0)',
    '',
    '| Artefact | Kind | Why it exists | Disposition | Evidence |',
    '|---|---|---|---|---|',
    '| `src/a.ts` | script | introduced for the scope line | keep | read: `src/a.ts:1` |',
    CHANGE_ROW,
    '',
].join('\n');

function withEstate(body: string, section: string = SECTION): string {
    return body.replace('## Risk Register', `${section}\n## Risk Register`);
}

function emittedBody(findings: Finding[] = [FINDING], section: string = SECTION): string {
    const body = emitRound({ roundId: 'run-1', date: '2026-10-17', slug: 'analysis-round-1', readyAtZero: 0, treePin: 'a1b2c3d4e5', findings }).roadmaps[0]?.body;
    if (body === undefined) throw new Error('nothing emitted');
    return withEstate(body, section);
}

function emitted(findings: Finding[] = [FINDING]): string {
    for (const rel of ['src/a.ts', 'src/b.ts']) {
        fs.mkdirSync(path.join(root, path.dirname(rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), '');
    }
    const file = path.join(root, 'agents/roadmaps/road-to-analysis-round-1.md');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, emittedBody(findings));
    return file;
}

/** Carries an owner-decides row the way a run must: a deferred step held by an owner blocker. */
function held(body: string, artefact: string, opts: { n?: number; id?: string; owner?: string; state?: string } = {}): string {
    const n = String(opts.n ?? 9);
    const id = opts.id ?? `owner-call-${n}`;
    const hold = [
        `## Phase ${n} — Owner decisions`,
        '',
        `- [${opts.state ?? '~'}] **${n}.1** The owner decides on \`${artefact}\``,
        `      <!-- blocked-by: ${id} | asked: no — put to the owner at the next task boundary -->`,
        '',
        '## Blockers',
        '',
        `### blocker: ${id}`,
        '',
        '- **Status:** open',
        `- **Owner:** ${opts.owner ?? 'owner'}`,
        `- **Blocks:** ${n}.1`,
        '- **What to do:** decide the disposition the row proposes',
        '- **Resolved when:** the owner has answered',
        '',
    ].join('\n');
    return body.replace('## Risk Register', `${hold}\n## Risk Register`);
}

function runAt(target: ForwardState): { runDir: string; record: RunRecord } {
    let { runDir, record } = createRun(root, { runId: 'run-1', pins: { head: 'a1' }, tokenCap: 1000 });
    while (record.state !== target) record = transition(runDir, record, legalNext(record.state)[0] as ForwardState);
    return { runDir, record };
}

const passAll: GateRunner = () => ({ ok: true, detail: '' });

describe('deterministic validation before anything leaves the machine', () => {
    it('stops in emitted naming one unanchored claim and one step without verify', () => {
        const file = emitted();
        const broken = fs
            .readFileSync(file, 'utf8')
            .replace(' Evidence (read): `src/a.ts:1`.', '')
            .replace('\n      verify: `npx vitest run tests/x.test.ts` -> 0', '');
        fs.writeFileSync(file, broken);
        const { runDir, record } = runAt('emitted');
        const v = validateEmitted({ runDir, record, projectRoot: root, files: [file], councilDissent: false, runner: passAll });
        expect(v.record.state).toBe('emitted');
        expect(v.failures).toEqual([
            'road-to-analysis-round-1.md: claim of "Phase 1 — Doors print their scope" carries no anchor and tier',
            'road-to-analysis-round-1.md: step 1.1 has no verify: line',
        ]);
    });

    it('accepts a media anchor and names a malformed one', () => {
        const body = fs.readFileSync(emitted(), 'utf8');
        const media = body.replace('Evidence (read): `src/a.ts:1`', 'Evidence (read): `S1@01:05 #3`');
        expect(contentFailures(media, 'x.md', { councilDissent: false })).toEqual([]);
        const bad = body.replace('Evidence (read): `src/a.ts:1`', 'Evidence (read): `S1@1:5 #`');
        expect(contentFailures(bad, 'x.md', { councilDissent: false })).toEqual([
            'x.md: claim of "Phase 1 — Doors print their scope" carries a malformed media anchor `S1@1:5 #` (expected S<n>@mm:ss #tile)',
        ]);
    });

    it('refuses an emitted roadmap that carries no tree_pin', () => {
        const body = fs.readFileSync(emitted(), 'utf8');
        expect(body).toMatch(/^tree_pin: a1b2c3d4e5$/m);
        expect(contentFailures(body.replace(/^tree_pin: .*\n/m, ''), 'x.md', { councilDissent: false })).toEqual([
            'x.md: carries no tree_pin — an emitted roadmap names the HEAD it was verified against',
        ]);
    });

    it('requires a Dissent section when the council recorded dissent', () => {
        const file = emitted();
        expect(contentFailures(fs.readFileSync(file, 'utf8'), 'x.md', { councilDissent: true })).toEqual([
            'x.md: the council recorded dissent and the roadmap carries no "## Dissent" section',
        ]);
    });

    it('names a fixture finding not recovered and one the run invented', () => {
        const file = emitted();
        const { runDir, record } = runAt('emitted');
        const v = validateEmitted({
            runDir,
            record,
            projectRoot: root,
            files: [file],
            councilDissent: false,
            runner: passAll,
            recovery: { expected: ['f-scope', 'f-limits'], found: ['f-scope', 'f-extra'] },
        });
        expect(v.record.state).toBe('emitted');
        expect(v.failures).toEqual(['fixture finding f-limits not recovered', 'finding f-extra is not in the fixture']);
    });

    it('stops in emitted when a gate fails, naming the gate', () => {
        const file = emitted();
        const { runDir, record } = runAt('emitted');
        const runner: GateRunner = (gate) => (gate === 'check_estate_count' ? { ok: false, detail: 'active_roadmaps +1 without a reason' } : { ok: true, detail: '' });
        const v = validateEmitted({ runDir, record, projectRoot: root, files: [file], councilDissent: false, runner });
        expect(v.record.state).toBe('emitted');
        expect(v.failures).toEqual(['gate check_estate_count failed: active_roadmaps +1 without a reason']);
    });

    it('moves a clean emission to validated and runs every gate once', () => {
        const file = emitted();
        const { runDir, record } = runAt('emitted');
        const ran: string[] = [];
        const v = validateEmitted({
            runDir,
            record,
            projectRoot: root,
            files: [file],
            councilDissent: false,
            runner: (gate) => {
                ran.push(gate);
                return { ok: true, detail: '' };
            },
        });
        expect(v.failures).toEqual([]);
        expect(v.record.state).toBe('validated');
        expect(ran).toEqual([...VALIDATION_GATES]);
    });

    it('records on the validated transition every gate that checked nothing of the project', () => {
        const file = emitted();
        const { runDir, record } = runAt('emitted');
        const v = validateEmitted({
            runDir,
            record,
            projectRoot: root,
            files: [file],
            councilDissent: false,
            runner: (gate) => (gate === 'lint_plan_risk_register' ? { ok: true, skipped: true, detail: '' } : { ok: true, detail: '' }),
        });
        expect(v.record.state).toBe('validated');
        expect(v.unchecked).toEqual([
            "lint_roadmap_blockers read this package's tree, not the project's",
            'lint_plan_risk_register skipped',
            "check_references read this package's tree, not the project's",
            "check_estate_count read this package's tree, not the project's",
        ]);
        expect(v.record.history.at(-1)?.reason).toContain('lint_plan_risk_register skipped');
    });

    it('passes the real complexity and risk-register gates on an emitted roadmap', () => {
        const file = emitted();
        for (const gate of ['lint_roadmap_complexity', 'lint_plan_risk_register'] as const) {
            const res = scriptGateRunner(gate, { projectRoot: root, files: [file] });
            expect(res, `${gate}: ${res.detail}`).toMatchObject({ ok: true });
        }
    }, 60_000);
});
const STAGED = (disposition: string, net = 'Net estate: +0 -1 (net -1)'): string =>
    [
        '# Road to staged',
        '',
        '## Phase 1 — Deprecate',
        '',
        '- [ ] **1.1** Mark `src/b.ts` deprecated, naming `src/a.ts` and Phase 3',
        '',
        '## Phase 2 — Redirect',
        '',
        '- [ ] **2.1** Point every caller of `src/b.ts` at `src/a.ts`',
        '',
        '## Phase 3 — Remove',
        '',
        '- [ ] **3.1** Delete `src/b.ts` once no caller is left',
        '      <!-- blocked-by: release-after-b-deprecated | asked: no — put to the owner when the release ships -->',
        '',
        '## Blockers',
        '',
        '### blocker: release-after-b-deprecated',
        '',
        '- **Status:** open',
        '- **Owner:** the owner',
        '- **Blocks:** 3.1',
        '- **What to do:** ship a release that contains Phase 1, then resolve this blocker',
        '- **Resolved when:** a release containing Phase 1 has shipped',
        '',
        '## Estate reconciliation',
        '',
        'Scope terms: `staged`',
        net,
        '',
        '| Artefact | Kind | Why it exists | Disposition | Evidence |',
        '|---|---|---|---|---|',
        `| \`src/b.ts\` | script | an earlier printer | ${disposition} | read: \`src/b.ts:1\` |`,
        '| `src/a.ts` | script | the successor printer | keep | read: `src/a.ts:1` |',
        '',
        '## Risk Register',
        '',
    ].join('\n');

const STAGES = '(deprecate: Phase 1; redirect: Phase 2; remove: Phase 3)';


describe('a planning roadmap reconciles the estate it touches', () => {
    const swap = (row: string): string => emittedBody().replace(CHANGE_ROW, row);

    it('accepts the section and refuses a roadmap without one', () => {
        const body = emittedBody();
        expect(estateFailures(body, 'x.md')).toEqual([]);
        const failures = contentFailures(body.replace(SECTION, ''), 'x.md', { councilDissent: false });
        expect(failures).toHaveLength(1);
        expect(failures[0]).toMatch(/^x\.md: carries no "## Estate reconciliation" section/);
    });

    it.each([
        ['a roadmap cut', '| `agents/roadmaps/road-to-x.md` | roadmap | opened by round r1 | optimize | read: `agents/roadmaps/road-to-x.md:1` |', /is a roadmap/],
        ['a roadmap merged into a non-roadmap', '| `agents/roadmaps/road-to-x.md` | roadmap | opened by round r1 | merge → `src/a.ts` | read: `agents/roadmaps/road-to-x.md:1` |', /is a roadmap/],
        ['a roadmap dropped under another label', '| `agents/roadmaps/road-to-x.md` | other | stale | remove (deprecate: Phase 1; remove: Phase 2) | read: `agents/roadmaps/road-to-x.md:1` |', /is a roadmap/],
        ['a safety rule removed under its natural kind', '| `src/rules/non-destructive-by-default.md` | rule | the hard floor | remove (deprecate: Phase 1; remove: Phase 2) | read: `src/rules/non-destructive-by-default.md:1` |', /is a guard/],
        ['a startup copy of a safety rule under kind context', '| `src/agent-src/startup-contracts/rules/secret-vcs-guard.md` | context | startup copy | optimize | read: `src/agent-src/startup-contracts/rules/secret-vcs-guard.md:1` |', /is a guard/],
        ['the hard-floor mechanics', '| `src/agent-src/contexts/authority/destructive-mechanics.md` | context | hard-floor detail | optimize | read: `src/agent-src/contexts/authority/destructive-mechanics.md:1` |', /is a guard/],
        ['a hook script outside hooks/', '| `src/scripts/before_complete_hook.ts` | script | stop-slot check | optimize | read: `src/scripts/before_complete_hook.ts:1` |', /is a guard/],
        ['a gate config', '| `src/config/estate-count-budget.json` | other | the count floors | optimize | read: `src/config/estate-count-budget.json:1` |', /is a guard/],
        ['a guard folded away through the owner', '| `src/rules/non-destructive-by-default.md` | rule | the hard floor | owner-decides (proposes: merge into `src/rules/scope-control.md`) | read: `src/rules/non-destructive-by-default.md:1` |', /is a guard/],
        ['a guard removal proposed to the owner', '| `src/rules/g.md` | rule | refuses x | owner-decides (proposes: remove) | read: `src/rules/g.md:1` |', /is a guard/],
        ['a keep on inferred evidence', '| `src/b.ts` | script | an earlier printer | keep | inferred: `src/b.ts:1` |', /rests on inferred evidence/],
        ['a row that does not say why the artefact exists', '| `src/b.ts` | script | — | keep | read: `src/b.ts:1` |', /does not say why the artefact exists/],
        ['a change to a whole directory', '| `src/skills/` | other | every skill | optimize | read: `src/skills/foo/SKILL.md:1` |', /is a directory row/],
        ['an unstaged merge of a script', '| `src/b.ts` | script | an earlier printer | merge → `src/a.ts` | read: `src/b.ts:1` |', /merges without stages/],
        ['an unstaged removal', '| `src/b.ts` | script | an earlier printer | remove | read: `src/b.ts:1` |', /is not one of/],
        ['a removal pinned to a date', `| \`src/b.ts\` | script | an earlier printer | replace → \`src/a.ts\` (deprecate: Phase 1; redirect: Phase 1; remove: 2027-03-01) | read: \`src/b.ts:1\` |`, /is not one of/],
        ['an unknown kind', '| `src/b.ts` | widget | an earlier printer | keep | read: `src/b.ts:1` |', /has kind "widget"/],
    ])('refuses %s', (_label, row, expected) => {
        expect(estateFailures(swap(row), 'x.md')).toEqual(expect.arrayContaining([expect.stringMatching(expected)]));
    });

    it('recognises a guard by a mirrored rule name and by its body', () => {
        const mirror = swap('| `src/agent-src/x/secret-vcs-guard.md` | context | a copy | optimize | read: `src/agent-src/x/secret-vcs-guard.md:1` |');
        expect(estateFailures(mirror, 'x.md', { paths: ['src/rules/secret-vcs-guard.md'] })).toEqual(
            expect.arrayContaining([expect.stringMatching(/is a guard/)]),
        );
        const floor = swap('| `docs/notes/floor.md` | other | a written floor | optimize | read: `docs/notes/floor.md:1` |');
        const read = (rel: string): string | null => (rel === 'docs/notes/floor.md' ? '# Floor\n\n## Iron Law\n' : null);
        expect(estateFailures(floor, 'x.md', { read })).toEqual(expect.arrayContaining([expect.stringMatching(/is a guard/)]));
    });

    it('lets a run keep or propose to strengthen a guard, and keep or carry a roadmap', () => {
        const strengthen = '| `src/rules/non-destructive-by-default.md` | rule | the hard floor | owner-decides (proposes: strengthen — also name the publish button) | read: `src/rules/non-destructive-by-default.md:1` |';
        expect(estateFailures(held(swap(strengthen), 'src/rules/non-destructive-by-default.md'), 'x.md')).toEqual([]);
        const ownerRoadmap = '| `agents/roadmaps/road-to-x.md` | roadmap | opened by round r1 | owner-decides | read: `agents/roadmaps/road-to-x.md:1` |';
        expect(estateFailures(held(swap(ownerRoadmap), 'agents/roadmaps/road-to-x.md'), 'x.md')).toEqual([]);
        const carried = '| `agents/roadmaps/road-to-x.md` | roadmap | opened by round r1 | merge → `agents/roadmaps/road-to-analysis-round-1.md` | read: `agents/roadmaps/road-to-x.md:1` |';
        expect(estateFailures(swap(carried).replace('Net estate: +0 -0 (net 0)', 'Net estate: +0 -1 (net -1)'), 'x.md')).toEqual([]);
        expect(estateFailures(swap(`${CHANGE_ROW} <!-- ref-ignore -->`), 'x.md')).toEqual([]);
    });

    it('accepts a staged replacement held for a release, and refuses one that is not', () => {
        const has = (body: string, re: RegExp): void =>
            expect(estateFailures(body, 'x.md')).toEqual(expect.arrayContaining([expect.stringMatching(re)]));
        expect(estateFailures(STAGED(`replace → \`src/a.ts\` ${STAGES}`), 'x.md')).toEqual([]);
        expect(estateFailures(STAGED(`merge → \`src/a.ts\` ${STAGES}`), 'x.md')).toEqual([]);
        expect(estateFailures(STAGED('remove (deprecate: Phase 1; remove: Phase 3)'), 'x.md')).toEqual([]);
        has(STAGED('replace → `src/a.ts` (deprecate: Phase 1; remove: Phase 3)'), /names no redirect stage/);
        has(STAGED('replace → `src/a.ts` (deprecate: Phase 3; redirect: Phase 3; remove: Phase 3)'), /removes in or before the phase it deprecates/);
        has(STAGED('replace → `src/a.ts` (deprecate: Phase 1; redirect: Phase 2; remove: Phase 9)'), /names Phase 9, which this roadmap does not have/);
        has(
            STAGED(`replace → \`src/a.ts\` ${STAGES}`).replace('Mark `src/b.ts` deprecated', 'Write the deprecation note'),
            /deprecates in Phase 1, but Phase 1 has no step naming `src\/b\.ts`/,
        );
        has(
            STAGED(`replace → \`src/a.ts\` ${STAGES}`).replace('Point every caller of `src/b.ts` at `src/a.ts`', 'Point every caller at the successor'),
            /redirects in Phase 2, but Phase 2 has no step naming `src\/b\.ts` or its successor `src\/a\.ts`/,
        );
        has(STAGED(`replace → \`src/a.ts\` ${STAGES}`).replace(/\n {6}<!-- blocked-by[^\n]*/, ''), /without holding that step for a release/);
        has(STAGED(`replace → \`src/a.ts\` ${STAGES}`).replace('### blocker: release-after-b-deprecated', '### blocker: other'), /is not declared in this roadmap with a "Resolved when:" line naming a release/);
        has(STAGED(`replace → \`src/a.ts\` ${STAGES}`, 'Net estate: +0 -0 (net 0)'), /counts 0 removals, the table carries 1/);
    });

    it('recounts additions from the table and asks for a real growth reason', () => {
        const add = '| `src/scripts/_lib/analysis_scope.ts` | script | one scope resolver | new (replaces: none — no resolver exists) | executed: `grep -rln resolveScope src -> 0` |';
        const grown = swap(add);
        const net = (line: string): string => grown.replace('Net estate: +0 -0 (net 0)', line);
        expect(estateFailures(net('Net estate: +1 -0 (net +1) — growth: the scope line needs one resolver'), 'x.md')).toEqual([]);
        expect(estateFailures(net('Net estate: +1 -0 (net +1) — growth: tbd'), 'x.md')).toEqual([
            'x.md: the estate grows by 1 and the Net estate line gives no growth reason',
        ]);
        expect(estateFailures(grown, 'x.md')).toEqual([
            'x.md: the Net estate line counts 0 additions, the table carries 1 (new)',
            'x.md: the estate grows by 1 and the Net estate line gives no growth reason',
        ]);
        const dangling = add.replace('none — no resolver exists', '`src/zzz.ts`');
        expect(estateFailures(swap(dangling).replace('Net estate: +0 -0 (net 0)', 'Net estate: +1 -0 (net +1) — growth: one resolver'), 'x.md')).toEqual([
            'x.md: estate row `src/scripts/_lib/analysis_scope.ts` replaces `src/zzz.ts`, which is no row of this table',
        ]);
    });

    it('enumerates the area itself and refuses what the table leaves out', () => {
        const name = 'road-to-analysis-round-1.md';
        const paths = [
            'src/a.ts',
            'src/b.ts',
            'src/scripts/analysis_scope.ts',
            'src/domains/analysis-workbench/analyze/x/command.md',
            'agents/roadmaps/road-to-analysis-round-1.md',
            'agents/roadmaps/archive/road-to-analysis-old.md',
            'tests/scripts/analysis_x.test.ts',
            'src/skills/other/SKILL.md',
        ];
        expect(estateFailures(emittedBody(), name, { paths })).toEqual([
            `${name}: \`src/scripts/analysis_scope.ts\` matches a scope term and is not reconciled — give it a row, or a directory row \`<dir>/\` with keep`,
            `${name}: \`src/domains/analysis-workbench/analyze/x/command.md\` matches a scope term and is not reconciled — give it a row, or a directory row \`<dir>/\` with keep`,
        ]);
        const rows = [
            '| `src/scripts/analysis_scope.ts` | script | prints the scope line | keep | read: `src/scripts/analysis_scope.ts:1` |',
            '| `src/domains/analysis-workbench/` | other | the analysis doors | keep | read: `src/domains/analysis-workbench/analyze/x/command.md:1` |',
        ];
        expect(estateFailures(swap([CHANGE_ROW, ...rows].join('\n')), name, { paths })).toEqual([]);
        const empty = '## Estate reconciliation\n\nScope terms: `analysis`\nNet estate: +0 -0 (net 0)\n\nNo existing artefact in scope. Evidence (executed): `grep -rln analysis src -> 0`.\n';
        expect(estateFailures(emittedBody([FINDING], empty), name, { paths })).toEqual(
            expect.arrayContaining([`${name}: says no existing artefact is in scope, but 2 path(s) match its scope terms`]),
        );
    });

    it('binds the scope terms to the roadmap subject', () => {
        const terms = (line: string): string[] => estateFailures(emittedBody().replace('Scope terms: `analysis`', line), 'x.md');
        expect(terms('')).toEqual(expect.arrayContaining([expect.stringMatching(/carries no "Scope terms:/)]));
        expect(terms('Scope terms: `an`, `analysis`')).toEqual(['x.md: scope term "an" is shorter than 4 characters']);
        expect(terms('Scope terms: `zebra`')).toEqual([
            "x.md: no scope term occurs in the roadmap's title or file name — the inward search runs on what the roadmap is about",
        ]);
    });

    it('reconciles what a step touches and accounts for what a step creates', () => {
        const touches: Finding = { ...FINDING, steps: [{ text: 'Sharpen `src/c.ts`', verify: '`npx vitest run tests/x.test.ts` -> 0' }] };
        const all = (): boolean => true;
        expect(estateFailures(emittedBody([touches]), 'x.md', { exists: all })).toEqual([
            'x.md: step 1.1 names `src/c.ts`, which exists and is no row of the estate table — what a plan touches, it reconciles',
        ]);
        const creates: Finding = { ...FINDING, steps: [{ text: 'Add `src/scripts/_lib/analysis_scope.ts`', verify: '`npx vitest run tests/x.test.ts` -> 0' }] };
        const notNew = (p: string): boolean => p !== 'src/scripts/_lib/analysis_scope.ts';
        expect(estateFailures(emittedBody([creates]), 'x.md', { exists: notNew })).toEqual([
            'x.md: step 1.1 names `src/scripts/_lib/analysis_scope.ts`, which does not exist yet and is no `new` row of the estate table',
        ]);
        const add = '| `src/scripts/_lib/analysis_scope.ts` | script | one scope resolver | new (replaces: none — no resolver exists) | executed: `grep -rln resolveScope src -> 0` |';
        const accounted = emittedBody([creates])
            .replace(CHANGE_ROW, `${CHANGE_ROW}\n${add}`)
            .replace('Net estate: +0 -0 (net 0)', 'Net estate: +1 -0 (net +1) — growth: one resolver, none exists');
        expect(estateFailures(accounted, 'x.md', { exists: notNew })).toEqual([]);
        expect(estateFailures(emittedBody(), 'x.md', { exists: () => false })).toEqual([
            'x.md: estate row `src/a.ts` names `src/a.ts`, which does not exist — only a `new` row names something not yet there',
            'x.md: estate row `src/b.ts` names `src/b.ts`, which does not exist — only a `new` row names something not yet there',
        ]);
    });

    it('binds what a step does to the row of what it touches', () => {
        const step = (text: string): string => emittedBody([{ ...FINDING, steps: [{ text, verify: '`npx vitest run tests/x.test.ts` -> 0' }] }]);
        const guardKeep = '| `src/rules/non-destructive-by-default.md` | rule | the hard floor | keep | read: `src/rules/non-destructive-by-default.md:1` |';
        const withGuard = (body: string): string => body.replace(CHANGE_ROW, `${CHANGE_ROW}\n${guardKeep}`);
        const guardFailure =
            'x.md: step 1.1 names guard `src/rules/non-destructive-by-default.md` with a removing, moving or weakening verb — a run never removes, moves, merges or weakens a guard';
        expect(estateFailures(withGuard(step('Delete `src/rules/non-destructive-by-default.md`')), 'x.md')).toEqual([guardFailure]);
        expect(estateFailures(withGuard(step('Relax the threshold in `src/rules/non-destructive-by-default.md`')), 'x.md')).toEqual([guardFailure]);
        expect(estateFailures(withGuard(step('Name the publish button in `src/rules/non-destructive-by-default.md`')), 'x.md')).toEqual([]);
        expect(estateFailures(step('Delete `src/b.ts`'), 'x.md')).toEqual([
            'x.md: step 1.1 deletes `src/b.ts`, but its row says optimize — removing, merging or moving an artefact needs a staged merge, replace or remove row',
        ]);
        expect(estateFailures(step('Merge `src/b.ts` into `src/a.ts`'), 'x.md')).toEqual([
            'x.md: step 1.1 moves or merges `src/b.ts`, but its row says optimize — removing, merging or moving an artefact needs a staged merge, replace or remove row',
        ]);
        expect(estateFailures(step('Remove the stale branch from `src/b.ts`'), 'x.md')).toEqual([]);
        expect(estateFailures(step('Delete `agents/roadmaps/road-to-x.md`'), 'x.md')).toEqual([
            "x.md: step 1.1 deletes or moves roadmap `agents/roadmaps/road-to-x.md` — dropping a roadmap is the owner's decision; the run carries it or writes owner-decides",
        ]);
        expect(
            estateFailures(STAGED(`replace → \`src/a.ts\` ${STAGES}`).replace('**1.1** Mark `src/b.ts` deprecated, naming `src/a.ts` and Phase 3', '**1.1** Delete `src/b.ts`'), 'x.md'),
        ).toEqual(expect.arrayContaining(['x.md: step 1.1 deletes `src/b.ts` in Phase 1, but its row removes it in Phase 3']));
    });

    it('bounds a directory row to a subtree of the area', () => {
        const name = 'road-to-analysis-round-1.md';
        const paths = ['src/a.ts', 'src/b.ts', 'src/scripts/analysis_scope.ts', 'agents/roadmaps/road-to-analysis-old.md'];
        const blanket = [
            '| `src/` | other | the source tree | keep | read: `src/a.ts:1` |',
            '| `agents/roadmaps/` | roadmap | the roadmaps | keep | read: `agents/roadmaps/road-to-analysis-old.md:1` |',
        ];
        const root = (dir: string): string =>
            `${name}: estate row \`${dir}\` is a directory row whose path matches no scope term — a directory row names a subtree of the area, never a root`;
        expect(estateFailures(swap([CHANGE_ROW, ...blanket].join('\n')), name, { paths })).toEqual([
            root('src/'),
            root('agents/roadmaps/'),
            `${name}: \`src/scripts/analysis_scope.ts\` matches a scope term and is not reconciled — give it a row, or a directory row \`<dir>/\` with keep`,
            `${name}: \`agents/roadmaps/road-to-analysis-old.md\` matches a scope term and is not reconciled — a roadmap gets its own row`,
        ]);
        const sub = '| `src/scripts/` | other | the analysis scripts live here | keep | read: `src/scripts/analysis_scope.ts:1` |';
        expect(estateFailures(swap([CHANGE_ROW, sub].join('\n')), name, { paths })).toEqual(expect.arrayContaining([root('src/scripts/')]));
        const touched: Finding = { ...FINDING, steps: [{ text: 'Sharpen `src/domains/analysis-workbench/analyze/x/command.md`', verify: '`npx vitest run tests/x.test.ts` -> 0' }] };
        const dirKeep = '| `src/domains/analysis-workbench/` | other | the analysis doors | keep | read: `src/domains/analysis-workbench/analyze/x/command.md:1` |';
        expect(estateFailures(emittedBody([touched]).replace(CHANGE_ROW, `${CHANGE_ROW}\n${dirKeep}`), name, { exists: () => true })).toEqual([
            `${name}: step 1.1 names \`src/domains/analysis-workbench/analyze/x/command.md\`, which exists and is no row of the estate table — what a plan touches, it reconciles`,
        ]);
    });

    it('works on a project laid out differently from this suite', () => {
        const paths = ['app/Services/Foo.php', 'src/config/app.ts', 'src/a.ts', 'src/b.ts'];
        const all = (): boolean => true;
        const cfg = swap('| `src/config/app.ts` | config | the application settings | optimize | read: `src/config/app.ts:1` |');
        expect(estateFailures(cfg, 'x.md', { paths, exists: all })).toEqual([]);
        expect(estateFailures(cfg, 'x.md', { paths: [...paths, 'src/rules/a-rule.md'], exists: all })).toEqual(
            expect.arrayContaining([expect.stringMatching(/`src\/config\/app\.ts` is a guard/)]),
        );
        const touches: Finding = { ...FINDING, steps: [{ text: 'Sharpen `app/Services/Foo.php`', verify: '`npx vitest run tests/x.test.ts` -> 0' }] };
        expect(estateFailures(emittedBody([touches]), 'x.md', { paths, exists: all })).toEqual([
            'x.md: step 1.1 names `app/Services/Foo.php`, which exists and is no row of the estate table — what a plan touches, it reconciles',
        ]);
        const ci = swap('| `.github/workflows/ci.yml` | config | runs the tests | optimize | read: `.github/workflows/ci.yml:1` |');
        expect(estateFailures(ci, 'x.md', { paths, exists: all })).toEqual(expect.arrayContaining([expect.stringMatching(/is a guard/)]));
    });

    it('accepts an empty area, without enumeration, only on executed or read search evidence', () => {
        const empty = '## Estate reconciliation\n\nScope terms: `analysis`\nNet estate: +0 -0 (net 0)\n\nNo existing artefact in scope. Evidence (executed): `grep -rln analysis src agents/roadmaps -> 0`.\n';
        const body = emittedBody([FINDING], empty);
        expect(estateFailures(body, 'x.md')).toEqual([]);
        expect(estateFailures(body.replace('Evidence (executed)', 'Evidence (claimed)'), 'x.md')).toEqual([
            'x.md: lists no existing artefact and carries no executed or read search evidence that the area holds none',
        ]);
    });

    it('lets a sub-roadmap point at a reconciled sibling of the same emission, and nothing else', () => {
        const central = emittedBody();
        const sub = '# Road to sub\n\n## Estate reconciliation\n\nReconciled in `central.md`.\n\n## Risk Register\n';
        const siblings = new Map([['central.md', central], ['sub.md', sub]]);
        expect(estateFailures(sub, 'sub.md', { siblings })).toEqual([]);
        expect(estateFailures(sub, 'sub.md')).toEqual([
            'sub.md: points its estate reconciliation at `central.md`, which is not a reconciled roadmap of this emission',
        ]);
        const loop = new Map([['central.md', sub.replace('`central.md`', '`sub.md`')], ['sub.md', sub]]);
        expect(estateFailures(sub, 'sub.md', { siblings: loop })).toHaveLength(1);
    });

    it('carries every owner-decides row by a deferred step held by an owner blocker', () => {
        const row = '| `src/b.ts` | script | an earlier printer | owner-decides (proposes: merge into `src/a.ts`) | read: `src/b.ts:1` |';
        const body = swap(row);
        expect(estateFailures(held(body, 'src/b.ts'), 'x.md')).toEqual([]);
        expect(estateFailures(body, 'x.md')).toEqual([
            'x.md: estate row `src/b.ts` is owner-decides, but no deferred step `- [~]` names `src/b.ts` — the decision is carried by a [~] step held by an owner blocker, never left in the table alone',
        ]);
        expect(estateFailures(held(body, 'src/b.ts', { state: ' ' }), 'x.md')).toEqual([
            'x.md: estate row `src/b.ts` is owner-decides, but no deferred step `- [~]` names `src/b.ts` — the decision is carried by a [~] step held by an owner blocker, never left in the table alone',
        ]);
        expect(estateFailures(held(body, 'src/b.ts').replace(/\n {6}<!-- blocked-by[^\n]*/, ''), 'x.md')).toEqual([
            'x.md: estate row `src/b.ts` is owner-decides and its deferred step 9.1 carries no blocked-by marker — hold it on a `### blocker: <id>` whose Owner is the owner',
        ]);
        expect(estateFailures(held(body, 'src/b.ts', { owner: 'claude' }), 'x.md')).toEqual([
            'x.md: estate row `src/b.ts` is owner-decides and its deferred step 9.1 is held on blocker owner-call-9, which is not declared in this roadmap with "Owner:" maintainer, user or owner',
        ]);
    });

    it('the shared context defines the obligation, the foresight section and the stand-alone check', () => {
        const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');
        const ctx = read('src/agent-src/contexts/execution/estate-reconciliation.md');
        expect(ctx).toContain('## The section');
        expect(ctx).toContain('## Foresight');
        expect(ctx).toContain('A RUN NEVER REMOVES, MERGES, REPLACES OR WEAKENS A GUARD.');
        expect(ctx).toContain('analysis_validate --estate');
        expect(ctx).toContain('origin: <cluster>:<sub>');
        expect(read('src/agent-src/contexts/execution/analysis-loop.md')).toContain('estate-reconciliation.md');
    });
});
