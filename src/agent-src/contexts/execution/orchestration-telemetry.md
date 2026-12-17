# Orchestration Telemetry

Per-dispatch orchestration metrics, recorded for every auto-dispatch the
orchestration layer performs. These ride as an **optional** `orchestration`
sub-object on the existing audit-log-v1 JSONL line — additive and
non-breaking. A line without an `orchestration` object is still a valid
audit-log-v1 line; readers that do not understand the field ignore it (per the
v1 forward-compat rule on unknown fields).

## Shape

```json
{
  "task_size_estimate": 0,
  "spawn_count": 0,
  "tiers": [],
  "token_delta": 0,
  "token_delta_provenance": "estimated",
  "wall_clock_ms": 0,
  "outcome": "DONE",
  "verify_mode": "deterministic",
  "verdict_changed_outcome": null,
  "task_class": null,
  "dispatch_mode": null,
  "tier_chosen": null,
  "tier_source": null,
  "dispatch_tokens": null,
  "session_tier": null,
  "escalated_from": null,
  "verify_result_by_tier": null,
  "first_pass_success": null,
  "escalated": null
}
```

## Field semantics

**Per-field meaning, types and provenance tags** — read
[`orchestration-telemetry-fields.md`](orchestration-telemetry-fields.md#field-semantics)
when writing, reading or backfilling a specific field — including the one
conditional requirement (`verified` on an unpaid route).

## Operationalization — `first_pass_success` / `escalated` (definitions, no schema change)

The two quality booleans are only comparable across sessions when "parent
rework" means the same thing everywhere. The mechanical decision table:

```
first_pass_success = TRUE iff the parent adopts the subagent work product
with NO scope-relevant modification and issues NO corrective follow-up
prompt to the same subagent within the same task scope.

EXCLUDED from "modification" (still TRUE):
  - auto-formatter output (prettier / eslint --fix / pint --fix)
  - import sorting
  - lockfile regeneration
  - whitespace-only diffs

INCLUDED as rework (FALSE):
  - any business-logic line diff to the returned work product
  - added or changed tests
  - changed API contract / signature
  - manual conflict resolution
  - architectural restructuring of the returned diff

escalated = TRUE iff the parent re-dispatched the same slice to a higher
tier after a verification failure. A mechanism metric, not a quality
verdict — it records that the escalation path fired, not how good the
final output was.
```

**Honest boundary:** both fields are machine-observable proxies from the
orchestrator's own actions; they do NOT measure output quality directly. An
adopted-without-rework return can still be mediocre; a rejected return can
have failed on a formality. Field extensions (`verification_passed`,
`parent_rework_level`, `regression_detected`, `task_completed`,
`judge_confidence`, `human_rejected`) are explicitly NOT added: five of the
six are unobservable without new infrastructure (verification harness, diff
classifier, judge step, human feedback loop) and would breach the counts-only
privacy floor or record guesses. Revisit-if: a verification harness exists
that makes a candidate field machine-observable without content inspection.
The two-field cap is a council decision (2026-07-10); this section
operationalizes it rather than widening it.

## Privacy floor

Counts and ids only — **no bodies**. This preserves the audit-log-v1 privacy
floor: no prompts, no conversation snippets, no subagent output, no secrets.
`tiers` carries tier names, never model prompts or completions.

## Example line

One JSON object per line, UTF-8, no trailing whitespace. The `orchestration`
object is an additive extension on an otherwise standard audit-log-v1 line:

```json
{"schema_version":1,"id":"01HXY...","ts":"2026-06-23T12:34:56Z","work_id":"PROJ-7-2026-06-23T12-30-00Z","phase":"implement","outcome":"success","confidence_band":"high","risk_class":"low","memory":{"asks":2,"hits":1},"verify":{"claims":1,"first_try_passes":1},"rules_applied":["verify-before-complete"],"persona":"backend","input_kind":"orchestration","type":"phase","orchestration":{"task_size_estimate":3,"spawn_count":2,"tiers":["sonnet","opus"],"token_delta":4200,"wall_clock_ms":18500,"outcome":"DONE","verify_mode":"deterministic"}}
```

## Emit procedure (how the orchestrating agent writes telemetry)

After every auto-dispatched orchestration run, the orchestrating agent writes one
telemetry line to `agents/runtime/state/audit/YYYY-MM.jsonl` (the existing
audit-log-v1 path, where `YYYY-MM` is the current UTC month). The line is a
standard audit-log-v1 object with `input_kind: "orchestration"` and an
`orchestration` sub-object carrying this shape.

**No hook or daemon required.** The agent writes the line directly — the
no-runtime-compatible capture path (decided 2026-06-30, maintainer decision;
see `road-to-subagent-value-realization.md § Council notes`). Do NOT
hand-author the JSON: run the recorder, which validates the inputs and builds a
conformant audit-log-v1 line from the counts you already have:

```bash
./scripts-run src/scripts/orchestration_record --spawn-count <n> \
  --token-delta <±n> --provenance measured|estimated \
  [--tier-chosen lite|medium|high --model-requested <id|alias>] [--model-served <id>] \
  [--tier-source static|inferred|inherit] [--session-tier <tier>] \
  [--task-class <id>] [--tiers a,b] [--dispatch-outcome DONE|BLOCKED|…] \
  [--first-pass-success true|false] [--escalated true|false]
```

A capture **hook** is now the primary path where the host has a
`post_tool_use` slot: the 2026-08-07 transcript backfill measured that
SYNCHRONOUS dispatch results DO carry `resolvedModel` / `totalTokens` /
`usage` — the 2026-06-30 "payload carries no usage" premise held only for
async dispatches, which stay metrics-absent. The `orchestration-record`
concern (`src/scripts/hooks/orchestration_record_hook.ts`, registered in
`hook_manifest.yaml`) emits the line deterministically on every Agent/Task
completion; measured model-carried capture before it existed was 1 of 370
dispatches (0.27 %). The CLI above stays for hosts without the slot and for
orchestrator-side records the hook cannot see. Reader:
`src/scripts/orchestration_savings_report.ts`.

**`token_delta` sourcing priority:**
1. Host-reported: read `usage.output_tokens` (and `usage.input_tokens` if
   available) from the response metadata of each subagent call. Use the sum
   minus the estimated single-agent baseline. Set `token_delta_provenance:
   "measured"`.
2. Self-estimate fallback: if host usage metadata is unavailable, estimate from
   response length (chars / 4 ≈ tokens). Set `token_delta_provenance:
   "estimated"`. This estimate is lossy; measured is always preferred.

## Savings report

Aggregate the accumulated telemetry into a token-savings report:

```bash
./scripts-run src/scripts/orchestration_savings_report [--dir <path>] [--format text|json]
```

It sums `token_delta` across dispatches (negative = net saved) and splits by
provenance (measured vs estimated), `tier_chosen`, and `task_class`. **Quality
and cost render as PAIRED columns** (council verdict — never savings alone):
`first_pass_success_rate` and `escalation_rate` aggregate over the lines that
carry the quality booleans (per the § Operationalization definitions above); with ≥ 20 such lines in the window the real rates
render beside the savings figures, below 20 the quality columns render as
`n/a (n=<count>)`. It reports
**ABSOLUTE net tokens saved, never a percentage**: the telemetry records net
delta, not the absolute in-session baseline, so a "% of session saved" is not
derivable from this data. A percentage would require an additive
absolute-baseline field on this object (deferred follow-up). Reader:
[`src/scripts/_lib/orchestration_savings.ts`](../../../../src/scripts/_lib/orchestration_savings.ts).

## Payload-hash drift report (`payload_hash` × `cache_hit`)

Join the two fields into a stable/unstable prefix-stability cohort split:

```bash
./scripts-run src/scripts/orchestration_payload_hash_drift [--dir <path>] [--format text|json]
```

Reader: [`src/scripts/_lib/payload_hash_drift.ts`](../../../../src/scripts/_lib/payload_hash_drift.ts).
Zero recorded lines carrying both fields is the current expected state — both
are lean-init extensions with no caller wiring a real value into them yet;
the report says so rather than presenting empty input as a pass.

**Refusal (report, never act).** `cache_hit` is a provider-reported proxy for
HOST-controlled cache behaviour — this package causes the dispatch but does
not control whether the host reports a hit. Per
[`ADR-118`](../../../../docs/decisions/ADR-118-loop-engineering-boundaries.md)
§1 (a measure→adjust loop is automated only when it is a *direct* measure of
the failure mode, the false-positive rate is low, and human judgement adds no
unique information), a host-controlled proxy fails the direct-measure
condition outright. No consumer of `payload_hash` or `cache_hit` may wire a
measure→adjust step off them — no default flip, no tier change, no dispatch
throttle. They are read-only diagnostic fields.

## Registered always-on metrics and kill criteria (pre-registered 2026-08-09)

The always-on orchestration doctrine fixes "the stack is always available"
and moves falsifiability into its TRIGGERS. Registered before any behaviour
data existed, so later readings cannot be fitted to a desired outcome:

| Metric | Source | Kill/tighten criterion (per layer, applied by evidence-bearing PR, never a settings flag) |
|---|---|---|
| Dispatch rate per delegable verdict | `orchestration_record` vs nudge/ladder verdict lines | A layer whose verdicts are measurably ignored gets its trigger set tightened or the injected line removed |
| Judgment-ladder precision (verdict vs what the session did) | ladder verdict telemetry joined with dispatch/team records | A rung below registered precision at review gets its signal set tightened; a rung nobody hits gets removed |
| Council fire rate + unactioned-verdict rate | pass artifacts + handoff adoption | Unactioned-verdict rate is the kill criterion for any auto-fire trigger |
| Per-session quota burn per provider | transport/attendance records | Sustained quota exhaustion tightens `cli_call_budget` defaults, never re-introduces an activation gate |
| Metered-fallback spend | billing-classified transport records | Target trends to ~0 on CLI hosts; a rising trend is a transport-resolution defect to fix, not a reason to disable |

Review discipline: each criterion is evaluated against an accumulation
window (the gated blockers name their own windows); a reading below the bar
removes or tightens THE TRIGGER, and the removal PR cites the numbers.

## Related

- [`audit-log-v1`](../../../../docs/contracts/audit-log-v1.md) — the frozen
  JSONL contract this object rides on; the `orchestration` field is optional
  and additive, schema_version unchanged.
- [`host-capability-manifest`](host-capability-manifest.md) — the manifest that
  decides whether a dispatch is even attempted; `spawn_count` and `tiers`
  reflect what it enabled.
