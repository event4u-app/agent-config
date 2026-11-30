---
complexity: structural
status: ready
review_by: 2026-12-14
execution:
  mode: phase-checkpoints
estate_offset_exempt: "Opens the package half of an owner directive whose consumer half lands in the same change; that change completes no roadmap it could archive, and splitting the plan off would leave the ordered cleanup of this repository with no owner."
estate_growth_exempt: "Owner directive 2026-11-30 (agent artifacts never reach a repository) landed its consumer half and a new blocking concern, block-agent-artifact-commits, in the same change that creates this roadmap; concern_count grows by that one guard, and this roadmap carries the package half the owner ordered, which cannot land in the same change because the ratification gate runs from the base revision."
---
# Road to an agents folder that stays local

> **Source:** owner directive 2026-11-30, in session: agent artifacts (evidence,
> council and arena runs, reviews, ratification prompts, analysis, maps, drafts,
> archived roadmaps) belong in no repository. Only decision records,
> configuration and active roadmaps stay tracked. The consumer half shipped with
> `block-agent-artifact-commits` and the allowlist in
> `src/config/gitignore-block.txt`; 13 consumer repositories were cleaned the
> same day. This roadmap is the package half: this repository still tracks
> about 4,900 such files, and its own gates require several of them.

## Goal

`git ls-files agents/` in this repository lists only `decisions/`,
`settings/`, `overrides/`, `knowledge/`, curated `memory/`, the small config
files (`.agent-tools.yml`, `owner-questions.md`, `roadmaps-owned.md`,
`roles/`, `features/`, `proposals/`, `tickets/`) and active roadmaps directly in
`agents/roadmaps/` — with `task ci` green on a clean clone.

## Context (dependency map, read-only analysis 2026-11-30)

- **Records the gates require in a PR's own diff** (hard-fail when absent):
  ratification artifacts (`RATIFICATION_DIR` in `_lib/ratification_artifact.ts`;
  the gate runs the BASE revision's copy), test-weakening verdicts
  (`_lib/test_delta.ts`), owner directives (`check_new_adr_evidence` and six
  other readers), bypass records and their council reviews
  (`_lib/platform_anchor.ts`), release-findings ledgers (`check_review_schema`
  and five other readers).
- **Corpus gates that go red on an absent directory** through
  `assertScanned` / `DeadScopeError` and the `min_scanned` floors in
  `src/config/gate-coverage.yml`: about 18, e.g. `check_review_dispositions`,
  `check_review_prompt_binding`, `lint_evidence_artifacts --all`,
  `build_archive_index`, `lint_deferral_integrity` (floor 600),
  `lint_archived_skills`, `check_score_contract`, `generate_index --check`.
  `check_completion_review` already carries the model: `allowEmpty` when the
  tree is untracked.
- **Reference checkers:** `check_references` (`SKIP_DIRS`),
  `lint_canonical_terms`, `check_council_references`, `check_claims`
  (`docs/CLAIMS.md` cites about 46 local paths).
- **Tests reading real files** under the to-be-local paths: 27.
- **Writers** keep working locally (`mkdirSync({recursive})`); only writers of
  required records change target. `archive_completed_roadmaps` moves with
  `git mv` and must switch to rename + `git rm --cached`.

## Phase 1 — Required records move under `agents/decisions/`

- [ ] 1.1 Ratifications, owner directives, bypass records (with their council reviews), release-findings ledgers and test-weakening verdicts move to `agents/decisions/{ratifications,owner-directives,bypass-records,release-findings,reviews}/`; every reader and writer constant follows; citations rewritten.
- [ ] 1.2 The ratification record keeps the verdict, seats and owner section; the seats' verbatim replies and the council prompt stay local (`agents/runtime/council/`), cited by digest.
- [ ] 1.3 Lands alone: the relocation PR still carries a record at the old path, because the gate runs from the base revision.

## Phase 2 — Corpus gates tolerate an untracked directory

- [ ] 2.1 One shared helper in `_lib/scan_scope.ts`: `allowEmpty` when the scanned root is gitignored, copied from `check_completion_review`.
- [ ] 2.2 Apply it to every gate in the dependency map; `gate-coverage.yml` floors drop to 0 with a stated reason; `generate_index --check` and the ADR-evidence census get an untracked mode.

## Phase 3 — Reference checkers skip local-only targets

- [ ] 3.1 `check_references`, `lint_canonical_terms`, `check_council_references`: a target that `git check-ignore` matches is skipped, not broken.
- [ ] 3.2 `docs/CLAIMS.md`: claims cite a tracked source or carry their figure inline.

## Phase 4 — Tests stop reading the real corpus

- [ ] 4.1 The 27 tests read fixtures, or skip with a stated reason when the local corpus is absent.

## Phase 5 — Untrack

- [ ] 5.1 This repository's `.gitignore` adopts the package-scope allowlist; `git rm -r --cached` over everything it excludes.
- [ ] 5.2 `archive_completed_roadmaps` moves without `git mv`; the pre-commit advice in `install-hooks.sh` follows; census baselines (`check_estate_count`, `check_gate_coverage`, `sweep_dead_scan_roots`) re-measured.
- [ ] 5.3 `block-agent-artifact-commits` then enforces the package scope too — it reads this repository's own `.gitignore`.

## Out of scope

- Rewriting git history. Untracking stops further sharing; what was pushed stays in history unless the owner orders a purge separately.
