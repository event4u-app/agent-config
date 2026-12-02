# Completion review — /guide-me command

**Skipped:** no code surface for this completion — the diff is one new command file, its projection, one flow-map entry and regenerated catalog and counter files, and the gate measures zero code paths of sixteen changed files, scope da79e946f5ce990ba6865bd3b631dcfec80a062083bcf65dd2d6f58859ae41fb, declared 2026-12-03

## Why a skip rather than a review

The change adds `src/domains/engineering-base/guide-me/command.md`, registers it
in `src/flows/surface-map.yaml`, and regenerates the files derived from the
command set. No script, no hook, no schema, no test. `check_completion_review`
classifies the diff as zero code paths of sixteen changed files, which is the
condition this declaration covers.

## What was checked instead

The projected command passes `skill_linter`. `check-refs`,
`lint_command_flow_coverage`, `check_artefact_count_messaging`, `check-index`,
`generate-capabilities-index-check` and the command-budget gate against
`origin/main` are green on the committed tree. The command's behaviour in a live
session has not been exercised.
