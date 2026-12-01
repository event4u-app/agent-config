---
reason: PR #3056 (agent-artifact-commits) was red on the required check "Sync + Generate Tools Consistency", at the step "Kernel / governance-hook edits carry a ratification artifact" alone — the modification review split after three two-provider rounds (anthropic ratified, openai refused); the owner chose in session to land over the split and ran the merge on 2026-12-01
subject: 20a6c60b48f9e8402f8ef1dd841e1f0b6770defe56f2fb7e407342e436eba25b
time: 2026-12-01T11:11:10Z
commit: 4ea182be09b60db629655162f8b2ec0ac76eed55
ruleset_version_before: 56735008
ruleset_version_after: 56735008
restore_by: 2026-12-08T11:11:10Z
restored_at: superseded-by-owner-ruling agents/evidence/owner-directives/2026-10-25-standing-pull-request-bypass.md
council_review: pending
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
