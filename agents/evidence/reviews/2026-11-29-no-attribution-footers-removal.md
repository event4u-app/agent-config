<!-- evidence-type: original-review -->

# Independent test review — removing the `no-attribution-footers` tests

- **Date:** 2026-11-29
- **Reviewer:** an independent session of the same model (level L1 in `evaluator-independence`), fresh context, read-only, commissioned by the implementing session. No owner or council review.
- **Scope:** `git diff origin/main...HEAD -- tests/` on branch `chore/drop-no-attribution-footers`, plus any routing/trigger data the reviewer needed.
- **Why a review:** the owner asked to delete the rule `no-attribution-footers` (agent attribution lines in PR bodies and commit trailers are now acceptable); the branch net-removes the assertions bound to that rule id (`check_test_weakening`).

## The prompt, verbatim

> Review a test change in the git worktree <worktree> (branch chore/drop-no-attribution-footers, compare against origin/main). Read-only: do not edit, commit or push anything.
>
> Context: the repository owner asked to delete the rule `src/rules/no-attribution-footers.md` entirely (they now accept agent attribution lines in PR bodies/commits). The branch deletes that rule and, among other things, these test assertions:
> - `tests/eval/routing-matrix/no-attribution-footers.yaml` (file deleted, 5 assertions)
> - one case `attribution-footer` in `tests/eval/trigger-coverage.yaml`
>
> Question: for each removed test/assertion, is the removal legitimate given the rule deletion, or does it drop coverage of behaviour that still exists in the tree (e.g. a remaining rule, skill or command that the same prompts should still route to)? […] Report findings per removed item with a verdict line each, then one overall line `VERDICT: legitimate` or `VERDICT: not legitimate`.

## Verdict — `legitimate`

1. **`tests/eval/routing-matrix/no-attribution-footers.yaml`** (5 assertions) — legitimate. One matrix file per rule; the rule is gone from `src/` and `dist/router.json` (0 hits). Ordinary commit-message routing to `conventional-commits-writing` stays covered by `routing-matrix/commit-conventions.yaml` (EN + DE). The near-misses only bounded this rule's triggers.
2. **`second-seat-2026-10-01.json`, two `no-attribution-footers#…` keys** — legitimate; they belong to the deleted matrix entries.
3. **`tests/eval/trigger-coverage.yaml` case `attribution-footer`** — legitimate; it expected a rule id that no longer exists. The same prompt hits `commit-conventions`, already asserted by case `commit-message`.

Non-blocking follow-up named by the reviewer: the new attribution-footer carve-out in `no-decorative-emojis-in-git-surfaces` has no dedicated test.
