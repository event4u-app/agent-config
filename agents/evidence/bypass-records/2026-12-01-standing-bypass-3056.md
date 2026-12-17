---
reason: PR #3056 (agent-artifact-commits) was red on the required check "Sync + Generate Tools Consistency", at the step "Kernel / governance-hook edits carry a ratification artifact" alone — the modification review split after three two-provider rounds (anthropic ratified, openai refused); the owner chose in session to land over the split and ran the merge on 2026-12-01
subject: 20a6c60b48f9e8402f8ef1dd841e1f0b6770defe56f2fb7e407342e436eba25b
time: 2026-12-01T11:11:10Z
commit: 4ea182be09b60db629655162f8b2ec0ac76eed55
ruleset_version_before: 56735008
ruleset_version_after: 56735008
restore_by: 2026-12-08T11:11:10Z
restored_at: superseded-by-owner-ruling agents/evidence/owner-directives/2026-10-25-standing-pull-request-bypass.md
council_review: agents/evidence/council/bypass-3056-review-20261217.md
---
<!-- evidence-type: bypass-record -->

# Bypass — PR #3056, agent-artifact-commits

Under the standing actor that `2026-10-25-standing-pull-request-bypass.md` keeps
(ruleset `17749383`, version `56735008`, unchanged by this merge — the forge's
ruleset history shows no newer version). The PR's one red required check was
"Sync + Generate Tools Consistency". It failed only at the ratification step,
on the gated paths `src/scripts/hook_manifest.json`,
`src/scripts/hook_manifest.yaml`, `src/scripts/hooks/concern_registry.ts`,
`src/scripts/hooks/egress_stage.ts` and the new guard
`src/scripts/hooks/block_agent_artifact_commits.ts`. The other 41 checks were
green; 3 were skipped by their own path filters.

- **Why it was red:** the record
  `agents/evidence/ratifications/agent-artifact-commits-20261130.md` carries
  `verdict: refused`, derived from the seats. A recorded owner decision cannot
  turn that green, by contract (`docs/contracts/ratification-artifact.md`
  § The owner-permission-route).
- **Who decided:** the repository owner, in session: asked whether to land over
  the split, the owner chose that decision and the merge. The decision, with its
  expected gain, risk and rollback, is written in the record's section "Owner
  decision on the split (ADR-282)".
- **Who executed:** the repository owner, by an administrator merge
  (`gh pr merge --admin --match-head-commit e8964f66…`) at
  `2026-12-01T11:11:10Z`, after the agent's own attempt at the same command was
  refused by its host's permission classifier. The ruleset was not edited.
- **This record was written after the fact:** on 2026-12-01, directly after the
  merge, so a later release is not refused by the red check on `main`'s tip, the
  failure #3037 hit.
- **Still owed:** the after-the-fact council review of the bypassed change, owed
  the same way as the reviews of the #3037 and #3049 bypasses in the roadmap
  `road-to-owner-overrides-that-do-not-block-releases`.

## Amended 2026-12-17 — corrections after the first council round

The text above is kept as written on 2026-12-01. Three statements in it are
corrected here, after round 1 of the after-the-fact review
(`agents/evidence/council/bypass-3056-review-20261217.md`) split on this
record's accuracy. The frontmatter is unchanged.

- **The gated paths were five, and one name was wrong.** The record named
  `src/scripts/hooks/concern_registry.ts` as gated and left out
  `src/config/hook-latency-budget.json`. Three sources now agree on one set of
  five paths:
  - `block_agent_artifact_commits.ts`
  - `hook-latency-budget.json`
  - `hook_manifest.json`
  - `hook_manifest.yaml`
  - `egress_stage.ts`

  The three sources are:
  - **The CI step's own output.** Job 142180546272, step 82, printed "Gated
    surfaces in this diff (5)". It ran the base revision's
    `check_kernel_edit_ratified.ts`, which is how `consistency.yml` judges a
    pull request.
  - **`ratification_subject`.** Run on 2026-12-17 against all 24 changed files
    at `4ea182be09`, it reports "gated files covered (5)" for the same paths.
    Its subject equals the one above.
  - **This amendment.** `concern_registry.ts` changed in the merge, but neither
    tool counts it as gated. *(Corrected after round 2: this is an observation
    about the first two, not a third source. The two sources may share one gate
    definition.)*
- **What "failed only at the ratification step" left out.** The steps after the
  failed one did not run on the PR head. Job 142180546272 failed at step 82 and
  skipped steps 83-95. Those steps are:
  - marketplace lint
  - AGENTS.md Thin-Root lint
  - settings classes lint
  - corpus staleness
  - design-antipattern parity
  - scheduled deprecations
  - cloud bundle dry-run
  - Linear digest dry-run
  - discovery manifest build, lint and determinism
  - README lint
  - unexpected changes

  All of them ran on the merge commit itself, in `main` Consistency run
  46633976873, and each concluded `success`. Step 82 is
  `if: github.event_name == 'pull_request'`, so it does not run on `main`.
- **The release sentence was wrong.** The record says it was written "so a
  later release is not refused by the red check on `main`'s tip". That is not
  what the release gate does. The `verify-source-checks` job of
  `.github/workflows/release.yml` reads the required checks of the pull
  request whose merge commit is `main`'s tip. Any red check refuses the
  release. At `4ea182be09`, neither that workflow nor any release script reads
  bypass records: `bypass` has 0 matches in `release.yml` at that commit.
  So this record could not unblock a release. `main`'s tip also moved off the
  merge commit 17 minutes later, at `7cccd938bd` (#3052).

  What the record actually discharges is the standing directive's own
  obligation, in `2026-10-25-standing-pull-request-bypass.md`. Every bypass
  leaves a record, and every record owes a council review.
  `check_platform_anchor` reads these records and reports one whose review is
  missing seven days after `restore_by`.

### Second amendment 2026-12-17 — after round 2

- **The check counts are verified.** `gh pr checks 3056` on 2026-12-17 shows
  41 pass, 3 skipping and 1 fail, matching the text above.
- **"Nor any release script" is sourced.** At `4ea182be09`, a
  `git grep -il 'bypass-records|bypass_record|bypassRecord'` over
  `.github/workflows`, `src/scripts` and `scripts` matches only
  `src/scripts/_lib/platform_anchor.ts` and
  `src/scripts/check_platform_anchor.ts`. That is the local anchor check, not
  any release path.
- **The council review is closed** in
  `agents/evidence/council/bypass-3056-review-20261217.md`. It ran two rounds,
  and neither seat asks for the merge to be revisited. The guard findings are
  carried in Phase 5 of
  `agents/roadmaps/road-to-owner-overrides-that-do-not-block-releases.md`.
