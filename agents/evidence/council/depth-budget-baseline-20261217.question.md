<!-- evidence-type: analysis -->

# Decision — the `check_depth_budget` baseline has sat unchanged past its limit

You are an independent reviewer for the `event4u/agent-config` repository. A gate baseline has gone 57 days without moving; its limit is 56. The gate now fails every push until the baseline is fixed, lowered, or reaffirmed with a reason. Decide which disposition is correct, using the facts below.

## Facts (measured 2026-12-17 on origin/main 16bf51030f)

- Gate: `check_depth_budget`. Each depth file (contexts + guidelines) has a per-file ceiling of 16,000 chars. The baseline entry in `src/config/gate-violation-baselines.json` is `count: 3, landed: 2026-10-21`. `src/scripts/_lib/gate_baseline.ts` fails a baseline that has not moved for more than 56 days. A `reaffirmed: {date, reason}` block resets that clock.
- The entry's own note says the ceiling is a GROWTH RATCHET, not a measured quality threshold. ADR-217's 3,500-token study covered procedural skills, not this declarative layer.
- The note also records a question the 2026-10-02 reaffirmation left open: should a total-excess ratchet (the shape `check_source_size_budget` uses) replace this per-file count? A per-file count cannot see growth inside a file that is already over the ceiling.
- Sizes in chars, as the gate counts them. Rows: the 2026-10-02 reaffirmation, the 2026-10-21 lowering note, and today.

| File | 2026-10-02 | 2026-10-21 note | today |
|---|---|---|---|
| docs/guidelines/design-antipatterns.md | 32,486 | 33,903 | 37,142 |
| docs/guidelines/agent-infra/rule-body-migration-inventory.md | 23,782 | 23,772 | 23,679 |
| src/agent-src/contexts/execution/orchestration-telemetry.md | 21,033 | 21,033 | 23,083 |

  Total excess over 16,000 per file: 2026-10-21 = 30,708; today = 35,904 (+5,196). The count stayed 3 the whole time.
- The previous lowering (4 → 3, 2026-10-21) split `roadmap-process-loop.md` into a core under 16,000 plus four branch files.
- The gate blocks every push in this repository. That includes a pending, unrelated bug fix to the self-repair detector, which cannot be pushed until this is resolved.

## Options

A. Reaffirm only. Add `reaffirmed: {date: 2026-12-17, reason}` and keep the count at 3. The growth is recorded in the reason.
B. Split the smallest over-ceiling file (`orchestration-telemetry.md`, 23,083) into a core under 16,000 plus branch files, as was done for roadmap-process-loop. Lower the count 3 → 2 and reaffirm the remaining two.
C. Replace the per-file count with a total-excess ratchet, recorded at today's 35,904 and shrink-only. This changes the gate code.
D. Split all three files now.
E. Another disposition you can justify.

Question: which option, or which combination, should be taken now, and why? Consider reversibility, whether a reaffirmation that hides +5,196 chars of growth is "suppression with extra steps" in the sense the gate warns against, the cost of each option, and whether any option weakens a recorded floor (an owner-reserved change) rather than strengthening it. End with one line: `VERDICT: <letter(s)>` and, if B, C or D, the acceptance condition the change must meet.
