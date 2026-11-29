---
subject: test removals on branch chore/drop-no-attribution-footers
reviewed_by: independent claude-opus-5-5 subagent (fresh context, neutral prompt, read-only)
implemented_by: claude-opus-5-5 session on chore/drop-no-attribution-footers
date: 2026-11-29
verdict: legitimate
---

<!-- evidence-type: review -->

# Independent test review — removing `no-attribution-footers`

The owner asked to delete the rule `no-attribution-footers` (agent attribution
lines in PR bodies and commit trailers are now acceptable). The branch removes
the tests bound to that rule id. An independent reviewer, given only the scope
and the question "is each removal legitimate, or does it drop coverage of
behaviour still in the tree?", returned:

1. **`tests/eval/routing-matrix/no-attribution-footers.yaml`** (5 assertions) —
   legitimate. One matrix file per rule; the rule is gone from `src/` and
   `dist/router.json`. Ordinary commit-message routing to
   `conventional-commits-writing` stays covered by
   `routing-matrix/commit-conventions.yaml` (EN + DE). The two near-misses only
   bounded this rule's triggers.
2. **`second-seat-2026-10-01.json`, two `no-attribution-footers#…` keys** —
   legitimate; they belong to the deleted matrix entries.
3. **`tests/eval/trigger-coverage.yaml` case `attribution-footer`** —
   legitimate; it expected a rule id that no longer exists. The same prompt
   hits `commit-conventions`, already asserted by case `commit-message`.

Follow-up noted, not blocking: the new attribution-footer carve-out in
`no-decorative-emojis-in-git-surfaces` has no dedicated test.

VERDICT: legitimate
