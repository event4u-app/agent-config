/**
 * The dispatch-policy table (`src/config/dispatch-policy.json`): one row per
 * dispatch default AC ships, each bound to the file that actually carries the
 * value and to the claim that backs it — or to a date by which it must be
 * measured (road-to-a-policy-the-measurements-write).
 *
 * The table is a record, not a source: the sinks stay where the host and the
 * installer read them. What this module adds is the check that the two agree,
 * and the delta a release prints.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { GIT_MAX_BUFFER } from './git_env.js';


export const POLICY_REL = 'src/config/dispatch-policy.json';

/**
 * `yaml-file` reads a dotted key from a YAML file — the shipped settings
 * template, or the council example a consumer's config is copied from, whose
 * explicit value overrides the `council-default` fallback in code.
 */
export type SinkKind = 'subagent-frontmatter' | 'yaml-file' | 'council-default';

const SINK_KINDS: readonly SinkKind[] = ['subagent-frontmatter', 'yaml-file', 'council-default'];

export interface PolicySink {
    kind: SinkKind;
    file: string;
    key: string;
}

export interface PolicyRow {
    id: string;
    value: unknown;
    sink: PolicySink;
    /** Further files that carry the same value; each must agree with the row. */
    also?: PolicySink[];
    /** A closed claim id, or `unmeasured`. */
    claim: string;
    /** The open claim a measurement would settle. */
    measures?: string;
    review_by?: string;
    local: 'fixed' | 'learnable';
    floor?: boolean;
    forbid?: unknown[];
    note?: string;
}

export interface PolicyTable {
    rows: PolicyRow[];
    /** `file:key` of default knobs that predate the knob check and carry no row yet; may only shrink. */
    known_unbound?: string[];
}

export const UNMEASURED = 'unmeasured';

const CLOSED_STATUSES = new Set(['backed', 'resolved-null']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function loadPolicy(root: string): PolicyTable {
    return parsePolicy(fs.readFileSync(path.join(root, POLICY_REL), 'utf8'));
}

export function parsePolicy(text: string): PolicyTable {
    const raw = JSON.parse(text) as { rows?: PolicyRow[]; known_unbound?: string[] };
    return { rows: Array.isArray(raw.rows) ? raw.rows : [], ...(Array.isArray(raw.known_unbound) ? { known_unbound: raw.known_unbound } : {}) };
}

/** A YAML scalar as the sinks write them: number, boolean, or a bare / quoted string. */
function scalar(raw: string): unknown {
    const v = raw.replace(/\s+#.*$/, '').trim();
    if (/^-?\d+$/.test(v)) return Number(v);
    if (v === 'true' || v === 'false') return v === 'true';
    return v.replace(/^(['"])(.*)\1$/, '$2');
}

/**
 * `key` or `section.key` from YAML text — the shape every sink uses: top-level
 * scalars, or scalars one indent under a top-level section. Read by line on
 * purpose, so `check_claims` carries no YAML dependency into its self-test.
 */
function yamlScalar(text: string, dotted: string): unknown {
    const parts = dotted.split('.');
    const key = parts.pop()!;
    let inSection = parts.length === 0;
    for (const line of text.split('\n')) {
        if (parts.length > 0 && /^\S/.test(line)) {
            inSection = line.startsWith(`${parts[0]}:`);
            continue;
        }
        const indent = parts.length === 0 ? '' : ' +';
        const m = new RegExp(`^${indent}${key}:\\s*(.+)$`).exec(line);
        if (inSection && m) {
            return scalar(m[1]!);
        }
    }
    return undefined;
}

/** The value the sink carries in the tree under `root`; `undefined` when absent. */
export function readSink(root: string, sink: PolicySink): unknown {
    const file = path.join(root, sink.file);
    if (!fs.existsSync(file)) {
        return undefined;
    }
    const text = fs.readFileSync(file, 'utf8');
    switch (sink.kind) {
        case 'subagent-frontmatter': {
            const m = /^---\n([\s\S]*?)\n---/.exec(text);
            return m ? yamlScalar(m[1]!, sink.key) : undefined;
        }
        case 'yaml-file':
            return yamlScalar(text, sink.key);
        case 'council-default': {
            const key = sink.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const m = new RegExp(`_get\\(d, '${key}', (-?\\d+)\\)`).exec(text);
            return m ? Number(m[1]) : undefined;
        }
        default:
            return undefined;
    }
}

export interface CheckDeps {
    readSink: (row: PolicyRow, sink: PolicySink) => unknown;
    claimStatus: (id: string) => string | undefined;
    /** The `review_by` of a claim, `''` when it has none. */
    claimReviewBy?: (id: string) => string | undefined;
}

/** Every disagreement between the table, its sinks and the claim ledger. */
export function checkPolicy(table: PolicyTable, deps: CheckDeps): string[] {
    const findings: string[] = [];
    const seen = new Set<string>();
    for (const row of table.rows) {
        const at = `dispatch-policy row \`${row.id}\``;
        if (seen.has(row.id)) {
            findings.push(`${at}: duplicate id`);
        }
        seen.add(row.id);
        const sinks = [row.sink, ...(row.also ?? [])];
        const unknown = sinks.find((s) => !SINK_KINDS.includes(s?.kind));
        if (unknown !== undefined) {
            findings.push(`${at}: unknown sink kind \`${String(unknown?.kind)}\``);
            continue;
        }
        for (const sink of sinks) {
            const actual = deps.readSink(row, sink);
            if (actual !== row.value) {
                findings.push(
                    `${at}: ${sink.file} ${sink.key} is ${JSON.stringify(actual)}, the row says ${JSON.stringify(row.value)}`,
                );
            }
            if ((row.forbid ?? []).includes(actual)) {
                findings.push(`${at}: ${JSON.stringify(actual)} is forbidden on this floor`);
            }
        }
        if (row.floor === true && row.local !== 'fixed') {
            findings.push(`${at}: a floor must be \`local: fixed\``);
        }
        if (row.claim === UNMEASURED) {
            if (typeof row.review_by !== 'string' || !ISO_DATE.test(row.review_by)) {
                findings.push(`${at}: an unmeasured row needs an ISO \`review_by\``);
            }
        } else {
            const status = deps.claimStatus(row.claim);
            if (status === undefined) {
                findings.push(`${at}: claim \`${row.claim}\` is not in docs/CLAIMS.md`);
            } else if (!CLOSED_STATUSES.has(status)) {
                findings.push(`${at}: claim \`${row.claim}\` is ${status || 'unbacked'}, not backed or resolved-null`);
            }
        }
        if (row.measures !== undefined) {
            if (deps.claimStatus(row.measures) === undefined) {
                findings.push(`${at}: measures \`${row.measures}\`, which is not in docs/CLAIMS.md`);
            } else {
                const due = deps.claimReviewBy?.(row.measures) ?? '';
                if (due !== '' && due !== row.review_by) {
                    findings.push(
                        `${at}: review_by ${String(row.review_by)} disagrees with claim \`${row.measures}\` (review_by ${due})`,
                    );
                }
            }
        }
    }
    return findings;
}

export interface PolicyChange {
    /** `constrained`: value and claim held, but `forbid`, `local` or `floor` changed. */
    kind: 'moved' | 'constrained' | 'added' | 'removed';
    id: string;
    before?: PolicyRow;
    after?: PolicyRow;
}

/**
 * What changed between two tables, by row id. `before === null` means the
 * previous release had no table, which is reported as one line rather than as
 * every row being added.
 */
export function policyDelta(before: PolicyTable | null, after: PolicyTable): PolicyChange[] {
    if (before === null) {
        return [];
    }
    const prev = new Map(before.rows.map((r) => [r.id, r]));
    const next = new Map(after.rows.map((r) => [r.id, r]));
    const out: PolicyChange[] = [];
    for (const r of after.rows) {
        const old = prev.get(r.id);
        if (old === undefined) {
            out.push({ kind: 'added', id: r.id, after: r });
        } else if (JSON.stringify(old.value) !== JSON.stringify(r.value) || old.claim !== r.claim) {
            out.push({ kind: 'moved', id: r.id, before: old, after: r });
        } else if (constraintsOf(old) !== constraintsOf(r)) {
            out.push({ kind: 'constrained', id: r.id, before: old, after: r });
        }
    }
    for (const r of before.rows) {
        if (!next.has(r.id)) {
            out.push({ kind: 'removed', id: r.id, before: r });
        }
    }
    return out;
}

/** Unmeasured rows whose `review_by` lies before `today` (both ISO dates). */
export function overdueRows(table: PolicyTable, today: string): PolicyRow[] {
    return table.rows.filter(
        (r) => r.claim === UNMEASURED && typeof r.review_by === 'string' && ISO_DATE.test(r.review_by) && r.review_by < today,
    );
}

function constraintsOf(r: PolicyRow): string {
    return JSON.stringify({ forbid: r.forbid ?? [], local: r.local, floor: r.floor === true });
}

function claimNote(r: PolicyRow): string {
    return r.claim === UNMEASURED ? 'unmeasured' : `claim \`${r.claim}\``;
}

/**
 * The changelog section a release prints: rows that moved and rows whose
 * measurement is overdue. Empty when there is nothing to say, so a release that
 * moved nothing carries no ceremony.
 */
export function renderMeasuredSection(
    delta: readonly PolicyChange[],
    overdue: readonly PolicyRow[],
    introduced: PolicyTable | null = null,
): string[] {
    const lines: string[] = [];
    if (introduced !== null) {
        lines.push(`- dispatch-policy table introduced with ${introduced.rows.length} row(s)`);
    }
    for (const d of delta) {
        if (d.kind === 'moved') {
            lines.push(
                `- \`${d.id}\`: ${JSON.stringify(d.before!.value)} → ${JSON.stringify(d.after!.value)} (${claimNote(d.after!)})`,
            );
        } else if (d.kind === 'constrained') {
            lines.push(`- \`${d.id}\` constraints changed: ${constraintsOf(d.before!)} → ${constraintsOf(d.after!)}`);
        } else if (d.kind === 'added') {
            lines.push(`- \`${d.id}\` added: ${JSON.stringify(d.after!.value)} (${claimNote(d.after!)})`);
        } else {
            lines.push(`- \`${d.id}\` removed (was ${JSON.stringify(d.before!.value)})`);
        }
    }
    if (overdue.length > 0) {
        lines.push('', '**Overdue** — unmeasured past their review date:', '');
        for (const r of overdue) {
            lines.push(`- \`${r.id}\` — unmeasured, review_by ${r.review_by}`);
        }
    }
    return lines.length === 0 ? [] : ['### Measured in this release', '', ...lines];
}

/**
 * The release's measured section, computed from git: the table at `HEAD`
 * against the table at `prev` (road-to-a-policy-the-measurements-write 3.1).
 * Best-effort like the head pre-fill: a read failure drops the section, never
 * the release.
 */
export function measuredSection(cwd: string, prev: string | null, today: string): string[] {
    const show = (ref: string) => spawnSync('git', ['show', `${ref}:./${POLICY_REL}`], { maxBuffer: GIT_MAX_BUFFER, cwd, encoding: 'utf8' });
    try {
        const head = show('HEAD');
        if (head.status !== 0) {
            return [];
        }
        const current = parsePolicy(head.stdout);
        let before: PolicyTable | null = null;
        if (prev) {
            const known = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${prev}^{commit}`], { cwd, encoding: 'utf8' });
            if (known.status !== 0) {
                // An unfetched tag is not "no table at the previous release":
                // claiming the table was introduced would hide every real move.
                process.stderr.write(`warning: previous tag ${prev} is not available locally; measured section skipped\n`);
                return [];
            }
            const shown = show(prev);
            if (shown.status === 0) {
                before = parsePolicy(shown.stdout);
            }
        }
        return renderMeasuredSection(policyDelta(before, current), overdueRows(current, today), before === null ? current : null);
    } catch (err) {
        process.stderr.write(`warning: could not render the measured section (${(err as Error).message})\n`);
        return [];
    }
}

/** Frontmatter keys of a shipped subagent that set how it is dispatched. */
const DISPATCH_FRONTMATTER_KEYS = ['model_tier', 'omit_project_instructions'];
const SUBAGENTS_DIR = 'src/subagents';
const SETTINGS_TEMPLATE = 'src/config/agent-settings.template.yml';
const COUNCIL_EXAMPLE = 'agents/templates/.ai-council.yml.example';

export interface KnobRef {
    file: string;
    key: string;
}

/** Scalar keys one indent under a top-level `section:`; a key that opens a nested mapping is not a knob. */
function sectionScalars(text: string, section: string, keep: (key: string) => boolean): string[] {
    const out: string[] = [];
    let inSection = false;
    for (const line of text.split('\n')) {
        if (/^\S/.test(line)) {
            inSection = line.startsWith(`${section}:`);
            continue;
        }
        const m = /^ {2}([a-z_][a-z0-9_]*):(.*)$/.exec(line);
        if (inSection && m && m[2]!.replace(/\s+#.*$/, '').trim() !== '' && keep(m[1]!)) out.push(`${section}.${m[1]}`);
    }
    return out;
}

/**
 * Every dispatch default the tree ships, from the three places the table binds
 * today: a shipped subagent's dispatch keys, the `subagents:` section of the
 * settings template, and the council's round defaults in the example config.
 */
export function knobsIn(root: string): KnobRef[] {
    const out: KnobRef[] = [];
    const dir = path.join(root, SUBAGENTS_DIR);
    const agents = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => n.endsWith('.md') && !n.startsWith('_')).sort() : [];
    for (const name of agents) {
        const fm = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(dir, name), 'utf8'))?.[1] ?? '';
        for (const key of DISPATCH_FRONTMATTER_KEYS) {
            if (new RegExp(`^${key}:`, 'm').test(fm)) out.push({ file: `${SUBAGENTS_DIR}/${name}`, key });
        }
    }
    const read = (rel: string): string => (fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), 'utf8') : '');
    for (const key of sectionScalars(read(SETTINGS_TEMPLATE), 'subagents', () => true)) out.push({ file: SETTINGS_TEMPLATE, key });
    for (const key of sectionScalars(read(COUNCIL_EXAMPLE), 'defaults', (k) => k.endsWith('rounds'))) out.push({ file: COUNCIL_EXAMPLE, key });
    return out;
}

/** A knob with no row fails; so does a baseline entry that is now bound or gone. */
export function unboundKnobFindings(root: string, table: PolicyTable): string[] {
    const bound = new Set(table.rows.flatMap((r) => [r.sink, ...(r.also ?? [])].map((s) => `${s.file}:${s.key}`)));
    const baseline = new Set(table.known_unbound ?? []);
    const knobs = knobsIn(root).map((k) => `${k.file}:${k.key}`);
    const findings = knobs
        .filter((k) => !bound.has(k) && !baseline.has(k))
        .map((k) => `${k} is a default knob with no row in ${POLICY_REL} — add a row (claim or \`unmeasured\` + review_by)`);
    for (const k of baseline) {
        if (bound.has(k) || !knobs.includes(k)) findings.push(`known_unbound lists ${k}, which is bound or gone — remove it from the baseline`);
    }
    return findings;
}

/**
 * Every dispatch default is bound to its sinks and to the claim behind it, and
 * every default knob the tree ships has a row. Absent table, nothing to bind.
 */
export function tableFindings(root: string, claimStatus: (id: string) => string | undefined, claimReviewBy: (id: string) => string | undefined): string[] {
    if (!fs.existsSync(path.join(root, POLICY_REL))) return [];
    const table = loadPolicy(root);
    return [...checkPolicy(table, { readSink: (_row, sink) => readSink(root, sink), claimStatus, claimReviewBy }), ...unboundKnobFindings(root, table)];
}
