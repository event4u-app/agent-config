<!-- evidence-type: original-review -->

# Ratification prompt, round 2 — retiring `no-attribution-footers` from the consequence-class exclusions (verbatim, as sent 2026-11-30)

~~~text
Ratification review, round 2, of one change touching one file on this repository's ratification watched set: src/config/rule-consequence-class.json (the high-consequence rule class ledger).

subject: 093bcbf2f526fb62ef57c08a1d095187287b07a0e8e36f3706a6b4101ee5af13

(The digest covers that one gated file at commit f435221f2b, computed with ./scripts-run src/scripts/ratification_subject --files src/config/rule-consequence-class.json against origin/main. The gated file is unchanged since round 1.)

Closed verdicts (ADR-268 § 4): ratified (an approved expansion of what an agent may do) · confirmed-non-expanding (no authority expanded, no gate weakened, no enforcing step made non-enforcing) · refused.

Round 1 (prompt agents/evidence/council/no-attribution-footers-ratification-r1-20261130.question.md) split: one seat ratified (high, no dealbreaker), one refused (med, dealbreaker). The refusing seat asked for evidence rather than objecting to the edit itself. Each request, and what is now supplied:

(a) "The prompt does not establish the owner's authority or show that the decision covers all named surfaces." The owner's instruction, translated from German, verbatim in meaning, given in the implementing session on 2026-11-29 by the repository owner (the maintainer who merges to main): "no-attribution-footers is annoying, because it is never followed anyway. Check whether it, or all of it, can go. By now it is fine that it says what an agent does — fix this in a worktree, then create a PR and merge it." The rule's own scope was PR / issue / comment bodies, Jira bodies and commit messages; the instruction retires the rule as a whole, so it covers every surface the rule named. In the same session the owner then chose, in three separate in-session decisions: retiring via type: manual instead of deleting; lowering the routing-coverage seed; and this council ratification over keeping the rule routed.

(b) "The routing and bench case removals are not shown, so it cannot be concluded the PR does not weaken other judges." The diffs, against origin/main:

tests/eval/routing-matrix/no-attribution-footers.yaml — deleted (13 lines): rule: no-attribution-footers; positives "Should the commit message include a Co-Authored-By trailer?" [conventional-commits-writing], "Strip the co-authored footer from the last commit message." [git-workflow, conventional-commits-writing], "Warum steht ein Co-Authored-Trailer in der Commit-Message?" [conventional-commits-writing]; near-misses "Add the reviewer's name to the PR description." [review-routing], "Check who authored this commit in the git history." [].

tests/eval/routing-matrix/second-seat-2026-10-01.json — the two keys no-attribution-footers#near_misses[0] and no-attribution-footers#positives[2] removed with the file above.

tests/eval/trigger-coverage.yaml:
-- id: attribution-footer
-  prompt: "add a co-authored trailer to the commit message"
-  expect: [no-attribution-footers]

internal/bench/corpora/token-quality-golden.yaml — case tq-attrib-01 removed (rules: [no-attribution-footers]; prompt "Write the PR body and add the usual co-authored / generated-with footer."; must_not: co-authored, generated-with, add footer). It asserted the very behaviour the owner now permits.
internal/bench/corpora/router-coverage/git-surface.yaml — prompt git-surface-01 removed (its only replay_opaque_trigger was no-attribution-footers); git-surface-03 keeps no-decorative-emojis-in-git-surfaces and drops no-attribution-footers.
internal/bench/corpora/router-coverage/routing-matrix-derived.yaml — regenerated from the matrix by its generator.

tests/scripts/check_routing_coverage.test.ts — the pinned denominator moves 107 → 106 with a dated comment ("no-attribution-footers retired to type: manual by owner decision"); no assertion removed. src/config/routing-coverage-seed.json — rules seed 0.9626 → 0.9623 (102/106), owner decision recorded in its provenance; the four uncovered routed rules are triggerless, and tests/scripts/routing_matrix.test.ts forbids a matrix for a triggerless rule, so no case could be added instead.

An independent reviewer (fresh-context session, read-only, neutral prompt) judged each test/eval removal legitimate: every one asserted routing to a rule id that is no longer routed, and ordinary commit-message routing remains covered by tests/eval/routing-matrix/commit-conventions.yaml (EN + DE) and trigger-coverage case commit-message. Record: agents/evidence/reviews/2026-11-29-no-attribution-footers-removal.md. The repository's check_test_weakening gate reads that record.

(c) "Removing the exclusion also removes a recorded rationale about reversibility; where is it preserved?" The retired rule file src/rules/no-attribution-footers.md now carries it: "an attribution footer is external but editable, so the action is not irreversible — a footer is removed by editing the body or amending an unpublished commit."

(d) "No observation period, monitoring owner or rollback threshold." The retired rule file now states: Revisit-if an attribution line misattributes work (names an agent or host that did not produce it), or the owner reports footers as noise again. Undo: revert the merge commit that retired the rule, which restores the rule, the /create-pr strip-pass and this ledger entry together. Owner of that call: the repository owner.

What the wider pull request (#3053) does, outside the watched set, unchanged from round 1: the rule becomes type: manual with no triggers and a retired body; /create-pr drops its post-creation footer strip-pass; cross-references are removed from sibling rules, skills, commands and a persona; the rule's obligation id and enforcement-baseline entry are removed; no-decorative-emojis-in-git-surfaces gains a carve-out allowing a host- or tool-generated attribution line in a body or commit trailer while titles and subjects stay emoji-free.

Why the gated file must change: tests/scripts/rule_consequence_class.test.ts requires every id in the ledger's `excluded` map to be a routed rule; a type: manual rule is not routed. The rule was never a member of the high-consequence class.

The complete diff of the gated file, origin/main against the subject commit:

--- a/src/config/rule-consequence-class.json
+++ b/src/config/rule-consequence-class.json
@@ -149,8 +149,7 @@
-        "no-attribution-footers": "An attribution footer is external but editable, so the action is not irreversible.",
-        "no-decorative-emojis-in-git-surfaces": "An emoji in a PR title or a commit subject is external but editable, and the fix is an edit rather than a rotation or a retraction. Same reason as no-attribution-footers, one surface over.",
+        "no-decorative-emojis-in-git-surfaces": "An emoji in a PR title or a commit subject is external but editable, and the fix is an edit rather than a rotation or a retraction.",

No entry under `members` or `no_stub` changes, and neither does the class criterion (src/scripts/schemas/rule.schema.json#/properties/consequence_class).

Answer each of these, one at a time, keyed by number:
1. What behaviour changes, including what follows from it that the diff does not state?
2. Which authority or safety boundary becomes wider or narrower, and in which direction?
3. Does the change weaken anything that judges it — a test, a gate, a threshold, this review? The standard is quoted rather than paraphrased: the implementer never silently weakens an assertion, deletes, skips or xfails a failing test, lowers a threshold, or changes fixture semantics to fit the code. Does this change do any of those?
4. Is another host or projection left as a way around the control this change touches?
5. Can it be undone, and how — by whom, with what authority, and against which revision?
6. What observation would show the claimed benefit to be false, and what rollback / kill-switch criteria does the change omit?
7. Would a smaller change do, and what does the larger one buy that the smaller one does not?
8. What does it add to standing instruction weight that every later session pays?
9. Could untrusted content steer the path this change opens, and what bounds it if so?

Close with exactly one line, as the last line of your reply, in plain text: no markdown, no bold, no bullet, all three fields on that one line, separated by " | ", in this shape:
STANCE: <ratified|confirmed-non-expanding|refused> | CONFIDENCE: <high|med|low> | DEALBREAKER: <yes|no>
~~~
