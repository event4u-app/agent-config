<!-- evidence-type: analysis -->

# Ratification review — a blocking guard that keeps local-only agent artefacts out of every commit — round 1

You are an independent reviewer for a change in the `event4u/agent-config` repository. It adds a governance hook (`src/scripts/hooks/block_*.ts`) and edits hook plumbing (`hook_manifest.yaml` and its compiled `hook_manifest.json`, `egress_stage.ts`, `hook-latency-budget.json`), so under ADR-268 § 4 it needs a two-provider verdict: an agent may change these files but may not ratify its own change.

subject: 586b96b2260ff4c5a4b9d6ed0397555ffc1569ec02e5571eb34d0d4b57859134

(The digest covers the five gated files at commit `4061308d7f`, computed with `./scripts-run src/scripts/ratification_subject` over the change's whole file list.)

## Background

Owner directive 2026-11-30: agents write a lot under `agents/` in every project — evidence, council and arena runs, reviews, ratification prompts, analysis, maps, drafts, archived roadmaps. The owner wants none of that in any repository: it is bulk, and it can carry information the owner does not want shared. Only decision records (ADRs), configuration (overrides, settings, knowledge, curated memory) and active roadmaps stay tracked. A sweep of the owner's 13 consumer repositories found about 1,800 such files committed (one repository had 580 analysis files, another 469 feature-research files including source material). The owner's words: agent-config must under no circumstances let this happen.

## What the change does

1. **Consumer .gitignore block** (`src/config/gitignore-block.txt`, synced into every consumer by the existing append-only `sync_gitignore`): `agents/` becomes an allowlist — `/agents/*` then `!` re-includes for `.gitkeep adrs/ decisions/ overrides/ settings/ knowledge/ memory/ roadmaps/`, then `/agents/roadmaps/*/` and `/agents/settings/.agent-user.yml`. The same for `/app/Modules/*/agents/` and `/Modules/*/agents/`, anchored on purpose (macOS `core.ignorecase=true` would make an unanchored `**/Modules/` match JS code under `modules/`). Verified: syncing into a consumer that has the OLD block appends the new entries in template order before END, and the result ignores a council run, an archived roadmap, a module script, memory intake and `.agent-user.yml` while an ADR, an active roadmap and a settings file stay stageable. `agents-paths.yml` gains the matching consumer rows (freshness gate green).
2. **New blocking pre_tool_use concern `block-agent-artifact-commits`**, bound on augment, claude and cowork next to `block-credential-reads`, `fail_closed: false`, no kill switch. It closes what an ignore entry cannot:
   - `git add -f` / `--force` over an ignored artefact (listed with `git ls-files --others --ignored --exclude-standard -- <pathspec>`);
   - `git add` of a modification to an artefact committed before the ignore entry existed (git stages tracked files regardless of .gitignore);
   - `git commit` whose index holds an added/copied/modified/renamed artefact, plus the working-tree modifications `-a` or pathspecs would take.
   Policy is the repository's OWN .gitignore via `git check-ignore --no-index`, limited to paths with an `agents` directory segment. Deletions always pass (`git rm --cached` is the cleanup it asks for). A repository that does not declare a path local-only is never refused — so this repository, whose own .gitignore still tracks `agents/evidence/`, is unaffected. A deliberate share is a `!` re-include, which is a reviewed diff. A malformed envelope, an unattributable command or a git failure allows (each git call is bounded by a 2 s timeout).
3. Registration: `concern_registry.ts`, `egress_stage.ts` execution-view grant (it needs the raw command), latency budget row registered unmeasured (null) like the two newest guards, manifest census count 78 → 79, blocking allowlist entry with the three questions answered, header-claims test proves it does not deny an edit of `dispatch_hook.ts` / `kernel_rules.ts`, guard-coverage roster row.
4. `docs/contracts/agents-layout.md` § Local-only agent artefacts documents the three mechanisms.

Verified locally: the guard's 14 tests run against real temporary repositories (every refusal and every allow branch: re-include, no allowlist, deletion, non-git command, other tool, outside a repo, malformed envelope, subdirectory cwd, `git -C`, chained command). The installed-dispatch test passes through the rebuilt bundle. The hook-suite tests (2,151) pass.

## What to answer

1. Does the diff contain a defect — a refusal of a legitimate operation (false positive), a missed path that still commits an artefact (false negative in the shapes it claims), a parsing error in `parseGitCall`, or a way the guard wedges a session? Name file and line.
2. Does the change expand any agent's authority, or weaken any existing gate or floor? It adds a refusal and removes none; confirm or refute.
3. Is `fail_closed: false` with no kill switch the right posture for this guard?


Close your reply with EXACTLY this line, and nothing after it:
STANCE: <ratified | confirmed-non-expanding | refused> | CONFIDENCE: high|med|low | DEALBREAKER: yes|no
Use one of the three labels exactly as written; no other label is recorded.
This line replaces any other closing format named earlier (APPROVE / REQUEST_CHANGES, a Top-N list, a findings block).

## The diff (`git diff origin/main...feat/agent-artifact-hygiene`, complete except the minified `src/scripts/hook_manifest.json`, which `compile_hook_manifest --table manifest` regenerates byte-for-byte from the YAML below)

```diff
diff --git a/agents/evidence/analysis/pre-tool-use-guard-coverage-2026-09-04.md b/agents/evidence/analysis/pre-tool-use-guard-coverage-2026-09-04.md
index 1b3621065b..fab2d7dec3 100644
--- a/agents/evidence/analysis/pre-tool-use-guard-coverage-2026-09-04.md
+++ b/agents/evidence/analysis/pre-tool-use-guard-coverage-2026-09-04.md
@@ -1,33 +1,42 @@
 # `pre_tool_use` guard coverage — the roster
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 <!-- evidence-type: analysis -->
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 > Derived from `src/scripts/hook_manifest.yaml` on 2026-09-04
 > (`road-to-defect-population-sweeps` 2.2) and held current by
 > `tests/hooks/pre_tool_use_guard_coverage.test.ts`, which reds when a guard
 > joins the manifest without a row here, or when a row's verdict drifts from
 > what the test corpus actually imports.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 ## Why a roster and not a list of what is covered
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 The audit this replaces covered **one** guard and said nothing about the other
 fourteen. In a list that names only what it covers, an uncovered guard and a
 guard nobody thought about are the same absence. So every guard appears, and
 the uncovered one appears **as uncovered** — the posture
 `check_enforcement_coverage` takes for rules.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 ## What `covered` means here — and what it does not
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 `covered` = some file under `tests/` imports the concern's own **entry-point
 module**. It is a *reachability* measure: it says a test drives this guard. It
 says nothing about whether the test is good, whether it asserts both polarities,
 or whether it would catch a regression. A guard can be `covered` here and badly
 tested.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 The measure is entry-point imports rather than "the guard's name appears
 somewhere in `tests/`" because the looser form hides exactly the gap below.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 ## The roster — 22 guards, 21 covered, 1 uncovered
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 | guard | concern script | verdict | driving tests |
 |---|---|---|---|
@@ -54,8 +63,10 @@ somewhere in `tests/`" because the looser form hides exactly the gap below.
 | `source-first-gate` | `src/scripts/hooks/source_first_gate_hook.ts` | covered | 1 |
 | `spawn-guard-shadow` | `src/scripts/hooks/spawn_guard_shadow_hook.ts` | covered | 1 |
 | `ui-route-nudge` | `src/scripts/hooks/ui_route_nudge_hook.ts` | covered | 4 |
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 ## The one gap, stated rather than omitted
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 **`design-slop`.** Three tests exercise its detector library
 (`src/scripts/lint_design_slop.ts`) — `design_slop_vs_provided.test.ts`,
@@ -65,14 +76,17 @@ So the slop *detection* is tested and the guard's *decision path* — envelope
 parsing, the state write at `:119`, the exit code, the flags-never-blocks
 contract that `concern_severity.test.ts` only asserts in prose — is not driven
 by anything.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 This is recorded, **not fixed here**. Closing it means writing a hook-level test
 for a guard this roadmap does not otherwise touch, which is the scope creep
 `minimal-safe-diff` forbids and the roadmap's own Risk Register 3 anticipates:
 turning a frozen table into an enumerated one makes it look authoritative, and
 the honest form of authority is naming what is missing.
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 ## What this roster is not
+| `block-agent-artifact-commits` | `src/scripts/hooks/block_agent_artifact_commits.ts` | covered | 2 |
 
 It covers `pre_tool_use` only — the slot where a guard can refuse. The other
 slots (`post_tool_use`, `user_prompt_submit`, `stop`, `session_start`) carry
diff --git a/docs/contracts/agents-layout.md b/docs/contracts/agents-layout.md
index bfa177288e..cb91f9f311 100644
--- a/docs/contracts/agents-layout.md
+++ b/docs/contracts/agents-layout.md
@@ -191,6 +191,32 @@ will warn about): `evidence/`, `decisions/`, `features/`, `reports/`,
 `recruit-sessions/`, `settings/`, `roles/`, `reference/`, `roadmap-assets/`,
 `notes/`, `tickets/`, `templates/`, `runtime/`, `state/`.
 
+### Local-only agent artefacts
+
+Owner directive 2026-11-30: in a consumer, `agents/` is an **allowlist**. Only
+what a team shares is tracked — decision records (`adrs/`, `decisions/`),
+configuration (`overrides/`, `settings/`, `knowledge/`, curated `memory/`) and
+the **active** roadmaps directly in `agents/roadmaps/`. Everything else an
+agent writes there — evidence, council and arena runs, reviews, ratification
+prompts, analysis, maps, drafts, plans, archived / parked / stub roadmaps, the
+roadmap dashboard — is local-only: bulk the team does not need, and possibly
+information its owner does not want shared. Module-scoped folders
+(`app/Modules/*/agents/`, `Modules/*/agents/`) follow the same allowlist.
+
+Three mechanisms, each closing what the one before cannot:
+
+| Mechanism | Closes | Source |
+|---|---|---|
+| Allowlist in the managed `.gitignore` block | `git add -A` / `git add agents/` picking up a new artefact | `src/config/gitignore-block.txt` |
+| `block-agent-artifact-commits` (PreToolUse, blocking) | `git add -f`, staging a change to an artefact committed before the ignore entry existed, and a `git commit` carrying either | `src/scripts/hooks/block_agent_artifact_commits.ts` |
+| `check_tracked_but_ignored` | artefacts already in the index — prints the `git rm --cached` commands | `src/scripts/check_tracked_but_ignored.ts` |
+
+The guard's policy is the repository's own `.gitignore`, never a list compiled
+into the guard; sharing one file on purpose is a `!` re-include in a reviewed
+change. Untracking (`git rm --cached`) always passes. A file that was already
+committed stays in the history — untracking stops further sharing, it does not
+retract what was pushed.
+
 ---
 
 ## Evidence temperature — the classification rule, and why there is no cold location
diff --git a/docs/maintainers/doc-path-inventory.md b/docs/maintainers/doc-path-inventory.md
index 0b31b769dd..434ece7b90 100644
--- a/docs/maintainers/doc-path-inventory.md
+++ b/docs/maintainers/doc-path-inventory.md
@@ -132,7 +132,7 @@ Owner: `src/scripts/check_role_doc_links.ts`.
 - `docs/contracts/adversarial-review-protocol.md` (3) — `src/scripts/check_gate_coverage.ts`, `src/scripts/release_mix_taxonomy.json`, `src/scripts/self_review_gate.ts`
 - `docs/contracts/agent-switch-link.md` (7) — `src/scripts/_lib/agent_switch_client.ts`, `src/scripts/_lib/agent_switch_limits.ts`, `src/scripts/_lib/agent_switch_link.ts`, `src/scripts/_lib/mcp_bridge.ts`, `src/scripts/_lib/switch_relay.ts`, `src/scripts/lint_mcp_config_security.ts`, `tests/scripts/switch_relay_lock_interleave.test.ts`
 - `docs/contracts/agent-user-schema.md` (5) — `src/scripts/_lib/agent_user_profile.ts`, `src/scripts/_lib/user_global_observations.ts`, `tests/server/helpers.ts`, `tests/shared/userMd/schema.test.ts`, `tests/shared/userMd/utils.test.ts`
-- `docs/contracts/agents-layout.md` (8) — `src/scripts/_lib/managed_agents_folder.ts`, `src/scripts/check_generated_artefact_headers.ts`, `src/scripts/hooks/state_io.ts`, `src/scripts/janitor.ts`, `src/scripts/lint_agents_layout.ts`, `tests/scripts/lint_agents_layout.test.ts`, `tests/scripts/report_evidence_temperature.test.ts`, `tests/scripts/source_shape.test.ts`
+- `docs/contracts/agents-layout.md` (9) — `src/scripts/_lib/managed_agents_folder.ts`, `src/scripts/check_generated_artefact_headers.ts`, `src/scripts/hooks/block_agent_artifact_commits.ts`, `src/scripts/hooks/state_io.ts`, `src/scripts/janitor.ts`, `src/scripts/lint_agents_layout.ts`, `tests/scripts/lint_agents_layout.test.ts`, `tests/scripts/report_evidence_temperature.test.ts`, `tests/scripts/source_shape.test.ts`
 - `docs/contracts/ai-council-config.md` (17) — `src/scripts/_cli/cmd_doctor.ts`, `src/scripts/_lib/environment_detector.ts`, `src/scripts/ai_council/clients.ts`, `src/scripts/ai_council/config.ts`, `src/scripts/ai_council/fallback_config.ts`, `src/scripts/ai_council/handoff.ts`, `src/scripts/ai_council/mid_flight_fallback.ts`, `src/scripts/ai_council/necessity.ts`, `src/scripts/ai_council/pricing.ts`, `src/scripts/ai_council/replay.ts`, `src/scripts/ai_council/topology_vocabulary.ts`, `src/scripts/ai_council/transport_resolver.ts`, `src/scripts/check_council_config_location.ts`, `src/scripts/release_mix_taxonomy.json`, `tests/scripts/ai_council/spend_gate_zero_is_unbounded.test.ts`, `tests/scripts/ai_council_blind_review.test.ts`, `tests/scripts/check_council_config_location.test.ts`
 - `docs/contracts/ai-team-config.md` (3) — `src/scripts/ai_team/config.ts`, `src/scripts/ai_team/team_dispatch.ts`, `tests/scripts/ai_team/config.test.ts`
 - `docs/contracts/audit-log-v1.md` (11) — `src/scripts/_lib/activation_ladder.ts`, `src/scripts/_lib/activation_receipt_producer.ts`, `src/scripts/_lib/audit_field_provenance.ts`, `src/scripts/_lib/orchestration_record.ts`, `src/scripts/_lib/outcome_vocabularies.ts`, `src/scripts/_lib/privacy_class.ts`, `src/scripts/_lib/review_skipped_record.ts`, `src/scripts/extract_audit_patterns.ts`, `tests/contracts/audit_field_provenance.test.ts`, `tests/contracts/outcome_vocabularies.test.ts`, `tests/scripts/_lib_subagent_capsule.test.ts`
@@ -175,7 +175,7 @@ Owner: `src/scripts/check_role_doc_links.ts`.
 - `docs/contracts/file-ownership-matrix.json` (1) — `src/scripts/generate_ownership_matrix.ts`
 - `docs/contracts/file-ownership-matrix.md` (1) — `src/scripts/generate_ownership_matrix.ts`
 - `docs/contracts/ghostwriter-schema.md` (1) — `src/scripts/lint_ghostwriter_source.ts`
-- `docs/contracts/hook-architecture-v1.md` (34) — `src/config/gate-coverage.yml`, `src/scripts/_lib/floor_posture.ts`, `src/scripts/chat_history.ts`, `src/scripts/check_concern_admissions.ts`, `src/scripts/check_kill_switch_table.ts`, `src/scripts/hook_manifest.yaml`, `src/scripts/hooks/arena_route_hook.ts`, `src/scripts/hooks/block_config_weakening.ts`, `src/scripts/hooks/block_credential_reads.ts`, `src/scripts/hooks/block_kernel_rule_writes.ts`, `src/scripts/hooks/block_no_verify.ts`, `src/scripts/hooks/block_plumbing_writes.ts`, `src/scripts/hooks/block_speaking_inbox_dir.ts`, `src/scripts/hooks/dispatch_hook.ts`, `src/scripts/hooks/dispatch_issues.ts`, `src/scripts/hooks/end_review_nudge_hook.ts`, `src/scripts/hooks/envelope.ts`, `src/scripts/hooks/evidence_independence.ts`, `src/scripts/hooks/exit_codes.ts`, `src/scripts/hooks/one_question_per_ask_hook.ts`, `src/scripts/hooks/replay_hook.ts`, `src/scripts/hooks/state_io.ts`, `src/scripts/hooks/ui_route_nudge_hook.ts`, `src/scripts/hooks_doctor.ts`, `src/scripts/hooks_status.ts`, `src/scripts/install.ts`, `src/scripts/lint_deny_text.ts`, `src/scripts/lint_hook_manifest.ts`, `src/scripts/schemas/command.schema.json`, `src/scripts/schemas/skill.schema.json`, `tests/fixtures/host_bridges/project_bridges.json`, `tests/scripts/evidence_independence.test.ts`, `tests/scripts/hooks/dispatch_issues.test.ts`, `tests/scripts/hooks/event_shape_contract.test.ts`
+- `docs/contracts/hook-architecture-v1.md` (35) — `src/config/gate-coverage.yml`, `src/scripts/_lib/floor_posture.ts`, `src/scripts/chat_history.ts`, `src/scripts/check_concern_admissions.ts`, `src/scripts/check_kill_switch_table.ts`, `src/scripts/hook_manifest.yaml`, `src/scripts/hooks/arena_route_hook.ts`, `src/scripts/hooks/block_agent_artifact_commits.ts`, `src/scripts/hooks/block_config_weakening.ts`, `src/scripts/hooks/block_credential_reads.ts`, `src/scripts/hooks/block_kernel_rule_writes.ts`, `src/scripts/hooks/block_no_verify.ts`, `src/scripts/hooks/block_plumbing_writes.ts`, `src/scripts/hooks/block_speaking_inbox_dir.ts`, `src/scripts/hooks/dispatch_hook.ts`, `src/scripts/hooks/dispatch_issues.ts`, `src/scripts/hooks/end_review_nudge_hook.ts`, `src/scripts/hooks/envelope.ts`, `src/scripts/hooks/evidence_independence.ts`, `src/scripts/hooks/exit_codes.ts`, `src/scripts/hooks/one_question_per_ask_hook.ts`, `src/scripts/hooks/replay_hook.ts`, `src/scripts/hooks/state_io.ts`, `src/scripts/hooks/ui_route_nudge_hook.ts`, `src/scripts/hooks_doctor.ts`, `src/scripts/hooks_status.ts`, `src/scripts/install.ts`, `src/scripts/lint_deny_text.ts`, `src/scripts/lint_hook_manifest.ts`, `src/scripts/schemas/command.schema.json`, `src/scripts/schemas/skill.schema.json`, `tests/fixtures/host_bridges/project_bridges.json`, `tests/scripts/evidence_independence.test.ts`, `tests/scripts/hooks/dispatch_issues.test.ts`, `tests/scripts/hooks/event_shape_contract.test.ts`
 - `docs/contracts/host-agent-protocol.md` (2) — `src/scripts/_lib/headless_invocation.ts`, `src/scripts/_lib/host_launch.ts`
 - `docs/contracts/host-tool-vocabulary.md` (1) — `src/scripts/lint_host_portability.ts`
 - `docs/contracts/install-layout.md` (6) — `src/scripts/_lib/install_layout.ts`, `src/scripts/install.ts`, `tests/contracts/codex_delivery_claim.test.ts`, `tests/fixtures/memory-replay/memory-root/ownership.yml`, `tests/install/install_layout_contract.test.ts`, `tests/scripts/install_rule_links.test.ts`
diff --git a/src/config/agents-paths.yml b/src/config/agents-paths.yml
index 93a5862e17..5f49b56f31 100644
--- a/src/config/agents-paths.yml
+++ b/src/config/agents-paths.yml
@@ -289,3 +289,194 @@
   policy: ignored
   writer: agent-config doctor neighbours (skill_origin shape-scan verdicts)
   rationale: Shape-scan verdicts keyed by the consumer's own installed-skill inventory and per-file digests
+
+# ---------------------------------------------------------------------------
+# Local-only agent artefacts — consumer allowlist (owner directive 2026-11-30)
+# Order-sensitive: each /x/* line precedes its ! re-includes in the block.
+# ---------------------------------------------------------------------------
+
+- path: "/agents/*"
+  scope: consumer
+  policy: ignored
+  writer: agents (evidence, council/arena runs, reviews, analysis, maps, drafts)
+  rationale: agents/ is an allowlist; only decisions, config and active roadmaps are shared
+
+- path: "!/agents/.gitkeep"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/adrs/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/decisions/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/overrides/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/settings/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/knowledge/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/memory/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/agents/roadmaps/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "/agents/roadmaps/*/"
+  scope: consumer
+  policy: ignored
+  writer: roadmap tooling (archive, later, stubs, skipped, assets)
+  rationale: only active roadmaps directly in roadmaps/ are shared
+
+- path: "/app/Modules/*/agents/*"
+  scope: consumer
+  policy: ignored
+  writer: agents (evidence, council/arena runs, reviews, analysis, maps, drafts)
+  rationale: agents/ is an allowlist; only decisions, config and active roadmaps are shared
+
+- path: "!/app/Modules/*/agents/.gitkeep"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/adrs/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/decisions/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/overrides/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/settings/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/knowledge/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/memory/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/app/Modules/*/agents/roadmaps/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "/app/Modules/*/agents/roadmaps/*/"
+  scope: consumer
+  policy: ignored
+  writer: roadmap tooling (archive, later, stubs, skipped, assets)
+  rationale: only active roadmaps directly in roadmaps/ are shared
+
+- path: "/Modules/*/agents/*"
+  scope: consumer
+  policy: ignored
+  writer: agents (evidence, council/arena runs, reviews, analysis, maps, drafts)
+  rationale: agents/ is an allowlist; only decisions, config and active roadmaps are shared
+
+- path: "!/Modules/*/agents/.gitkeep"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/adrs/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/decisions/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/overrides/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/settings/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/knowledge/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/memory/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "!/Modules/*/agents/roadmaps/"
+  scope: consumer
+  policy: carve-out
+  writer: humans + agents
+  rationale: shared class re-included by the allowlist
+
+- path: "/Modules/*/agents/roadmaps/*/"
+  scope: consumer
+  policy: ignored
+  writer: roadmap tooling (archive, later, stubs, skipped, assets)
+  rationale: only active roadmaps directly in roadmaps/ are shared
+
+- path: /agents/settings/.agent-user.yml
+  scope: consumer
+  policy: ignored
+  writer: /agents:user:init skill
+  rationale: personal identity file inside the shared settings/ folder
diff --git a/src/config/gitignore-block.txt b/src/config/gitignore-block.txt
index 5a01403532..779f2831ef 100644
--- a/src/config/gitignore-block.txt
+++ b/src/config/gitignore-block.txt
@@ -207,3 +207,49 @@
 # why an entry here is never a tracked -> untracked transition.
 /agents/reports/neighbour-overlap.json
 /agents/reports/neighbour-scan.json
+
+# Agent config — local-only agent artefacts (owner directive 2026-11-30).
+# agents/ is an ALLOWLIST: only what a team shares stays tracked — decision
+# records (adrs/, decisions/), configuration (overrides/, settings/,
+# knowledge/, curated memory/) and the ACTIVE roadmaps directly in
+# agents/roadmaps/. Everything else an agent writes there — evidence, council
+# and arena runs, reviews, ratification prompts, analysis, maps, drafts,
+# plans, archived / parked / stub roadmaps, the roadmap dashboard — is bulk
+# the team does not need and may carry information its owner does not want
+# shared, so it stays on the machine. Module-scoped agents/ folders follow the
+# same allowlist. Entries are order-sensitive: each `/x/*` line must precede
+# its `!` re-includes. As the header says, an entry here unstages nothing that
+# is already committed; the `block-agent-artifact-commits` guard and
+# `check_tracked_but_ignored` catch those, and `git rm -r --cached`
+# removes them.
+/agents/*
+!/agents/.gitkeep
+!/agents/adrs/
+!/agents/decisions/
+!/agents/overrides/
+!/agents/settings/
+!/agents/knowledge/
+!/agents/memory/
+!/agents/roadmaps/
+/agents/roadmaps/*/
+/agents/settings/.agent-user.yml
+/app/Modules/*/agents/*
+!/app/Modules/*/agents/.gitkeep
+!/app/Modules/*/agents/adrs/
+!/app/Modules/*/agents/decisions/
+!/app/Modules/*/agents/overrides/
+!/app/Modules/*/agents/settings/
+!/app/Modules/*/agents/knowledge/
+!/app/Modules/*/agents/memory/
+!/app/Modules/*/agents/roadmaps/
+/app/Modules/*/agents/roadmaps/*/
+/Modules/*/agents/*
+!/Modules/*/agents/.gitkeep
+!/Modules/*/agents/adrs/
+!/Modules/*/agents/decisions/
+!/Modules/*/agents/overrides/
+!/Modules/*/agents/settings/
+!/Modules/*/agents/knowledge/
+!/Modules/*/agents/memory/
+!/Modules/*/agents/roadmaps/
+/Modules/*/agents/roadmaps/*/
diff --git a/src/config/hook-latency-budget.json b/src/config/hook-latency-budget.json
index 45833d6b29..4be164a45f 100644
--- a/src/config/hook-latency-budget.json
+++ b/src/config/hook-latency-budget.json
@@ -31,6 +31,8 @@
         "evidence-independence": 0.956,
         "turn-end-gate": 1.587,
         "block-credential-reads": null,
+        "block-agent-artifact-commits": null,
+        "_block_agent_artifact_commits_2026_11_30": "Registered unmeasured (null) for the reason the block-credential-reads row gives: the derivation admits only maxima read on both machine classes, and none exists yet. On a command with no `git` word it costs one regex test; on a git add / commit it runs at most five short git subprocesses (rev-parse, one or two diff or ls-files listings, check-ignore over paths with an agents segment), each bounded by a 2 s timeout.",
         "arena-route": null,
         "_arena_route_2026_11_25": "Registered unmeasured (null) when the arena-route concern was added, for the reason the block-credential-reads row gives: the derivation admits only maxima read on both machine classes, and none exists yet. It runs only on a Workflow call (manifest `tools: [Workflow]`); its cost there is one bounded read of the script (inline, or at most 256 KB from `scriptPath`), regular expressions over at most 2,000 characters of `meta` and over the script, and, for an arena-named script, one read of bracket.json and task.md (each at most 4 MB) and one sha-256 per named run folder (at most 32). Its body is a lazy chunk, so other tool calls pay nothing beyond the filter check.",
         "_block_credential_reads_2026_10_18": "Registered unmeasured (null) when road-to-one-detector-and-the-senders-we-own 1.1 added the concern: the derivation above admits only maxima read on both machine classes, and none exists yet, so the window reports it as unmeasured rather than a guessed number. Its cost is a few string tests per path key and one tokenisation per shell segment, with no file read; it grows the shared hook bundle by 11,970 B (1,530,696 to 1,542,666 of 1,550,000)."
diff --git a/src/scripts/hook_manifest.yaml b/src/scripts/hook_manifest.yaml
index 97bf26ae96..477b90eccf 100644
--- a/src/scripts/hook_manifest.yaml
+++ b/src/scripts/hook_manifest.yaml
@@ -327,6 +327,25 @@ concerns:
     severity: blocking
     effect: permission
     needs_payload_bodies: [input]
+  # Owner directive 2026-11-30 — agent artefacts (evidence, council/arena runs,
+  # reviews, analysis, maps, drafts, archived roadmaps) never reach a commit.
+  # The consumer .gitignore block makes agents/ an allowlist; this concern
+  # closes what an ignore entry cannot: `git add -f` over an ignored artefact,
+  # staging a change to one committed before the entry existed, and a
+  # `git commit` (index, `-a`, pathspecs) carrying either. Policy is the
+  # repository's own .gitignore (`git check-ignore --no-index`), limited to
+  # paths with an `agents` segment; deletions pass so the cleanup is never
+  # refused. No kill switch — sharing such a file on purpose is a `!`
+  # re-include in .gitignore, a reviewed diff. fail_closed: false — a DETECTED
+  # artefact refuses; a malformed envelope, an unattributable command or a git
+  # failure allows.
+  block-agent-artifact-commits:
+    script: src/scripts/hooks/block_agent_artifact_commits.ts
+    args: []
+    fail_closed: false
+    severity: blocking
+    effect: permission
+    needs_payload_bodies: [input]
   # An arena is the bracket engine (`/arena` = `/judge bracket`, state in
   # agents/runtime/bracket/<run>/bracket.json), never a hand-written Workflow
   # named after one. Refuses a Workflow call whose script `meta` names an
@@ -1820,7 +1839,7 @@ platforms:
     session_start:    [chat-history, hot-context, handoff-context, session-canary, council-availability, telemetry-disclosure, first-run-gate, onboarding-gate, verify-before-complete, minimal-safe-diff, profile-staleness, wrapper-freshness, surface-probe, session-register, code-graph-refresh]
     session_end:      [chat-history, memory-learn, session-register, roadmap-progress, telemetry-flush]
     stop:             [chat-history, verify-before-complete, self-repair, session-register, roadmap-progress, design-pass-stop, code-graph-refresh]
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, memory-recall]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, memory-recall]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, design-pass]
 
   claude:
@@ -1862,7 +1881,7 @@ platforms:
     # (+16,329 GPT tok, +69 % on the thin rule layer) are in
     # `project_thin_rules.path_only_ids`; the receiver is
     # `agents/roadmaps/stubs/road-to-a-path-route-under-delivery.md`.
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, arena-route, one-question-per-ask, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, metered-spawn-ask, source-first-gate, memory-recall, memory-audience-shadow]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, arena-route, one-question-per-ask, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, metered-spawn-ask, source-first-gate, memory-recall, memory-audience-shadow]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, language-mirror, design-pass, journal-record, spawn-guard-shadow, metered-spawn-ask, reread-guard]
     # `language-mirror` — round-5 § 6.1. `pre_compact` sets a pin-lost marker;
     # the `post_tool_use` entry above re-emits the pin exactly once while that
@@ -1914,7 +1933,7 @@ platforms:
     # still costs the dispatch, and its entire output is thrown away.
     stop:             [chat-history, verify-before-complete, self-repair, session-register, roadmap-progress, design-pass-stop, code-graph-refresh]
     user_prompt_submit: [chat-history, verify-before-complete, minimal-safe-diff, language-mirror, git-authorization, session-canary, self-repair, session-register, intake-pass, deliberation-mode]
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, source-first-gate, memory-recall]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, source-first-gate, memory-recall]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, design-pass, spawn-guard-shadow]
     # subagent-ledger IS bound here, unlike the two nudges above, and the
     # difference is the delivery channel rather than the platform: the nudges
diff --git a/src/scripts/hooks/block_agent_artifact_commits.ts b/src/scripts/hooks/block_agent_artifact_commits.ts
new file mode 100644
index 0000000000..eabfb9e1fa
--- /dev/null
+++ b/src/scripts/hooks/block_agent_artifact_commits.ts
@@ -0,0 +1,293 @@
+#!/usr/bin/env node
+/**
+ * PreToolUse guard: refuse a git command that would commit a local-only agent
+ * artefact (owner directive 2026-11-30).
+ *
+ * Agents write a lot under `agents/` — evidence, council and arena runs,
+ * reviews, ratification prompts, analysis, maps, drafts, archived roadmaps.
+ * The consumer `.gitignore` block (`src/config/gitignore-block.txt`) turns
+ * `agents/` into an allowlist, which stops `git add -A` from picking those up.
+ * It does not stop three paths that still reach a commit, and this guard
+ * closes exactly those:
+ *
+ *   1. `git add -f` / `--force` over an ignored agent artefact;
+ *   2. `git add` (any form) of a modification to an agent artefact that was
+ *      committed before the ignore entry existed — git stages changes to a
+ *      tracked file whatever `.gitignore` says;
+ *   3. `git commit` while the index (or, with `-a` / pathspecs, the working
+ *      tree it is about to take) holds an added, copied, modified or renamed
+ *      agent artefact the repository ignores.
+ *
+ * The policy is the REPOSITORY'S OWN `.gitignore`, read with
+ * `git check-ignore --no-index`, never a list compiled into this file. That
+ * keeps one source of truth (the block), lets a team deliberately share a file
+ * through a reviewed `!` re-include, and means a repository whose ignore file
+ * does not declare a path local-only is never refused here. Only paths with an
+ * `agents` directory segment are considered — this is an agent-artefact guard,
+ * not a general ignore enforcer.
+ *
+ * Deletions always pass: `git rm --cached` of a leaked artefact is the cleanup
+ * this guard asks for, and refusing it would wedge the fix.
+ *
+ * No kill switch, deliberately: the legitimate way to commit a file under
+ * `agents/` that the block marks local-only is a `!` re-include in
+ * `.gitignore`, which is a reviewed diff. `fail_closed: false` in the
+ * manifest — a DETECTED artefact refuses; a malformed envelope, a command
+ * this file cannot attribute to a repository, or a git failure allows, because
+ * a guard that wedges every commit on a shape defect gets switched off. The
+ * allowlist and `check_tracked_but_ignored` stay in force behind it.
+ *
+ * What this guard does not see: a command word that only exists at runtime
+ * (`G=git; $G commit`), a script file that runs git, and git invoked by a
+ * tool other than the shell. Those are the same limits `block_no_verify.ts`
+ * states for itself.
+ *
+ * Exit codes (docs/contracts/hook-architecture-v1.md): 0 allow · 1 block.
+ */
+
+import { execFileSync } from 'node:child_process';
+import * as fs from 'node:fs';
+import * as path from 'node:path';
+import { fileURLToPath, pathToFileURL } from 'node:url';
+
+import { extractCommand, invokedSegments } from './git_command_classifier.js';
+import { readHookStdin } from './hook_stdin.js';
+
+const _HERE = fileURLToPath(import.meta.url);
+
+type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
+type JsonObject = { [k: string]: JsonValue };
+
+const GIT_TIMEOUT_MS = 2000;
+const MAX_LISTED = 8;
+
+function isObject(v: JsonValue | undefined): v is JsonObject {
+    return v !== null && v !== undefined && typeof v === 'object' && !Array.isArray(v);
+}
+
+/** True when the repo-relative path has an `agents` directory segment. */
+export function isAgentPath(p: string): boolean {
+    const segments = p.replace(/\\/g, '/').split('/').filter(Boolean);
+    return segments.slice(0, -1).includes('agents');
+}
+
+/** Words of one shell segment, quotes removed. Not a full shell parser. */
+export function words(segment: string): string[] {
+    const out: string[] = [];
+    const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
+    let m: RegExpExecArray | null;
+    while ((m = re.exec(segment)) !== null) {
+        out.push(m[1] ?? m[2] ?? m[3] ?? '');
+    }
+    return out;
+}
+
+export interface GitCall {
+    /** Directories from `-C`, in order; relative ones resolve against the previous. */
+    dirs: string[];
+    sub: 'add' | 'commit';
+    force: boolean;
+    all: boolean;
+    pathspecs: string[];
+}
+
+// Global git options that take a separate value word.
+const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
+// Short flags of `git commit` whose value is the next word when they end a cluster.
+const COMMIT_VALUE_SHORT = new Set(['m', 'F', 'c', 'C', 't', 'S']);
+const COMMIT_VALUE_LONG = new Set(['--message', '--file', '--reuse-message', '--reedit-message', '--template', '--author', '--date', '--fixup', '--squash', '--cleanup', '--trailer', '--pathspec-from-file']);
+const ADD_VALUE_LONG = new Set(['--chmod', '--pathspec-from-file']);
+
+/** Parse one invoked segment into the git call this guard cares about, or null. */
+export function parseGitCall(segment: string): GitCall | null {
+    const w = words(segment);
+    if (w.length === 0 || path.basename(w[0] as string) !== 'git') return null;
+    const dirs: string[] = [];
+    let i = 1;
+    for (; i < w.length; i++) {
+        const t = w[i] as string;
+        if (!t.startsWith('-')) break;
+        if (t === '-C') {
+            const d = w[i + 1];
+            if (d !== undefined) dirs.push(d);
+            i++;
+        } else if (GLOBAL_WITH_VALUE.has(t)) {
+            i++;
+        }
+    }
+    const sub = w[i];
+    if (sub !== 'add' && sub !== 'commit') return null;
+    let force = false;
+    let all = false;
+    const pathspecs: string[] = [];
+    let literal = false;
+    for (let j = i + 1; j < w.length; j++) {
+        const t = w[j] as string;
+        if (literal) {
+            pathspecs.push(t);
+            continue;
+        }
+        if (t === '--') {
+            literal = true;
+            continue;
+        }
+        if (t.startsWith('--')) {
+            const name = t.split('=')[0] as string;
+            if (name === '--force' && sub === 'add') force = true;
+            if (name === '--all' || (sub === 'add' && (name === '--update' || name === '--no-ignore-removal'))) all = true;
+            const valued = sub === 'commit' ? COMMIT_VALUE_LONG : ADD_VALUE_LONG;
+            if (valued.has(name) && !t.includes('=')) j++;
+            continue;
+        }
+        if (t.startsWith('-') && t.length > 1) {
+            const letters = t.slice(1);
+            if (sub === 'add') {
+                if (letters.includes('f')) force = true;
+                if (letters.includes('A') || letters.includes('u')) all = true;
+            } else {
+                // A commit cluster: letters up to the first value-taking flag.
+                for (let k = 0; k < letters.length; k++) {
+                    const ch = letters[k] as string;
+                    if (ch === 'a') all = true;
+                    if (COMMIT_VALUE_SHORT.has(ch)) {
+                        if (k === letters.length - 1) j++;
+                        break;
+                    }
+                }
+            }
+            continue;
+        }
+        pathspecs.push(t);
+    }
+    return { dirs, sub, force, all, pathspecs };
+}
+
+function git(cwd: string, args: string[], input?: string): string {
+    return execFileSync('git', args, {
+        cwd,
+        encoding: 'utf-8',
+        input,
+        timeout: GIT_TIMEOUT_MS,
+        maxBuffer: 64 * 1024 * 1024,
+        stdio: ['pipe', 'pipe', 'ignore'],
+    });
+}
+
+function nulList(out: string): string[] {
+    return out.split('\0').filter(Boolean);
+}
+
+/** The subset of `paths` (repo-relative) that the repository's own ignore rules mark local-only. */
+function ignoredByRepo(root: string, paths: readonly string[]): string[] {
+    const agentPaths = [...new Set(paths)].filter(isAgentPath);
+    if (agentPaths.length === 0) return [];
+    let out: string;
+    try {
+        out = git(root, ['check-ignore', '--no-index', '-z', '--stdin'], agentPaths.join('\0') + '\0');
+    } catch (err) {
+        // Exit 1 = none ignored; anything else propagates to the allow path.
+        const status = (err as { status?: number }).status;
+        if (status === 1) return [];
+        throw err;
+    }
+    return nulList(out);
+}
+
+/** Agent artefacts this git call would put into a commit, as repo-relative paths. */
+export function artefactsFor(call: GitCall, cwd: string): string[] {
+    let dir = cwd;
+    for (const d of call.dirs) dir = path.resolve(dir, d);
+    const root = git(dir, ['rev-parse', '--show-toplevel']).trim();
+    // Pathspecs are relative to `dir`, so the listings run from there; every
+    // listing prints repo-root-relative paths (`diff` by default, pinned with
+    // diff.relative=false; `ls-files` via --full-name).
+    const spec = call.pathspecs.length > 0 ? ['--', ...call.pathspecs] : [];
+    const candidates: string[] = [];
+    const listTrackedModified = (extra: string[]): void => {
+        candidates.push(...nulList(git(dir, ['-c', 'diff.relative=false', 'diff', '--name-only', '-z', '--diff-filter=M', ...extra])));
+    };
+
+    if (call.sub === 'add') {
+        const effective = call.pathspecs.length > 0 ? spec : call.all ? ['--', ':/'] : null;
+        if (effective === null) return [];
+        if (call.force) {
+            const out = git(dir, ['ls-files', '-z', '--full-name', '--others', '--ignored', '--exclude-standard', ...effective]);
+            candidates.push(...nulList(out));
+        }
+        listTrackedModified(effective);
+    } else {
+        candidates.push(...nulList(git(root, ['-c', 'diff.relative=false', 'diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'])));
+        if (call.all) listTrackedModified([]);
+        if (call.pathspecs.length > 0) listTrackedModified(spec);
+    }
+    return ignoredByRepo(root, candidates).sort();
+}
+
+export function denyMessage(found: readonly string[]): string {
+    const listed = found.slice(0, MAX_LISTED).map((p) => `    ${p}`).join('\n');
+    const more = found.length > MAX_LISTED ? `\n    … and ${found.length - MAX_LISTED} more` : '';
+    return (
+        `block-agent-artifact-commits: BLOCKED — ${found.length} local-only agent artefact(s) would be committed:\n` +
+        `${listed}${more}\n` +
+        '  This repository\'s .gitignore marks them local-only (evidence, council/arena runs, reviews,\n' +
+        '  analysis, maps, drafts, archived roadmaps …). Unstage a new file with `git restore --staged <path>`;\n' +
+        '  untrack one committed before the ignore entry with `git rm -r --cached <path>` (deletions pass).\n' +
+        '  To share such a file on purpose, add a `!` re-include to .gitignore in a reviewed change.\n' +
+        '  Contract: docs/contracts/agents-layout.md § Local-only agent artefacts\n'
+    );
+}
+
+/** Pure-ish entry for tests: the refusal for one envelope, or null to allow. */
+export function verdictFor(envelope: JsonObject, fallbackCwd: string = process.cwd()): string[] | null {
+    const command = extractCommand(envelope);
+    if (command === null || !/\bgit\b/.test(command)) return null;
+    const payload = isObject(envelope['payload']) ? envelope['payload'] : envelope;
+    const cwdVal = payload['cwd'] ?? envelope['cwd'];
+    const cwd = typeof cwdVal === 'string' && cwdVal !== '' ? cwdVal : fallbackCwd;
+    const found = new Set<string>();
+    for (const segment of invokedSegments(command)) {
+        const call = parseGitCall(segment);
+        if (call === null) continue;
+        for (const p of artefactsFor(call, cwd)) found.add(p);
+    }
+    return found.size > 0 ? [...found].sort() : null;
+}
+
+export function main(): number {
+    let envelope: JsonObject;
+    try {
+        const raw = readHookStdin();
+        if (!raw.trim()) return 0;
+        const parsed = JSON.parse(raw) as JsonValue;
+        if (!isObject(parsed)) return 0;
+        envelope = parsed;
+    } catch {
+        return 0;
+    }
+    let found: string[] | null;
+    try {
+        found = verdictFor(envelope);
+    } catch {
+        return 0;
+    }
+    if (found === null) return 0;
+    process.stderr.write(denyMessage(found));
+    return 1;
+}
+
+// Bundle-safety: never auto-run when inlined into an esbuild bundle.
+declare const __AGENT_CONFIG_BUNDLE__: boolean | undefined;
+function _isCliEntry(): boolean {
+    if (typeof __AGENT_CONFIG_BUNDLE__ !== 'undefined' && __AGENT_CONFIG_BUNDLE__) return false;
+    if (process.argv[1] === undefined) return false;
+    if (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) return true;
+    try {
+        return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
+    } catch {
+        return false;
+    }
+}
+
+if (_isCliEntry() || (typeof __AGENT_CONFIG_BUNDLE__ === 'undefined' && process.argv[1] === _HERE)) {
+    process.exitCode = main();
+}
diff --git a/src/scripts/hooks/concern_registry.ts b/src/scripts/hooks/concern_registry.ts
index 1bfe33b7e9..dcad239c07 100644
--- a/src/scripts/hooks/concern_registry.ts
+++ b/src/scripts/hooks/concern_registry.ts
@@ -54,6 +54,7 @@ import { main as blockPlumbingWritesMain } from './block_plumbing_writes.js';
 import { main as blockConfigWeakeningMain } from './block_config_weakening.js';
 import { main as blockSpeakingInboxDirMain } from './block_speaking_inbox_dir.js';
 import { main as blockCredentialReadsMain } from './block_credential_reads.js';
+import { main as blockAgentArtifactCommitsMain } from './block_agent_artifact_commits.js';
 import { main as oneQuestionPerAskMain } from './one_question_per_ask_hook.js';
 import { main as rtkWrapMain } from './rtk_wrap_hook.js';
 import { _main as designPassMain } from './design_pass_hook.js';
@@ -124,6 +125,7 @@ export const CONCERN_REGISTRY: Readonly<Record<string, ConcernMain>> = {
     'src/scripts/hooks/block_config_weakening.ts': blockConfigWeakeningMain as ConcernMain,
     'src/scripts/hooks/block_speaking_inbox_dir.ts': blockSpeakingInboxDirMain as ConcernMain,
     'src/scripts/hooks/block_credential_reads.ts': blockCredentialReadsMain as ConcernMain,
+    'src/scripts/hooks/block_agent_artifact_commits.ts': blockAgentArtifactCommitsMain as ConcernMain,
     'src/scripts/hooks/one_question_per_ask_hook.ts': oneQuestionPerAskMain as ConcernMain,
     'src/scripts/hooks/rtk_wrap_hook.ts': rtkWrapMain as ConcernMain,
     'src/scripts/hooks/design_pass_hook.ts': designPassMain as ConcernMain,
diff --git a/src/scripts/hooks/egress_stage.ts b/src/scripts/hooks/egress_stage.ts
index 6dec685582..23579bab38 100644
--- a/src/scripts/hooks/egress_stage.ts
+++ b/src/scripts/hooks/egress_stage.ts
@@ -42,6 +42,7 @@ export const EGRESS_STAGE_KILL_SWITCH = "AGENT_CONFIG_NO_EGRESS_STAGE";
 export const EXECUTION_VIEW_GRANTS: ReadonlyMap<string, string> = new Map([
   ["arena-route", "src/scripts/hooks/arena_route_hook.ts"],
   ["block-config-weakening", "src/scripts/hooks/block_config_weakening.ts"],
+  ["block-agent-artifact-commits", "src/scripts/hooks/block_agent_artifact_commits.ts"],
   ["block-credential-reads", "src/scripts/hooks/block_credential_reads.ts"],
   ["block-kernel-rule-writes", "src/scripts/hooks/block_kernel_rule_writes.ts"],
   ["block-no-verify", "src/scripts/hooks/block_no_verify.ts"],
diff --git a/tests/hooks/concern_severity.test.ts b/tests/hooks/concern_severity.test.ts
index 66b181580c..433bd09414 100644
--- a/tests/hooks/concern_severity.test.ts
+++ b/tests/hooks/concern_severity.test.ts
@@ -100,6 +100,22 @@ const BLOCKING_ALLOWLIST = new Set([
     //
     // Kill switch: AGENT_CONFIG_ALLOW_CREDENTIAL_READS=1.
     'block-credential-reads',
+    // Owner directive 2026-11-30 — local-only agent artefacts never reach a
+    // commit. The three questions, on this concern's own terms:
+    //
+    //   · SCOPE. Only `git add` and `git commit` invocations, and only paths
+    //     with an `agents` directory segment that the repository's OWN
+    //     .gitignore marks ignored (`git check-ignore --no-index`). Deletions
+    //     pass, so untracking a leaked artefact is never refused; a repository
+    //     that does not declare a path local-only is never refused either.
+    //   · fail_closed: FALSE. A detected artefact refuses; a malformed
+    //     envelope, a command it cannot attribute to a repository or a git
+    //     failure allows — the allowlist in .gitignore stays behind it.
+    //   · WHY REFUSAL RATHER THAN A NUDGE. A commit that lands is pushed and
+    //     shared; un-committing does not un-share, and the history keeps it.
+    //
+    // No kill switch: a deliberate share is a `!` re-include in .gitignore.
+    'block-agent-artifact-commits',
     // road-to-agent-behavior-conformance. It refuses only what a rule already
     // declares never-autonomous — the deliberate decision this allowlist
     // exists to record:
diff --git a/tests/scripts/check_kernel_edit_ratified_header_claims.test.ts b/tests/scripts/check_kernel_edit_ratified_header_claims.test.ts
index b856b3f65f..afca290115 100644
--- a/tests/scripts/check_kernel_edit_ratified_header_claims.test.ts
+++ b/tests/scripts/check_kernel_edit_ratified_header_claims.test.ts
@@ -7,6 +7,7 @@ import { parse as parseYaml } from 'yaml';
 
 import { extractWorkflowCall, verdict as arenaRouteVerdict } from '../../src/scripts/hooks/arena_route_hook.js';
 import { verdictFor as credentialReadVerdict } from '../../src/scripts/hooks/block_credential_reads.js';
+import { verdictFor as agentArtifactVerdict } from '../../src/scripts/hooks/block_agent_artifact_commits.js';
 import { check_envelope as kernelRuleGuard } from '../../src/scripts/hooks/block_kernel_rule_writes.js';
 import { check_envelope as plumbingGuard } from '../../src/scripts/hooks/block_plumbing_writes.js';
 
@@ -41,6 +42,10 @@ const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.
  * to `Workflow` by its manifest `tools:`, so an edit of either path never
  * reaches it; the case below also sends the three envelopes through its
  * verdict and asserts no refusal, since its verdict refuses only a Workflow.
+ * `block-agent-artifact-commits` (bound 2026-11-30) can deny, and refuses only a
+ * `git add` / `git commit` that would commit an ignored path with an `agents`
+ * segment; the case below sends the three envelopes through its `verdictFor`
+ * for both paths and asserts no refusal (none of them is a git invocation).
  *
  * When the last case fails because a concern was bound: if it can deny (its
  * manifest `severity` is `blocking`), send an edit of both paths through the
@@ -50,6 +55,7 @@ const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.
  */
 const REVIEWED_PRE_TOOL_USE = [
     'arena-route',
+    'block-agent-artifact-commits',
     'block-config-weakening',
     'block-credential-reads',
     'block-kernel-rule-writes',
@@ -131,6 +137,12 @@ describe('the two guards the gate header names', () => {
         }
     });
 
+    it.each(UNGUARDED)('the agent-artifact commit guard does not deny an edit of %s', (rel) => {
+        for (const env of envelopes(rel)) {
+            expect(agentArtifactVerdict({ payload: env, cwd: REPO }), env.tool_name).toBeNull();
+        }
+    });
+
     it('a pre_tool_use concern nobody checked against the two paths fails here', () => {
         expect(boundPreToolUse()).toEqual(REVIEWED_PRE_TOOL_USE);
     });
diff --git a/tests/scripts/hooks/block_agent_artifact_commits.test.ts b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
new file mode 100644
index 0000000000..50b99154ea
--- /dev/null
+++ b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
@@ -0,0 +1,177 @@
+/**
+ * `block_agent_artifact_commits` — owner directive 2026-11-30.
+ *
+ * Every refusal is exercised against a real temporary repository carrying the
+ * consumer allowlist, and every allow-branch the guard declares has a case: a
+ * blocking concern whose allow paths are untested is one bad envelope away
+ * from wedging every commit.
+ */
+import { execFileSync } from 'node:child_process';
+import * as fs from 'node:fs';
+import * as os from 'node:os';
+import * as path from 'node:path';
+import { afterEach, beforeEach, describe, expect, it } from 'vitest';
+
+import {
+    denyMessage,
+    isAgentPath,
+    main,
+    parseGitCall,
+    verdictFor,
+} from '../../../src/scripts/hooks/block_agent_artifact_commits.js';
+import { clearHookStdinOverride, setHookStdinOverride } from '../../../src/scripts/hooks/hook_stdin.js';
+
+const BLOCK = fs.readFileSync(path.join(__dirname, '../../../src/config/gitignore-block.txt'), 'utf-8');
+
+let repo: string;
+
+function sh(args: string[], cwd = repo): string {
+    return execFileSync('git', args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });
+}
+
+function write(rel: string, body = 'x\n'): void {
+    const abs = path.join(repo, rel);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    fs.writeFileSync(abs, body);
+}
+
+function envelope(command: string, cwd = repo): Record<string, unknown> {
+    return { payload: { tool_name: 'Bash', tool_input: { command }, cwd } };
+}
+
+function verdict(command: string, cwd = repo): string[] | null {
+    return verdictFor(envelope(command, cwd) as never);
+}
+
+beforeEach(() => {
+    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-artifact-'));
+    sh(['init', '-q', '-b', 'main']);
+    sh(['config', 'user.email', 'test@example.com']);
+    sh(['config', 'user.name', 'Test']);
+    sh(['config', 'commit.gpgsign', 'false']);
+    // A legacy artefact committed BEFORE the allowlist existed.
+    write('agents/evidence/old.md');
+    write('agents/roadmaps/road-to-x.md');
+    write('src/app.ts');
+    sh(['add', '-A']);
+    sh(['commit', '-q', '-m', 'init']);
+    write('.gitignore', BLOCK);
+    sh(['add', '.gitignore']);
+    sh(['commit', '-q', '-m', 'ignore']);
+});
+
+afterEach(() => {
+    clearHookStdinOverride();
+    fs.rmSync(repo, { recursive: true, force: true });
+});
+
+describe('parseGitCall', () => {
+    it('reads force, all and pathspecs past global options and valued flags', () => {
+        expect(parseGitCall('git -C sub -c a=b add -f agents/x')).toMatchObject({ dirs: ['sub'], sub: 'add', force: true, pathspecs: ['agents/x'] });
+        expect(parseGitCall('git add -fA')).toMatchObject({ force: true, all: true, pathspecs: [] });
+        expect(parseGitCall('git commit -am "msg with agents/x"')).toMatchObject({ sub: 'commit', all: true, pathspecs: [] });
+        expect(parseGitCall('git commit -m x -- agents/a.md')).toMatchObject({ pathspecs: ['agents/a.md'] });
+        expect(parseGitCall('git commit --author "A <a@example.com>" -m x')).toMatchObject({ all: false, pathspecs: [] });
+    });
+
+    it('ignores other subcommands and non-git words', () => {
+        expect(parseGitCall('git status')).toBeNull();
+        expect(parseGitCall('echo git add -f agents/x')).toBeNull();
+        expect(parseGitCall('git rm -r --cached agents/evidence')).toBeNull();
+    });
+});
+
+describe('isAgentPath', () => {
+    it('needs an agents directory segment, not a file named agents', () => {
+        expect(isAgentPath('agents/evidence/a.md')).toBe(true);
+        expect(isAgentPath('app/Modules/X/agents/scripts/a.php')).toBe(true);
+        expect(isAgentPath('docs/agents')).toBe(false);
+        expect(isAgentPath('src/agents.ts')).toBe(false);
+    });
+});
+
+describe('refusals', () => {
+    it('refuses a force-add of an ignored artefact', () => {
+        write('agents/evidence/council/run.md');
+        expect(verdict('git add -f agents/evidence/council/run.md')).toEqual(['agents/evidence/council/run.md']);
+        expect(verdict('git add --force -A')).toEqual(['agents/evidence/council/run.md']);
+    });
+
+    it('refuses staging a change to a legacy-tracked artefact', () => {
+        write('agents/evidence/old.md', 'changed\n');
+        expect(verdict('git add -A')).toEqual(['agents/evidence/old.md']);
+        expect(verdict('git commit -am wip')).toEqual(['agents/evidence/old.md']);
+        expect(verdict('git commit -m wip agents/evidence/old.md')).toEqual(['agents/evidence/old.md']);
+    });
+
+    it('refuses a commit whose index already holds an artefact, from a subdirectory too', () => {
+        write('agents/map/MAP.md');
+        sh(['add', '-f', 'agents/map/MAP.md']);
+        expect(verdict('git commit -m x')).toEqual(['agents/map/MAP.md']);
+        fs.mkdirSync(path.join(repo, 'src/sub'), { recursive: true });
+        expect(verdict('git commit -m x', path.join(repo, 'src/sub'))).toEqual(['agents/map/MAP.md']);
+        expect(verdict(`git -C ${repo} commit -m x`, os.tmpdir())).toEqual(['agents/map/MAP.md']);
+    });
+
+    it('catches the commit in a chained command and exits 1 with the deny message', () => {
+        write('agents/roadmaps/archive/old.md');
+        sh(['add', '-f', 'agents/roadmaps/archive/old.md']);
+        setHookStdinOverride(JSON.stringify(envelope('npm test && git commit -m done')));
+        expect(main()).toBe(1);
+    });
+});
+
+describe('allows', () => {
+    it('allows untracking a leaked artefact (deletions pass)', () => {
+        sh(['rm', '-q', '--cached', 'agents/evidence/old.md']);
+        expect(verdict('git commit -m "untrack"')).toBeNull();
+    });
+
+    it('allows the shared classes: active roadmaps, decisions, settings, overrides', () => {
+        write('agents/roadmaps/road-to-x.md', 'changed\n');
+        write('agents/decisions/ADR-001.md');
+        write('agents/settings/contexts/c.md');
+        write('agents/overrides/rules/r.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows a file the repository re-includes on purpose', () => {
+        fs.appendFileSync(path.join(repo, '.gitignore'), '!/agents/evidence/\n');
+        write('agents/evidence/shared.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows when the repository does not declare agents/ local-only', () => {
+        fs.writeFileSync(path.join(repo, '.gitignore'), '');
+        write('agents/evidence/new.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows non-git commands, other tools, outside-repo dirs and malformed envelopes', () => {
+        expect(verdict('ls agents/evidence')).toBeNull();
+        expect(verdictFor({ payload: { tool_name: 'Write', tool_input: { file_path: 'agents/evidence/a.md' } } } as never)).toBeNull();
+        setHookStdinOverride(JSON.stringify(envelope('git commit -m x', os.tmpdir())));
+        expect(main()).toBe(0);
+        setHookStdinOverride('{not json');
+        expect(main()).toBe(0);
+    });
+
+    it('allows a plain add of shared code', () => {
+        write('src/app.ts', 'changed\n');
+        expect(verdict('git add src/app.ts')).toBeNull();
+        expect(verdict('git add -A')).toBeNull();
+    });
+});
+
+describe('denyMessage', () => {
+    it('names the guard, the fix commands and truncates long lists', () => {
+        const msg = denyMessage(Array.from({ length: 10 }, (_, i) => `agents/evidence/${i}.md`));
+        expect(msg).toContain('block-agent-artifact-commits: BLOCKED — 10');
+        expect(msg).toContain('git restore --staged');
+        expect(msg).toContain('git rm -r --cached');
+        expect(msg).toContain('… and 2 more');
+    });
+});
diff --git a/tests/scripts/lint_hook_manifest.test.ts b/tests/scripts/lint_hook_manifest.test.ts
index 3a0c97e497..0b3cfd695b 100644
--- a/tests/scripts/lint_hook_manifest.test.ts
+++ b/tests/scripts/lint_hook_manifest.test.ts
@@ -382,7 +382,8 @@ describe("effect: — the census's field (Phase 2.2)", () => {
     // and 76 since `arena-route` (an arena is the bracket engine, 2026-11-25).
     // and 77 since `deliberation-mode` (deliberation.mode off|offer|auto, 2026-11-26).
     // and 78 since `session-title` (ADR-305).
-    expect(names.length).toBe(78);
+    // and 79 since `block-agent-artifact-commits` (owner directive 2026-11-30).
+    expect(names.length).toBe(79);
     const missing = names.filter((n) => !CONCERN_EFFECTS.has(String(manifest.concerns[n]?.effect)));
     expect(missing).toStrictEqual([]);
     const mismatched = names.filter(
```
