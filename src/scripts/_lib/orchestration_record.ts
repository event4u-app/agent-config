/**
 * Orchestration telemetry record builder (pure, no-I/O).
 *
 * Builds ONE validated audit-log-v1 line carrying an `orchestration`
 * sub-object, from the counts the orchestrating agent already has after an
 * auto-dispatch. This is the agent-behavioral capture path decided 2026-06-30
 * (maintainer decision: no hook/daemon — the agent writes directly), made
 * reliable + one-command here instead of hand-authored JSON.
 *
 * Contracts:
 * - `docs/contracts/audit-log-v1.md` (the envelope)
 * - `src/agent-src/contexts/execution/orchestration-telemetry.md` (the object)
 *
 * PRIVACY BY CONSTRUCTION: every field is a count, enum, or id — there is NO
 * field capable of holding free-form content, prompt text, or a body. Do not
 * add one. (Mirrors `domain-safety-pii` § Surface 2 / artifact-engagement.)
 */

import { appliedIds } from './audit_field_provenance.js';
import type { LookupClass } from './auto_dispatch.js';
import type { EvidenceBasis } from './evidence_basis.js';
// TYPE-ONLY on purpose. `runtime_journal.ts` imports `node:sqlite` at runtime,
// and this module is loaded by a PreToolUse-adjacent CLI path where opening a
// database would be both wrong and slow. A `import type` is erased at compile
// time, so the guard costs nothing at runtime while still being one definition
// rather than a second copy of the key list -- the duplicate-enum failure step
// 9.1 exists to prevent.
import type { NoFreeForm } from './runtime_journal.js';
import { type PrivacyClass } from './privacy_class.js';
import type { PhaseOutcome } from './outcome_vocabularies.js';
import {
    HAND_KINDS,
    isUnpaid,
    ROUTE_BILLINGS,
    VERIFY_VERDICTS,
    type HandKind,
    type RouteBilling,
    type VerifyVerdict,
} from './hand_kinds.js';

export type DispatchOutcome = 'DONE' | 'DONE_WITH_CONCERNS' | 'NEEDS_CONTEXT' | 'BLOCKED' | 'killed';
/** Which route the rung took: deterministic primitive (lean-init L0),
 *  single-completion ask (token-economy-dispatch rung 0.5), or a full
 *  subagent spawn. */
export type RouteTaken = 'primitive' | 'subagent' | 'ask';
export type VerifyMode = 'deterministic' | 'judge' | 'none';
/**
 * Migrated onto the shared evidence-basis vocabulary
 * (`road-to-delivered-cost-truth` 4.1). The two literals are unchanged on the
 * wire — `measured` and `estimated` mean here exactly what the contract says
 * they mean — but they are no longer declared privately, so this surface and
 * the census can no longer drift apart on what "measured" is.
 *
 * Narrowed to the two values this field can actually take: an orchestration
 * record's floor is either read from the transcript ledger or arithmetic over
 * it, and admitting `model-judged` here would be widening a type to match a
 * vocabulary rather than a fact.
 */
export type Provenance = Extract<EvidenceBasis, 'measured' | 'estimated'>;
export type TierChosen = 'lite' | 'medium' | 'high';
export type TierSource = 'static' | 'inferred' | 'inherit';
export type Band = 'low' | 'medium' | 'high';
export type LinePhase = 'refine' | 'memory' | 'analyze' | 'plan' | 'implement' | 'test' | 'verify' | 'report';
/**
 * Outcome of this audit-log line. Alias of the registry's `PhaseOutcome` —
 * the name `LineOutcome` is kept because two modules import it, and the
 * single definition now lives in `outcome_vocabularies.ts` so the contract
 * table can be checked against it (`road-to-experience-loop-broadening` 1.3).
 */
export type LineOutcome = PhaseOutcome;
/** The orchestration form the form-gate selected (road-to-opt-subagent-harvest P2). */
export type DispatchModeId =
    | 'do-and-judge'
    | 'do-and-judge-two-stage'
    | 'do-in-steps'
    | 'do-in-parallel'
    | 'do-competitively'
    | 'judge-with-debate'
    | 'do-in-worktrees'
    | 'do-with-live-app-judge'
    | 'none';

/** Inputs the agent supplies about one auto-dispatch. */
export interface RecordInput {
    // Orchestration object
    spawn_count: number;
    token_delta: number;
    // Optionals accept explicit `undefined` (CLI parsing yields it); the
    // builder defaults every one. Compatible with exactOptionalPropertyTypes.
    token_delta_provenance?: Provenance | undefined;
    tiers?: string[] | undefined;
    tier_chosen?: TierChosen | null | undefined;
    tier_source?: TierSource | null | undefined;
    task_class?: string | null | undefined;
    /** Form-gate outcome: which of the seven modes (or 'none') the gate selected. */
    dispatch_mode?: DispatchModeId | null | undefined;
    /**
     * Stable skill ids that were APPLIED during this phase — the skills
     * counterpart of `rules_applied`, which `audit-log-v1` has carried since v1
     * while carrying no skills field at all.
     *
     * ABSENT and EMPTY mean different things, and the distinction is
     * load-bearing rather than stylistic: the field OMITTED means *not
     * recorded* (the producer had no skill observation to offer), while `[]`
     * means *recorded, and none applied*. Folding the two together is what
     * makes a per-asset report unable to tell "no signal" from "a negative
     * signal", which is the failure `unknown != 0` exists to prevent
     * downstream.
     *
     * Ids only, never bodies — privacy by construction, same as
     * `rules_applied`. Bounded to <= 32; the remainder is dropped, mirroring
     * the rules bound in the contract.
     */
    skills_applied?: string[] | null | undefined;
    /**
     * Stable rule ids the run ACTUALLY carried, as an observation.
     *
     * Until 2026-09-07 this producer wrote the literal `['delegation-policy']`
     * on every line, and so did `review_skipped_record.ts`. Mining the real
     * stream with `extract_audit_patterns --min-count 2` therefore minted
     * exactly ONE pattern at count 1074 over 1104 lines: not a regularity, just
     * arithmetic over a constant. Every per-asset reader downstream was
     * aggregating over the writer rather than over the work.
     *
     * ABSENT now means an EMPTY list, not a fabricated one. An empty list is an
     * honest absence — the same answer `activation_receipt_producer.ts` has
     * always given — and it is what makes the field's variation, when a caller
     * does supply ids, evidence about the run.
     *
     * Ids only, never bodies. Bounded to <= 32, mirroring the contract.
     */
    rules_applied?: string[] | null | undefined;
    /**
     * What this dispatch was supposed to produce. Drives the anti-forgery gate
     * in `envelopeOutcome`. Absent or `unknown` disables the gate for this
     * line, which is the safe default: a producer that cannot say what it
     * expected must not have its outcome downgraded on a guess.
     */
    expected_output?: ExpectedOutput | null | undefined;
    /**
     * Measured lines changed by this dispatch. `null` means NOT MEASURED and is
     * never read as zero — an unmeasured diff must not become a failure.
     */
    diff_lines?: number | null | undefined;
    /**
     * Trigger fires suppressed as duplicates since the last outcome record.
     *
     * Reported as its own quantity, never folded into a success rate's
     * numerator or denominator: a duplicate is not an outcome, and it is also
     * not nothing — a rising count is what an idle loop looks like from
     * outside. See `src/scripts/_lib/empty_cycles.ts`.
     */
    empty_cycles?: number | null | undefined;
    task_size_estimate?: number | undefined;
    wall_clock_ms?: number | undefined;
    /** Absolute measured tokens the dispatched slice consumed (feeds the modeled cost-%). */
    dispatch_tokens?: number | null | undefined;
    /** The orchestrator's own tier — the baseline the downshift cost-% measures against. */
    session_tier?: string | null | undefined;
    /**
     * The model id that was ASKED for. `tier_chosen`, `tier_source`,
     * `session_tier` and the downshift cost-percentage are all read off the
     * requested tier, so on an alias or a provider substitution every one of
     * them attributes the saving to a model that never ran. Recording the
     * requested id beside the served one is what makes that detectable.
     */
    model_requested?: string | null | undefined;
    /**
     * The model id the provider reported SERVING. `''` / null when the
     * transport reports none (every CLI client) — absent is honest, not a
     * defect, and is NOT a divergence.
     */
    model_served?: string | null | undefined;
    dispatch_outcome?: DispatchOutcome | undefined;
    verify_mode?: VerifyMode | undefined;
    /** QUALITY: subagent return adopted without parent rework. Optional boolean (null = not measured). */
    first_pass_success?: boolean | undefined;
    /** QUALITY: slice retried on a higher tier after a verification failure. Optional boolean (null = not measured). */
    escalated?: boolean | undefined;
    /** The tier of the failed attempt when this dispatch re-ran a slice one tier up. */
    escalated_from?: TierChosen | null | undefined;
    /** U5 (reliability-measurement): the subagent-type combination this dispatch
     *  ran (ordered agent-type ids, e.g. ['implementer','implementer','judge']) —
     *  with `outcome`, lets the orchestrator prefer combos that worked. Ids only. */
    agent_combo?: string[] | undefined;
    // ── lean-init additive fields (road-to-lean-agent-init Phase 3) —
    //    schema_version stays 1 per audit-log-v1 forward-compat rule.
    //    ALL remain counts / enums / hashes / ids — never free-form content. ──
    /** Spawn-payload tokens at worker init (the payload-truth measurement). */
    init_tokens?: number | null | undefined;
    /** Hash of the spawn payload (prefix-stability / cache measurement). Hex only, never content. */
    payload_hash?: string | null | undefined;
    /** Lookup class the L0 rung matched, or null for non-lookup dispatches. */
    lookup_class?: LookupClass | null | undefined;
    /** Route the lookup rung took: deterministic primitive vs subagent escalation. */
    route_taken?: RouteTaken | null | undefined;
    /** Worker hit its max_tokens_per_worker stop-loss (L0b). */
    budget_hit?: boolean | undefined;
    /** Golden/correctness comparison verdict for a primitive route (null = not compared). */
    correctness_match?: boolean | undefined;
    /** Provider-reported prompt-cache hit on the spawn payload (Phase 4 prefix stability). */
    cache_hit?: boolean | undefined;
    /** Sample-segregation tag (council Q5), e.g. 'lean-init-2026'. Id-shaped, never free-form. */
    origin?: string | null | undefined;
    /** Rules in the worker's scoped projection (the carried set). The L6 demand
     *  signal: `rules_used`/`rules_carried` is the per-worker usage quota the
     *  parked deferred-rule-retriever's resume condition asks for. Counts only. */
    rules_carried?: number | null | undefined;
    /** Rules the worker actually applied/cited (count of the envelope's
     *  `rules_applied`-equivalent on the worker side). Counts only. */
    rules_used?: number | null | undefined;
    // ── dispatch-economy additive fields (road-to-token-economy-dispatch
    //    Phase 1.1). `init_tokens` above (lean-init) is the spawn-payload
    //    half; `work_tokens` is the delta from first worker turn to envelope
    //    close. Both are counts; the pair's provenance rides
    //    `floor_provenance` exactly like `token_delta_provenance` tags
    //    `token_delta`. ──
    /** Tokens the worker consumed AFTER init (delta to envelope close). */
    work_tokens?: number | null | undefined;
    /** Chars the dispatch RETURNED into the orchestrator context (serialized
     *  tool-result length on sync completions) — the Phase 6.3 detector for
     *  "isolation win refunded through the return channel". A count, never
     *  content. */
    return_channel_chars?: number | null | undefined;
    /** Provenance of the init/work pair: 'measured' (transcript ledger via
     *  cc_transcript) or 'estimated'. Defaults to 'estimated' when either
     *  field is present without a tag. */
    floor_provenance?: Provenance | null | undefined;
    // ── capsule shadow-measurement fields (road-to-worker-generation-recycling
    //    Phase 1.2). SHADOW ONLY: the worker still runs to stop-loss, nothing
    //    reads a capsule. All counts / enums — a capsule's CONTENT never
    //    reaches telemetry, only its shape. ──
    /** A CHECKPOINT capsule was emitted at the watermark. */
    capsule_emitted?: boolean | undefined;
    /** Total entries across the capsule's arrays — a size proxy, never content. */
    capsule_entries?: number | null | undefined;
    // The three trigger-comparison fields that used to sit here —
    // `watermark_step`, `saturation_step`, `trigger_arm_earlier` — were removed
    // on 2026-09-13. They were accepted by the CLI and no caller could ever
    // compute them: `capsule_trigger.compareTriggers` (deleted 2026-12-13) needed per-step token
    // counts AND per-step surfaced terms, and no payload this tree has observed
    // carries either. `subagent_ledger_hook.ts` names that gap and refuses to
    // invent a proxy, citing this exact module. A flag nothing can fill is the
    // same built-and-unreachable class the rest of this change detects, so it
    // goes rather than waiting behind a label. Re-adding them is one commit
    // once an observation source exists.
    /** The typed kind a rung-0.5 hand was asked to do; null for an untyped ask or a spawn. */
    hand_kind?: HandKind | null | undefined;
    /** Whether the hand's return matched its kind's schema; a mismatch is a failed call. */
    schema_valid?: boolean | undefined;
    /** How the route that served this call is paid for. */
    route_billing?: RouteBilling | null | undefined;
    /** The head's verdict on the hand's return; required on an unpaid route's line. */
    verified?: VerifyVerdict | null | undefined;
    /** Tokens the head itself spent verifying the return — what limit relief is measured net of. */
    verify_tokens?: number | null | undefined;
    // Audit-log envelope (sensible defaults for a dispatch record)
    phase?: LinePhase | undefined;
    outcome?: LineOutcome | undefined;
    confidence_band?: Band | undefined;
    risk_class?: Band | undefined;
    persona?: string | null | undefined;
    work_id?: string | undefined;
    /** ISO-8601 UTC timestamp; caller supplies (keeps this fn pure/deterministic). */
    ts: string;
    /** Stable id (ULID or content hash); caller supplies. */
    id: string;
}

export interface BuiltLine {
    line: Record<string, unknown> | null;
    errors: string[];
}

const DISPATCH_OUTCOMES: readonly DispatchOutcome[] = ['DONE', 'DONE_WITH_CONCERNS', 'NEEDS_CONTEXT', 'BLOCKED', 'killed'];
const VERIFY_MODES: readonly VerifyMode[] = ['deterministic', 'judge', 'none'];
const PROVENANCES: readonly Provenance[] = ['measured', 'estimated'];
const TIERS_CHOSEN: readonly TierChosen[] = ['lite', 'medium', 'high'];
const TIER_SOURCES: readonly TierSource[] = ['static', 'inferred', 'inherit'];
const BANDS: readonly Band[] = ['low', 'medium', 'high'];
const PHASES: readonly LinePhase[] = ['refine', 'memory', 'analyze', 'plan', 'implement', 'test', 'verify', 'report'];
const LOOKUP_CLASSES: readonly LookupClass[] = ['definition', 'references', 'string-existence', 'report-run'];
const ROUTES_TAKEN: readonly RouteTaken[] = ['primitive', 'subagent', 'ask'];
/** Hex-only payload hash — a hash can never smuggle content (privacy by construction). */
const PAYLOAD_HASH_RE = /^[a-f0-9]{8,64}$/i;
/** Id-shaped origin tag — enum-ish, never free-form prose. */
const ORIGIN_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * Upper bound on an applied-id array, mirroring the `rules_applied` bound the
 * contract has carried since v1 ("Bounded to <= 32; remainder dropped
 * silently"). Stated as a named constant so the contract row and the code can
 * be checked against one another instead of against a literal.
 */
const MAX_APPLIED_IDS = 32;


/**
 * What THIS producer's lines carry. `ids-only` and not `counts-only` because
 * every line carries `rules_applied`, and some carry `skills_applied`.
 */
const PRODUCER_PRIVACY_CLASS: PrivacyClass = 'ids-only';

type Assert<T extends true> = T;

/**
 * PRIVACY BY CONSTRUCTION, enforced rather than asserted.
 *
 * Until 2026-08-30 the privacy floor on this module was a docstring, and
 * `docs/contracts/audit-log-v1.md` said so in its own words: "No test enforces
 * this floor". A docstring cannot stop the next author adding a `payload` or a
 * `detail` field, and `audit-log-v1`'s forward-compat rule means readers would
 * silently carry it.
 *
 * This assertion makes that a COMPILE error. If {@link RecordInput} ever grows
 * a key from `FREE_FORM_KEYS` -- `prompt`, `body`, `file_path`, `stdout`,
 * `reason`, `payload` and the rest of the set an author reaches for when they
 * want to stash content -- `NoFreeForm` resolves to `never`, this becomes
 * `Assert<false>`, and the build stops. The type cannot be widened back without
 * deleting this line, which is a visible act in a diff.
 */
type _RecordInputCarriesNoFreeFormField = Assert<
    [NoFreeForm<RecordInput>] extends [never] ? false : true
>;

/**
 * The NEGATIVE fixture, and it is the half that is easy to leave out.
 *
 * The assertion above proves the guard ACCEPTS the current type. On its own
 * that is satisfied just as well by a guard that accepts everything -- a
 * `NoFreeForm` that had been broken into `type NoFreeForm<T> = T` would keep it
 * green forever. This fixture proves the guard REJECTS, which is the direction
 * that actually protects anything.
 *
 * The `@ts-expect-error` is itself the assertion: the line below is required to
 * be a type error. If the guard ever stops rejecting a free-form key, the error
 * disappears, the directive becomes unused, and `tsc` fails on the unused
 * directive. Either way the build stops -- so `npm run typecheck` checks both
 * directions, not only the flattering one.
 *
 * NOTE for whoever runs this by hand: `tsc -p tsconfig.json` does NOT cover
 * this file. That config includes only `src/cli`, `src/server`, `src/shared`
 * and `src/install`; `src/scripts/**` is reached solely by
 * `tsconfig.scripts.json`. Use `npm run typecheck`, which runs both. A bare
 * `tsc -p tsconfig.json` over this module is a gate that scans nothing and
 * exits green.
 */
interface _RecordInputWithForbiddenField extends RecordInput {
    prompt?: string | undefined;
}
type _Rejected = [NoFreeForm<_RecordInputWithForbiddenField>] extends [never] ? false : true;
// @ts-expect-error — a type carrying a free-form key must make this Assert<false>
type _ForbiddenFieldIsRejected = Assert<_Rejected>;

/** Map a dispatch outcome to the audit-log envelope outcome enum. */
/**
 * What a dispatch was supposed to produce. The gate below reads THIS, never the
 * diff alone.
 *
 * The unconditional rule -- claimed success x empty diff => never `success` --
 * is the form this step deliberately does NOT ship. Analysis, review and
 * read-only research dispatches are a large share of this repository's subagent
 * traffic and legitimately produce no diff; marking them all as failures would
 * poison the very aggregation the gate exists to protect, in the opposite
 * direction. Zero diff may be valid, so "zero diff = failure" must not be
 * global.
 */
export const EXPECTED_OUTPUTS = ['code-change', 'analysis', 'review', 'unknown'] as const;
export type ExpectedOutput = (typeof EXPECTED_OUTPUTS)[number];

/**
 * Version of the DispatchOutcome -> phase-outcome mapping that produced a line.
 *
 * Required by the AI council (2026-08-30, anthropic + openai, 2/2) as the
 * condition on proceeding at all, and it addresses an asymmetry worth stating:
 * a bad enforcement gate rolls back, a bad LABELLING change poisons historical
 * analysis permanently, because audit-log-v1 lines are append-only and cannot
 * be rewritten. A reader aggregating across the cutover must be able to see
 * which semantics produced each line rather than infer it from a date.
 *
 * `1` -- unconditional: DONE / DONE_WITH_CONCERNS always mapped to `success`.
 *        Every line written before 2026-08-30 carries these semantics and
 *        carries NO `outcome_semantics` field, so an absent field reads as 1.
 * `2` -- contract-gated: a `code-change` dispatch claiming success with a
 *        measured empty diff no longer maps to `success`.
 */
export const OUTCOME_SEMANTICS_VERSION = 2;

/**
 * Translate a dispatch outcome into an audit-log phase outcome.
 *
 * This is the tree's ONLY cross-domain outcome mapping
 * (`src/scripts/_lib/outcome_vocabularies.ts` CROSS_DOMAIN_MAPPINGS), so a
 * change here reaches every downstream aggregation. It was audited before
 * changing: `envelopeOutcome` has no caller outside this module, the only
 * reader of `outcome` is `src/scripts/extract_audit_patterns.ts` -- read-only,
 * stdout, whose sole non-zero exit is argument validation -- and that script is
 * wired into no Taskfile, no gate-coverage entry and no workflow. The label
 * therefore enters no automated control path, which is the condition the
 * council set for this being a labelling change rather than an enforcement one.
 *
 * The anti-forgery clause fires only when ALL THREE hold: the dispatch declared
 * itself a `code-change`, it claimed success, and the diff was MEASURED at
 * zero. `diff_lines == null` means not measured, and an unmeasured diff must
 * never become a failure -- that would manufacture the forgery in the other
 * direction, which is the same defect wearing the opposite sign.
 */
function envelopeOutcome(d: DispatchOutcome, ctx?: OutcomeContext): LineOutcome {
    if (d === 'BLOCKED') return 'blocked';
    if (d === 'NEEDS_CONTEXT') return 'skipped';
    if (d === 'killed') return 'error';

    const claimsSuccess = d === 'DONE' || d === 'DONE_WITH_CONCERNS';
    if (
        claimsSuccess &&
        ctx?.expected_output === 'code-change' &&
        typeof ctx.diff_lines === 'number' &&
        ctx.diff_lines === 0
    ) {
        // A code dispatch that claims success and demonstrably changed nothing
        // is an unverified self-report, not a result. `error` rather than
        // `blocked`: nothing prevented it from running, and `blocked` is
        // already the value for a dispatch that never got to try.
        return 'error';
    }
    return 'success';
}

interface OutcomeContext {
    expected_output?: ExpectedOutput | null | undefined;
    diff_lines?: number | null | undefined;
}

function isInt(n: unknown): n is number {
    return typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n);
}

/**
 * Did the provider answer with a different model than the one requested?
 *
 * `null` — not decidable — whenever either id is missing or empty. That is the
 * common case (every CLI transport reports no served id) and it is not the
 * same as "no divergence": a `false` here would claim a comparison that never
 * happened, which is the exact mis-attribution this field exists to expose.
 */
function modelDivergent(
    requested: string | null | undefined,
    served: string | null | undefined,
): boolean | null {
    if (typeof requested !== 'string' || typeof served !== 'string') return null;
    if (!requested || !served) return null;
    // A dispatch argument names a family alias (`haiku`), the host serves a
    // full id of it; any other requested spelling is compared exactly.
    if (MODEL_FAMILY_ALIASES.includes(requested)) return !served.toLowerCase().includes(requested);
    return requested !== served;
}

const MODEL_FAMILY_ALIASES: readonly string[] = ['haiku', 'sonnet', 'opus', 'fable'];

/**
 * Build + validate the audit-log-v1 line. Returns `{line, errors}`; when
 * `errors` is non-empty, `line` is null and the caller must NOT write.
 */
export function buildOrchestrationLine(input: RecordInput): BuiltLine {
    const errors: string[] = [];

    // A lookup-class primitive route (lean-init L0) and a rung-0.5 ask route
    // (token-economy-dispatch Phase 4) are the TWO recordable zero-spawn
    // events: the routing decision itself is the datum the cost-reduction
    // claim reads. Everything else with spawn_count 0 stays unrecordable
    // in-session work.
    const zeroSpawnRoute =
        (input.route_taken === 'primitive' || input.route_taken === 'ask') && input.spawn_count === 0;
    if (!zeroSpawnRoute && (!isInt(input.spawn_count) || input.spawn_count < 1)) {
        errors.push('spawn_count must be an integer ≥ 1 (0 = handled in-session, not a dispatch — do not record; exception: route_taken=primitive|ask routes record with spawn_count 0)');
    }
    if (!isInt(input.token_delta)) errors.push('token_delta must be an integer (negative = net saved vs the in-session baseline)');
    if (input.task_size_estimate !== undefined && (!isInt(input.task_size_estimate) || input.task_size_estimate < 0)) {
        errors.push('task_size_estimate must be a non-negative integer');
    }
    if (input.wall_clock_ms !== undefined && (!isInt(input.wall_clock_ms) || input.wall_clock_ms < 0)) {
        errors.push('wall_clock_ms must be a non-negative integer');
    }
    if (input.dispatch_tokens != null && (!isInt(input.dispatch_tokens) || input.dispatch_tokens < 0)) {
        errors.push('dispatch_tokens must be a non-negative integer (absolute tokens the dispatched slice consumed)');
    }

    const prov: Provenance = input.token_delta_provenance ?? 'estimated';
    if (!PROVENANCES.includes(prov)) errors.push(`token_delta_provenance must be one of ${PROVENANCES.join(' | ')}`);

    const dOutcome: DispatchOutcome = input.dispatch_outcome ?? 'DONE';
    if (!DISPATCH_OUTCOMES.includes(dOutcome)) errors.push(`dispatch_outcome must be one of ${DISPATCH_OUTCOMES.join(' | ')}`);

    const vMode: VerifyMode = input.verify_mode ?? 'deterministic';
    if (!VERIFY_MODES.includes(vMode)) errors.push(`verify_mode must be one of ${VERIFY_MODES.join(' | ')}`);

    if (input.tier_chosen != null && !TIERS_CHOSEN.includes(input.tier_chosen)) {
        errors.push(`tier_chosen must be one of ${TIERS_CHOSEN.join(' | ')} (or omitted)`);
    }
    if (input.tier_chosen != null && (typeof input.model_requested !== 'string' || !input.model_requested)) {
        errors.push('tier_chosen needs model_requested: a tier the dispatch did not carry is not checkable');
    }
    if (input.tier_source != null && !TIER_SOURCES.includes(input.tier_source)) {
        errors.push(`tier_source must be one of ${TIER_SOURCES.join(' | ')} (or omitted)`);
    }

    const band = input.confidence_band ?? 'medium';
    if (!BANDS.includes(band)) errors.push(`confidence_band must be one of ${BANDS.join(' | ')}`);
    const risk = input.risk_class ?? 'low';
    if (!BANDS.includes(risk)) errors.push(`risk_class must be one of ${BANDS.join(' | ')}`);
    const phase = input.phase ?? 'implement';
    if (!PHASES.includes(phase)) errors.push(`phase must be one of ${PHASES.join(' | ')}`);

    if (input.first_pass_success !== undefined && typeof input.first_pass_success !== 'boolean') {
        errors.push('first_pass_success must be a boolean (true = return adopted without parent rework) or omitted');
    }
    if (input.escalated_from != null && !TIERS_CHOSEN.includes(input.escalated_from)) {
        errors.push(`escalated_from must be one of ${TIERS_CHOSEN.join(' | ')} (or omitted)`);
    }
    if (input.escalated !== undefined && typeof input.escalated !== 'boolean') {
        errors.push('escalated must be a boolean (true = retried on a higher tier after verification failure) or omitted');
    }

    // ── lean-init additive fields ──
    if (input.init_tokens != null && (!isInt(input.init_tokens) || input.init_tokens < 0)) {
        errors.push('init_tokens must be a non-negative integer (spawn-payload tokens at worker init)');
    }
    if (input.payload_hash != null && !PAYLOAD_HASH_RE.test(input.payload_hash)) {
        errors.push('payload_hash must be an 8–64 char hex digest (never content)');
    }
    if (input.lookup_class != null && !LOOKUP_CLASSES.includes(input.lookup_class)) {
        errors.push(`lookup_class must be one of ${LOOKUP_CLASSES.join(' | ')} (or omitted)`);
    }
    if (input.route_taken != null && !ROUTES_TAKEN.includes(input.route_taken)) {
        errors.push(`route_taken must be one of ${ROUTES_TAKEN.join(' | ')} (or omitted)`);
    }
    for (const [key, v] of [
        ['budget_hit', input.budget_hit],
        ['correctness_match', input.correctness_match],
        ['cache_hit', input.cache_hit],
    ] as const) {
        if (v !== undefined && typeof v !== 'boolean') errors.push(`${key} must be a boolean or omitted`);
    }
    if (input.origin != null && !ORIGIN_RE.test(input.origin)) {
        errors.push("origin must be an id-shaped tag like 'lean-init-2026' (lowercase alnum + hyphens)");
    }
    if (input.expected_output != null && !EXPECTED_OUTPUTS.includes(input.expected_output)) {
        errors.push(`expected_output must be one of ${EXPECTED_OUTPUTS.join(' | ')} (or omitted)`);
    }
    if (input.diff_lines != null && (!isInt(input.diff_lines) || input.diff_lines < 0)) {
        errors.push('diff_lines must be a non-negative integer count, null for not-measured, or omitted');
    }
    if (input.skills_applied != null) {
        if (!Array.isArray(input.skills_applied)) {
            errors.push('skills_applied must be an array of skill ids, [] , or omitted');
        } else if (!input.skills_applied.every((v) => typeof v === 'string' && ORIGIN_RE.test(v))) {
            errors.push(
                "skills_applied entries must be id-shaped skill names like 'code-review' (lowercase alnum + hyphens) — ids only, never bodies",
            );
        }
    }
    for (const [key, v] of [
        ['empty_cycles', input.empty_cycles],
        ['rules_carried', input.rules_carried],
        ['rules_used', input.rules_used],
        ['work_tokens', input.work_tokens],
        ['return_channel_chars', input.return_channel_chars],
    ] as const) {
        if (v != null && (!isInt(v) || v < 0)) errors.push(`${key} must be a non-negative integer count`);
    }
    if (input.floor_provenance != null && !PROVENANCES.includes(input.floor_provenance)) {
        errors.push(`floor_provenance must be one of ${PROVENANCES.join(' | ')} (or omitted)`);
    }
    if (
        input.rules_carried != null &&
        input.rules_used != null &&
        input.rules_used > input.rules_carried
    ) {
        errors.push('rules_used cannot exceed rules_carried (a worker cannot apply a rule it was not given)');
    }

    if (input.hand_kind != null && !HAND_KINDS.includes(input.hand_kind)) {
        errors.push(`hand_kind must be one of ${HAND_KINDS.join(' | ')} (or omitted)`);
    }
    if (input.schema_valid !== undefined && typeof input.schema_valid !== 'boolean') {
        errors.push('schema_valid must be a boolean or omitted');
    }
    if (input.route_billing != null && !ROUTE_BILLINGS.includes(input.route_billing)) {
        errors.push(`route_billing must be one of ${ROUTE_BILLINGS.join(' | ')} (or omitted)`);
    }
    if (input.verified != null && !VERIFY_VERDICTS.includes(input.verified)) {
        errors.push(`verified must be one of ${VERIFY_VERDICTS.join(' | ')} (or omitted)`);
    }
    if (input.route_billing != null && ROUTE_BILLINGS.includes(input.route_billing) && isUnpaid(input.route_billing) && input.verified == null) {
        errors.push('verified is required on an unpaid route: every hand return is verified by the head, or recorded as skipped');
    }
    if (input.verify_tokens != null && (!isInt(input.verify_tokens) || input.verify_tokens < 0)) {
        errors.push('verify_tokens must be a non-negative integer count');
    }

    if (input.capsule_emitted !== undefined && typeof input.capsule_emitted !== 'boolean') {
        errors.push('capsule_emitted must be a boolean or omitted');
    }
    for (const [key, v] of [['capsule_entries', input.capsule_entries]] as const) {
        if (v != null && (!isInt(v) || v < 0)) errors.push(`${key} must be a non-negative integer count`);
    }

    for (const [key, v] of [
        ['model_requested', input.model_requested],
        ['model_served', input.model_served],
    ] as const) {
        if (v != null && typeof v !== 'string') errors.push(`${key} must be a string or omitted`);
    }

    if (!input.ts) errors.push('ts (ISO-8601 UTC) is required');
    if (!input.id) errors.push('id (ULID or content hash) is required');

    if (errors.length) return { line: null, errors };

    const orchestration: Record<string, unknown> = {
        task_size_estimate: input.task_size_estimate ?? 0,
        spawn_count: input.spawn_count,
        // Its OWN quantity, never folded into a rate. `null` = not tracked by
        // this producer, which is not the same as zero duplicates observed.
        empty_cycles: input.empty_cycles ?? null,
        tiers: input.tiers ?? [],
        token_delta: input.token_delta,
        token_delta_provenance: prov,
        wall_clock_ms: input.wall_clock_ms ?? 0,
        outcome: dOutcome,
        verify_mode: vMode,
        task_class: input.task_class ?? null,
        dispatch_mode: input.dispatch_mode ?? null,
        tier_chosen: input.tier_chosen ?? null,
        tier_source: input.tier_source ?? null,
        dispatch_tokens: input.dispatch_tokens ?? null,
        session_tier: input.session_tier ?? null,
        // Served-model attribution. `model_divergent` is DERIVED, never
        // supplied: `null` when either id is absent — a transport that reports
        // no served id cannot disagree with anything, and calling that `false`
        // would read as "checked, and they matched".
        model_requested: input.model_requested ?? null,
        model_served: input.model_served ?? null,
        model_divergent: modelDivergent(input.model_requested, input.model_served),
        first_pass_success: input.first_pass_success ?? null,
        escalated: input.escalated ?? null,
        escalated_from: input.escalated_from ?? null,
        agent_combo: input.agent_combo ?? [],
        // lean-init additive fields — readers ignore unknowns per audit-log-v1
        init_tokens: input.init_tokens ?? null,
        payload_hash: input.payload_hash ?? null,
        lookup_class: input.lookup_class ?? null,
        route_taken: input.route_taken ?? null,
        budget_hit: input.budget_hit ?? null,
        correctness_match: input.correctness_match ?? null,
        cache_hit: input.cache_hit ?? null,
        origin: input.origin ?? null,
        rules_carried: input.rules_carried ?? null,
        rules_used: input.rules_used ?? null,
        // dispatch-economy additive fields — readers ignore unknowns per audit-log-v1
        work_tokens: input.work_tokens ?? null,
        return_channel_chars: input.return_channel_chars ?? null,
        floor_provenance:
            input.floor_provenance ?? (input.init_tokens != null || input.work_tokens != null ? 'estimated' : null),
        // capsule shadow-measurement — readers ignore unknowns per audit-log-v1
        capsule_emitted: input.capsule_emitted ?? null,
        capsule_entries: input.capsule_entries ?? null,
        hand_kind: input.hand_kind ?? null,
        schema_valid: input.schema_valid ?? null,
        route_billing: input.route_billing ?? null,
        verified: input.verified ?? null,
        verify_tokens: input.verify_tokens ?? null,
        // Derived: an unpaid return nobody verified is read as an escalation,
        // so skipping the check can never look cheaper than doing it.
        counts_as_escalation:
            input.route_billing == null ? null : isUnpaid(input.route_billing) && input.verified === 'skipped',
    };

    const line: Record<string, unknown> = {
        schema_version: 1,
        id: input.id,
        ts: input.ts,
        work_id: input.work_id ?? `orchestration-${input.ts}`,
        phase,
        outcome:
            input.outcome ??
            envelopeOutcome(dOutcome, {
                expected_output: input.expected_output,
                diff_lines: input.diff_lines,
            }),
        // The cutover marker. An ABSENT field means semantics 1 (unconditional),
        // which is every line written before 2026-08-30 -- so a reader
        // aggregating across the boundary can segment rather than infer from a
        // date. Emitted unconditionally because this producer always applies
        // the current mapping.
        outcome_semantics: OUTCOME_SEMANTICS_VERSION,
        confidence_band: band,
        risk_class: risk,
        memory: { asks: 0, hits: 0 },
        verify: { claims: 0, first_try_passes: 0 },
        // COMPUTED, never a producer constant. See `rules_applied` on the input
        // interface for the measurement that retired the constant.
        rules_applied: appliedIds(input.rules_applied),
        // MANDATORY, never optional and never derived by the reader. This line
        // carries `rules_applied` and may carry `skills_applied`, both of which
        // are stable artefact ids, so the class it declares is `ids-only`
        // rather than `counts-only`. A consumer deciding whether this stream is
        // safe to aggregate or export reads this field instead of re-deriving
        // the answer from the producer's source.
        privacy_class: PRODUCER_PRIVACY_CLASS,
        // Emitted ONLY when the producer offered one. An omitted key means "not
        // recorded"; `[]` means "recorded, none applied". Writing `null` or `[]`
        // unconditionally would erase that distinction for every existing
        // producer that has no skill observation to give, which is the whole
        // reason the field is optional rather than defaulted.
        ...(input.skills_applied != null
            ? { skills_applied: input.skills_applied.slice(0, MAX_APPLIED_IDS) }
            : {}),
        persona: input.persona ?? null,
        input_kind: 'orchestration',
        type: 'phase',
        orchestration,
    };

    return { line, errors: [] };
}
