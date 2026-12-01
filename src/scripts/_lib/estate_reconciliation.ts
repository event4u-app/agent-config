/**
 * estate_reconciliation.ts — the inward half of a planning roadmap.
 *
 * A planning analysis looks outward by nature. This module checks the
 * `## Estate reconciliation` section that makes it look inward. Three things
 * are NOT taken from the analyst's word:
 *
 *   - what is in the area: the caller passes the tracked paths, and every
 *     path matching a scope term must be covered by a row;
 *   - what class a row is: guards and roadmaps are recognised by path, by a
 *     basename shared with a rule, and by the file body, whatever the Kind cell
 *     says;
 *   - what the plan creates, touches and does: read from the plan's own step
 *     lines, and a step that deletes, moves or merges an artefact must agree
 *     with that artefact's row (and never touch a guard that way);
 *   - that an owner decision is carried: an `owner-decides` row needs a
 *     deferred `[~]` step naming the artefact, held by a blocker whose Owner
 *     is the owner, so the decision is neither dropped nor auto-carried.
 *
 * Pure apart from `trackedPaths`, which is the one I/O helper callers use to
 * obtain the path list.
 *
 * The obligation and the section's shape: `contexts/execution/estate-reconciliation.md`.
 * Consumers: `analysis_validate` (the validate stage and `--estate`, any
 * project) and `check_roadmap_estate_section` (CI over the produced roadmaps a
 * change adds or extends).
 */
import { spawnSync } from 'node:child_process';

import { EVIDENCE_TIERS } from '../analysis_ledger.js';

export const ESTATE_HEADING = '## Estate reconciliation';
export const ESTATE_KINDS = ['skill', 'rule', 'command', 'context', 'guideline', 'script', 'config', 'guard', 'roadmap', 'test', 'other'] as const;

/**
 * Artefacts that refuse something. Conservative on purpose: a false positive
 * costs one `keep`, a false negative could lower a floor.
 *
 * Universal: guards in any project layout.
 */
export const UNIVERSAL_GUARD_RES: readonly RegExp[] = [
    /^\.github\/workflows\//,
    /^\.gitlab-ci\.ya?ml$/,
    /^\.(?:husky|githooks)\//,
    /(?:^|\/)(?:check|lint)_[^/]+\.[A-Za-z0-9]+$/,
    /(?:^|\/)scripts\/(?:[^/]+\/)*[^/]*(?:hook|gate|guard)[^/]*\.[A-Za-z0-9]+$/,
    /(?:^|\/)scripts\/hooks\//,
    /^(?:Taskfile\.ya?ml|Makefile)$/,
    /^taskfiles\//,
];
/** Guards only in this suite's layout; elsewhere `src/config/` is ordinary application config. */
export const SUITE_GUARD_RES: readonly RegExp[] = [
    /^src\/rules\//,
    /^src\/agent-src\/startup-contracts\//,
    /^src\/agent-src\/contexts\/authority\//,
    /^src\/config\//,
];
const SUITE_MARKER_RE = /^src\/(?:agent-src|rules)\//;
const GUARD_BODY_RES: readonly RegExp[] = [/^#{1,6} (?:The )?Iron Laws?\b/m, /\bfail_closed\b/];
const RULE_PATH_RE = /^src\/rules\/([^/]+\.md)$/;
const ROADMAP_PATH_RE = /^agents\/roadmaps\//;
/**
 * Paths a step can name that are estate, used to find what a plan creates or
 * touches: recognised by shape, in any layout — a relative path with at least
 * one directory and an extension, no whitespace, outside agent state and
 * build output.
 */
const ESTATE_PATH_RE =
    /^(?!\/|\.{1,2}\/|[a-z][\w+.-]*:\/\/|agents\/|dist\/|build\/|node_modules\/|vendor\/)[\w@.+-]+(?:\/[\w@.+-]+)+\.[A-Za-z0-9]+$|^(?:Taskfile\.ya?ml|Makefile)$/;
/** Verbs that delete an artefact when it is their direct object. */
const DELETE_VERBS = String.raw`delete|remove|drop|retire|unlink|git rm|rm|get rid of`;
/** Verbs that move or fold an artefact away when it is their direct object. */
const MOVE_VERBS = String.raw`merge|fold|move|rename|replace|archive`;
const OBJECT_FILLER = String.raw`(?:the\s+)?(?:(?:file|directory|folder|rule|skill|script|context|guideline|command|guard|roadmap|config)\s+)?(?:at\s+)?`;
/** Any of these anywhere in a step that names a guard refuses the step: the run states guard work as strengthening. */
const GUARD_HARM_RE =
    /\b(?:delete|remove|drop|retire|unlink|rm|get rid of|merge|fold|move|rename|replace|archive|weaken|relax|loosen|disable|lower|bypass|skip|soften|narrow|exempt)\b/i;
/** Tracked paths that are never enumerated as estate in scope. */
const ENUM_SKIP_RE =
    /^(?:tests?\/|vendor\/|node_modules\/|dist\/|build\/|\.(?:claude|augment|cursor|clinerules|windsurf|git)[^/]*\/|agents\/(?!roadmaps\/)|agents\/roadmaps\/(?:archive|skipped|stubs)\/|agents\/roadmaps\/.+\/.+\/)/;
const TOUCH_SKIP_RE = /^tests?\//;

const STEP_RE = /^- \[[ x~-]\] \*\*(\d+\.\d+)/;
const TERMS_RE = /^Scope terms: (`[^`]+`(?:, `[^`]+`)*)$/;
const NET_RE = /^Net estate: \+(\d+) -(\d+) \(net ([+-]?\d+)\)(?: — growth: (.*))?$/;
const EMPTY_RE = /^No existing artefact in scope\./;
const EMPTY_EVIDENCE_RE = /^No existing artefact in scope\. Evidence \((?:executed|read)\): `[^`]+`/;
const POINTER_RE = /^Reconciled in `([^`]+)`\.$/;
const ROW_EVIDENCE_RE = new RegExp(`^(${EVIDENCE_TIERS.join('|')}): \`[^\`]+\`$`);
const STAGES = String.raw`\(deprecate: Phase (\d+); (?:redirect: Phase (\d+); )?remove: Phase (\d+)\)`;
const MERGE_RE = new RegExp(String.raw`^merge → \`([^\`]+)\`(?: ${STAGES})?$`);
const REPLACE_RE = new RegExp(String.raw`^replace → \`([^\`]+)\` ${STAGES}$`);
const REMOVE_RE = new RegExp(String.raw`^remove ${STAGES}$`);
const OWNER_RE = /^owner-decides(?: \(proposes: (.+)\))?$/;
const STRENGTHEN_RE = /^strengthen — \S.{9,}$/;
const NEW_RE = /^new \(replaces: (?:`([^`]+)`|none — (.+))\)$/;
const NO_REASON_RE = /^(?:|-|—|\?|tbd|todo|n\/a|none|unknown)$/i;
const MIN_TERM = 4;
const MAX_LISTED = 20;
const DISPOSITION_LIST =
    'keep, optimize, merge → `<target>` [(deprecate: Phase <n>; redirect: Phase <n>; remove: Phase <n>)], replace → `<successor>` (deprecate: Phase <n>; redirect: Phase <n>; remove: Phase <n>), remove (deprecate: Phase <n>; remove: Phase <n>), owner-decides [(proposes: …)], new (replaces: `<row>` | none — <reason>)';

interface Stages {
    deprecate: number;
    redirect: number | null;
    remove: number;
}

type Disposition =
    | { k: 'keep' | 'optimize' }
    | { k: 'owner-decides'; proposes: string | null }
    | { k: 'merge'; into: string; stages: Stages | null }
    | { k: 'replace'; into: string; stages: Stages }
    | { k: 'remove'; stages: Stages }
    | { k: 'new'; replaces: string | null; reason: string | null };

const REMOVING: ReadonlySet<string> = new Set(['merge', 'replace', 'remove']);

function stagesAt(m: RegExpExecArray, first: number): Stages {
    const redirect = m[first + 1];
    return { deprecate: Number(m[first]), redirect: redirect === undefined ? null : Number(redirect), remove: Number(m[first + 2]) };
}

function parseDisposition(text: string): Disposition | null {
    if (text === 'keep' || text === 'optimize') return { k: text };
    const owner = OWNER_RE.exec(text);
    if (owner !== null) return { k: 'owner-decides', proposes: owner[1] ?? null };
    const merge = MERGE_RE.exec(text);
    if (merge !== null) return { k: 'merge', into: merge[1] as string, stages: merge[2] === undefined ? null : stagesAt(merge, 2) };
    const rep = REPLACE_RE.exec(text);
    if (rep !== null) return { k: 'replace', into: rep[1] as string, stages: stagesAt(rep, 2) };
    const rem = REMOVE_RE.exec(text);
    if (rem !== null) return { k: 'remove', stages: stagesAt(rem, 1) };
    const nw = NEW_RE.exec(text);
    if (nw !== null) return { k: 'new', replaces: nw[1] ?? null, reason: nw[2] ?? null };
    return null;
}

/** The repo-relative tracked and untracked-unignored paths of `root`; null when git cannot answer. */
export function trackedPaths(root: string): string[] | null {
    const res = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (res.status !== 0) return null;
    return res.stdout.split('\n').filter((l) => l !== '');
}

function baseName(p: string): string {
    return p.split('/').pop() as string;
}

function matchesTerm(p: string, terms: readonly string[]): boolean {
    const segments = p.toLowerCase().split('/').map((s) => s.replace(/\.[^.]+$/, ''));
    return terms.some((t) => segments.some((s) => s.includes(t)));
}

/** Paths in scope: tracked, estate-shaped, matching a term, not the roadmap itself or a sibling. */
export function estateCandidates(paths: readonly string[], terms: readonly string[], exclude: ReadonlySet<string>): string[] {
    return paths.filter(
        (p) => !ENUM_SKIP_RE.test(p) && !(ROADMAP_PATH_RE.test(p) && exclude.has(baseName(p))) && matchesTerm(p, terms),
    );
}

/**
 * A path is covered by its own row, or by a directory row that keeps a subtree
 * matching a scope term. A roadmap is never covered by a directory row: each
 * open or parked roadmap in the area is questioned on its own.
 */
function covered(p: string, artefacts: ReadonlySet<string>, terms: readonly string[]): boolean {
    if (artefacts.has(p)) return true;
    if (ROADMAP_PATH_RE.test(p)) return false;
    for (const a of artefacts) if (a.endsWith('/') && p.startsWith(a) && matchesTerm(a, terms)) return true;
    return false;
}

/** Backticked paths that are the direct object of one of `verbs` in a step line. */
function directObjects(line: string, verbs: string): Set<string> {
    const re = new RegExp(String.raw`\b(?:${verbs})\s+${OBJECT_FILLER}((?:\`[^\`]+\`(?:\s*(?:,|and)\s*)?)+)`, 'gi');
    const out = new Set<string>();
    for (const m of line.matchAll(re)) for (const p of (m[1] as string).matchAll(/`([^`]+)`/g)) out.add(p[1] as string);
    return out;
}

/** The lines of the section, without its heading; null when absent. */
function estateSection(body: string): string[] | null {
    const lines = body.split('\n');
    const start = lines.findIndex((l) => l.trimEnd() === ESTATE_HEADING);
    if (start < 0) return null;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => l.startsWith('## '));
    return end < 0 ? rest : rest.slice(0, end);
}

function firstMatch(lines: readonly string[], re: RegExp): RegExpExecArray | null {
    for (const l of lines) {
        const m = re.exec(l.trim());
        if (m !== null) return m;
    }
    return null;
}

/** Cells of one row; a trailing `<!-- … -->` marker (e.g. ref-ignore) is not a cell. */
function rowCells(line: string): string[] {
    const inner = line.replace(/\s*<!--.*?-->\s*$/, '').trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
    return inner.split(/(?<!\\)\|/).map((c) => c.trim());
}

function tableRows(section: readonly string[]): string[] {
    const table = section.filter((l) => l.trimStart().startsWith('|'));
    return table.slice(1).filter((l) => !/^\s*\|[\s|:-]+\|\s*$/.test(l));
}

/** Artefacts the section names, and those it declares `new`. */
function rowArtefacts(section: readonly string[]): { all: Set<string>; created: Set<string> } {
    const all = new Set<string>();
    const created = new Set<string>();
    for (const line of tableRows(section)) {
        const c = rowCells(line);
        const a = /^`([^`]+)`$/.exec(c[0] ?? '');
        if (a === null) continue;
        all.add(a[1] as string);
        if (NEW_RE.test(c[3] ?? '')) created.add(a[1] as string);
    }
    return { all, created };
}

/** Kind and parsed disposition of every well-formed row, by artefact. */
function rowInfos(section: readonly string[]): Map<string, RowInfo> {
    const out = new Map<string, RowInfo>();
    for (const line of tableRows(section)) {
        const c = rowCells(line);
        const a = /^`([^`]+)`$/.exec(c[0] ?? '');
        const d = parseDisposition(c[3] ?? '');
        if (a !== null && d !== null) out.set(a[1] as string, { kind: c[1] ?? '', d });
    }
    return out;
}

/** `## Phase <n>` blocks of the roadmap, by number. */
function phaseBlocks(body: string): Map<number, string> {
    const out = new Map<number, string>();
    for (const sec of body.split(/^## /m).slice(1)) {
        const m = /^Phase (\d+)\b/.exec(sec);
        if (m !== null) out.set(Number(m[1]), sec);
    }
    return out;
}

function hasStepNaming(block: string, artefact: string): boolean {
    return block.split('\n').some((l) => STEP_RE.test(l) && l.includes(`\`${artefact}\``));
}

/** The blocker id held on the step naming `artefact` (its line or its indented continuation). */
function holdOf(block: string, artefact: string): string | null {
    const lines = block.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i] as string;
        if (!STEP_RE.test(l) || !l.includes(`\`${artefact}\``)) continue;
        for (let j = i; j < lines.length; j++) {
            const c = lines[j] as string;
            if (j > i && !/^\s+\S/.test(c)) break;
            const m = /blocked-by:\s*([\w-]+)/.exec(c);
            if (m !== null) return m[1] as string;
        }
    }
    return null;
}

/** The field lines of `### blocker: <id>` in this roadmap, or null when it is not declared. */
function blockerFields(body: string, id: string): string[] | null {
    const lines = body.split('\n');
    const start = lines.findIndex((l) => l.trim() === `### blocker: ${id}`);
    if (start < 0) return null;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => /^#{2,3} /.test(l));
    return end < 0 ? rest : rest.slice(0, end);
}

/** A `### blocker: <id>` in this roadmap whose Resolved-when line names a release. */
function isReleaseBlocker(body: string, id: string): boolean {
    return blockerFields(body, id)?.some((l) => /^- \*\*Resolved when:\*\*.*\brelease\b/i.test(l)) === true;
}

/** The same owner test `lint_roadmap_blockers` applies to a user-decision blocker. */
const OWNER_FIELD_RE = /^-[ \t]*\*\*Owner:\*\*[ \t]*(?:maintainer|user|owner)\b/i;
const DEFERRED_STEP_RE = /^- \[~\] \*\*(\d+\.\d+)/;

/**
 * An `owner-decides` row is carried, never left in the table: a deferred
 * `[~]` step names the artefact and is held on a blocker the owner owns. That
 * keeps the decision out of every autonomous run and out of a silent archive
 * (`roadmap-progress-sync` refuses to archive an unresolved `[~]`).
 */
function ownerHoldFailures(body: string, name: string, label: string, artefact: string): string[] {
    const lines = body.split('\n');
    let first: string | null = null;
    for (let i = 0; i < lines.length; i++) {
        const step = DEFERRED_STEP_RE.exec(lines[i] as string);
        if (step === null || !(lines[i] as string).includes(`\`${artefact}\``)) continue;
        const id = step[1] as string;
        let hold: string | null = null;
        for (let j = i; j < lines.length; j++) {
            const c = lines[j] as string;
            if (j > i && !/^\s+\S/.test(c)) break;
            const m = /blocked-by:\s*([\w-]+)/.exec(c);
            if (m !== null) {
                hold = m[1] as string;
                break;
            }
        }
        const failure =
            hold === null
                ? `${name}: estate row ${label} is owner-decides and its deferred step ${id} carries no blocked-by marker — hold it on a \`### blocker: <id>\` whose Owner is the owner`
                : blockerFields(body, hold)?.some((l) => OWNER_FIELD_RE.test(l)) === true
                  ? null
                  : `${name}: estate row ${label} is owner-decides and its deferred step ${id} is held on blocker ${hold}, which is not declared in this roadmap with "Owner:" maintainer, user or owner`;
        if (failure === null) return [];
        first ??= failure;
    }
    return [
        first ??
            `${name}: estate row ${label} is owner-decides, but no deferred step \`- [~]\` names \`${artefact}\` — the decision is carried by a [~] step held by an owner blocker, never left in the table alone`,
    ];
}

function stageFailures(
    body: string,
    name: string,
    label: string,
    artefact: string,
    successor: string | null,
    s: Stages,
    needRedirect: boolean,
    phases: ReadonlyMap<number, string>,
): string[] {
    const out: string[] = [];
    if (needRedirect && s.redirect === null) {
        out.push(`${name}: estate row ${label} names no redirect stage — callers are pointed at the successor, or a shim left, between deprecate and remove`);
    }
    const mid = s.redirect ?? s.deprecate;
    if (!(s.deprecate <= mid && mid < s.remove)) {
        out.push(`${name}: estate row ${label} removes in or before the phase it deprecates — stages run deprecate ≤ redirect < remove`);
    }
    for (const [stage, n] of [['deprecate', s.deprecate], ['redirect', s.redirect], ['remove', s.remove]] as const) {
        if (n === null) continue;
        const block = phases.get(n);
        if (block === undefined) {
            out.push(`${name}: estate row ${label} names Phase ${String(n)}, which this roadmap does not have`);
        } else if (stage === 'redirect') {
            // The redirect is real work: a step points callers of the artefact at the successor, or leaves a shim.
            if (!hasStepNaming(block, artefact) && !(successor !== null && hasStepNaming(block, successor))) {
                const succ = successor === null ? '' : ` or its successor \`${successor}\``;
                out.push(`${name}: estate row ${label} redirects in Phase ${String(n)}, but Phase ${String(n)} has no step naming \`${artefact}\`${succ}`);
            }
        } else if (!hasStepNaming(block, artefact)) {
            out.push(`${name}: estate row ${label} ${stage}s in Phase ${String(n)}, but Phase ${String(n)} has no step naming \`${artefact}\``);
        }
    }
    const removeBlock = phases.get(s.remove);
    if (removeBlock !== undefined && hasStepNaming(removeBlock, artefact)) {
        const id = holdOf(removeBlock, artefact);
        if (id === null) {
            out.push(
                `${name}: estate row ${label} removes in Phase ${String(s.remove)} without holding that step for a release — mark it \`<!-- blocked-by: <id> | asked: no — <reason> -->\` against a \`### blocker: <id>\` resolved by a release that contains Phase ${String(s.deprecate)}`,
            );
        } else if (!isReleaseBlocker(body, id)) {
            out.push(`${name}: estate row ${label} holds its remove step on blocker ${id}, which is not declared in this roadmap with a "Resolved when:" line naming a release`);
        }
    }
    return out;
}

export interface EstateOptions {
    /** Basenames of the roadmaps emitted or changed together, to their bodies. */
    siblings?: ReadonlyMap<string, string>;
    /** Whether a repo-relative path exists; enables the existence and step cross-checks. */
    exists?: (relPath: string) => boolean;
    /** Tracked repo-relative paths; enables the coverage check and the mirrored-rule guard class. */
    paths?: readonly string[];
    /** File body by repo-relative path, or null; enables the body-based guard class. */
    read?: (relPath: string) => string | null;
}

/** This suite's layout, or no path list to tell (the conservative fallback). */
function suiteLayout(opts: EstateOptions): boolean {
    return opts.paths === undefined || opts.paths.some((p) => SUITE_MARKER_RE.test(p));
}

function isGuard(artefact: string, kind: string, opts: EstateOptions): boolean {
    if (kind === 'guard' || UNIVERSAL_GUARD_RES.some((re) => re.test(artefact))) return true;
    if (suiteLayout(opts) && SUITE_GUARD_RES.some((re) => re.test(artefact))) return true;
    const b = baseName(artefact);
    if (opts.paths?.some((p) => RULE_PATH_RE.exec(p)?.[1] === b) === true) return true;
    const body = opts.read?.(artefact) ?? null;
    return body !== null && GUARD_BODY_RES.some((re) => re.test(body));
}

/**
 * Step-line checks: an existing path a step touches has a row of its own (a
 * directory row is not enough — what a plan changes, it names); a missing one
 * is a `new` row.
 */
function stepFailures(body: string, name: string, all: ReadonlySet<string>, created: ReadonlySet<string>, exists: (p: string) => boolean): string[] {
    const out: string[] = [];
    for (const line of body.split('\n')) {
        const step = STEP_RE.exec(line);
        if (step === null) continue;
        for (const m of line.matchAll(/`([^`]+)`/g)) {
            const p = m[1] as string;
            if (!ESTATE_PATH_RE.test(p)) continue;
            if (!exists(p)) {
                if (!created.has(p)) out.push(`${name}: step ${step[1] as string} names \`${p}\`, which does not exist yet and is no \`new\` row of the estate table`);
            } else if (!TOUCH_SKIP_RE.test(p) && !all.has(p)) {
                out.push(`${name}: step ${step[1] as string} names \`${p}\`, which exists and is no row of the estate table — what a plan touches, it reconciles`);
            }
        }
    }
    return out;
}

interface RowInfo {
    kind: string;
    d: Disposition;
}

function stagesOf(d: Disposition): Stages | null {
    if (d.k === 'merge') return d.stages;
    if (d.k === 'replace' || d.k === 'remove') return d.stages;
    return null;
}

/**
 * What a step DOES must agree with the row of what it touches. The table is
 * the analyst's claim; the steps are what gets executed. Runs on every step
 * line whatever the path shape, so a roadmap or a guard is caught too.
 */
function actionFailures(body: string, name: string, rows: ReadonlyMap<string, RowInfo>, opts: EstateOptions): string[] {
    const out: string[] = [];
    for (const line of body.split('\n')) {
        const step = STEP_RE.exec(line);
        if (step === null) continue;
        const id = step[1] as string;
        const phase = Number(id.split('.')[0]);
        const guards = new Set<string>();
        for (const m of line.matchAll(/`([^`]+)`/g)) {
            const p = m[1] as string;
            if (/\s/.test(p) || guards.has(p)) continue;
            if (isGuard(p, rows.get(p)?.kind ?? '', opts) && GUARD_HARM_RE.test(line)) {
                guards.add(p);
                out.push(`${name}: step ${id} names guard \`${p}\` with a removing, moving or weakening verb — a run never removes, moves, merges or weakens a guard`);
            }
        }
        const deleted = directObjects(line, DELETE_VERBS);
        const moved = directObjects(line, MOVE_VERBS);
        for (const p of new Set([...deleted, ...moved])) {
            if (guards.has(p)) continue;
            const deletes = deleted.has(p);
            const row = rows.get(p) ?? null;
            if (ROADMAP_PATH_RE.test(p)) {
                const carried = row !== null && row.d.k === 'merge' && row.d.stages === null && ROADMAP_PATH_RE.test(row.d.into);
                if (deletes || !carried) {
                    out.push(`${name}: step ${id} deletes or moves roadmap \`${p}\` — dropping a roadmap is the owner's decision; the run carries it or writes owner-decides`);
                }
                continue;
            }
            if (row === null) continue; // an unlisted existing path is reported by the step-touch check
            const verb = deletes ? 'deletes' : 'moves or merges';
            if (!REMOVING.has(row.d.k)) {
                out.push(`${name}: step ${id} ${verb} \`${p}\`, but its row says ${row.d.k} — removing, merging or moving an artefact needs a staged merge, replace or remove row`);
                continue;
            }
            const stages = stagesOf(row.d);
            if (stages === null) continue; // an unstaged merge is refused on its row
            if (deletes && phase !== stages.remove) {
                out.push(`${name}: step ${id} deletes \`${p}\` in Phase ${String(phase)}, but its row removes it in Phase ${String(stages.remove)}`);
            } else if (!deletes && (phase < stages.deprecate || phase > stages.remove)) {
                out.push(`${name}: step ${id} moves or merges \`${p}\` in Phase ${String(phase)}, outside its row's stages (Phase ${String(stages.deprecate)}–${String(stages.remove)})`);
            }
        }
    }
    return out;
}

export function estateFailures(body: string, name: string, opts: EstateOptions = {}): string[] {
    const section = estateSection(body);
    if (section === null) {
        return [
            `${name}: carries no "${ESTATE_HEADING}" section — a planning roadmap gives every existing artefact and open roadmap in its area a disposition, or names the search that found none`,
        ];
    }
    const base = baseName(name);
    const pointer = firstMatch(section, POINTER_RE);
    if (pointer !== null) {
        const target = pointer[1] as string;
        const targetBody = target === base ? undefined : opts.siblings?.get(target);
        const targetSection = targetBody === undefined ? null : estateSection(targetBody);
        if (targetSection === null || firstMatch(targetSection, POINTER_RE) !== null) {
            return [`${name}: points its estate reconciliation at \`${target}\`, which is not a reconciled roadmap of this emission`];
        }
        const { all, created } = rowArtefacts(targetSection);
        return [
            ...(opts.exists === undefined ? [] : stepFailures(body, name, all, created, opts.exists)),
            ...actionFailures(body, name, rowInfos(targetSection), opts),
        ];
    }

    const out: string[] = [];
    const terms: string[] = [];
    const termLine = firstMatch(section, TERMS_RE);
    if (termLine === null) {
        out.push(`${name}: carries no "Scope terms: \`<term>\`, …" line — name the terms the inward search ran on`);
    } else {
        for (const m of (termLine[1] as string).matchAll(/`([^`]+)`/g)) terms.push((m[1] as string).toLowerCase());
        for (const t of terms) if (t.length < MIN_TERM) out.push(`${name}: scope term "${t}" is shorter than ${String(MIN_TERM)} characters`);
        const subject = `${(/^# (.+)$/m.exec(body)?.[1] ?? '').toLowerCase()} ${base.toLowerCase()}`;
        if (!terms.some((t) => subject.includes(t))) {
            out.push(`${name}: no scope term occurs in the roadmap's title or file name — the inward search runs on what the roadmap is about`);
        }
    }

    const phases = phaseBlocks(body);
    const rows = tableRows(section);
    const { all, created } = rowArtefacts(section);
    const replacesRefs: Array<[string, string]> = [];
    let added = 0;
    let removed = 0;
    for (const line of rows) {
        const cells = rowCells(line);
        const label = cells[0] ?? '';
        if (cells.length !== 5) {
            out.push(`${name}: estate row ${label} has ${String(cells.length)} cells, expected 5 (artefact | kind | why it exists | disposition | evidence)`);
            continue;
        }
        const [, kind, why, dispText, evidence] = cells as [string, string, string, string, string];
        const art = /^`([^`]+)`$/.exec(label);
        if (art === null) {
            out.push(`${name}: estate row ${label} names its artefact without backticks, expected \`<path or id>\``);
            continue;
        }
        const artefact = art[1] as string;
        if (!(ESTATE_KINDS as readonly string[]).includes(kind)) {
            out.push(`${name}: estate row ${label} has kind "${kind}", expected one of ${ESTATE_KINDS.join(', ')}`);
        }
        const d = parseDisposition(dispText);
        if (d === null) {
            out.push(`${name}: estate row ${label} has disposition "${dispText}", which is not one of ${DISPOSITION_LIST}`);
            continue;
        }
        const ev = ROW_EVIDENCE_RE.exec(evidence);
        if (ev === null) {
            out.push(`${name}: estate row ${label} has evidence "${evidence}", expected <tier>: \`<anchor>\``);
        } else if (ev[1] !== 'executed' && ev[1] !== 'read') {
            out.push(`${name}: estate row ${label} rests on ${ev[1] as string} evidence — every row rests on executed or read evidence`);
        }
        if (NO_REASON_RE.test(why)) out.push(`${name}: estate row ${label} does not say why the artefact exists`);
        if (d.k !== 'new' && opts.exists !== undefined && !opts.exists(artefact)) {
            out.push(`${name}: estate row ${label} names \`${artefact}\`, which does not exist — only a \`new\` row names something not yet there`);
        }
        if (REMOVING.has(d.k)) removed++;
        if (d.k === 'new') added++;
        if (d.k === 'owner-decides' && !artefact.endsWith('/')) out.push(...ownerHoldFailures(body, name, label, artefact));

        if (artefact.endsWith('/')) {
            if (terms.length > 0 && !matchesTerm(artefact, terms)) {
                out.push(`${name}: estate row ${label} is a directory row whose path matches no scope term — a directory row names a subtree of the area, never a root`);
            }
            if (d.k !== 'keep') out.push(`${name}: estate row ${label} is a directory row — a directory row only keeps; a change names each file`);
            continue;
        }
        const isRoadmap = kind === 'roadmap' || ROADMAP_PATH_RE.test(artefact);
        if (isRoadmap) {
            const carried = d.k === 'merge' && d.stages === null && ROADMAP_PATH_RE.test(d.into);
            if (!(d.k === 'keep' || d.k === 'owner-decides' || carried)) {
                out.push(`${name}: estate row ${label} is a roadmap — the run keeps it, carries it (merge → \`agents/roadmaps/<carrier>.md\`), or writes owner-decides; dropping or cutting it is the owner's decision`);
            }
            continue;
        }
        if (isGuard(artefact, kind, opts)) {
            const strengthens = d.k === 'owner-decides' && d.proposes !== null && STRENGTHEN_RE.test(d.proposes);
            if (!(d.k === 'keep' || d.k === 'new' || strengthens)) {
                out.push(`${name}: estate row ${label} is a guard — a run writes keep, or owner-decides (proposes: strengthen — <what>); removing, merging, replacing, cutting or weakening a guard is never a finding`);
            }
            continue;
        }
        if (d.k === 'new') {
            if (d.replaces !== null) replacesRefs.push([label, d.replaces]);
            else if (NO_REASON_RE.test((d.reason ?? '').trim())) out.push(`${name}: estate row ${label} replaces nothing and gives no reason`);
        }
        if (d.k === 'merge' && d.stages === null) {
            out.push(`${name}: estate row ${label} merges without stages — write merge → \`<target>\` (deprecate: Phase N; redirect: Phase M; remove: Phase K)`);
        }
        if (d.k === 'merge' && d.stages !== null) out.push(...stageFailures(body, name, label, artefact, d.into, d.stages, true, phases));
        if (d.k === 'replace') out.push(...stageFailures(body, name, label, artefact, d.into, d.stages, true, phases));
        if (d.k === 'remove') out.push(...stageFailures(body, name, label, artefact, null, d.stages, false, phases));
    }
    for (const [label, ref] of replacesRefs) {
        if (!all.has(ref)) out.push(`${name}: estate row ${label} replaces \`${ref}\`, which is no row of this table`);
    }

    const emptyLine = firstMatch(section, EMPTY_RE) !== null;
    if (opts.paths !== undefined && terms.length > 0) {
        const exclude = new Set([base, ...(opts.siblings?.keys() ?? [])]);
        const inScope = estateCandidates(opts.paths, terms, exclude);
        const missing = inScope.filter((p) => !covered(p, all, terms));
        for (const p of missing.slice(0, MAX_LISTED)) {
            const fix = ROADMAP_PATH_RE.test(p) ? 'a roadmap gets its own row' : 'give it a row, or a directory row `<dir>/` with keep';
            out.push(`${name}: \`${p}\` matches a scope term and is not reconciled — ${fix}`);
        }
        if (missing.length > MAX_LISTED) out.push(`${name}: and ${String(missing.length - MAX_LISTED)} more path(s) matching a scope term are not reconciled`);
        if (emptyLine && inScope.length > 0) {
            out.push(`${name}: says no existing artefact is in scope, but ${String(inScope.length)} path(s) match its scope terms`);
        }
    }
    if (rows.length === 0 && firstMatch(section, EMPTY_EVIDENCE_RE) === null) {
        out.push(`${name}: lists no existing artefact and carries no executed or read search evidence that the area holds none`);
    }

    const net = firstMatch(section, NET_RE);
    if (net === null) {
        out.push(`${name}: carries no "Net estate: +<added> -<removed> (net <n>)" line`);
    } else {
        const statedAdded = Number(net[1]);
        const statedRemoved = Number(net[2]);
        const statedNet = Number(net[3]);
        if (statedAdded !== added) out.push(`${name}: the Net estate line counts ${String(statedAdded)} additions, the table carries ${String(added)} (new)`);
        if (statedRemoved !== removed) {
            out.push(`${name}: the Net estate line counts ${String(statedRemoved)} removals, the table carries ${String(removed)} (merge, replace, remove)`);
        }
        if (statedNet !== statedAdded - statedRemoved) {
            out.push(`${name}: the Net estate line says net ${String(statedNet)}, but +${String(statedAdded)} -${String(statedRemoved)} is ${String(statedAdded - statedRemoved)}`);
        }
        if (added - removed > 0 && NO_REASON_RE.test((net[4] ?? '').trim())) {
            out.push(`${name}: the estate grows by ${String(added - removed)} and the Net estate line gives no growth reason`);
        }
    }
    if (opts.exists !== undefined) out.push(...stepFailures(body, name, all, created, opts.exists));
    out.push(...actionFailures(body, name, rowInfos(section), opts));
    return out;
}
