# Agent Settings Template

User-specific agent settings stored in `.agent-settings.yml` (project root,
git-ignored). This file is **not committed** — each developer has their own
settings.

## File format

**YAML**, with a single top-level scalar (`rule_loading_tier`) plus one level of
grouped sections (`personal`, `project`, `github`, `eloquent`, `pipelines`,
`subagents`). Comments with `#`.

Keep the format regular — 2-space indent, no tabs, no lists, one nesting
level only. The installer's YAML handler is a restricted stdlib parser, not
a full YAML engine. Ask the agent to normalize after manual edits — it
follows the merge rules in
[`layered-settings`](../../docs/guidelines/agent-infra/layered-settings.md#section-aware-merge-rules).

### Migration from the legacy `.agent-settings` (key=value)

If a project still has the old flat `.agent-settings` file, the next run of
`scripts/install` migrates it automatically:

1. Reads `.agent-settings` (key=value)
2. Maps each key into its new nested path (see Rename-Map below)
3. Writes `.agent-settings.yml` (YAML with sections)
4. Leaves a one-shot backup `.agent-settings.backup.key-value`
5. Deletes the old `.agent-settings`

The migration runs exactly once. On subsequent runs the YAML file already
exists and is the source of truth.

## Template

This block defines the personal and project-level settings that
`scripts/install.ts` (via `config/agent-settings.template.yml`)
writes to `.agent-settings.yml` on first install. Subsequent edits are
made by the user directly or by the agent on request, following the
[section-aware merge rules](../../docs/guidelines/agent-infra/layered-settings.md#section-aware-merge-rules).

```yaml
# Agent Settings
# This file is git-ignored. Each developer has their own settings.
# Run scripts/install to create this file, then /onboard for first-run setup.

# --- Discipline profile (successor knob, opt-in until the evidence gates pass) ---
#
# The ONE runtime knob for the discipline-rule tier (ADR-110; council
# verdicts 2026-07-07). Measured on claude-haiku-4-5, docs/benchmark.md
# § Cost-factor sweep:
#
# off       = kernel only (~1x tokens) — for hosts with a MEASURED null
#             lift (src/config/host-capabilities.yml).
# essential = kernel + the lift-carrying rules (~3.3x, keeps the weak-host
#             discipline lift; the full load's residual is not significant).
# full      = every rule tier (~11.7x). EXPERIMENTAL opt-in only.
# auto      = resolve per session against host-capabilities.yml — measured
#             NULL-lift model -> off; unmeasured Claude-family -> essential;
#             unmeasured non-Claude -> off (P2 verdict, vendor-granular).
#
# When set, this key WINS over the legacy rule_loading_tier below
# (mapping when absent: minimal->off, balanced->essential, full->full).
# The installer fills it per preset: minimal->off, balanced->auto,
# full->full (P2-verdict council 2026-07-07 — the non-Claude replication
# failed, so auto enables the lift only where measured).
#
# Install effect: an explicit `essential` / `off` here narrows the rule files
# the global install writes (kernel + downstream-changes / kernel only);
# full, auto and custom install every rule. Re-run the install after a change.
discipline_profile: auto

# --- Cost profile (legacy knob — superseded by discipline_profile) ---
#
# Master switch that controls which rule tiers load each session.
# See `docs/customization.md` for the authoritative description and
# `docs/contracts/rule-router.md` for the kernel + router architecture.
#
# minimal  = kernel only (always-loaded Iron-Law floor, ≤ 26k chars).
#            No router, no auto-rules. Lowest token footprint.
# balanced = the essential tier: kernel + downstream-changes (default). The
#            kernel + tier-1 size cut was retired 2026-07-07 after a measured null.
# full     = kernel + tier-1 + tier-2 (everything). Highest fidelity,
#            highest token cost. Pick this when working on agent-config
#            itself or when you need every behavioural rule active.
# custom   = ignore profile — every matrix value must be set explicitly.
rule_loading_tier: balanced

# --- Per-skill model auto-switch (ADR-035) ---
# Skills declare a vendor-neutral `model_tier` (lite|medium|high); the generator
# maps it to a native Claude model (high→opus, medium→sonnet, lite→haiku).
#   suggest = (default) never emit a native Claude `model:` key; the
#             model-recommendation rule names the tier as a one-question
#             suggestion on every surface. Your explicit /model choice is
#             never silently overridden.
#   auto    = render a native Claude `model:` into lite/medium/high-tier skills
#             so Claude Code switches automatically for that turn (reverts on
#             the next prompt); suggest on surfaces without a native override.
#   off     = inert — no native key, no suggestion.
model:
  auto_switch: suggest

# --- Personal preferences ---
personal:
  # IDE to use for opening files (code, phpstorm, cursor)
  ide: ""

  # Automatically open edited files in the IDE (true, false)
  open_edited_files: false

  # User's first name — used to address the user personally
  # Captured by /onboard on first run.
  user_name: ""

  # rtk (Rust Token Killer) installed for output filtering (true, false)
  # Detected and set by /onboard on first run.
  rtk_installed: false

  # Autonomous execution — suppress trivial workflow questions (on, off, auto)
  # on   = act on the obvious next step; never ask "Step 2 or 3?", "should I commit?", etc.
  # off  = ask trivial workflow questions (legacy behavior)
  # auto = behaves like 'off' until the user says "arbeite selbstständig" / "work autonomously"
  #        in the conversation, then switches to 'on' for the rest of the chat.
  # Blocking decisions (security, scope expansion, push/merge/branch/PR) are NEVER suppressed.
  # See rules/autonomous-execution.md for the full definition.
  autonomy: auto

# --- Project / team preferences ---
project:
  # Target repository for universal improvement PRs (e.g. org/agent-config)
  upstream_repo: ""

  # Branch prefix for improvement PRs
  improvement_pr_branch_prefix: "improve/agent-"

# --- GitHub integration ---
github:
  # API method for replying to PR review comments
  # replies_endpoint      = POST /pulls/comments/{id}/replies (preferred)
  # create_review_comment = POST /pulls/{number}/reviews (fallback)
  # auto                  = detect on first use and update this setting
  pr_reply_method: create_review_comment

# --- Eloquent (Laravel) ---
eloquent:
  # Model property access style
  # getters_setters  = strict typed getters/setters, getAttribute() only inside model
  # get_attribute    = use getAttribute()/setAttribute() everywhere
  # magic_properties = use $model->column_name (Laravel default)
  access_style: getters_setters

# --- Chat history (crash recovery) ---
#
# Persistent JSONL log at agents/runtime/.agent-chat-history (git-ignored under /agents/runtime/).
# Keeps a durable record of the conversation so a crashed or switched
# agent session can be resumed. See scripts/chat_history.ts for the API.
#
# Defaults below are placeholders — scripts/install.ts substitutes them
# per rule_loading_tier (see config/profiles/*.ini).
chat_history:
  # Log chat events to disk (true, false)
  enabled: true

  # Logging granularity: per_turn | per_phase | per_tool
  frequency: per_phase

# --- Work-engine hooks ---
#
# Lifecycle hook surface of the `work_engine` Python engine
# (scripts/work_engine/). Hooks observe, validate, or persist around the
# six CLI events (before_load, after_load, before_dispatch,
# after_dispatch, before_save, after_save) and the dispatcher events
# (before_step, after_step, on_halt). See agents/settings/contexts/
# work-engine-hooks.md for the full lifecycle and registration contract.
#
# Default-off by construction: when the `hooks:` block is absent the
# registry stays empty and golden-replay flows are byte-stable. Enable
# the master switch to opt in; per-hook flags then control individual
# registration.
hooks:
  # Master switch — when false (default) the registry stays empty
  # regardless of the per-hook fields below.
  enabled: false

  # TraceHook — emits per-event trace lines on stderr. Useful for
  # debugging engine flow; off by default because it is noisy.
  trace: false

  # HaltSurfaceAuditHook — defense-in-depth check that every halt
  # surfaced by the dispatcher carries the expected shape. Cheap.
  halt_surface_audit: true

  # StateShapeValidationHook — re-runs the state schema validator on
  # AFTER_LOAD and BEFORE_SAVE. Cheap, catches drift between the
  # in-memory state and the persisted JSON.
  state_shape_validation: true

  # DirectiveSetGuardHook — verifies the directive-set resolved by the
  # dispatcher matches the input envelope's intent. Cheap, catches
  # routing drift.
  directive_set_guard: true

  # Chat-history hooks — populate agents/runtime/.agent-chat-history structurally from
  # the engine. Gated by BOTH this block AND the global
  # chat_history.enabled above; either off → no chat-history hook
  # registers. Keep both on for the HOOK path; flip either off to fall
  # back to the cooperative CHECKPOINT path.
  chat_history:
    enabled: true
    # Override path to the chat-history CLI (defaults to
    # scripts/chat_history.ts). Only set this when the script lives
    # outside the standard location.
    # script: scripts/chat_history.ts

# --- Roadmap execution ---
#
# Controls when /roadmap:process-* runs the project's quality pipeline.
# Step checkboxes and the dashboard are ALWAYS updated in the same
# response — that cadence is governed by `roadmap-progress-sync` and
# is non-negotiable. This setting only governs *quality tool runs*.
roadmap:
  # When to run quality tools during /roadmap:process-step|phase|full.
  #   end_of_roadmap = once, before archiving (default — fastest, fewest tokens)
  #   per_phase      = once after every completed phase
  #   per_step       = after every completed step (legacy; highest token cost)
  # `quality.local_auto_run: false` (the default) suppresses local
  # pipeline runs at EVERY cadence — remote CI is the gate; this knob
  # only matters when `local_auto_run` is `true`.
  quality_cadence: end_of_roadmap

# --- Quality / CI execution ---
quality:
  # Run local quality / CI tasks and tests autonomously (true, false)
  # false = default. Agent NEVER runs quality tools / full test suites
  #         proactively — and does not ask. The user runs them manually;
  #         remote CI is the authoritative gate. The agent runs one ONLY
  #         on: (1) explicit ask this turn (e.g. /fix quality), (2) a
  #         concrete CI failure — run exactly that failing check, or
  #         (3) the new-gate carve-out below.
  # true  = opt-in legacy: agent runs the quality pipeline whenever
  #         work is ready for verification, without asking.
  # Carve-out: NEW CI gates / smoke tests / test files MUST run
  # locally regardless of this flag — without execution the gate is
  # unverified evidence. Iron Law `verify-before-complete` still applies:
  # suppressed runs are surfaced ("quality gates delegated to remote CI"),
  # never claimed as passing.
  local_auto_run: false

# --- Subagent orchestration ---
subagents:
  # Model for implementer subagents (empty = same tier as the session model)
  implementer_model: ""

  # Model for judge subagents
  # (empty = one tier above implementer: opus if sonnet, sonnet if haiku)
  judge_model: ""

  # Maximum number of parallel subagent invocations (integer, default 3)
  # Set to 1 to serialize. A limit the model reads from settings — no
  # code counts spawns against it.
  max_parallel: 3

# --- Recursive self-verification (see skills/recursive-verification) ---
verification:
  # off | ask | on  (default: off)
  # Depth-bounded self-correction loop (attempt -> critic verdict ->
  # conditional re-attempt) as a tunable test-time compute knob.
  # off = inert; ask = ask once before looping; on = loop up to max_depth.
  # The shipped per-host default flips off -> on/ask ONLY on a passing
  # capability-axis bench:ab gate cell (orchestration-benchmark-gate);
  # a discipline-only or honest-null result keeps it off.
  recursive: off

  # Hard cap on correction rounds (integer, default 1).
  # 1 = a single critic pass (effectively inert beyond one review) until
  # a benchmark gate authorises deeper recursion. Each level is one
  # verify-budget unit; the loop also stops on accept / no-progress.
  max_depth: 1

# --- Git worktrees ---
worktrees:
  # off | on | ask  (default: ask)
  # off = no autonomous worktree creation (explicit user request overrides)
  # on  = standing permission (skill skips the per-creation ask)
  # ask = status quo — skill asks before creating
  mode: ask

# --- Role modes (see guidelines/agent-infra/role-contracts.md) ---
roles:
  # Role the agent defaults to at the start of a session.
  # Allowed: "" (no default), developer, reviewer, tester, po, incident, planner
  default_role: ""

  # Role currently active. Set by /mode <name>; cleared by /mode none.
  # The rule `role-mode-adherence` (auto-triggered when non-empty)
  # requires every closing output to match the mode's contract.
  active_role: ""

# --- Personas (developer-local override of team default lens) ---
#
# Personas are reusable review lenses (see .augment/personas/README.md).
# The team default cast lives in `.agent-project-settings.yml` under
# `personas.default`. This block lets a developer narrow or widen the
# local cast without touching the team file. Ignored if the project
# locks `personas.default` via `locked_keys`.
personas:
  # Override the effective default cast for THIS developer. Empty =
  # inherit team default. Provide a full list (not a diff) to replace
  # the team cast entirely for local runs.
  override: []

  # Drop specific persona ids from the default cast without replacing
  # the whole list. Ignored personas stay invokable explicitly via
  # `--personas=<id>`. Mirrors `.augmentignore` semantics.
  ignore: []

# --- Onboarding ---
#
# Tracks whether the initial setup flow (/onboard) has been completed
# for this developer on this project. When false, the onboarding-gate
# rule prompts the user to run /onboard before starting normal work.
# Missing entirely = legacy project (treated as onboarded).
onboarding:
  # Has the developer completed /onboard? (true, false)
  # Set to true automatically by /onboard at the end. Flip to false
  # if you want to re-run the flow.
  onboarded: false

# --- Command suggestion (numbered-options shortcut finder) ---
#
# When the user's free-form prompt matches an eligible slash command,
# the agent surfaces a numbered-options block with the recommendation
# plus an always-present "run as-is" option. The suggestion layer
# never auto-executes — the user picks. See `rules/command-suggestion-policy.md`.
commands:
  suggestion:
    # The layer is always on; floor 0.6, cooldown 600s and a cap of 4
    # options (plus the as-is option) are fixed.
    # Commands to never suggest. Still work when typed explicitly.
    blocklist: []

  # Pre-creation preview of the generated PR description in `/create-pr`.
  # When `false` (default): skip the title/body preview + adjust loop;
  # use the generated content directly to create the PR. Saves agent
  # tokens by avoiding a re-render of the full description in chat.
  # When `true`: show title and body in copyable code blocks and ask
  # for adjustments before creating the PR.
  # `/create-pr:description-only` always previews — that is its sole purpose.
  #
  # detail_level: verbosity tier of the PR Description body.
  #   min (default) = title + 2-3 sentence what/why/impact + linked ticket;
  #   med           = min + grouped changes + tests note;
  #   max           = med + how-to-test + edge cases + reviewer guidance.
  # Critical info (breaking changes, migrations, security, rollback) is
  # ALWAYS included at every tier — the tier governs explanatory depth only.
  #
  # screenshots (default false): capability-gated frontend screenshots.
  #   true attempts capture only when the host has browser/preview tooling;
  #   emits a note and leaves the placeholder when absent — never blocks the PR.
  create_pr:
    preview_description: false
    detail_level: min
    screenshots: false

# --- Telemetry (artefact engagement, default-off) ---
#
# Records — at task / phase-step boundaries — which artefacts (skills,
# rules, commands, guidelines, personas) the agent consulted and
# applied. Local only, append-only JSONL, never reaches a consumer
# repo (gitignored). Maintainer-targeted feature; consumers leave it
# off. See `.augment/contexts/contracts/artifact-engagement-flow.md`
# (once Phase 3 of road-to-artifact-engagement-telemetry lands).
# --- Verbosity (token frugality) ---
#
# What the agent shows after acting. Default = terse. Four former toggles
# (preview_artifacts, routine_confirmations, post_action_reports,
# intent_announcements) were retired on 2026-10-09 with the terse default
# as fixed behavior.
# See agents/roadmaps/road-to-token-frugality.md for the full rationale
# and the contexts/contracts/frugality-charter.md for the writer-side
# standard.
verbosity:
  # Offer "run AI Council on this?" inside delivery commands
  # (/feature-plan, /review-changes, /roadmap-create). Council
  # commands themselves (/council, /create-pr → already excluded)
  # are unaffected.
  offer_council_in_delivery: false

  # Script stdout chatter from `scripts/*.ts`, `scripts/*.sh`, and
  # `.augment/scripts/`. Read by the helper module
  # `scripts/_lib/script_output.ts`.
  #   silent  = stderr only; success = no output
  #   minimal = one summary line per script (default)
  #   verbose = pre-Phase-10 behaviour (per-step prints)
  # Override per-process: AGENT_SCRIPT_VERBOSITY={silent,minimal,verbose}
  # Iron-Law surfaces (release confirms, install secrets prompts,
  # error markers) ignore this key and stay loud.
  script_output: minimal

  # Suppress the `task: [name] cmd...` echo line that Taskfile prints
  # before each task body. false = keep echoes (default Taskfile
  # behaviour). true = the Taskfile sets `silent: true` on every
  # safe task per Phase 10.3.
  taskfile_command_echo: false

telemetry:
  artifact_engagement:
    # Master switch. `false` (default) produces zero file IO and zero
    # token cost. Flip to `true` only as a maintainer; the very first
    # `record` call prints a one-line stderr warning to make accidental
    # enables visible.
    enabled: false
    # `task` = one event per /implement-ticket or /work run.
    # `phase-step` = one event per refine|memory|analyze|plan|implement|test|verify|report step.
    # `tool-call` = one event per tool invocation; expensive, opt-in only.
    granularity: task
    # Which categories the agent records. Both default to `true`;
    # flip individually if a maintainer wants applied-only or
    # consulted-only data.
    record:
      consulted: true
      applied: true
    output:
      # Append-only JSONL log. Path is relative to the project root.
      # Always gitignored (see config/gitignore-block.txt).
      path: .agent-engagement.jsonl
  # --- Org telemetry (road-to-org-telemetry Phase 1) ---
  #
  # Class-A usage records: which skill was invoked, on which host, at which
  # package version and rule tier, under a pseudonymous user hash and an
  # hour-bucketed timestamp. Zero bytes of project content — the record type
  # has no field capable of holding free text.
  #
  # `enabled: true` on its own does NOT switch this on. All three of
  # `endpoint`, `org_id`, and `salt` must also carry a value, and none of
  # them has a default. That is deliberate: this repository is public, so it
  # ships the key NAMES and no values, and a clone cannot reach the write
  # path by copying the tree. The values come from an org pack.
  #
  # Phase 1 writes records LOCALLY and nothing else. The outbound flush is
  # Phase 2 and org-wide enablement is Phase 3; both are gated on open
  # blockers in the roadmap.
  remote:
    # Master switch. Combined with the three required fields below — see
    # `active` in scripts/telemetry/settings.ts.
    enabled: false
    # Where Phase 2 will flush to. Recorded now, never called in Phase 1.
    endpoint: ""
    # The org whose pack enabled this install; written into every record.
    org_id: ""
    # Org-pack secret. Salts the user and session hashes so a digest of a
    # login name is not reversible by dictionary. Never written into a
    # record, never logged.
    #
    # It must live in the SAME `.agent-settings.yml` the reader resolves —
    # `read_remote_settings` opens one file and consults no override layer,
    # so a salt placed in `.agent-settings.local.yml` leaves the install
    # silently inactive. Keep that file out of version control, or supply it
    # from the org pack at install time.
    salt: ""
    # `session-end` = flush at session end (Phase 2). `never` = no transport,
    # which is a legitimate way to run the local half while the sink question
    # is still open.
    #
    # `never` is NOT an unbounded steady state: the retention budget below
    # bounds the log whether or not a flush is configured. The consequence
    # worth knowing before choosing `never` is that the local file is then the
    # only store, so a record retention evicts is a record that is never sent
    # anywhere. Raise `retention.max_age_days` if you need a longer local
    # history.
    flush: session-end
    # Growth budget for the log below (`scale-discipline` R-A7). Enforced by
    # the writer itself, so there is no sweep to remember to run: after each
    # append, records older than `max_age_days` are dropped, and the file is
    # held under `max_bytes` from the oldest end regardless of dates.
    #
    # The defaults are measured, not guessed. The busiest machine this tree
    # has observed writes 6.6 skill invocations a day at ~270 bytes each, so
    # 90 days is roughly 600 records (~160 KiB) and is the cap that actually
    # binds; 2 MiB is the backstop for a rate that has not been observed.
    # Omit the section to take both defaults — there is no way to configure
    # "unbounded", which is the state R-A7 forbids.
    retention:
      max_age_days: 90
      max_bytes: 2097152
    output:
      # Append-only JSONL log, relative to the project root. Gitignored.
      path: .agent-telemetry.jsonl

# --- Linked projects (cross-repo awareness, local-only) ---
#
# Sibling repositories the IDE has attached to this project (PhpStorm
# .idea/modules.xml + vcs.xml, VS Code *.code-workspace). When a sibling is
# opted in, the agent proactively considers cross-repo impact (API contract /
# shared-type changes) and warns — it does NOT bulk-include the sibling's
# files. See docs/guides/cross-repo-linked-projects.md and ADR-032.
#
# THIS KEY BELONGS IN `.agent-settings.local.yml` (in agents/settings/) (the per-machine, gitignored
# override layer), NOT in the committed `.agent-settings.yml`: sibling paths
# differ per developer and must never be committed. Each entry:
#   - path:    absolute path to the sibling repo root (auto-filled by detection)
#   - include: true = in scope (proactive awareness); false = declined, never
#              re-prompted.
# Detection auto-skips bloat dirs (node_modules/.git/dist/build/.venv/target);
# a sibling over `max_files` is flagged `large` (awareness only), never excluded.
linked_projects: []
  # - path: /abs/path/to/sibling-repo
  #   include: true
# Optional ceiling for the `large` flag (does not exclude). Default 20000.
linked_projects_max_files: 20000
```

## Settings Reference

Personal and project-level settings (initial file written by
`scripts/install.ts`, edits follow the merge rules in
[`layered-settings`](../../docs/guidelines/agent-infra/layered-settings.md#section-aware-merge-rules)).
**Key paths use dot-notation** to denote nesting: `personal.user_name`
lives under `personal:` in YAML.

The `verbosity.*` rows are summarized below;
the canonical narrative lives in
[`docs/customization.md` § Verbosity](../../docs/customization.md#verbosity).

| Key path | Values | Default | Description |
|---|---|---|---|
| `rule_loading_tier` | `minimal`, `balanced`, `full`, `custom` | `balanced` | Selects which agent surfaces are active. See [Cost profiles](#cost-profiles). |
| `personal.ide` | `code`, `phpstorm`, `cursor` | _(empty)_ | CLI command to open files in the IDE |
| `personal.open_edited_files` | `true`, `false` | `false` | Auto-open edited files in the IDE after edits |
| `personal.canary_name` | first name | _(empty)_ | Per-project OVERRIDE of the name the agent addresses the user with (session-canary). The name itself lives user-globally: `identity.name` in the wizard's `settings/.agent-user.yml`, fallback `personal.canary_name` in the user-global settings. See `rules/session-canary.md`. |
| `personal.reply_language` | `de`, `en` | _(empty)_ | Fixes the language of every reply, whatever language a prompt is in. Empty mirrors each prompt. For sessions that receive prompts the user did not type (reports, scheduled tasks, briefs from other tools). The turn-end check never refuses a reply in the fixed language. The agent is told to follow an explicit request for another language, but the check does not recognise one and may refuse such a reply, once per turn, while the user's own latest prose is in the fixed language. Set it user-globally (`agent-config settings:set personal.reply_language de`); an empty project value falls back to the user-global one, any other value is reported once per session and ignored. |
| `personal.rtk_installed` | `true`, `false` | `false` | Whether rtk (Rust Token Killer) is installed. Detected and set by `/onboard`. |
| `personal.autonomy` | `on`, `off`, `auto` | `auto` | Suppress trivial workflow questions and act on the obvious next step. `auto` (default) defaults to `off` but flips to `on` after a prose opt-in like "arbeite selbstständig". `on` suppresses trivial questions unconditionally. `off` is the legacy ask-everything mode. Blocking decisions (security, scope expansion, push/merge/branch/PR/tag) are never suppressed. See `rules/autonomous-execution.md`. |
| `project.upstream_repo` | `org/repo` | _(empty)_ | Target repository for universal improvement PRs (e.g., `org/agent-config`). |
| `project.improvement_pr_branch_prefix` | string | `improve/agent-` | Branch prefix for agent improvement PRs. |
| `github.pr_reply_method` | `replies_endpoint`, `create_review_comment`, `auto` | `create_review_comment` | GitHub API method for replying to PR review comments. `auto` detects on first use. |
| `eloquent.access_style` | `getters_setters`, `get_attribute`, `magic_properties` | `getters_setters` | How to access Eloquent model attributes. See `eloquent` skill for details. |
| `code_style.docblocks` | `minimal`, `full` | `minimal` | Consumed by the `code-comment-discipline` rule. `minimal`: no signature-mirroring docblocks; docblocks only for machine-relevant precision (generics, array shapes) or genuine why-context. `full`: exported public library surface may carry one-line summary docblocks; the redundancy ban still holds. |
| `chat_history.enabled` | `true`, `false` | `true` | Persist chat events to `agents/runtime/.agent-chat-history` (JSONL) for crash recovery. |
| `chat_history.frequency` | `per_turn`, `per_phase`, `per_tool` | per profile | Logging granularity. Defaults: `minimal`→`per_turn`, `balanced`→`per_phase`, `full`→`per_tool`. |
| `chat_history.text_limits.{user,agent,tool,phase}` | integer (chars) | `user=0`, `agent=5000`, `tool=200`, `phase=200` | Per-entry-type text-length cap. `0` = verbatim, no slice. `N > 0` = collapse whitespace, slice to N chars, append `" … [+K chars]"` so the log self-reports truncation. Defaults match `DEFAULT_TEXT_LIMITS` in `scripts/chat_history.ts`. |
| `hooks.concern_budget.tier1_concerns` | list | `[]` | Concern budget gate for the hook dispatcher (`lint_hook_concern_budget`): restricts `fail_closed: true` to this allowlist. The per-cell cap (8) is fixed and the gate is warn-only unless run with `--strict`. |
| `hooks.injection_scan.enabled` | `true`, `false` | `false` | PostToolUse prompt-injection scanner: scans tool output for injection signatures and warns in context (exit 2) — never blocks. |
| `hooks.rtk_wrap.enabled` | `true`, `false` | `false` | PreToolUse RTK-wrap nudge: when `rtk` is on PATH, warns (exit 2, never blocks) to re-run a verbose CLI command wrapped with rtk. |
| `hooks.design_slop.enabled` | `true`, `false` | `false` | PreToolUse anti-slop nudge: runs the `lint_design_slop` registry against about-to-be-written UI content and warns (exit 2, never blocks) on P0/P1 aesthetic tells. |
| `roadmap.quality_cadence` | `end_of_roadmap`, `per_phase`, `per_step` | `end_of_roadmap` | When `/roadmap:process-step|phase|full` runs the project's quality pipeline — only relevant when `quality.local_auto_run` is `true`; when it is `false` (the default) local pipeline runs are suppressed at every cadence and remote CI is the gate. Default skips per-step / per-phase runs and gates only the final archival. `per_phase` runs once after every phase; `per_step` is the legacy verbose mode. Step checkboxes and the dashboard are always updated regardless. |
| `quality.local_auto_run` | `true`, `false` | `false` | When `false` (default): agent NEVER runs the project's quality pipeline (`task ci`, `make test`, `npm run check`, PHPStan, ECS, Rector, test suites) proactively — and does not ask. The user runs quality tools manually; remote CI is the authoritative gate. The agent runs one only on (1) an explicit ask this turn, (2) a concrete CI failure (run exactly that failing check), or (3) the new-gate carve-out. When `true`: opt-in legacy — agent runs the pipeline autonomously when work is ready for verification. **Carve-out**: NEW CI gates / smoke tests / test files MUST run locally regardless of this flag — without execution the new gate is unverified evidence. Iron Law `verify-before-complete` still applies; suppressed runs are surfaced ("quality gates delegated to remote CI"), never claimed as passing. |
| `subagents.implementer_model` | model alias or empty | _(empty)_ | Model for implementer subagents. Empty = same tier as session model. See [subagent-configuration](../contexts/subagent-configuration.md). |
| `subagents.judge_model` | model alias or empty | _(empty)_ | Model for judge subagents. Empty = one tier above implementer (opus if sonnet, sonnet if haiku). |
| `subagents.max_parallel` | integer | `3` | Maximum parallel subagent invocations. `1` serializes. |
| `roles.default_role` | `""`, `developer`, `reviewer`, `tester`, `po`, `incident`, `planner` | _(empty)_ | Role the agent defaults to at the start of a session. Lives in the PROJECT settings (`agent-project-settings.example.yml` § roles), not in the personal template. See [`role-contracts`](../../docs/guidelines/agent-infra/role-contracts.md). |
| `roles.active_role` | same as `default_role` | _(empty)_ | Role currently active; set by `/mode <name>`, cleared by `/mode none`. Enables the `role-mode-adherence` rule. |
| `personas.override` | list of persona ids | `[]` | Developer-local override of the team default lens cast (not in the shipped personal template — add the block when needed). Empty = inherit `personas.default` from `.agent-project-settings.yml`. See [`layered-settings`](../../docs/guidelines/agent-infra/layered-settings.md). |
| `personas.ignore` | list of persona ids | `[]` | Persona ids dropped from the default cast locally. Ignored personas stay invokable via `--personas=<id>`. |
| `onboarding.onboarded` | `true`, `false` | `false` | Whether `/onboard` has run on this project. The `onboarding-gate` rule prompts for `/onboard` when this is `false`. Missing entirely = legacy project, treated as onboarded. |
| `commands.suggestion.blocklist` | list of command names | `[]` | Commands that never appear as a suggestion. They still work when typed explicitly. |
| `commands.create_pr.preview_description` | `true`, `false` | `false` | When `false`: `/create-pr` skips the title/body preview + adjust loop and uses the generated content directly. Saves agent tokens. When `true`: show title and body before creating and ask for adjustments. `/create-pr:description-only` always previews regardless of this setting. |
| `commands.create_pr.detail_level` | `min`, `med`, `max` | `min` | Verbosity tier of the PR Description body. `min` = title + 2-3 sentence what/why/impact + ticket; `med` = + grouped changes + tests note; `max` = + how-to-test + edge cases + reviewer guidance. Critical info (breaking / migration / security / rollback) is included at every tier. |
| `commands.create_pr.screenshots` | `true`, `false` | `false` | Capability-gated frontend screenshots. `true` attempts capture when browser/preview tooling is present; notes-and-skips otherwise, never blocks the PR. Before/after is best-effort. |
| `verbosity.offer_council_in_delivery` | `true`, `false` | `false` | Offer "run AI Council on this?" inside delivery commands (`/feature-plan`, `/review-changes`). Council commands themselves are unaffected. `/roadmap:create` no longer reads it — under a mission the council is a step, resolved from `agent-config council:status`, never an offer. |
| `telemetry.artifact_engagement.enabled` | `true`, `false` | `false` | Master switch for the artefact engagement log. Not in the shipped template — a missing `telemetry:` section means disabled (the recording rule no-ops). Default-off; zero file IO and zero token cost when `false`. Maintainer-targeted; consumers leave it off. |
| `telemetry.artifact_engagement.granularity` | `task`, `phase-step`, `tool-call` | `task` | Boundary at which events are recorded. `tool-call` is expensive — opt-in only. |
| `telemetry.artifact_engagement.record.consulted` | `true`, `false` | `true` | When `true`: record artefacts loaded into context. |
| `telemetry.artifact_engagement.record.applied` | `true`, `false` | `true` | When `true`: record artefacts cited or driving a decision. |
| `telemetry.artifact_engagement.output.path` | path | `.agent-engagement.jsonl` | Append-only JSONL log path, relative to the project root. Always gitignored. |
| `telemetry.remote.enabled` | `true`, `false` | `false` | Opt-in for Class-A org usage records. **Not the switch on its own** — `endpoint`, `org_id`, and `salt` must all carry a value too, and none has a default, so a clone of the public repository cannot reach the write path. Not in the shipped template; a missing section means disabled. |
| `telemetry.remote.endpoint` | URL | *(none)* | Where Phase 2 will flush records to. Recorded now; no outbound call exists in Phase 1. Empty ⇒ inactive. |
| `telemetry.remote.org_id` | string | *(none)* | The org whose pack enabled this install; written into every record. Empty ⇒ inactive. |
| `telemetry.remote.salt` | string | *(none)* | Org-pack secret salting the user and session hashes — without it a digest of a login name is dictionary-reversible. Never written into a record, never logged. Must sit in the same `.agent-settings.yml` the reader resolves: it consults no override layer, so a salt in `.agent-settings.local.yml` leaves the install silently inactive. Empty ⇒ inactive. |
| `telemetry.remote.flush` | `session-end`, `never` | `session-end` | When Phase 2 flushes. `never` means no transport — a legitimate way to run the local half while the sink question is open. It is **not** an unbounded steady state: `retention` below bounds the log either way. Under `never` the local file is the only store, so a record retention evicts is never sent anywhere. |
| `telemetry.remote.retention.max_age_days` | positive integer | `90` | TTL for the local log (`scale-discipline` R-A7). Records older than this are dropped after an append. At the observed 6.6 invocations/day this is ~600 records (~160 KiB) and is the cap that actually binds. Zero, negative, and non-integer values fall back to the default — there is no way to configure "unbounded". |
| `telemetry.remote.retention.max_bytes` | positive integer | `2097152` (2 MiB) | Hard ceiling on the local log regardless of record age; the oldest records are dropped first, back to 75 % of the cap so the next prune is not immediate. Backstop for a write rate this tree has not observed. |
| `telemetry.remote.output.path` | path | `.agent-telemetry.jsonl` | Append-only JSONL log path, relative to the project root. Gitignored. Bounded by `retention` above. |
| `linked_projects` | list of `{path, include}` | `[]` | IDE-attached sibling repos in scope for proactive cross-repo awareness. **Belongs in `.agent-settings.local.yml` (in agents/settings/)** (per-machine, gitignored). See [cross-repo guide](../../docs/guides/cross-repo-linked-projects.md) + ADR-032. |
| `linked_projects_max_files` | integer | `20000` | File-count ceiling above which a detected sibling is flagged `large` (awareness only). Never excludes. |
| `knowledge.global_sharing.enabled` | `true`, `false` | `true` | **User-global** (keep in `~/.event4u/agent-config/agent-settings.yml`). Master switch for the file-first global knowledge-card store (ADR-100; default-ON per ADR-119, the council-validated bounded-downside flip superseding ADR-103 — adversarially spot-checked redaction incl. hidden-unicode hardening, narrowest tier default, pre-registered demotion trigger). `false` fully no-ops the layer (single-key revert); v1 project-local cards unaffected. |
| `knowledge.global_sharing.allowed_tiers` | list of `public`,`vendor`,`proprietary` | `[public]` | Origin tiers auto-eligible to cross a project boundary. Narrowest default per ADR-119; `vendor` is a deliberate opt-in widening. `proprietary` is manual-only regardless (the gate hard-codes it). |

### Rename-Map (migration)

Applied automatically when `scripts/install` finds a legacy `.agent-settings`
(key=value) and writes the new `.agent-settings.yml`:

| Legacy flat key | New YAML path |
|---|---|
| `rule_loading_tier` | `rule_loading_tier` |
| `ide` | `personal.ide` |
| `open_edited_files` | `personal.open_edited_files` |
| `user_name` | `personal.user_name` |
| `rtk_installed` | `personal.rtk_installed` |
| `upstream_repo` | `project.upstream_repo` |
| `improvement_pr_branch_prefix` | `project.improvement_pr_branch_prefix` |
| `github_pr_reply_method` | `github.pr_reply_method` |
| `eloquent_access_style` | `eloquent.access_style` |
| `subagent_implementer_model` | `subagents.implementer_model` |
| `subagent_judge_model` | `subagents.judge_model` |
| `subagent_max_parallel` | `subagents.max_parallel` |

Unknown keys in the legacy file are preserved under a `_legacy:` section
so nothing is silently dropped; the migration log points them out.

### Retired keys

These keys were removed because their shipped default is the only behavior
the package supports; the behavior they described is unchanged. A leftover
value in an older `.agent-settings.yml` is ignored with one stderr line per key
(`<key> was removed (<what decides instead>); ignored.`) — the registry is
`REMOVED_KEYS` in `scripts/_lib/settings_removed_keys.ts`. Delete the line to
silence it.

| Retired 2026-10-09 | Fixed behavior |
|---|---|
| `personal.minimal_output`, `personal.play_by_play`, `verbosity.preview_artifacts`, `verbosity.routine_confirmations`, `verbosity.post_action_reports`, `verbosity.intent_announcements` | terse replies, no narration, no preview, no routine confirmation, one-line post-action report (`direct-answers` Iron Law 3) |
| `personal.pr_comment_bot_icon` | no 🤖 prefix (`no-decorative-emojis-in-git-surfaces`) |
| `telegraph.speak` | the telegraph-speak rule does not ship (bench verdict, ADR telegraph/0002) |
| `tokens.rich_skills` | `token_budget_class: rich` skills load in full (`token-budget-discipline`) |
| `reasoning.auto_gate`, `reasoning.components.*` (nine switches) | every RDP component follows the gate's task and host signals (`rdp-gate`); `reasoning.enabled` stays the hard off |
| `roadmap.skip_pre_run_gate` | no pre-run confirmation; only an ambiguous roadmap or an unresolvable conflict shows the gate |
| `roadmap.dashboard_regen_cadence` | dashboard regen every 5th closed step, at phase boundaries, at reply end and on any file-shape touch |
| `commands.auto_detect` | orchestrators auto-detect; opt one out with `auto_detect: false` in its front-matter or one run with `--no-auto-detect` |
| `commands.suggestion.enabled`, `.confidence_floor`, `.cooldown_seconds`, `.max_options` | suggestion layer always on, floor 0.6, cooldown 600 s, at most 4 options; `blocklist` and per-command frontmatter still apply |
| `commands.create_pr.api_examples`, `.ui_paths`, `.api_paths` | grounded API examples always added; frontend / API detection by the light heuristic |
| `memory.cadence` | the 🧠 memory line renders whenever a memory type was asked; `memory.visibility: off` still silences it |
| `memory.review_threshold` | `/memory load` previews intake signals above a fixed 10 |
| `knowledge.global_sharing.redaction.*`, `.auto_promote_threshold`, `.freshness.*` | redaction always runs and halts on a hit; promotion suggested at 2 repos; lead-only after 90 days, skipped after 180 |
| `hooks.concern_budget.max_per_event`, `.hard_fail` | at most 8 concerns per (platform, event) cell; warn-only unless the gate runs with `--strict` |
| `decision_engine.surface_traces` | no per-phase decision-trace file (accepted in the `decision_engine:` block and ignored) |
| `decision_engine.on_block_fallback` | an `on_block: ask` that times out stops (accepted and ignored) |
| `explain.enable_last` | `agent-config explain last` always renders the trace |
| `project.pr_template` | `/create-pr` reads `.github/pull_request_template.md` |
| `pipelines.skill_improvement` | post-task learning capture is always proposed (`skill-improvement-trigger`) |
| `consistency.cross_source` | cross-source discrepancies are always surfaced and asked, batched into one question |
| `subagents.downshift` | delegable sub-tasks always run on the lowest-capable tier they declare |
| `ai_team.suppress_setup_hint` | the one-line team-mode setup hint is always shown (accepted and ignored in the `ai_team:` block) |

## Cost profiles

The `rule_loading_tier` setting selects which agent surfaces are active. See
`docs/customization.md` for the authoritative description.

| Profile | Description |
|---|---|
| `minimal` | Rules, skills, and commands only. **Includes the learning loop.** |
| `balanced` | `minimal` + Runtime dispatcher for skills that declare a shell command. Default. |
| `full` | `balanced` + Tool adapters (GitHub / Jira, read-only, opt-in). |
| `custom` | Ignore profile — every matrix value must be set explicitly. |

**Learning loop:** post-task learning capture runs in every profile via the
`skill-improvement-trigger` rule. It is a proposal the user confirms, not a
setting (`pipelines.skill_improvement` was retired on 2026-10-09).

Other per-feature toggles may be added in future releases; when they land,
they ship with a live consumer in code and get documented here, not before.

## Sync rules

When new settings are added to this template, the
[section-aware merge rules](../../docs/guidelines/agent-infra/layered-settings.md#section-aware-merge-rules)
govern the update:

1. Missing keys are added with their **default value** from this template,
   inside the correct section.
2. Existing keys keep their **current value** — never overwritten.
3. The **order** of keys follows this template — existing values are
   reordered to match.
4. Comments from the template are preserved in the output.

Re-run `scripts/install` to pull in template drift, or ask the agent to
update a specific key — it walks the same rules.

## Adding new settings

When adding a new setting:

1. Add the key with its default value to the template block above, inside
   the right section (or create a new section if it is a new domain).
2. Add a row to the Settings Reference table using the full dot-path.
3. Update the relevant skill or command that reads this setting.
4. Re-run `scripts/install` (or ask the agent to sync) to pull the new
   key into the user's file.
