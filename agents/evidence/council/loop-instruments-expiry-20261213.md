<!-- evidence-type: analysis -->

# Council decision — three loop instruments whose exemption lapsed on 2026-12-12

`check_gate_reachability` red on 2026-12-13 because `rejectedTacticRepeat`,
`compareTriggers` and `earlierArm` passed `expires: 2026-12-12` in
`src/config/loop-surfaces.yaml`. One round, both seats present (anthropic,
openai), no spend. Prompt: `loop-instruments-expiry-20261213.question.md`.

| Instrument | anthropic | openai | Applied |
|---|---|---|---|
| `rejectedTacticRepeat` | DELETE | DELETE | deleted with its contract test and inventory entry |
| `compareTriggers` | DELETE | DELETE from active code, keep the research record | deleted with its test; claim kept `unbacked` |
| `earlierArm` | DELETE | DELETE with `compareTriggers` | deleted |

Converged 2/2 on deletion; neither seat supported an extension.

## Why

- **`rejectedTacticRepeat`:** the owning stub's only stated fail condition is
  extending without the replay report, and none exists. Both seats add that the
  replay could not have justified wiring it anyway: the replay fingerprints
  tool + input + result digest, the function counts rejected `tactic_id`s.
- **`compareTriggers` / `earlierArm`:** the input gap recorded on 2026-09-13 is
  unchanged (no source yields per-step tokens and surfaced terms), nothing ran
  since, and the owning roadmap is in `later/` with no step that produces the
  input. `earlierArm` only consumes `compareTriggers`' output.

## What was applied

- Deleted `src/scripts/_lib/capsule_trigger.ts`,
  `tests/scripts/_lib_capsule_trigger.test.ts`,
  `tests/contracts/rejected_tactic_repeat.test.ts`, and `rejectedTacticRepeat`
  with its constants and types from `src/scripts/_lib/loop_guards.ts`. The live
  `stallSignal` exports and `CAPSULE_WATERMARK_FRACTION` (still used by
  `subagent_spawn.ts`) are untouched.
- The three inventory entries are replaced by a dated retirement note; the
  "two open instances" header is gone with them.
- `worker-capsule-trigger-arm` in `docs/CLAIMS.md` stays `unbacked`, annotated
  "instrument removed, restore from 714b226cb". anthropic's argument for keeping
  it: withdrawing a pre-registered claim is a research decision for the roadmap,
  not for a gate-clearing commit. openai agreed on the condition that it is
  marked unrun and recoverable.
- The stub `road-to-a-stall-the-replay-measures` keeps the replay as its own
  step, decoupled from the deleted function; the later roadmap's step 1.3 says
  what a restore needs.

## Recorded honestly

- **Deleted by lapse, not by measurement.** The stub's "otherwise delete" branch
  assumed a negative replay; the replay never ran.
- **Open before any restore:** the `terms` extraction rule and the `tokens`
  definition (cached input or not) decide when saturation fires and must be
  fixed before data is read (anthropic).
- **Findings about the mechanism, not acted on here:** the stub's `review_by`
  passed 12 days earlier with nothing turning red, and the gate accepts any new
  `expires` date with any `note:`. Both seats call the reachability gate a
  narrow dead-code check, not experiment lifecycle control.

Rollback: restore the three symbols and their tests from `714b226cb`.
