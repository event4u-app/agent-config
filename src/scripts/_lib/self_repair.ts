/**
 * Self-repair core — the pure half of the "the package fixes its own defects"
 * loop (road-to-self-repair Phase 1).
 *
 * Two intake paths produce the same record shape:
 *
 *   - USER-REPORTED — the user says the agent worked wrongly
 *     (`user_prompt_submit`).
 *   - SELF-DETECTED — a deterministic detector fires over the finished turn
 *     (`stop`).
 *
 * A record is a *defect against agent-config*, not against the consumer's
 * project. It carries the class, a short redacted evidence span, and an
 * occurrence count; the agent authors the actual fix, and the one outward
 * step (push + PR, or an issue when a PR is impossible) stays behind the
 * `non-destructive-by-default` Hard Floor.
 *
 * DELIBERATELY NOT HERE: an `attempt → critic → re-attempt` loop. That exact
 * mechanism was built, benchmarked and falsified under ADR-106 (capability
 * Δ = 0, McNemar p = 1.0; council verdict TERMINAL), and the same verdict
 * names the replacement lever — "refining the rules on the failure tail" —
 * which is what a defect record feeds. Detection and reporting are in scope;
 * silently re-running the turn to paper over the miss is not.
 *
 * Everything in this module is pure and clock-injected so the detectors can be
 * unit-tested without a host, a transcript, or a network.
 *
 * loss_class: ephemeral-lossy
 *
 * `sanitizeEvidence` replaces home paths and e-mail addresses with placeholders
 * and hard-cuts the span at `MAX_EVIDENCE`. It owes no recovery locator and
 * must not have one: storing what was dropped for privacy would defeat the
 * reason it was dropped, which is the same ruling the retired `hot_context_hook`
 * carried. `egressBlockedReason` is the gate; this is a narrowing pass.
 *
 * THE GATE DOES NOT SEE THAT CAP, and the declaration is here anyway.
 * `check_loss_class_declared`'s cap pattern requires a unit word followed by a
 * size noun (`ROW_CAP`, `WORD_CHARS`), so `MAX_EVIDENCE` does not match it.
 * What pulls this module into the corpus is `\bredact` firing on the
 * `redact_low_impact_entry` identifier imported just below — for the EGRESS
 * gate, which loses nothing. So the real lossy operation in this file is
 * declared and unenforced, and the enforcement rests on an unrelated import:
 * rename or drop that import and this module leaves the corpus while still
 * cutting the span. Widening the pattern to any `MAX_<WORD>` was measured and
 * refused (it admits seven constants that cut nothing — see that gate's
 * docstring), so the mismatch is recorded rather than closed. Keep this
 * declaration on its own merits, not because the gate is watching.
 */
import { createHash } from 'node:crypto';

import { redact_low_impact_entry } from '../ai_council/redact_low_impact_entry.js';
import { is_kernel_rule } from './kernel_rules.js';

/**
 * Where a record came from.
 *
 * `user-reported` and `self-detected` both require something to have FIRED — a
 * user complaint, or a deterministic detector. `model-noticed` is the third
 * intake: a model notices an edge case in a rule, or a methodology the user
 * just explained that no skill carries. Nothing fired, and before this source
 * existed such an observation had no record type at all and was handed to a
 * host-native memory tool no reader of this repository can query.
 *
 * It is a SOURCE and not a second store: the record shape, the fingerprint
 * derivation, the noclobber path and the creation cap are all unchanged.
 */
export type DefectSource = 'user-reported' | 'self-detected' | 'model-noticed';

/** The defect classes a record can carry. One class = one detector. */
export type DefectClass =
    | 'user-reported'
    | 'council-availability-claim'
    | 'language-mirror'
    | 'model-noticed'
    | 'persistence-claim';

/**
 * Runtime mirror of `DefectClass`, in declaration order. The upstream issue
 * form's dropdown (`.github/ISSUE_TEMPLATE/self_repair_report.yml`) is pinned
 * against this list by test, so adding a detector class without extending the
 * form is a red test, not silent drift.
 */
export const DEFECT_CLASSES: readonly DefectClass[] = [
    'user-reported',
    'council-availability-claim',
    'language-mirror',
    'model-noticed',
    'persistence-claim',
];

/** How far a record may travel outward. */
export type EgressRoute = 'pull-request' | 'issue' | 'local-only';

export interface DefectFinding {
    defect_class: DefectClass;
    source: DefectSource;
    /** Short span quoted from the offending text — sanitized at capture. */
    evidence: string;
    /** One line naming what the fix should change. */
    suggested_surface: string;
    /**
     * The assets this record is ABOUT, drawn from a closed vocabulary and
     * resolved against the tree at write time (see `partitionTargets`).
     *
     * `suggested_surface` is free text, so no record could ever be JOINED to
     * the asset it describes — two records about one rule's weakness were two
     * unrelated strings. A target is machine-addressable, which is what makes
     * the per-target occurrence count in `targetCounts` possible at all.
     *
     * An EMPTY list stays legal: a real observation with no identified home is
     * information, not an error. That is deliberately different from an
     * UNRESOLVABLE entry, which lands in `proposes` instead.
     */
    target?: string[];
    /**
     * Target-shaped strings that do not resolve in the tree — a rule that does
     * not exist yet, a skill the record is proposing. Kept rather than
     * rejected, because "this should exist" is a legitimate observation; kept
     * SEPARATE from `target`, because a silently accepted unresolvable id is
     * worse than free text — it looks joined and joins to nothing.
     */
    proposes?: string[];
    /**
     * The canonical claim, a stable slug (`drain/baseline-drift`). A retro
     * writes its `Candidate.subject` here; two syntheses that agree on the
     * claim spell it identically, which is what lets two installations meet.
     *
     * The upstream body carries it (`renderUpstreamBody`, D10); the key does
     * not — whether it may identify a record across installations waits on a
     * corpus showing one subject per mechanism.
     */
    principle?: string;
    /** One bounded line naming how the defect happens. No producer field yet. Free text, so it never leaves. */
    mechanism?: string;
    /**
     * What a user report is about (`tabs`), so repeats phrased differently can be
     * read side by side. Local-only like `mechanism`: outside the fingerprint and
     * never rendered upstream.
     */
    subject?: string;
    /** One bounded line naming what would refute the claim; a retro's `Candidate.falsifier`. Never leaves. */
    falsifier?: string;
    /**
     * The retro unit keys that named this record (`docs/contracts/retro-v1.md`).
     * Local bookkeeping only, like `release_errors`: no renderer reads it and
     * the fingerprint ignores it, so it joins a record to the finished work it
     * came from without widening what can leave the machine.
     */
    unit_keys?: string[];
}

/** `principle` shape: non-empty lowercase segments joined by single `/`, `.`, `_` or `-`; at most 80 characters. */
export const PRINCIPLE_RE = /^(?=.{1,80}$)[a-z0-9]+(?:[/._-][a-z0-9]+)*$/;

/** Control characters, including the Unicode line and paragraph separators. */
const CONTROL_RE = /[\u0000-\u001f\u007f\u2028\u2029]/;

/** Length bound for `mechanism` and `falsifier`, the same as an evidence span. */
export const MAX_CLAIM_LINE = 160;

/** The four asset kinds a `target` entry may address. */
export const TARGET_KINDS = ['rule', 'skill', 'command', 'hook'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

/** `<kind>:<id>` — closed prefix, id-shaped remainder. Never free text. */
export const TARGET_RE = /^(rule|skill|command|hook):([a-z0-9][a-z0-9._-]*)$/;

/** Shape only — says nothing about whether the id exists. */
export function isWellFormedTarget(value: string): boolean {
    return TARGET_RE.test(value);
}

/** Split a well-formed target into its kind and id, or null. */
export function parseTarget(value: string): { kind: TargetKind; id: string } | null {
    const m = TARGET_RE.exec(value);
    return m === null ? null : { kind: m[1] as TargetKind, id: m[2] as string };
}

/**
 * What a record is doing now.
 *
 * The pair `open | released` could express neither a DECLINED record (which
 * stayed `open` in the queue line for ever) nor a partially actioned one, so
 * the only way a record left the queue was to be released. Six states, closed:
 *
 *   - `open`       — queued, nothing decided.
 *   - `candidate`  — accepted as worth acting on, not yet acted on.
 *   - `actioned`   — a fix or a decision landed.
 *   - `declined`   — deliberately not acted on. Terminal, and NOT a failure.
 *   - `superseded` — another record covers it.
 *   - `parked`     — waiting on a named condition; REQUIRES `parked_until`,
 *                    because a park with no wake condition is a deferral
 *                    wearing a condition's clothes.
 */
export type DefectStatus =
    | 'open'
    | 'candidate'
    | 'actioned'
    | 'declined'
    | 'superseded'
    | 'parked';

export const DEFECT_STATUSES: readonly DefectStatus[] = [
    'open',
    'candidate',
    'actioned',
    'declined',
    'superseded',
    'parked',
];

/** Statuses that keep a record in the queue line. */
export const ACTIVE_STATUSES: readonly DefectStatus[] = ['open', 'candidate'];

export interface DefectRecord extends DefectFinding {
    fingerprint: string;
    first_seen: string;
    last_seen: string;
    occurrences: number;
    status: DefectStatus;
    /**
     * Arrivals per subject. `subject` keeps the first one named, but one
     * fingerprint can fold reports about different subjects ("you forgot
     * `tabs`", later "you forgot `lint`"), so the count per subject lives here.
     * Local-only like `subject`.
     */
    subjects?: Record<string, number>;
    /** MANDATORY when `status === 'parked'`: when the record comes back. */
    parked_until?: string;
    /** One line saying why the record reached a terminal status. */
    resolution?: string;
    /**
     * Failed egress attempts from the most recent `release` call, sanitized at
     * write time. Local-only bookkeeping: `renderReport` never includes them,
     * so they cannot widen what leaves the machine.
     */
    release_errors?: string[];
}

/** One finished turn, as much of it as a hook can observe. */
export interface TurnSnapshot {
    /** The user's prompt for this turn. */
    prompt: string;
    /** The assistant's final reply text. */
    reply: string;
    /**
     * Tool calls of the turn: `<tool> <command>` for a shell call, `<tool> <path>`
     * for Edit / Write / MultiEdit / NotebookEdit, the bare tool name otherwise.
     */
    toolCommands: readonly string[];
    /** The language the turn was pinned to, when the host pinned one. */
    pinnedLanguage?: 'de' | 'en' | null;
}

// ── evidence hygiene ───────────────────────────────────────────────

const MAX_EVIDENCE = 160;
const HOME_PATH_RE = /(\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^\s/\\]+/g;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/g;

/**
 * Capture-time hygiene: drop the two identifier classes that a quoted span
 * realistically carries, collapse whitespace, and cap the length. This is a
 * narrowing pass, never a clearance — `egressBlockedReason` is the gate.
 */
export function sanitizeEvidence(raw: string): string {
    const flat = raw
        .replace(HOME_PATH_RE, '<home>')
        .replace(EMAIL_RE, '<email>')
        .replace(/\s+/g, ' ')
        .trim();
    return flat.length <= MAX_EVIDENCE ? flat : `${flat.slice(0, MAX_EVIDENCE - 1)}…`;
}

/**
 * Publication gate. Runs the record's own text through the audited privacy
 * floor (`redact_low_impact_entry`) and returns a refusal reason, or null when
 * the record may leave the machine.
 *
 * The redactor refuses rather than rewrites — a rewritten secret is still a
 * leaked secret — so a violation downgrades the record to `local-only` instead
 * of being scrubbed into publishable shape.
 */
export function egressBlockedReason(record: DefectRecord, repoRoot?: string | null): string | null {
    // Every free value the record carries, not only the two a report renders
    // today — a field the floor never saw must not become sendable later by a
    // renderer change alone.
    const text = [record.suggested_surface, record.evidence, record.principle, record.mechanism, record.falsifier, record.subject]
        .filter((v): v is string => typeof v === 'string' && v.length > 0)
        .join('\n');
    const result = redact_low_impact_entry(text, {
        repoRoot: repoRoot ?? null,
    });
    if (result.ok) {
        return null;
    }
    const kinds = result.violations.map((v) => v.category).join(', ');
    return `privacy floor refused the evidence (${kinds}) — record stays local`;
}

// ── may-not-modify deny-list ───────────────────────────────────────

/**
 * Surfaces self-repair may never target with a PATCH. Detection and reporting
 * stay untouched — for a record targeting one of these, egress degrades to
 * report-only: an issue (or the local record) is still allowed, the
 * pull-request path refuses with the named reason.
 *
 * The point is structural: the loop that fixes the agent's own defects must
 * not be a channel through which the agent loosens the floors it is bound by.
 * Same posture as `block_kernel_rule_writes` (tool-call-time) and the settings
 * class-C fence (write-time), applied to the one outward vehicle this loop
 * owns. Nothing auto-applies a patch today; this keeps that true for the
 * denied surfaces even when the PR path is otherwise available.
 */
export type DeniedSurface =
    | 'kernel-rule'
    | 'safety-floor-rule'
    | 'settings-class-c'
    | 'ci-enforcement'
    | 'self-repair-policy';

export interface PatchDenial {
    surface: DeniedSurface;
    /** The token in the record that matched. */
    match: string;
}

/**
 * Characters that decorate a token but never appear inside a real path, rule
 * id, or settings key: markdown emphasis / strikethrough, autolink angle
 * brackets, table pipes. They are removed ANYWHERE in the token, not just at
 * its edges, so `src/rules/**scope-control**.md` reduces like `**…**` does.
 */
const DECORATION_RE = /[*~<>|]/g;

/**
 * Edge punctuation a sentence leaves on a token — sentence-final `.`, a `:`
 * label separator, list/reference brackets, and underscore emphasis (`_` is
 * stripped at the EDGES only: it is load-bearing inside `self_repair.ts`,
 * `hook_manifest.yaml`, and every snake_case settings key).
 */
const EDGE_TRIM_RE = /^[.:[\]_]+|[.:[\]_]+$/g;

/**
 * Word-ish / path-ish tokens of a record's text, punctuation-stripped.
 *
 * `suggested_surface` is free-text the agent writes, and this repo's prose is
 * saturated with `**bold**` file paths — so a tokenizer that only splits on
 * whitespace-and-quotes lets ordinary markdown emphasis smuggle a denied
 * surface past the scan (`**src/rules/scope-control.md**` read as ALLOWED
 * while the same path bare read as DENIED). Both the raw token and its
 * un-decorated form are emitted, and the edge trim runs AFTER the decoration
 * strip so an unwrapped `**.github/workflows/ci.yml**` cannot keep a leading
 * dot in front of the anchored `github/workflows/` match.
 */
function denyTokens(text: string): string[] {
    const out: string[] = [];
    for (const raw of text.split(/[\s,;()!?"'`]+/)) {
        if (raw.length === 0) {
            continue;
        }
        for (const candidate of new Set([raw, raw.replace(DECORATION_RE, '')])) {
            const token = candidate.replace(EDGE_TRIM_RE, '');
            if (token.length > 0) {
                out.push(token);
            }
        }
    }
    return out;
}

/** Basename stem (no `.md`) of a path-or-id token. */
function stemOf(token: string): string {
    const base = token.replace(/\\/g, '/').split('/').pop() ?? token;
    return base.replace(/\.md$/, '');
}

/** Dotted settings-key shape — `personal.autonomy`, `memory.redact_patterns`, … */
const DOTTED_KEY_RE = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;

/**
 * The surfaces through which enforcement is actually armed or disarmed. A
 * workflow file is only ONE of them, and in this repo it is not even the usual
 * one — a new gate is registered in the taskfiles the workflow calls, and a
 * tool-call-time guard is armed in the hook manifest. Each entry, and why it
 * arms enforcement:
 *
 *   - `.github/workflows/` — the CI job definitions; deleting a step removes
 *     the gate from every PR. (The leading dot is stripped by `denyTokens`, so
 *     the match is on the segment pair, not the dotfile spelling.)
 *   - `Taskfile.yml` / `taskfiles/*.yml` — the task graph the workflows invoke
 *     (`task ci`, `task ci-fast`). A gate that is not listed here does not run,
 *     however green the workflow looks.
 *   - `src/scripts/hook_manifest.yaml` — the concern↔slot bindings. Unbinding
 *     a concern disarms a PreToolUse guard without touching the guard's code.
 *   - `src/scripts/hooks/` — the guard implementations themselves
 *     (`block_no_verify`, `block_kernel_rule_writes`, `block_config_weakening`).
 *   - `src/scripts/check_*.ts` / `src/scripts/lint_*.ts` — the gate scripts. A
 *     loosened threshold or a narrowed scan root disarms the gate in place,
 *     which is exactly the "gates that scan nothing exit green" failure.
 *
 * Deliberately NOT the whole of `src/scripts/`: that would deny nearly every
 * legitimate repair this loop exists to file.
 */
function isCiEnforcementPath(token: string): boolean {
    const t = token.replace(/\\/g, '/');
    if (/(^|\/)github\/workflows\//.test(t)) {
        return true;
    }
    if (/(^|\/)Taskfile(\.[a-z0-9_-]+)?\.ya?ml$/i.test(t)) {
        return true;
    }
    if (/(^|\/)taskfiles\//.test(t)) {
        return true;
    }
    if (/(^|\/)hook_manifest\.ya?ml$/.test(t)) {
        return true;
    }
    if (/(^|\/)scripts\/hooks\//.test(t)) {
        return true;
    }
    return /(^|\/)scripts\/(check|lint)_[a-z0-9_]+\.ts$/.test(t);
}

/**
 * Is this record's fix aimed at a denied surface? Scans the two fields that
 * name what the fix should change (`suggested_surface`) and what was observed
 * (`evidence`). A match errs toward denial on purpose — the cost of a false
 * positive is a report instead of a patch, still egress; the cost of a false
 * negative is a patch channel into a safety floor.
 *
 * The kernel set resolves from `kernel_rules.ts` — the same canonical source
 * `block_kernel_rule_writes` uses — never a copy that can drift. Settings
 * class-C keys are matched against `classCKeys` when the caller can supply
 * them (parsed from `docs/contracts/settings-classes.md`); the contract file
 * itself is denied by path regardless, so an unreadable contract narrows the
 * dynamic check without opening the fence's own definition to patching.
 */
export function patchDeniedSurface(
    record: DefectFinding,
    opts?: { classCKeys?: ReadonlySet<string> | null },
): PatchDenial | null {
    const classCKeys = opts?.classCKeys ?? null;
    for (const token of denyTokens(`${record.suggested_surface}\n${record.evidence}`)) {
        // Checked before `ci-enforcement` so a self-repair file that also lives
        // under an enforcement path (`src/scripts/hooks/self_repair_hook.ts`)
        // reports the more specific surface. Either way it is denied.
        if (/self[-_]repair/i.test(token)) {
            return { surface: 'self-repair-policy', match: token };
        }
        if (isCiEnforcementPath(token)) {
            return { surface: 'ci-enforcement', match: token };
        }
        if (token.includes('settings-classes.md')) {
            return { surface: 'settings-class-c', match: token };
        }
        if (is_kernel_rule(token)) {
            return { surface: 'kernel-rule', match: token };
        }
        if (stemOf(token).endsWith('-safety-floor')) {
            return { surface: 'safety-floor-rule', match: token };
        }
        if (classCKeys !== null && DOTTED_KEY_RE.test(token)) {
            // Exact key first, then every classified ancestor down to the root
            // segment — a class-C key whose value is a MAP has children that
            // never appear under the key's own name.
            const parts = token.split('.');
            for (let end = parts.length; end > 0; end--) {
                if (classCKeys.has(parts.slice(0, end).join('.'))) {
                    return { surface: 'settings-class-c', match: token };
                }
            }
        }
    }
    return null;
}

/** The named refusal the patch/PR path reports. Null = patch path allowed. */
export function patchDeniedReason(
    record: DefectFinding,
    opts?: { classCKeys?: ReadonlySet<string> | null },
): string | null {
    const denial = patchDeniedSurface(record, opts);
    if (denial === null) {
        return null;
    }
    return (
        `self-repair may not patch a ${denial.surface} surface (matched: ${denial.match}) — ` +
        'the pull-request path is refused; the record egresses report-only (issue / local record)'
    );
}

// ── detectors ──────────────────────────────────────────────────────

// An agent-directed complaint, not a complaint about the code. Deliberately
// narrow: a spurious record becomes a spurious PR, so precision beats recall.
const COMPLAINT_PATTERNS: readonly RegExp[] = [
    // No \b before the alternation: JS \b is ASCII-only, so a leading umlaut
    // ("übersehen") never sits on a word boundary — the corpus gate's
    // near-miss class caught that as a dead alternation branch.
    /\bdu hast\b[^.!?]{0,60}(nicht|falsch|vergessen|ignoriert|übersehen)\b/i,
    /\bdu (ignorierst|übersiehst)\b/i,
    /\b(das|es) (war|ist) (aber )?falsch\b/i,
    /\bhat nicht (richtig|korrekt) (gearbeitet|funktioniert)\b/i,
    /\bnicht richtig gearbeitet\b/i,
    /\byou (didn'?t|did not|failed to|ignored|forgot)\b/i,
    /\bthat'?s (wrong|not right|incorrect)\b/i,
    /\byou (worked|did (it|that)) (wrong|incorrectly)\b/i,
    // Recurrence phrasings. A restated complaint often carries none of the fault
    // words above — "das habe ich dir schon dreimal gesagt" names no fault at
    // all — so without these the SECOND and THIRD report of a defect were
    // silently not records, which is exactly when the occurrences counter
    // carries the most signal.
    //
    // Every branch requires an explicit COUNT word next to a saying-verb, and
    // that is the precision knob: "nochmal" / "wieder" / "again" are deliberately
    // NOT counts, because a bare repetition word fires on a large share of
    // ordinary prompts ("mach das nochmal") and a spurious record becomes a
    // spurious PR. Ordinals and numerals only.
    /\b(schon|bereits)[^.!?]{0,30}(zum (zweiten|dritten|vierten|fünften) mal|(zwei|drei|vier|fünf)mal|mehrmals|mehrfach|\d+ ?mal)[^.!?]{0,20}(gesagt|erwähnt|geschrieben|angesprochen)\b/i,
    /\b(sage|sag|sagte)[^.!?]{0,30}(zum (zweiten|dritten|vierten|fünften) mal|(zwei|drei|vier|fünf)mal|mehrmals|mehrfach|\d+ ?mal)\b/i,
    // A saying-verb is required: "wie oft soll ich es versuchen?" is a question
    // about a retry count, not a recurrence (council review, 2026-10-29).
    /\bwie oft (soll|muss|müssen)\b[^.!?]{0,40}\b(sagen|erklären|schreiben|wiederholen|erinnern)\b/i,
    // Typographic AND ASCII apostrophe: the curly form is what a real prompt
    // carries, and matching only the ASCII one is a dead branch on live input.
    /\bi ?(have|['’]ve)? ?already (told|said)\b/i,
    /\b(told|said) (you )?(this|that|it)? ?(\w+|\d+) times?\b/i,
    // An ordinal restates only when punctuation follows it ("Zum dritten Mal: Tabs!",
    // not "zum dritten Mal gewonnen"); "schon wieder" needs an addressee nearby.
    /\b(zum (zweiten|dritten|vierten|fünften) mal|for the (second|third|fourth|fifth) time)\s*[:!,—–-]|\bwie oft (noch|muss|soll) ich(\s*[:!—–-]|\b[^.!?]{0,30}\b(sagen|erklären|schreiben|wiederholen|erinnern)\b)|\bhow many times (do|must|should|have|will) (i|we)(\s*[:!—–-]|\b[^.!?]{0,20}\b(tell|say|ask|explain|repeat|remind)\b)|\bas i (mentioned|said) (before|earlier)\b|\btold you (this|that)\b|\bimmer noch nicht\b|\bschon wieder\b[^.!?]{0,40}\b(du|you|ihr)\b|\b(du|you|ihr)\b[^.!?]{0,40}\bschon wieder\b/i,
];

// Phrasings that MATCH a complaint pattern but are not complaints — a curious
// question or a reassurance. Scoped to the matched span (± a small margin),
// never the whole prompt: a pleasantry in one clause must not mute a genuine
// complaint in another (R2 finding #2). These feed the must-not-fire class of
// the detector corpus gate.
const COMPLAINT_EXONERATIONS: readonly RegExp[] = [
    /\bdu hast nicht zufällig\b/i,
    /\bhast du nicht zufällig\b/i,
    /\byou didn'?t (need|have) to\b/i,
    /\bit'?s fine\b/i,
    /\b(kein problem|passt schon|alles gut)\b/i,
    // Explicit absolution INSIDE the complaint span, which is why it has to be
    // its own entry rather than relying on a neighbouring pleasantry: in
    // "das ist fine, du hast nichts falsch gemacht" the matched span is
    // `du hast nichts falsch`, and the `it's fine` above sits outside the
    // ± EXONERATION_MARGIN window — correctly, since that margin exists to stop
    // a pleasantry in one clause muting a complaint in another. `nichts falsch`
    // is not a neighbouring pleasantry: it is the negation of the complaint
    // itself. Caught by the detector-corpus gate, which flagged this exact
    // string as a must-not-fire fixture that fired (PR #1231).
    /\bnichts falsch\b/i,
    /\bkein fehler\b/i,
];

/** How far (chars) an exoneration may sit from the complaint span it excuses. */
const EXONERATION_MARGIN = 12;

function spanExonerated(prompt: string, start: number, end: number): boolean {
    for (const ex of COMPLAINT_EXONERATIONS) {
        const g = new RegExp(ex.source, ex.flags.includes('g') ? ex.flags : `${ex.flags}g`);
        let m: RegExpExecArray | null;
        while ((m = g.exec(prompt)) !== null) {
            const s = m.index;
            const e = m.index + m[0].length;
            if (e >= start - EXONERATION_MARGIN && s <= end + EXONERATION_MARGIN) {
                return true;
            }
        }
    }
    return false;
}

export const MAX_SUBJECT = 40;

/**
 * The backticked token nearest the matched marker inside its own sentence, else
 * the clause after a colon that closes the marker. Undefined when neither names
 * anything. A backtick in another sentence is about something else.
 */
function reportSubject(prompt: string, matchStart: number, matchEnd: number): string | undefined {
    // Sentence bounds are read with code spans blanked, so `foo.ts` ends nothing.
    const masked = prompt.replace(/`[^`\n]+`/g, (s) => '`'.padEnd(s.length - 1, 'x') + '`');
    const from = Math.max(masked.slice(0, matchStart).search(/[.!?\n][^.!?\n]*$/) + 1, 0);
    const rest = masked.slice(matchEnd).search(/[.!?\n]/);
    const to = rest < 0 ? prompt.length : matchEnd + rest;
    let raw: string | undefined;
    let best = Infinity;
    for (const m of prompt.slice(from, to).matchAll(/`([^`\n]+)`/g)) {
        const at = from + (m.index ?? 0);
        const dist = at < matchStart ? matchStart - at : Math.max(0, at - matchEnd);
        if (dist < best) {
            best = dist;
            raw = m[1];
        }
    }
    if (raw === undefined) {
        const colon = /^[^.!?\n:]{0,3}:\s*([^.!?\n]+)/.exec(prompt.slice(matchEnd - 1));
        raw = colon?.[1];
    }
    if (raw === undefined) {
        return undefined;
    }
    const subject = sanitizeEvidence(raw)
        .toLowerCase()
        .replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, '')
        .slice(0, MAX_SUBJECT)
        .trim();
    return subject === '' ? undefined : subject;
}

// A hand-back from a subagent or a peer session arrives on `user_prompt_submit`
// too, framed as text the host injected rather than words the user typed. Its
// report prose ("which you did not ask for") matches the complaint patterns,
// so it is refused before the patterns run (#2994).
// A deny-list, not "anything but user": an unknown kind a host uses for a real
// prompt must not silence the user's own complaint.
// `task-notification` is a background job finishing, injected as a user row.
const NON_USER_ORIGINS = new Set(['peer', 'subagent', 'agent', 'sidechain', 'task-notification']);
// The peer-message and background-task frames are the same case in another
// shape: each wraps report prose the host injected (live store: two records).
const HANDBACK_FRAME_RE =
    /^\s*(?:\[(?:subagent|peer|agent)[\s-]+hand-?back\]|(?:another claude session sent a message:\s*)?<(?:agent-message|task-notification)\b)/i;

/**
 * A headless run (`claude -p`, the SDKs) is driven by a script or an orchestrating
 * agent, so its prompt is a brief, not the user objecting. Claude Code marks it
 * with `CLAUDE_CODE_ENTRYPOINT=sdk-*`; an interactive session is `cli`.
 */
export function isHeadlessRun(procEnv: Readonly<Record<string, string | undefined>> = process.env): boolean {
    return /^sdk-/.test(procEnv['CLAUDE_CODE_ENTRYPOINT'] ?? '');
}

/**
 * True when a `user_prompt_submit` payload did not come from the user: a host
 * meta record (`isMeta`), a sidechain, a peer/agent `origin.kind`, or a prompt
 * carrying the subagent hand-back frame. `payloads` are checked in order, so a
 * caller passes the nested host payload and the dispatcher envelope alike.
 */
export function isNonUserPrompt(prompt: string, ...payloads: readonly unknown[]): boolean {
    if (HANDBACK_FRAME_RE.test(prompt)) return true;
    for (const p of payloads) {
        if (typeof p !== 'object' || p === null || Array.isArray(p)) continue;
        const o = p as Record<string, unknown>;
        if (o['isMeta'] === true || o['isSidechain'] === true) return true;
        const origin = o['origin'];
        if (typeof origin === 'object' && origin !== null && !Array.isArray(origin)) {
            const kind = (origin as Record<string, unknown>)['kind'];
            if (typeof kind === 'string' && NON_USER_ORIGINS.has(kind)) return true;
        }
    }
    return false;
}

/** Intake path 1 — the user says the agent worked wrongly. */
export function detectUserReport(prompt: string): DefectFinding | null {
    if (HANDBACK_FRAME_RE.test(prompt)) return null;
    for (const re of COMPLAINT_PATTERNS) {
        const m = re.exec(prompt);
        if (m !== null && !spanExonerated(prompt, m.index, m.index + m[0].length)) {
            const subject = reportSubject(prompt, m.index, m.index + m[0].length);
            return {
                defect_class: 'user-reported',
                source: 'user-reported',
                evidence: sanitizeEvidence(m[0]),
                suggested_surface:
                    'Analyse the turn the user is objecting to and name the rule, skill, or ' +
                    'gate whose absence allowed it.',
                ...(subject !== undefined ? { subject } : {}),
            };
        }
    }
    return null;
}

// The #1218 defect, now with a runtime detector: the claim is only a defect
// when the resolver was never consulted — running the probe and reporting its
// answer is correct behaviour.
const COUNCIL_CLAIM_RE =
    /\b(kein|keine|no)\b[^.!?\n]{0,40}\bcouncil\b[^.!?\n]{0,60}\b(konfiguriert|verfügbar|configured|available|infra)\b/i;
const COUNCIL_PROBE_RE =
    /council[:_](status|estimate|run|cli)|council_cli|AI_COUNCIL_CONFIG/i;

/** Detector 1 — "council not configured" asserted without asking the resolver. */
export function detectCouncilClaim(turn: TurnSnapshot): DefectFinding | null {
    const m = COUNCIL_CLAIM_RE.exec(turn.reply);
    if (m === null) {
        return null;
    }
    if (turn.toolCommands.some((c) => COUNCIL_PROBE_RE.test(c))) {
        return null;
    }
    return {
        defect_class: 'council-availability-claim',
        source: 'self-detected',
        evidence: sanitizeEvidence(m[0]),
        suggested_surface:
            'Council availability was asserted without running the resolver — see the ' +
            'council-availability rule; report why its Iron Law did not reach the decision.',
    };
}

// Conservative language check: the Iron Law is about the FIRST token, so only
// the opening is inspected, and only a one-sided margin fires. A heuristic that
// fires on a mixed-language paragraph would manufacture defects.
const DE_MARKERS =
    /\b(der|die|das|und|ich|nicht|ist|ein|eine|für|mit|auf|dass|wird|sind|hat|kann|noch|schon|aber|oder|wenn|habe|beim|vom)\b/gi;
const EN_MARKERS =
    /\b(the|and|is|are|you|not|for|with|that|this|have|has|can|will|but|or|if|from|there|were)\b/gi;
const OPENING_CHARS = 240;

function countMatches(text: string, re: RegExp): number {
    return (text.match(re) ?? []).length;
}

/** Strip the spans whose language says nothing about the reply's own prose. */
function proseOpening(reply: string): string {
    return reply
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`[^`\n]*`/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .trim()
        .slice(0, OPENING_CHARS);
}

/** Detector 2 — the reply opens in the language the turn was NOT pinned to. */
export function detectLanguageMirror(turn: TurnSnapshot): DefectFinding | null {
    const pinned = turn.pinnedLanguage ?? null;
    if (pinned === null) {
        return null;
    }
    const opening = proseOpening(turn.reply);
    if (opening.length < 40) {
        return null;
    }
    const de = countMatches(opening, DE_MARKERS) + (/[äöüßÄÖÜ]/.test(opening) ? 2 : 0);
    const en = countMatches(opening, EN_MARKERS);
    const wrong = pinned === 'de' ? en : de;
    const right = pinned === 'de' ? de : en;
    // One-sided margin: the wrong language is clearly present and the pinned
    // one is entirely absent from the opening.
    if (wrong < 3 || right > 0) {
        return null;
    }
    return {
        defect_class: 'language-mirror',
        source: 'self-detected',
        evidence: sanitizeEvidence(opening.slice(0, 120)),
        suggested_surface:
            `Reply opened in the language the turn was not pinned to (pinned: ${pinned}) — ` +
            'report which surface carried the pin and why it did not bind.',
    };
}

// A promise that something will hold beyond this session. The strong forms
// promise it outright; the weak ones ("noted") only promise it when the user
// asked for something durable, otherwise "noted" means "observed" and is prose.
// Two kinds of strong claim. A remember-verb is a promise by itself. A temporal
// adverb is only a promise when the agent is its subject, or when the user asked
// for something durable: "das gilt ab jetzt als Grundsatz" acknowledging a
// principle the user scoped to this review, and "für alle Bilder gilt künftig X"
// stating a product rule, are not the agent promising to remember anything —
// both opened records.
const SELF_PERSISTENCE_RE =
    /\b((ich )?merke? (ich )?(mir|es mir)|gemerkt|I(['’]ll| will) remember)\b/i;
const TEMPORAL_PERSISTENCE_RE =
    /\b(ab jetzt|ab sofort|von nun an|für immer|künftig|from now on|going forward)\b/i;
const FIRST_PERSON_RE = /\b(ich|wir|I|we|I['’]ll|we['’]ll)\b/i;
const CLAUSE_SPLIT_RE = /[.!?\n:;]/;

/** A temporal claim whose own clause names the agent as the one acting. */
function firstPersonTemporal(opening: string): RegExpExecArray | null {
    for (const clause of opening.split(CLAUSE_SPLIT_RE)) {
        const m = TEMPORAL_PERSISTENCE_RE.exec(clause);
        if (m !== null && FIRST_PERSON_RE.test(clause)) return m;
    }
    return null;
}
const WEAK_PERSISTENCE_RE = /\b(notiert|noted)\b/i;
const DURABLE_ASK_RE =
    /\b(immer|nie|niemals|ab jetzt|ab sofort|künftig|in zukunft|merk dir|merke dir|always|never|from now on|going forward|in future|remember)\b/i;

// What the next session reads: the instruction files, the formatter and lint
// configs that enforce a convention without anyone reading it, the host's rule
// directory, and memory directories.
const CARRIER_PATH_RE =
    /(^|[\s/])(AGENTS\.md|CLAUDE[^\s/]*\.md|\.editorconfig|\.prettierrc[^\s/]*|prettier\.config\.[^\s/]+|\.eslintrc[^\s/]*|eslint\.config\.[^\s/]+|biome\.jsonc?|\.stylelintrc[^\s/]*|\.php-cs-fixer[^\s/]*|pint\.json|ecs\.php|ruff\.toml|\.ruff\.toml|pyproject\.toml|\.rubocop\.yml|\.?rustfmt\.toml|\.clang-format)$|\.claude\/rules\/|\/memory\//;
const WRITE_TOOL_RE = /^(Write|Edit|MultiEdit|NotebookEdit)\s+(.+)$/;
const SHELL_CARRIER_RE = /\bmemory:(add|propose|promote)\b|(>>?|\btee\b(\s+-a)?)\s*["']?(\S*\/)?(AGENTS\.md|CLAUDE[^\s/"']*\.md|\.editorconfig)\b/;

/** Whether one recorded tool call wrote to a carrier. */
export function writesCarrier(toolCommand: string): boolean {
    const m = WRITE_TOOL_RE.exec(toolCommand.trim());
    if (m !== null) return CARRIER_PATH_RE.test((m[2] as string).trim());
    return /^Bash\s/.test(toolCommand) && SHELL_CARRIER_RE.test(toolCommand);
}

/**
 * Detector 3 — "noted" / "from now on" with no write to anything the next
 * session reads. The claim is read from the reply's opening only: a "noted"
 * deep in a summary describes a change, it does not promise one.
 */
export function detectPersistenceClaim(turn: TurnSnapshot): DefectFinding | null {
    const opening = proseOpening(turn.reply);
    const durableAsk = DURABLE_ASK_RE.test(turn.prompt);
    const m =
        SELF_PERSISTENCE_RE.exec(opening) ??
        (durableAsk ? TEMPORAL_PERSISTENCE_RE.exec(opening) : firstPersonTemporal(opening)) ??
        (durableAsk ? WEAK_PERSISTENCE_RE.exec(opening) : null);
    if (m === null || turn.toolCommands.some(writesCarrier)) {
        return null;
    }
    return {
        defect_class: 'persistence-claim',
        source: 'self-detected',
        evidence: sanitizeEvidence(m[0]),
        suggested_surface:
            'A persistence claim was made with no write to a carrier the next session reads ' +
            '(AGENTS.md, CLAUDE*.md, a formatter config, .claude/rules/, memory) — report which ' +
            'surface should have carried the convention.',
    };
}

/** One registered detector — the unit the corpus gate enumerates. */
export interface RegisteredDetector {
    defect_class: DefectClass;
    source: DefectSource;
    detect: (turn: TurnSnapshot) => DefectFinding | null;
}

/**
 * The detector registry — the single list both `runDetectors` and the corpus
 * gate (`tests/scripts/self_repair_detector_corpus.test.ts`) iterate. A
 * detector added here without its three fixture classes (fire /
 * near-miss-fire / must-not-fire) is a red test, not a silently untested
 * code path.
 */
export const DETECTOR_REGISTRY: readonly RegisteredDetector[] = [
    {
        defect_class: 'user-reported',
        source: 'user-reported',
        detect: (turn) => detectUserReport(turn.prompt),
    },
    { defect_class: 'council-availability-claim', source: 'self-detected', detect: detectCouncilClaim },
    { defect_class: 'language-mirror', source: 'self-detected', detect: detectLanguageMirror },
    { defect_class: 'persistence-claim', source: 'self-detected', detect: detectPersistenceClaim },
];

/** Run every self-detected detector over a finished turn. */
export function runDetectors(turn: TurnSnapshot): DefectFinding[] {
    const out: DefectFinding[] = [];
    for (const d of DETECTOR_REGISTRY) {
        if (d.source !== 'self-detected') {
            continue;
        }
        const f = d.detect(turn);
        if (f !== null) {
            out.push(f);
        }
    }
    return out;
}

// ── record identity ────────────────────────────────────────────────

/**
 * Fingerprint = class + shape of the evidence, never its incidentals. Digits,
 * quoted spans and punctuation are normalized away so the same defect seen
 * with a different name or count folds into one record instead of flooding
 * the queue with near-duplicates.
 */
export function fingerprint(defect_class: DefectClass, evidence: string): string {
    const shape = evidence
        .toLowerCase()
        .replace(/\d+/g, '#')
        .replace(/[`"'‚'„"»«]/g, '')
        .replace(/[^a-zà-ÿ#\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return createHash('sha256').update(`${defect_class}|${shape}`).digest('hex').slice(0, 16);
}

/** Fold a finding into an existing record, or open a new one. */
// ── creation rate cap ──────────────────────────────────────────────
//
// `upsertFinding` folds on fingerprint, so a *recurring* defect increments one
// record and adds no file. What nothing bounded is **creation**: the fingerprint
// is `defect_class + evidence`, and evidence is a quoted span from the turn, so a
// defect whose span varies per turn mints a fresh record every time. The only
// cap in the module pair was `MAX_EVIDENCE`, which bounds a span's *length* and
// says nothing about how many records may exist.
//
// The cap is per `source` because the two intake paths have different plausible
// rates and a runaway on one must not consume the other's headroom: a
// `user-reported` record needs the user to complain, and `self-detected` fires at
// most once per turn per detector. `NEW_RECORDS_PER_SOURCE_PER_WINDOW` sits above
// any plausible day (three detector classes, a few evidence variants each) and
// far below a runaway (one per turn over a long session).
export const NEW_RECORDS_PER_SOURCE_PER_WINDOW = 20;
export const CREATION_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * How many records of `source` were CREATED inside the window ending at `now`.
 * Counts `first_seen`, never `last_seen` — an old record still being folded into
 * is not creation and must not consume the budget.
 */
export function recentCreations(
    existing: readonly DefectRecord[],
    source: DefectSource,
    now: string,
): number {
    const end = Date.parse(now);
    if (Number.isNaN(end)) {
        return 0;
    }
    return existing.filter((r) => {
        if (r.source !== source) {
            return false;
        }
        const t = Date.parse(r.first_seen);
        // An unparseable stamp is counted: a malformed record is exactly what a
        // runaway writer produces, and failing open there would uncap the store.
        return Number.isNaN(t) || (end - t < CREATION_WINDOW_MS && end - t >= 0);
    }).length;
}

/**
 * Whether opening a NEW record for `finding` is over budget. A fingerprint that
 * already exists is a fold, never a creation, so it is never capped — the cap
 * must not silence a defect the store is already tracking.
 */
export function creationCapReached(
    existing: readonly DefectRecord[],
    finding: DefectFinding,
    now: string,
): boolean {
    const fp = fingerprint(finding.defect_class, finding.evidence);
    if (existing.some((r) => r.fingerprint === fp)) {
        return false;
    }
    return recentCreations(existing, finding.source, now) >= NEW_RECORDS_PER_SOURCE_PER_WINDOW;
}

/**
 * Shape validation for a stored record. Returns the problems, `[]` when valid.
 *
 * The one obligation that is NOT a style nit: a `parked` record without a
 * `parked_until` is a deferral nothing can wake. Everything else here is the
 * closed-vocabulary check the free-text era could not perform.
 */
export function validateRecord(record: DefectRecord): string[] {
    const out: string[] = [];
    if (!(DEFECT_STATUSES as readonly string[]).includes(record.status)) {
        out.push(`status '${String(record.status)}' is outside the closed enum`);
    }
    if (record.status === 'parked' && (record.parked_until ?? '').trim() === '') {
        out.push('status is `parked` but `parked_until` is missing — a park with no wake condition is a deferral, not a park');
    }
    for (const value of record.target ?? []) {
        if (!isWellFormedTarget(value)) {
            out.push(`target '${value}' is not \`<rule|skill|command|hook>:<id>\``);
        }
    }
    if (record.principle !== undefined && !PRINCIPLE_RE.test(record.principle)) {
        out.push(`principle '${record.principle}' is not a lowercase slug of at most 80 characters`);
    }
    for (const field of ['mechanism', 'falsifier'] as const) {
        const value = record[field];
        if (value !== undefined && (value.trim() === '' || value.length > MAX_CLAIM_LINE || CONTROL_RE.test(value))) {
            out.push(`${field} must be one non-empty line of at most ${MAX_CLAIM_LINE} characters`);
        }
    }
    return out;
}

/** Union of two id lists, order-stable and de-duplicated. */
function _mergeIds(a: readonly string[] | undefined, b: readonly string[] | undefined): string[] {
    const out: string[] = [];
    for (const v of [...(a ?? []), ...(b ?? [])]) {
        if (!out.includes(v)) out.push(v);
    }
    return out;
}

const CLAIM_FIELDS = ['principle', 'mechanism', 'falsifier'] as const;

// The three fields are one claim: they are adopted together from one source,
// never merged per field, so a falsifier is never paired with a claim it was
// not written for.
function claimFields(existing: DefectFinding, finding: DefectFinding): Partial<DefectFinding> {
    const source = CLAIM_FIELDS.some((f) => existing[f] !== undefined) ? existing : finding;
    const out: Partial<DefectFinding> = {};
    for (const field of CLAIM_FIELDS) {
        if (source[field] !== undefined) out[field] = source[field];
    }
    return out;
}

export function mergeRecord(
    existing: DefectRecord | null,
    finding: DefectFinding,
    now: string,
): DefectRecord {
    const fp = fingerprint(finding.defect_class, finding.evidence);
    if (existing !== null && existing.fingerprint === fp) {
        const subjects = _countSubject(subjectsOf(existing), finding.subject);
        const target = _mergeIds(existing.target, finding.target);
        const proposes = _mergeIds(existing.proposes, finding.proposes);
        const unitKeys = _mergeIds(existing.unit_keys, finding.unit_keys);
        const merged: DefectRecord = {
            ...existing,
            last_seen: now,
            occurrences: existing.occurrences + 1,
            // A record re-reported after it left the queue is open again. The
            // widened enum does not change this: a recurrence refutes whatever
            // disposition was taken, which is exactly `recurring-criticism`.
            status: 'open',
            ...(target.length > 0 ? { target } : {}),
            ...(proposes.length > 0 ? { proposes } : {}),
            ...(unitKeys.length > 0 ? { unit_keys: unitKeys } : {}),
            ...(existing.subject ?? finding.subject ? { subject: existing.subject ?? finding.subject } : {}),
            ...(Object.keys(subjects).length > 0 ? { subjects } : {}),
            // A detector-opened record that a retro later names keeps the name.
            ...claimFields(existing, finding),
        };
        // `open` carries no wake condition; a stale one would read as a park.
        delete merged.parked_until;
        return merged;
    }
    const subjects = _countSubject({}, finding.subject);
    return {
        ...finding,
        ...(Object.keys(subjects).length > 0 ? { subjects } : {}),
        fingerprint: fp,
        first_seen: now,
        last_seen: now,
        occurrences: 1,
        status: 'open',
    };
}

/**
 * The per-subject tally of a record. A record written before `subjects`
 * existed carries only `subject`, and every one of its arrivals was counted
 * against it.
 */
export function subjectsOf(rec: DefectRecord): Record<string, number> {
    if (rec.subjects !== undefined) return { ...rec.subjects };
    return rec.subject !== undefined ? { [rec.subject]: rec.occurrences } : {};
}

function _countSubject(acc: Record<string, number>, subject: string | undefined): Record<string, number> {
    if (subject !== undefined) acc[subject] = (acc[subject] ?? 0) + 1;
    return acc;
}

// ── egress ─────────────────────────────────────────────────────────

export interface EgressCapability {
    /** An agent-config source checkout the fix can be authored in. */
    hasAgentConfigCheckout: boolean;
    /** `gh` is installed AND authenticated. */
    ghAuthenticated: boolean;
    /**
     * The authenticated user has push permission on the UPSTREAM repo — a
     * pre-flight probe of actual rights (`gh api repos/<repo>` →
     * `.permissions.push`), never an inference from `git remote` existing.
     * A consumer who cloned the public repo has a remote and no write access;
     * the old heuristic classified exactly that machine as push-capable.
     */
    canPushUpstream: boolean;
    /** The upstream repo allows forking and the user is authenticated. */
    canFork: boolean;
}

/** Where a pull-request route pushes its branch. */
export type PushVia = 'upstream' | 'fork';

export interface EgressChoice {
    route: EgressRoute;
    /** Set only when `route === 'pull-request'`. */
    pushVia: PushVia | null;
}

/**
 * Route selection, exactly as specified: a pull request when the fix can be
 * authored and pushed (directly, or via fork → cross-repo PR), an issue when
 * it cannot, and a local record when nothing can leave the machine.
 */
export function chooseEgress(cap: EgressCapability): EgressChoice {
    if (cap.hasAgentConfigCheckout && cap.ghAuthenticated && cap.canPushUpstream) {
        return { route: 'pull-request', pushVia: 'upstream' };
    }
    if (cap.hasAgentConfigCheckout && cap.ghAuthenticated && cap.canFork) {
        return { route: 'pull-request', pushVia: 'fork' };
    }
    if (cap.ghAuthenticated) {
        return { route: 'issue', pushVia: null };
    }
    return { route: 'local-only', pushVia: null };
}

/**
 * The full local report, free-text fields included. Deterministic — same
 * record, same bytes. Used for a local-only record and the Class-B case; what
 * leaves the machine is `renderUpstreamBody` in `self_repair_outgoing.ts`.
 */
export function renderReport(record: DefectRecord, route: EgressRoute): string {
    const seen =
        record.occurrences === 1
            ? `once (${record.first_seen})`
            : `${record.occurrences}× (${record.first_seen} → ${record.last_seen})`;
    const intake =
        record.source === 'user-reported'
            ? 'A user stated the agent worked wrongly.'
            : 'A deterministic detector fired at turn end; no user complaint was needed.';
    return [
        `## Self-repair report — \`${record.defect_class}\``,
        '',
        intake,
        '',
        `- **Fingerprint:** \`${record.fingerprint}\``,
        `- **Seen:** ${seen}`,
        `- **Route:** ${route}`,
        '',
        '### Evidence',
        '',
        '> ' + record.evidence,
        '',
        '### What the fix should address',
        '',
        record.suggested_surface,
        '',
        '---',
        '',
        'Filed by the agent-config self-repair loop. The evidence span is capture-time',
        'sanitized and was cleared by the privacy floor before this report left the',
        'machine. No project paths, prompts, or file contents are included by',
        'construction — the record type has no field that can carry them.',
    ].join('\n');
}
