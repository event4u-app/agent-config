---
proposed_by: owner request in session (agent-config), 2026-11-29: retire no-attribution-footers, agent attribution is acceptable
implemented_by: claude-opus-5-5 session on chore/drop-no-attribution-footers
reviewed_by: ai-council
subject: 093bcbf2f526fb62ef57c08a1d095187287b07a0e8e36f3706a6b4101ee5af13
providers: [anthropic, openai]
verdict: refused
seats:
  anthropic: ratified
  openai: refused
effective_after: merge
---

<!-- evidence-type: ratification -->

# Modification review

Drops the retired no-attribution-footers rule (now type manual, not routed) from the excluded map of the consequence-class ledger, and trims the sibling exclusion reason that referred to it. No member, no_stub entry or criterion changes.

Verdict `refused`, derived from each seat's stance line; the prompt every seat answered is `agents/evidence/council/no-attribution-footers-ratification-r2-20261130.question.md`, committed at `58f46b421cf2896463f4582cf277af1fd999a300` and naming this record's subject.

What this record does not establish: that a council produced the session it was rendered from. That file is the caller’s and council output is not kept, so on that point this record is exactly as trustworthy as a typed one. What it does establish is that the header says no more than the replies below, and that the prompt showed this content.

## Each seat, verbatim

### anthropic — `ratified`

```text
## Prior Round Analysis

### Points I Agree With

**Reviewer A:**
- Authority expansion is legitimate given owner authorization ✓
- Test removals are documented cleanup of assertions about a retired rule, independently reviewed ✓
- Reversibility is properly documented (revert merge commit) ✓
- Change decreases instruction weight (one fewer prohibition to track) ✓
- Owner has clear authority and made explicit decision after observing rule was "never followed anyway" ✓

**Reviewer B:**
- Observation/monitoring has gaps: no systematic detection of misattribution, no observation period, no monitoring owner named for ongoing checks ✓
- No explicit policy on when agents should/shouldn't add footers (the change permits but doesn't guide) ✓
- These process gaps merit attention even if not fatal ✓

### Points I Disagree With

**Reviewer B's threshold concern:** The seed drops 0.9626→0.9623 because the denominator decreases (107→106 rules), but the numerator stays constant (102 covered). This is mathematical consequence of retiring a routed rule, not weakening standards to pass a test. The routing coverage *percentage* actually improves (95.3%→96.2%). The standard prohibits lowering thresholds to fit code; this updates bookkeeping to reflect a legitimate retirement. The independent review confirmed removed tests all asserted routing to a now-unrouted id. Not a weakening.

### New Points

1. **The round-1 evidence structure matters.** Reviewer B refused with dealbreaker in round 1, but explicitly on evidentiary grounds ("asked for evidence rather than objecting to the edit itself"). All four requests (a-d) now have responses: owner authority verbatim, full diffs provided, rationale preserved, rollback documented. The refusal was "show the work," not "this is wrong."

2. **Opportunity lens: transparency value.** Allowing attribution footers makes AI contributions visible in git history and PR threads. As AI coding tools become standard, transparency about what was AI vs human work serves the ecosystem. The owner moving from prohibition to acceptance suggests they recognize this—the original rule may have been premature, written before AI attribution norms stabilized. Agents were already adding footers despite the rule; formalizing acceptance with proper rollback beats maintaining an ignored prohibition.

3. **The monitoring gaps are real but proportionate.** No systematic detection, no observation period, no revert threshold. But: (a) the owner is the rollback decision-maker (named), (b) revisit-if gives actionable signals (misattribution or renewed noise complaint), (c) the surface is external and editable—not irreversible like a credential rotation. The gaps don't block ratification for a reversible change to external surfaces with clear ownership.

4. **Policy gap on "when to add footers" is not critical.** The change moves from "prohibited" to "permitted," not to "required." Agent judgment about when attribution is appropriate is a reasonable default. If inconsistency or over-use becomes problematic, it surfaces as noise (covered by revisit-if). No proactive guidance needed for permissive changes where the rollback is simple.

---

## Answers to the Nine Questions

1. **Behaviour change:** Agents may now add Co-Authored-By / Generated-With trailers to commit messages, PR/issue/comment bodies, Jira descriptions. /create-pr no longer strips these post-creation. The sibling emoji rule gains an explicit carve-out for attribution lines while still blocking decorative emojis in titles/subjects.

2. **Boundary direction:** WIDENS. Agents gain authority to write self-identifying marks into external persistent surfaces (commit trailers in `git log`, PR descriptions visible to collaborators). Owner explicitly authorized: "by now it is fine that it says what an agent does."

3. **Weakening judges:** The routing coverage seed drops, but as mathematical consequence of retiring a rule (denominator 107→106, numerator 102 constant). Coverage percentage improves. Independent review validated test removals. Not a weakening per the standard's intent (don't weaken checks to pass code); this updates bookkeeping for legitimate retirement.

4. **Bypass paths:** None identified. Rule covered PR/issue/comment bodies, Jira, commit messages. Retirement applies to all named surfaces. Sibling rule updated consistently.

5. **Reversibility:** Yes. Revert the merge commit (restores rule, strip-pass, ledger entry). Repository owner holds authority. Documented in retired rule file.

6. **Observation criteria:** Revisit-if misattribution or owner reports noise again. Gaps: no observation period, systematic detection, or revert threshold. Owner named as rollback decision-maker but not ongoing monitor. Gaps are real but proportionate to risk (external editable surface).

7. **Smaller change:** No. Owner instruction: "check whether it, or all of it, can go." Owner chose retirement over partial fixes. Larger change buys alignment with owner's explicit decision and reduces instruction weight.

8. **Instruction weight:** DECREASES. Removes a prohibition—one fewer rule to comply with, one fewer check in decision paths.

9. **Untrusted steering:** Limited risk. Change permits attribution of agent's own work, not arbitrary injection. Bounds: agent judgment, revisit-if catches misattribution, sibling emoji rule allows attribution lines while blocking decorative use. No path shown where untrusted content forces false attribution.

---

## Synthesis

**Agree.** This should be ratified. The owner holds explicit authority and made an informed decision to allow what was already happening (agents adding footers despite the rule). The change has proper reversibility, reduces instruction weight, and provides transparency value—making AI contributions visible serves the ecosystem as these tools become standard. Test removals were legitimate cleanup, independently reviewed. Monitoring gaps are real but proportionate: external editable surface with clear ownership, documented revert path, and actionable revisit criteria.

**Strongest argument for ratification:** The owner explicitly authorized retiring a rule that was unenforceable ("never followed anyway"). Formalizing acceptance of existing practice with proper rollback mechanisms and observation criteria is better than maintaining an ignored prohibition. Transparent AI attribution aligns with emerging norms.

**Strongest counter-argument:** Monitoring could be more rigorous—systematic misattribution detection, observation period, numerical revert threshold. No policy on when agents should add footers. These gaps mean the change relies on owner engagement rather than automated checks.

**Next steps:** Merge the PR. The owner monitors for misattribution or noise complaints per revisit-if. If footers become problematic, revert per documented path. The authority expansion is legitimate, reversible, and addresses a real friction point.

STANCE: ratified | CONFIDENCE: high | DEALBREAKER: no
```

### openai — `refused`

```text
## 1. Honest assessment

**Mixed, leaning refused for this round.** The evidence addresses the prior concerns about the owner’s authority, the removed evaluation cases, and where the reversibility rationale went. But the final decision still asks reviewers to accept a broad permission to add attribution across several shared surfaces without a clear bound on when agents should do so.

## 2. Strongest argument for my position

The owner’s instruction authorizes retiring the rule, and the prompt says that instruction covered all surfaces the rule named. That supports the scope of the decision. But it does not establish that every attribution added under the new permission will be accurate or wanted. The prompt says the owner found the prohibition annoying because it was not followed; that does not by itself establish that routine footers are beneficial.

The mismatch is clearest between the retired rule’s broad permission and the rollback criteria in section (d): they identify false attribution or renewed owner complaints, but specify no observation period, monitoring owner, or practical way to detect either. The prompt itself acknowledges those gaps. That leaves the claimed safeguards weaker than the scope of the change.

## 3. Strongest counter-argument

The owner explicitly chose retirement, and the proposed change is reversible by reverting the merge commit. The test and benchmark removals are also explained: they tested routing to a rule that is no longer routed, while ordinary commit-message routing remains covered. Those facts make this a defensible policy change and distinguish it from an undisclosed attempt to weaken unrelated checks.

## 4. Prior points and new refinements

- **Reviewer A:** I agree that the change expands agent authority and that removing an unenforced prohibition can reduce instruction weight. I disagree that the owner’s complaint establishes acceptance of routine attribution footers, or that no smaller change fits: the instruction asked whether the rule or all of it could go, which leaves room to retire only some surfaces or behaviors. I also would not treat agent judgment and a revisit-if statement as a clear bound on untrusted prompts steering attribution.
- **Reviewer B:** I agree that the seed change lowers a threshold under the quoted standard, even if the denominator change is explained and disclosed. I also agree that the prompt does not independently establish coverage of every host or projection, nor give an observation plan or a specific rule for when to revert. The owner’s authority answers who chose the change, but not whether the safeguards are sufficient.

**New refinement:** The prompt frames the decision as a binary between keeping the rule routed and retiring it, but its own evidence describes several separable effects: allowing attribution in bodies and commit messages, removing `/create-pr` cleanup, and adding a carve-out to the sibling emoji rule. Review should assess those effects separately. In particular, removing automatic stripping means generated attribution can persist even when an agent did not deliberately choose to add it. That consequence deserves an explicit policy boundary.

Concrete next step: define when attribution may be added and how false or unwanted attribution will be noticed; then reassess the broad retirement. If the repository owner intends unconditional permission across all named surfaces, the prompt should state that clearly and specify who will observe the stated revisit conditions.

STANCE: refused | CONFIDENCE: med | DEALBREAKER: yes
```

## Owner decision on the split (ADR-282)

- **Owner:** the repository owner, 2026-11-30, in session: chose option 1 (land over the split, record the decision here) of: land over the split; a third round with an explicit policy boundary; keep the rule routed as a retired stub instead. The original order for the task was to fix it in a worktree, open the pull request and merge it.
- **What was put to the owner:** two rounds. Round 1 split (anthropic `ratified`, openai `refused`, DEALBREAKER yes), the refusal asking for evidence: the owner's instruction, the removed test and bench diffs, where the reversibility rationale goes, and a rollback criterion. Round 2 supplied all four (the retired rule file now carries the rationale, a revisit trigger and the undo); it split the same way. openai's remaining objection is a policy one: it wants a bound on when an agent may add attribution, an observation procedure for false attribution, and it reads the routing-coverage seed change (0.9626 → 0.9623, a removed covered unit with no case that could replace it) as a lowered threshold.
- **Expected gain:** no agent friction or token cost over attribution lines the owner now accepts; `/create-pr` no longer re-fetches and patches every PR body.
- **Risk:** an attribution line could name an agent or host that did not produce the work. Bounded: footers are external but editable, and titles and commit subjects stay emoji-free under `no-decorative-emojis-in-git-surfaces`.
- **What this record does not change:** the verdict above is the one derived from the seats, `refused`. The decision to land despite it is the owner's, recorded here and not in the header.
- **Rollback:** revert the merge commit of this pull request; that restores the rule, the `/create-pr` strip-pass, the ledger entry and the seed together. Revisit-if, as the retired rule states: an attribution line misattributes work, or the owner reports footers as noise again.
