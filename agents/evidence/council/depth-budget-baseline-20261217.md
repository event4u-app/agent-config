<!-- evidence-type: analysis -->

# Council decision — the `check_depth_budget` baseline past its 56-day limit

Prompt: `depth-budget-baseline-20261217.question.md`. Two seats were present
(anthropic, openai), both on subscription transport, with no spend. The run
used `council_cli run --prompt-mode design` on 2026-12-17.

| Seat | Verdict | Acceptance condition |
|---|---|---|
| anthropic | B + C (additive) | The core and every branch of `orchestration-telemetry.md` are under 16,000 chars, branches load conditionally, and all references resolve. The count is lowered to 2 with no file larger than today. The post-split total excess (about 28,821) is pinned in the same commit, and a shrink-only excess check is added beside the count in a separate, tested commit. |
| openai | B | The split is usable, every resulting file is under 16,000 chars, and references and navigation stay intact. The count is lowered only after those checks pass. |

## Converged: B

- **A alone is suppression.** Both seats reject it. The count stayed at 3 while
  total excess grew from 30,708 to 35,904 (+5,196). A reason that describes the
  growth does not constrain it.
- **D is disproportionate.** Both seats reject it: three refactors behind a
  blocked push.
- **The split must be real, not cosmetic.** Both seats require that it follow
  a natural seam and load conditionally.
- **Keep the change separate from the unrelated push it unblocks.** Both seats
  ask for this.

## Not converged: C

anthropic wants a total-excess ratchet added beside the count, pinned at the
post-split figure. openai holds that its authority, migration and ownership
are undesigned, so it is not ready. With the seats split, C is **not
implemented**. The figure is recorded in the baseline note only as a reading,
and the question stays open there.

## What was done (B)

- **Split.** `orchestration-telemetry.md` was split at its `## Field semantics`
  section into `orchestration-telemetry-fields.md` (12,919 chars), moved
  verbatim with a branch header. The core keeps a pointer line at that
  section's place, so the field table loads only when a run writes, reads or
  backfills a specific field. Shape, privacy floor, example, emit procedure and
  reports stay in the core.
- **Links.** No file outside these two links into a section of the moved part,
  measured by a grep over `src`, `docs` and `tests`. The two
  `§ Operationalization below` references in the moved table now link back to
  the core's section.
- **Baseline.** `check_depth_budget` went from count 3 to 2, `landed`
  2026-12-17, with no `reaffirmed` block. As anthropic noted, lowering the count
  moves the baseline on its own. No remaining file grew because of this change.

## Raised by the seats, open for the owner

- `design-antipatterns.md` holds 73% of the remaining excess. It grew from
  32,486 to 37,142 chars since 2026-10-02 and looks like an append-only
  catalogue. Whether 16,000 chars fits that file is an owner decision.
- Neither metric sees total layer size, and both reward fragmentation.
