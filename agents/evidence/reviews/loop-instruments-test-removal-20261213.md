<!-- evidence-type: analysis -->

# Test removal verdict — the three retired loop instruments

`check_test_weakening` reports two test files with net-removed assertions in
this change:

- `tests/contracts/rejected_tactic_repeat.test.ts` (20 assertions)
- `tests/scripts/_lib_capsule_trigger.test.ts` (15 assertions)

Neither test was weakened to fit code. Both files are deleted together with the
only functions they test — `rejectedTacticRepeat`, `compareTriggers` and
`earlierArm` — so no assertion was removed from a subject that still exists.

**The independent verdict** is the council decision of 2026-12-13, one round,
both seats present (anthropic, openai), converged 2/2 on DELETE for all three
instruments, tests included:
`agents/evidence/council/loop-instruments-expiry-20261213.md` (prompt:
`loop-instruments-expiry-20261213.question.md`). The implementer neither chose
the deletion nor wrote the prompt toward it: the prompt asked DELETE or EXTEND
per instrument, with the owning roadmaps' own conditions quoted in full.

**What still guards the surviving code:** `stallSignal` and its type stay in
`src/scripts/_lib/loop_guards.ts` with their existing tests;
`CAPSULE_WATERMARK_FRACTION` stays in `worker_budget.ts`, still used by
`subagent_spawn.ts`. The 19 test files touching the changed modules pass
(519 tests).

**Restore point:** `714b226cb` holds both test files and the three functions.
