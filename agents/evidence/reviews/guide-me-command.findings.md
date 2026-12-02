# Completion review — /guide-me command

**Skipped:** no code surface for this completion — the diff is one new command file, its projection, one flow-map entry, one cluster-contract row and regenerated catalog, counter and report files, and the gate measures zero code paths of nineteen changed files, scope 40d194bb2dc8e7ea29903620bea6b92e9f85d36e0e3829497fefc71d0927383c, declared 2026-12-03

## Why a skip rather than a review

The change adds `src/domains/engineering-base/guide-me/command.md`, registers it
in `src/flows/surface-map.yaml` and as a locked cluster in
`docs/contracts/command-clusters.md`, and regenerates the files derived from the
command set. No script, no hook, no schema, no test. `check_completion_review`
classifies the diff as zero code paths, which is the condition this declaration
covers.

## What was checked instead

A read-only review pass by a separate agent instance read the command file and
the whole delta before this declaration was written. It reported the missing
`cluster:` field, the stale originality report, a step baseline that could not
isolate a step, an undefined resume for the same target, a header rule that
contradicted two always-on rules, a missing way to leave a session, and several
wording contradictions. Those are fixed in the commit before this one.

Left open, by that pass's own low rating and not fixed here: no
`evals/triggers.json` for the command, no entry in the command-suggestion
eligibility context, `agents/state/` still described as hook and wizard state
in `docs/contracts/agents-layout.md`, the tools the Linear lookup needs are not
listed, and `README.md` still says 213 commands are listed in the catalog, which
was already off before this change.

Green on the committed tree: `skill_linter` on the projected command,
`lint_no_new_atomic_commands` and the command-budget gate against `origin/main`,
`check-token-regression`, `check_cluster_patterns`, `check-refs`. The command's
behaviour in a live session has not been exercised.
