/**
 * Zod schema for `.agent-settings.yml`.
 *
 * Source of truth: `src/config/agent-settings.template.yml`. Every leaf has a
 * matching template key; the schema↔template parity test
 * (`tests/server/schemas/parity.test.ts`) walks both trees and asserts the
 * Zod schema covers every template path. New template keys without schema
 * additions fail CI.
 *
 * Render strategy: depth ≤ 2. The form renderer (`SchemaForm`, Phase 2)
 * recurses one level into nested objects; deeper trees fail render-time.
 */

import * as z from 'zod';

const ruleLoadingTier = z.enum(['minimal', 'balanced', 'full', 'custom']);
const disciplineProfile = z.enum(['auto', 'off', 'essential', 'full']);
const enforcementMode = z.enum(['advisory', 'hard-stop']);
const autonomyMode = z.enum(['on', 'off', 'auto']);
const replyLanguage = z.enum(['', 'de', 'en']);
const userType = z.enum(['', 'consultant', 'creator', 'developer', 'finance', 'founder', 'gtm', 'ops']);
const profileId = z.enum(['developer', 'content_creator', 'founder', 'agency', 'finance', 'ops']);
const accessStyle = z.enum(['getters_setters', 'get_attribute', 'magic_properties']);
const chatFreq = z.enum(['per_turn', 'per_phase', 'per_tool']);
const qualityCadence = z.enum(['end_of_roadmap', 'per_phase', 'per_step']);
const fidelityMode = z.enum(['strict', 'structural', 'hard-floor']);
const replyMethod = z.enum(['replies_endpoint', 'create_review_comment', 'auto']);
const confidenceBand = z.enum(['off', 'low', 'medium', 'high']);
const onBlock = z.enum(['stop', 'ask', 'warn']);
const modelAutoSwitch = z.enum(['auto', 'suggest', 'off']);
const projectAudience = z.enum(['self', 'internal', 'client', 'public']);
const deliveryMerge = z.enum(['off', 'on-green']);
const prTopology = z.enum(['single', 'stacked']);
const gitCommitFormat = z.enum(['ticket-scope', 'ticket-conventional']);
const gitUpdateStrategy = z.enum(['merge', 'rebase']);

export const settingsSchema = z.object({
    agent_config_version: z.string().default('').describe(
        'Pin the package to an exact semver (e.g. "1.4.2") so all teammates load the same skill / rule set. Leave empty to track whatever is installed locally — useful for the maintainers of this package, risky for production projects.',
    ),
    profile: z.object({
        id: profileId.default('developer').describe(
            'Which experience you run — the audience identity that selects your default skill / command surface, README entry-path, and persona pre-selection (ADR-010, docs/contracts/profile-system.md). Six seed profiles: developer · content_creator · founder · agency · finance · ops. This is the first wizard question. In 6.0.0-A it records the choice only; pack-scoped surfacing (projection-time filtering, ADR-040) activates in 6.0.0-B behind a staged, opt-in rollout. Switch later with `agent-config use --profile=<id>`.',
        ),
    }).prefault({ id: 'developer' }),
    projection: z.object({
        rule_exclude: z.array(z.string()).default([]).describe(
            'Rule ids (with or without .md) the install leaves out. Kernel rules (type: always) are always installed and an id that names no shipped rule is reported and ignored. The active profile\'s profile.rule_exclude applies too. Re-run the install after a change.',
        ),
    }).prefault({ rule_exclude: [] }),
    rule_loading_tier: ruleLoadingTier.default('balanced').describe(
        'Master switch for which rule tiers load and how cautiously the agent spends tokens. minimal = only the 9 kernel rules (cheapest, fewest guardrails). balanced = the essential tier, kernel + downstream-changes (recommended default; the kernel + tier-1 size cut was retired after a measured null). full = kernel + tier-1 + tier-2 (most guardrails, highest token cost). custom = roll your own in agents/overrides/. LEGACY: superseded by discipline_profile — when that key is set it wins (mapping: minimal→off, balanced→essential, full→full).',
    ),
    discipline_profile: disciplineProfile.optional().describe(
        'The ONE runtime knob for the discipline-rule tier (successor of rule_loading_tier; council 2026-07-07). off = kernel only (~1x tokens). essential = kernel + the measured lift-carrying rules (~3.3x, keeps the weak-host discipline lift). full = everything (~11.7x, EXPERIMENTAL — residual lift over essential not established). auto = resolve per session against the evidence-gated NULL-lift disable-list in src/config/host-capabilities.yml (measured-null host → off, otherwise → essential). Optional and opt-in until the P1/P2 evidence gates pass (agents/roadmaps/road-to-discipline-profile-tiering.md); absent = legacy rule_loading_tier applies.',
    ),
    cost: z.object({
        budgets: z.object({
            daily: z.number().min(0).default(0).describe(
                'Daily USD ceiling across all model calls. The agent warns at 50% / 75% / 90% and either stops or warns at 100% depending on cost.enforcement. Set 0 to disable the daily budget entirely.',
            ),
            weekly: z.number().min(0).default(0).describe(
                'Rolling 7-day USD ceiling. Same alert ladder as cost.budgets.daily but useful when work bursts unevenly across the week. Set 0 to disable.',
            ),
            monthly: z.number().min(0).default(0).describe(
                'Calendar-month USD ceiling. Pairs with cost.enforcement = hard-stop for a hard cap on agent spend before the next billing cycle. Set 0 to disable.',
            ),
            per_tier: z.object({
                cheap: z.number().min(0).nullable().default(null).describe(
                    'USD ceiling for the cheap model tier. Budget-aware delegation was ARCHIVED 2026-08-16 (docs/contracts/budget-routing.md), so no code routes on this today; the cap is still summed and reported by `budget.mjs tier`. null = no separate tier cap; global ceilings still apply.',
                ),
                medium: z.number().min(0).nullable().default(null).describe(
                    'USD ceiling for the medium model tier. null = no separate tier cap.',
                ),
                strong: z.number().min(0).nullable().default(null).describe(
                    'USD ceiling for the strong model tier. null = no separate tier cap. The never-block-to-save-money relation this used to describe went with the archived budget-routing layer (docs/contracts/budget-routing.md); nothing routes between tiers today.',
                ),
            }).prefault({ cheap: null, medium: null, strong: null }),
        }),
        enforcement: enforcementMode.default('advisory').describe(
            'What happens when a budget hits 100%. advisory = show a banner, keep working (default — never blocks an active task). hard-stop = refuse further model calls until the budget resets or you raise the ceiling.',
        ),
    }),
    model: z.object({
        auto_switch: modelAutoSwitch.default('suggest').describe(
            'Per-skill model auto-switch (ADR-035). Skills declare a vendor-neutral model_tier (lite/medium/high); the generator maps it to a native Claude model (high→opus, medium→sonnet, lite→haiku). suggest (default) = never emit a native Claude model: key; the model-recommendation rule names the tier as a one-question suggestion on every surface — your explicit /model choice is never silently overridden. auto = render a native Claude model: into lite/medium/high-tier skills so Claude Code switches automatically for that turn (reverts next prompt), and suggest on surfaces without a native override. off = inert, no native key and no suggestion.',
        ),
    }).prefault({ auto_switch: 'suggest' }),
    personal: z.object({
        ide: z.string().default('').describe(
            'CLI binary your IDE registers (code, code-insiders, phpstorm, cursor, windsurf, idea, subl, …). Used by the file-editor skill to open edited files. Leave empty to disable IDE integration.',
        ),
        open_edited_files: z.boolean().default(false).describe(
            'After the agent edits a file, run `<ide> <path>` to surface it in your editor immediately. Off by default to avoid window-stealing during long agent runs.',
        ),
        rtk_installed: z.boolean().default(false).describe(
            'Does this machine have rtk (Rust Token Killer, a third-party Apache-2.0 tool: https://github.com/rtk-ai/rtk) on PATH — verified as the real Token Killer, not the unrelated Rust Type Kit that shares the binary name? When true the agent wraps verbose CLI output (git, tests, linters, docker, npm, composer) with rtk (upstream reports 60-90% token savings — their estimate). Leave false if rtk is missing — the agent falls back to tail / grep. The wizard overwrites this from a live two-stage probe (PATH presence + `rtk gain` identity check).',
        ),
        canary_name: z.string().default('').describe(
            'Session canary — the name the agent addresses you with at the start of every new task (e.g. "Alex"). When the greeting silently disappears, the context window is degrading: start a fresh conversation. Also keeps the reply-close markers (end-summary, PR URL as literal last line) alive. Empty = fall back to the user-global canary_name, then to identity.name from the setup wizard; no name anywhere = off. See rules/session-canary.md.',
        ),
        reply_language: replyLanguage.default('').describe(
            'Fixed reply language. Empty (default) = the agent mirrors the language of each prompt. de / en = every reply is in that language, whatever language a prompt is in — for sessions that receive prompts you did not type (reports, scheduled tasks, briefs from other tools). The turn-end check never refuses a reply in the fixed language. The agent is told to follow an explicit request for another language, but the check does not recognise one and may refuse such a reply, once per turn, while your own latest prose is in the fixed language. Set it once in the user-global settings; an empty project value falls back to it.',
        ),
        pr_progress_comments: z.boolean().default(false).describe(
            'Permit the agent to post unsolicited progress / status comments on an open PR (e.g. "CI fix iteration #2", "still blocked on workflow scope"). Default off — most teammates find them noisy. User-invoked flows (/fix:pr-comments, /pr:create, /code-review, explicit "post a comment that …") are NOT gated by this setting. See rules/no-pr-progress-comments.md.',
        ),
        autonomy: autonomyMode.default('auto').describe(
            'How aggressively the agent suppresses trivial workflow questions ("commit now?", "open PR?"). on = silently pick the sensible default. off = always ask. auto (default) = decide per project, on for solo / off when collaborators are involved. The Hard Floor (prod, deploys, bulk deletes) ignores this setting and always asks.',
        ),
        user_type: userType.default('').describe(
            'Optional persona axis used by the skill-suggester to surface the relevant subset (consultant / creator / developer / finance / founder / gtm / ops). Empty = no filter, all skills available. You can change this any time without re-running setup.',
        ),
    }),
    project: z.object({
        upstream_repo: z.string().default('').describe(
            'GitHub slug (owner/repo) the upstream-contribute skill targets when you ask the agent to push a learning back to the shared agent-config package. Empty = improvement PRs are disabled.',
        ),
        improvement_pr_branch_prefix: z.string().default('improve/agent-').describe(
            'Branch-name prefix for improvement PRs the agent opens against project.upstream_repo (e.g. "improve/agent-add-react-skill"). Pick a prefix your repo conventions allow.',
        ),
        audience: projectAudience.default('public').describe(
            'Who this project is built for — read by the demand gate (§ 8-pre of docs/guidelines/agent-infra/agent-interaction-and-decision-quality.md), whose L0-L4 ladder measures MARKET demand and is meaningless where no market is intended. self = a tool its maintainer builds for themselves; the gate is inert and work is classified L-self (build) instead of being deferred for lack of a user population nobody wants. internal = a team tool; only "what breaks without it?" survives. client = built for a named client, who is the requester rather than a market segment. public (default) = a product with an intended market; full three-question gate, behaviour unchanged from before this key existed.',
        ),
    }),
    git: z.object({
        commit_format: gitCommitFormat.default('ticket-scope').describe(
            'Where a ticket id goes in a commit subject. ticket-scope (default) = the ticket is the Conventional-Commits scope, `feat(DEV-1234): add export filter` — the behaviour every install had before this key existed. ticket-conventional = the ticket leads the subject and the scope names the system area, `DEV-1234 feat(exporter): add export filter`; a ticket is then never a scope. Without a ticket both shapes are plain Conventional Commits. A commit-linting config in the repository (commitlint, a commit-msg hook) outranks this key.',
        ),
        branch_pattern: z.string().default('{type}/{slug}').describe(
            'Shape of a branch name the agent creates. Placeholders: {type} (feat, fix, …), {ticket} (e.g. DEV-1234), {slug} (short kebab-case description). Default {type}/{slug}. {slug} is required, and characters outside the placeholders are limited to A-Z a-z 0-9 . _ / - so a rendered name is safe in a command; agent-config git:convention show reports anything else as invalid. A team that names branches after the ticket sets {ticket}-{slug}. A placeholder with no value is dropped together with the separator that follows it, or the one before it when it is last, so no name starts or ends with a separator ({type}/{ticket}-{slug} without a ticket gives feat/slug). Reading a ticket back out of an existing branch never depends on this pattern.',
        ),
        update_strategy: gitUpdateStrategy.default('merge').describe(
            'How a feature branch is brought up to date with its base. merge (default) = merge the base into the branch, as before this key existed. rebase = rebase the branch onto origin/<base> and publish with --force-with-lease, never a merge of the base into the branch. Rebase rewrites history, so the agent still asks for it unless the git-history-discipline rule already authorises the rewrite (the user asked this turn, an unrevoked standing instruction, or a pull --rebase the user started); this key decides which operation is proposed, never whether one is authorised.',
        ),
    }).prefault({}),
    github: z.object({
        pr_reply_method: replyMethod.default('create_review_comment').describe(
            'How the agent replies to PR review comments. create_review_comment = post a new review comment (works on every GitHub plan). replies_endpoint = thread the reply under the original comment (needs the newer REST endpoint). auto = detect at runtime, prefer threaded replies when available.',
        ),
    }),
    delivery: z.object({
        merge: deliveryMerge.default('off').describe(
            'Whether a run may merge the pull request it produced. off (default) = the run ends at mergeable-green-and-open and says so. on-green = merge is permitted, and only when an object-bound grant covering {op: prod_merge, target: <base>} exists and the final head is required-check-green, target-current and tamper-checked. This key is a precondition, never the authorisation by itself; forge auto-merge is the mechanism, so branch protection stays the gate.',
        ),
        wait_for_ci: z.boolean().default(true).describe(
            'Whether the run stays alive until the required checks settle. true (default) = the run drives CI and reports the settled verdict. false = the run ends once the branch is pushed and the PR is open, leaving the checks to be read later. Independent of merge: a run may wait for CI without being allowed to merge.',
        ),
        pr_topology: prTopology.default('single').describe(
            'How a mission\'s work is shaped into pull requests. single (default) = one branch, one pull request. stacked = a dependent series. stacked is never chosen by the agent and never asked about at roadmap creation — the owner plans it or it does not happen.',
        ),
    }),
    /**
     * What this package may write into the HOST's own environment.
     *
     * THE GUARANTEE IS THE SHAPE, not a check. Only two keys exist here, and
     * both are request-SIZE caps. Neither traffic variable is expressible —
     * `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` and `DISABLE_AUTOUPDATER` both
     * reach the host's update-disabled resolver (the blanket one as its third
     * rung, measured on Claude Code 2.1.284), so a profile able to write either
     * could disable a consumer's security updates. Owner-decided 2026-09-30:
     * they are not writable through this package at all, and the strongest way
     * to hold that is a schema that cannot say them rather than an exclusion
     * list somebody has to maintain.
     *
     * `null` is the default on both, and it is the off switch: nothing is
     * written. There is no separate enable flag, because a flag plus a value is
     * two ways to say off and one of them would drift.
     */
    host_environment: z.object({
        request_size_caps: z.object({
            bash_max_output_length: z.number().int().positive().max(150_000).nullable().default(null).describe(
                'Character cap on Bash tool output the host places inline into a model request. null (default) = this package writes nothing and the host default of 30000 applies. A number is written into the host env block. Values above 150000 are capped by the host itself, so the schema refuses them here rather than writing a value the host silently changes. Bounds request SIZE, never request COUNT: lowering it suppresses no telemetry, no update check and no download.',
            ),
            max_mcp_output_tokens: z.number().int().positive().nullable().default(null).describe(
                'Token cap on a single MCP tool result the host places into a model request. null (default) = nothing written, host default 25000 applies. Same size-not-count caveat: it does not govern MCP connections, timeouts, or whether a tool runs.',
            ),
        }).prefault({}).describe(
            'Request-size caps this package may write into the host env block. Both null by default. No traffic or auto-updater variable is expressible here, by construction — see the block comment.',
        ),
    }).prefault({}).describe(
        'What this package may write into the host environment. ABSENT resolves to the all-null shape, which is the same thing as off — a settings file predating this section must not fail to parse, and "no section" and "both caps null" both mean write nothing.',
    ),
    augment: z.object({
        rules_use_symlinks: z.boolean().default(false).describe(
            'When true, .augment/rules/*.md are symlinks into dist/agent-src/rules/ — edits flow back to source on save. When false (default), they are copies — safer on Windows and shared volumes, but rule edits in .augment/ are lost on the next `task sync`.',
        ),
    }),
    eloquent: z.object({
        access_style: accessStyle.default('getters_setters').describe(
            'How the agent writes Laravel Eloquent property access. getters_setters = explicit getName() / setName() methods (most refactor-safe). get_attribute = $model->getAttribute("name") (verbose but explicit). magic_properties = $model->name (idiomatic but harder to grep).',
        ),
    }),
    chat_history: z.object({
        enabled: z.boolean().default(true).describe(
            'Persist a structured log of every chat turn to agents/runtime/.agent-chat-history (JSONL). Recording only — no command in this package replays a session from the file; it is a record on disk that a human or a later tool can read. Turn off if you never want chat transcripts on disk.',
        ),
        frequency: chatFreq.default('per_turn').describe(
            'How often the chat-history writer flushes to disk. per_turn = after every user / agent exchange (default, lowest data loss on crash). per_phase = at phase boundaries (cheaper I/O). per_tool = after every tool call (highest fidelity, noisiest log).',
        ),
        text_limits: z.object({
            user: z.number().int().min(0).default(0).describe(
                'Per-message character cap for user inputs in the chat-history log. 0 = log verbatim (default). Raise above 0 only if your prompts contain large pasted artefacts you do not want stored.',
            ),
            agent: z.number().int().min(0).default(5000).describe(
                'Per-message character cap for agent replies in the chat-history log. Truncates with an ellipsis past the cap. Lower to shrink history files, raise for long-reasoning replies.',
            ),
            tool: z.number().int().min(0).default(200).describe(
                'Per-call character cap for tool input / output blobs in the chat-history log. The default 200 keeps history files compact while preserving enough signal to replay a session.',
            ),
            phase: z.number().int().min(0).default(200).describe(
                'Per-marker character cap for phase markers (Phase=Refine, Phase=Plan, …) in the chat-history log. Rarely needs tuning.',
            ),
        }),
    }),
    roadmap: z.object({
        quality_cadence: qualityCadence.default('per_phase').describe(
            'When the agent runs the full quality / test suite during /roadmap:process-* runs. per_phase = after each phase boundary (default since 2026-09-13 — end_of_roadmap lets errors compound across phases, which is expensive in a multi-phase autonomous run nobody is watching). end_of_roadmap = once, after the last step (fastest). per_step = after every single step (slowest, highest confidence).',
        ),
        horizon_weeks: z.number().int().min(0).default(0).describe(
            'Optional planning horizon (weeks) the agent shows in roadmap framing ("next 4 weeks"). Set 0 to omit the horizon — most teams prefer to ship without a hardcoded window.',
        ),
        gate_budget: z.object({
            // `.min(0)` is kept deliberately, at a known cost: the settings-
            // reference generator renders a constrained nullable number as
            // type `unknown` rather than `number,null` (it reads `node.type`,
            // which a constrained nullable emits as an `anyOf` instead).
            // Eight keys already render that way. Dropping the constraint
            // would buy a nicer doc cell by letting a negative USD ceiling
            // into the schema, and a cap that refuses everything is a worse
            // outcome than an uninformative table cell.
            max_cost_per_run_usd: z.number().min(0).nullable().default(null).describe(
                'Per-run USD ceiling for a CLASS-1 roadmap blocker executed via `agent-config gates --execute`. A class-1 entry whose **Budget:** field states a larger figure renders its consent line instead of running. null (default) = no per-run ceiling, per ADR-279: a spend bound applies only where one was set, and the absence of a bound is not a refusal. Bounds the size of an authorised spend; never supplies the authorisation — `--confirm` is still required on every class-1 run, set or unset.',
            ),
            max_cost_per_rolling_7d_usd: z.number().min(0).nullable().default(null).describe(
                'Rolling 7-day USD ceiling for class-1 gate execution, summed from the append-only receipt ledger at agents/runtime/state/gate-budget-ledger.jsonl. A run whose estimate would cross it renders instead of running. null (default) = no rolling ceiling, per ADR-279. A per-run cap alone bounds one mistake, not a week of them, which is why option (a) of b-gate-budget-preauth carries two numbers — but each cap now bounds on its own, so setting one and leaving the other null is supported.',
            ),
        }).prefault({ max_cost_per_run_usd: null, max_cost_per_rolling_7d_usd: null }),
    }),
    planning: z.object({
        closure_pass: z.boolean().default(true).describe(
            'Gate C — plan-closure pass. true (default) = a plan-artifact ask (/roadmap:create, roadmap-writing, /feature:plan, /feature:roadmap, /roadmap:materialize, /implement-ticket, /jira-ticket, /analyze:inbox, /analyze:roadmap-repos) ends in a closure pass (/challenge-me closure): every foreseeable decision is closed at the lowest rung that owns it and written into the roadmap\'s "## Decisions" table, so a long run never meets a question planning could have closed. false = inert, plan asks author directly. An explicit user bypass always wins for that turn and is counted as a bypass rather than as an absent closure.',
        ),
        risk_review: z.boolean().default(true).describe(
            'Gate R1 — plan-risk review. true (default) = every ready (non-draft) plan must carry a schema-valid "## Risk Register" section (ranked risks, mitigation + anchor per row, freshness marker, exact honest-null grammar), enforced by lint_plan_risk_register at pre-push + CI. false = escape hatch, the validator skips.',
        ),
        completion_review: z.boolean().default(true).describe(
            'Gate R2 — completion review at 100% roadmap completion / pre-PR. true (default) = a findings-before-fixes review by a fresh reviewer context must exist for the current diff hash (or an exact honest-null / skip declaration) before fix commits and PR creation, enforced by check_completion_review at pre-push + CI (CI authoritative; a crashed validator warns and allows). false = escape hatch, the validator skips.',
        ),
    })
        // `.prefault({})` is load-bearing, not cosmetic: without it the SECTION is
        // required, so any settings payload that omits `planning` fails with
        // `ZodError: planning Required` — which contradicts this gate family's own
        // contract ("missing key = true" for all three) and reds every server
        // test whose fixture predates the section. With the default, an absent
        // section materialises as the three `true` leaves the contract promises.
        .prefault({}),
    execution: z.object({
        fix_loop_max: z.number().int().min(1).default(10).describe(
            'Consecutive failed fix attempts against one validation target before the escalation ladder reaches its terminal rung. Reaching the bound triggers a strategy change, never a question. Overridable globally, per project and per prompt.',
        ),
        escalation: z.array(z.string()).default(['independent', 'council', 'team', 'owner_owned_check']).describe(
            'The escalation rungs, in order, walked when the fix-loop bound is reached: independent (another session or a provider-diverse reviewer), council, team, then owner_owned_check — which asks whether the residue is owner-owned, not whether to ask the owner now.',
        ),
    }).prefault({}),
    quality: z.object({
        local_auto_run: z.boolean().default(false).describe(
            'Run quality tools (linters, type-checks, formatters) and the local test suite autonomously after edits, IN CHAT. Off by default — in a chat turn a human is present and remote CI is the authoritative gate, so a local full-pipeline run duplicates it at wall-clock cost. The agent only runs a quality tool on an explicit ask, a concrete CI failure, or the new-gate carve-out. A mission is governed by local_auto_run_in_mission instead.',
        ),
        local_auto_run_in_mission: z.boolean().default(true).describe(
            'Run quality tools autonomously inside a mission — an autonomous roadmap run with a claimed contract. On by default: nobody is waiting, the next action belongs to the agent itself, and a red found twenty steps later costs more than the run that would have caught it at step one. Inert outside a mission, and a mission never lowers local_auto_run: true.',
        ),
    }),
    design: z.object({
        fidelity_mode: fidelityMode.default('strict').describe(
            'How strictly the agent must follow a user-provided prototype / mockup / design system (consumed by the design-fidelity rule). strict = build 1:1, every visible deviation needs confirmation; structural = structure locked, silent gaps fillable with a stated assumption; hard-floor = any deviation is never autonomous.',
        ),
        approximation: z
            .object({
                enabled: z.boolean().default(false).describe(
                    'Whether a value INSIDE the configured tolerance may be replaced by the project\'s own token without a per-value confirmation. Ships false. The distance from the artifact\'s value to the nearest project token is computed and REPORTED on every value row regardless of this switch — what it decides is whether the agent may act on it without asking. Turning it on for a whole install is a consumer-facing default flip and is owner-reserved (agents/roadmaps/stubs/road-to-frontend-power-default-flip.md); design.fidelity_mode: hard-floor overrides it to off.',
                ),
                tolerance: z
                    .object({
                        color: z.number().nullable().default(null).describe(
                            'Colour distance below which a value may be reconciled, in OKLab ΔEOK. Ships null, and null means "preserve and report" rather than "reconcile freely". No number is set because none is supported: zero of seven design-to-code benchmarks in the evidence set score token conformance, and a number in a config file — even flagged unmeasured — shapes behavior and acquires the authority of a default. Not an RGB channel delta: RGB distance is not perceptually uniform.',
                        ),
                        length: z.number().nullable().default(null).describe(
                            'Length distance below which a value may be reconciled, in absolute CSS pixels. Ships null, same reasoning as color. GitHub Primer\'s ±1px spacing widening is recorded as an externally observed candidate in src/scripts/_lib/design_tolerance.ts and is deliberately not the shipped value; max(1px, 2%) was rejected for growing more permissive at large dimensions with no evidence that this is wanted.',
                        ),
                    })
                    .prefault({ color: null, length: null }),
            })
            .prefault({ enabled: false, tolerance: { color: null, length: null } }),
    }).prefault({
        fidelity_mode: 'strict',
        approximation: { enabled: false, tolerance: { color: null, length: null } },
    }),
    code_graph: z.object({
        consumer_index_paths: z.array(z.string()).default([]).describe(
            "Extra project-relative paths where THIS project keeps a code-graph index another tool wrote. The built-in list is deliberately vendor-neutral (graph.json, code-graph.json, .code-graph/graph.json) and names no tool, so a tool that writes its index elsewhere is named here rather than waited for. A graph found this way LOADS and answers query and explain with every edge tagged read-from-elsewhere; the gate verbs (impact, untested, dead) refuse a graph made only of such edges and say so, because an empty answer from a gate must not read as 'nothing found' when it means 'nothing trusted'. Absolute paths and paths escaping the project root are ignored.",
        ),
    }).prefault({}),
    screenshots: z.object({
        identity_allowlist: z.array(z.string()).default([]).describe(
            "Consumed by the doc-screenshot-hygiene rule and screenshot-hygiene skill. Public identity tokens SAFE to show unredacted in a documentation screenshot — the maintainer's own public handles plus well-known fake-data tokens. Not a general fake-data dictionary and not identity-resolution: everything not listed is treated as sensitive by default, and a public handle co-located with a real name does not whitelist the real name. Default [] = nothing auto-allowed.",
        ),
        forbid_terminal_capture: z.boolean().default(true).describe(
            'Consumed by the doc-screenshot-hygiene rule. true (default) = terminal/CLI/IDE screenshots are forbidden (highest leak vector: absolute local paths, env tokens); use text code blocks with text redaction instead. false = allowed, still subject to the data-bearing human gate.',
        ),
        data_bearing_gate: z.enum(['on', 'off']).default('on').describe(
            'Consumed by the doc-screenshot-hygiene rule. on (default) = a data-bearing screenshot embed is gated behind this-turn human confirmation; uncertain/unresolved regions redact-or-refuse, never ship-and-hope; illustrative/no-data screenshots may embed with a stated justification. off = no data-bearing gate (the anonymization taxonomy still applies).',
        ),
    }).prefault({ identity_allowlist: [], forbid_terminal_capture: true, data_bearing_gate: 'on' }),
    verbosity: z.object({
        offer_council_in_delivery: z.boolean().default(false).describe(
            'Offer "run AI Council on this?" inside delivery commands (/feature:plan, /review:changes, /roadmap:create). Council commands themselves are unaffected.',
        ),
    }).prefault({ offer_council_in_delivery: false }),
    code_style: z.object({
        docblocks: z.enum(['minimal', 'full']).default('minimal').describe(
            'Consumed by the code-comment-discipline rule. minimal (default) = no signature-mirroring docblocks; docblocks only for machine-relevant precision (generics, array shapes) or genuine why-context. full = the exported public surface of a library package may carry one-line summary docblocks; the redundancy ban still holds.',
        ),
    }).prefault({ docblocks: 'minimal' }),
    reasoning: z.object({
        enabled: z.boolean().default(true).describe(
            'Master switch for the Reasoning Discipline Protocol (RDP). false = the whole layer is inert (zero overhead).',
        ),
    }).prefault({}),
    subagents: z.object({
        quota_arbitrage: z.boolean().default(true).describe(
            'Prefer a separate quota-pool model for delegable sub-tasks where the host manifest reports one. Optional bonus only — identical behaviour (minus the quota win) where unsupported. Never load-bearing.',
        ),
        model_map: z.object({
            lite: z.string().default('').describe('Model alias for lite-tier sub-tasks. Empty = the tier runtime default.'),
            medium: z.string().default('').describe('Model alias for medium-tier sub-tasks. Empty = the tier runtime default.'),
            high: z.string().default('').describe('Model alias for high-tier sub-tasks. Empty = the tier runtime default.'),
        }).prefault({}).describe(
            'Per-tier model map for downshift routing. Each empty value uses the tier runtime default (no vendor model baked in).',
        ),
        implementer_model: z.string().default('').describe(
            'Override the model the orchestrator dispatches to subagents that write code (e.g. claude-sonnet-4, gpt-5). Empty (default) = inherit the session\'s primary model — cheapest and usually right.',
        ),
        judge_model: z.string().default('').describe(
            'Override the model used for review / judge subagents that critique implementer output. Empty (default) = one tier above the implementer model — picks up nuance the implementer missed.',
        ),
        model_ceiling: z.string().default('').describe(
            'Session-wide model CEILING for subagents (spend cap). Empty (default) = no ceiling. When set, suite-owned CLI spawn wrappers export CLAUDE_CODE_SUBAGENT_MODEL to the sessions they launch. Class C: a human sets it; the agent never writes or infers one.',
        ),
        max_parallel: z.number().int().min(1).max(64).default(3).describe(
            'Limit on subagents running in parallel during parallel and competitive subagent modes (do-in-parallel, do-competitively) and /judge runs, including /judge bracket. On Claude Code the installer also writes it into CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS, the host cap on concurrent new spawns. That cap does not bound a resumed worker: on Claude Code 2.1.306 a resume was admitted past a cap of 1, so a resume is neither bounded by the host nor counted by any package code yet. Raise for faster fan-out, lower if you hit rate limits or want lower token spend.',
        ),
        adversarial_council: z.enum(['off', 'ask', 'on']).default('off').describe(
            'Opt-in adversarial-verification-council mode (subagent-orchestration Mode 9, ADR-122). off (default) = never runs; ask = offer it on an explicit high-risk change; on = auto-run on high-risk changes. Advisory only — a panel of distinct-model skeptics red-teams a real change for defect FINDING coverage and NEVER auto-gates it (Hard Floor). Stays default-off until the adversarial-council-finding-coverage claim is backed.',
        ),
    }),
    // `worktrees.mode` was DELETED (ADR-229). Worktree creation is
    // instruction-only and hardcoded; there is nothing left to configure. A
    // leftover key is ignored with one deprecation line via REMOVED_KEYS.
    // `worktrees.cleanup` governs REMOVAL, a separate question (ADR-295).
    worktrees: z.object({
        cleanup: z.enum(['off', 'notify', 'auto']).default('notify').describe(
            'What the agent may do about a worktree whose work is provably on the trunk (merged by merge commit, rebase or squash), that is clean, holds no ignored file a rebuild would not restore, and has no live session. notify (default, and what an absent key resolves to) says once a day how many exist and removes nothing; auto removes them right after /pr:merge and once a day on the first session start, without force, keeping local branches; off says nothing. The daily pass reads merged pull requests through your gh login (branch name and head commit only).',
        ),
    }).prefault({ cleanup: 'notify' }),
    ai_team: z.object({
        model: z.string().default('auto').describe(
            "Model handed to the codex CLI. 'auto' (default) = pass no --model flag so the CLI's own default applies — tracks the subscription's current strongest model instead of pinning a stale ID. Any other value passes through verbatim as `--model <value>`.",
        ),
        allow_delegate: z.boolean().default(false).describe(
            'Second opt-in for the only wrapper that delegates write access (/team:delegate). false (default) = delegate refuses even when /team itself is available. Availability (codex CLI installed + authenticated) is necessary but not sufficient — this key must ALSO be true before delegation is reachable.',
        ),
        max_calls_per_day: z.number().int().min(0).optional().describe(
            'Optional per-day cap on team calls, read against the EXISTING cli_call_budget openai bucket (~/.event4u/agent-config/cli-calls.json, daily UTC reset) — one subscription, one counter, never a parallel count. Unset (default) = counted, never refused; the provider quota is the limit. 0 = block all team calls.',
        ),
        review_gate: z.object({
            managed: z.boolean().default(false).describe(
                "Managed governance of the codex plugin's Stop-hook Review Gate (road-to-team-mode Phase 4). false (default) = byte-identical pre-Phase-4 behavior: no counting, no circuit breaker. true = count consecutive BLOCK verdicts per session and trip the circuit breaker at max_consecutive_blocks.",
            ),
            max_consecutive_blocks: z.number().int().min(1).default(3).describe(
                'Circuit-breaker bound: after this many CONSECUTIVE BLOCK verdicts in one session, a visible notice is injected exactly once and the managed layer stops re-blocking — the user decides, never an infinite Claude↔Codex loop. An ALLOW verdict resets the counter. Positive integer.',
            ),
        }).prefault({ managed: false, max_consecutive_blocks: 3 }),
    }).prefault({ model: 'auto', allow_delegate: false, review_gate: { managed: false, max_consecutive_blocks: 3 } }),
    emergency: z.object({
        orchestration_halt: z.boolean().default(false).describe(
            'The one audited incident switch over the always-on orchestration stack (subagents, council, team). NOT an activation gate: false (default) = the stack runs normally. true = halted; arming requires no ceremony. Disarming (returning to false) requires orchestration_halt_justification to be a non-empty string. Both transitions emit one telemetry line.',
        ),
        orchestration_halt_justification: z.string().default('').describe(
            'Required non-empty before orchestration_halt may return to false. Ignored while arming the halt.',
        ),
    }).prefault({ orchestration_halt: false, orchestration_halt_justification: '' }),
    onboarding: z.object({
        onboarded: z.boolean().default(false).describe(
            'Set to true once the developer has completed `agent-config setup`. The onboarding-gate rule blocks the first turn of every chat until this is true. Toggle back to false to re-trigger the wizard.',
        ),
    }),
    commands: z.object({
        suggestion: z.object({
            blocklist: z.array(z.string()).default([]).describe(
                'Slash-command names that should never be suggested, one per line (e.g. "commit", "create-pr"). Useful if a command misfires on your common phrasing.',
            ),
        }),
        create_pr: z.object({
            preview_description: z.boolean().default(false).describe(
                'When /pr:create runs, show the generated title and body and wait for confirmation before opening the PR. Off by default (zero-friction PR creation); turn on if you want a last-look gate.',
            ),
            detail_level: z.enum(['min', 'med', 'max']).default('min').describe(
                'Verbosity tier for the generated PR description body. min (default) = title + 2-3 sentence what/why/impact + linked ticket (token-frugal); med = min + grouped changes + tests note; max = med + how-to-test + edge cases + reviewer guidance. Critical info (breaking changes, migrations, security, rollback) is ALWAYS included at every tier — the tier governs explanatory depth, never whether a critical callout appears.',
            ),
            screenshots: z.boolean().default(false).describe(
                'Screenshots for frontend changes. false (default) = never attempt. true = attempt when the host has browser/preview tooling and the diff touches a frontend surface; capability-gated (emits a one-line note and leaves the placeholder when tooling is absent, never fails or blocks the PR). Before/after + changed-region highlighting is best-effort.',
            ),
        }),
    }),
    continuity: z.object({
        auto_record: z.enum(['on', 'off']).default('on').describe(
            'Deterministic continuity-record writer at session end (road-to-continuity-writer-activation Phase 1). on (default since 2026-09-10) = the session-eol concern writes the continuity_record capsule variant on Stop for a substantive session that has claimed a roadmap; every field is computed from on-disk state, with no model spend and no subprocess. off = no automatic record, and only the explicit agent-config session:recycle writes one. The default flipped once the parity evidence landed, so the normal path carries an automatic writer rather than a remembered command; session:recycle is retained because the automatic writer skips a session that claimed no roadmap and omits the git-status anchors.',
        ),
        run_checkpoints: z.enum(['on', 'off']).default('on').describe(
            'Deterministic run-checkpoint production at session end (road-to-continuity-writer-activation Phase 1.4). on (default) = a session above the recycle threshold and inside a running roadmap contract leaves agents/runtime/state/checkpoints/<run>.json, so a killed run resumes from a derived checkpoint rather than from bookkeeping. off = no checkpoint; continuity writing and the context-fill surface are unaffected. Default ON because it is the behavior the tree already had — the switch exists to make the three session-end handlers independently disableable, not to change what ships.',
        ),
    }),
    sessions: z.object({
        auto_title: z.boolean().default(true).describe(
            'Session titles that sharpen as the session learns (ADR-305). true (default) = at a few prompt milestones the agent is asked whether the session goal can be named more precisely and publishes a better title beside the transcript, which sessions:catalog and Agent Switch show. A title you set with /rename is final and never replaced. false = no prompts, no writes, and refined titles already written are hidden. A global preference: set it once user-global (agent-config settings:set sessions.auto_title false).',
        ),
    }).prefault({}),
    retro: z.object({
        enabled: z.boolean().default(true).describe(
            'Automatic retro after merged work (ADR-292, docs/contracts/retro-v1.md). true (default, owner directive 2026-10-12) = a merged PR and the first session of a new local day enqueue finished work; a deterministic triage picks what is worth one learning, and nothing behavior-changing is applied without a person. The one network read is the daily probe asking GitHub, through your own gh login, whether a pushed PR merged (repository and PR number only, three-second budget). false = no automatic path runs — no merge enqueue, no forge-merge marker, no daily probe and no network read; an explicit /retro still runs on request. Class C: an agent cannot set it; it cascades from the user-global file.',
        ),
    }).prefault({}),
    memory: z.object({
        redact_patterns: z.array(z.string()).default([]).describe(
            'Regex patterns (one per line) that scrub matches from chat-history transcripts and memory before they hit disk. Use for secrets, customer names, internal URLs. Patterns are anchored and case-insensitive.',
        ),
        session_index: z.enum(['on', 'off']).default('off').describe(
            'Opt-in compact memory index at session start (road-to-memory-retrieval-economy P5). on = inject a compact id + title + ~tokens index of curated entries (hard cap 30 rows, bodies never included) through the hot-context hook; the agent fetches full entries via memory_get on demand. off (default) = no injection — the ship-criterion (measured hit-rate gain) is unproven, so off unless proven.',
        ),
        learn_on_session_end: z.boolean().default(false).describe(
            'session_end learning-sidecar aggregation (road-to-reachable-code-memory P4). true = the session_end hook aggregates agents/memory/intake/*.jsonl through the learning sidecar into the gitignored .agent-learning.json + LESSONS.md (local-only, 2 s budget, fail-open; promotion stays human via /memory:propose). false (default, council 2026-07-27) = no-op; the flip is proposed only after the 30-day dogfood shows non-trivial signal AND session-end p95 < 2 s.',
        ),
    }),
    knowledge: z.object({
        global_sharing: z.object({
            enabled: z.boolean().default(true).describe(
                'Master switch for the file-first global knowledge-card store (ADR-100; default-ON per ADR-119, the validated bounded-downside flip superseding ADR-103 — write-time redaction incl. hidden-unicode hardening, narrowest tier default, pre-registered demotion trigger). User-global setting — keep in ~/.event4u/agent-config/agent-settings.yml. false fully no-ops the layer (single-key revert); project-local cards (v1) are unaffected.',
            ),
            allowed_tiers: z.array(z.string()).default(['public']).describe(
                'Origin tiers auto-eligible to cross a project boundary. proprietary is manual-only regardless (the gate hard-codes it), so an in-house schema never auto-shares.',
            ),
        }).prefault({}),
    }).prefault({}),
    egress: z.object({
        placeholders: z.object({
            mode: z.enum(['off', 'observe', 'protect', 'strict']).default('off').describe(
                'Dispatcher egress stage (docs/contracts/egress-placeholders-v1.md). off (default) = nothing. observe = detect and count listed values in prompts and tool bodies, types and counts only, and change nothing a hook concern sees. protect = also give every recording and advisory concern a copy with each value replaced by a placeholder token, so local stores keep tokens; guards still see the original. strict = as protect until the host rewrite exists. No mode yet changes what reaches the model; the rule table holds credential rows and the validated identifier rows. Project layers only.',
            ),
        }).prefault({}),
    }).prefault({}),
    hooks: z.object({
        concern_budget: z.object({
            tier1_concerns: z.array(z.string()).default([]).describe(
                'Concern IDs (one per line) that are allowed to block the run on failure rather than warn. Reserved for high-confidence guards — leave empty unless you maintain custom hooks.',
            ),
        }),
        verify_before_complete: z.object({
            touched_file_quality: z.enum(['off', 'shadow', 'warn']).default('off').describe(
                "Stop-slot pass that runs the project's OWN quality commands — the ones resolve_toolchain() already reports — over the files this turn edited. Default off. `shadow` records a per-run result and emits nothing; `warn` adds ONE advisory line of at most 200 bytes. Never blocks and never counts as verification: a command recorded here never reaches _lib/verification_command.ts, so a clean eslint run cannot let a turn claim it verified anything. A writing command runs only in its check form (pint --test) or not at all, and a command with no per-file form is skipped rather than run project-wide at every stop.",
            ),
        }).prefault({}),
        injection_scan: z.object({
            enabled: z.boolean().default(false).describe(
                'PostToolUse prompt-injection scanner (road-to-security-pillar.md P3.2). Default off. When on, scans tool output (file reads, web fetches, MCP responses) for injection signatures and WARNS in context (never blocks). Runtime backstop on top of the always-on untrusted-input-defense rule; detection is probabilistic.',
            ),
        }).prefault({}),
        runtime_journal: z.object({
            enabled: z.boolean().default(false).describe(
                'Runtime event journal (road-to-runtime-event-journal Phase 1). Default off. When on, one durable, episode-keyed record per dispatched hook event is appended to <git-common-dir>/agent-journal/journal.sqlite — a Class-A write that opens, writes and exits. It emits nothing to the model, never warns and never blocks: a locked database, a missing node:sqlite, a malformed envelope or a full disk all degrade to silence. Off rather than on because it CREATES a storage surface (a SQLite database under your .git/) rather than appending to a directory that already exists. The record type has no field able to hold free-form content — ids, an event name, a bounded capability identifier, repo-relative locators and two 12-hex digests; no prompt, no file body, no absolute path. Retention: a 30-day TTL anchored on episode close, plus explicit, time-bounded, human-only holds that themselves expire.',
            ),
        }).prefault({}),
        rtk_wrap: z.object({
            enabled: z.boolean().default(false).describe(
                'PreToolUse RTK-wrap nudge (token-saving Phase 3). Default off. When on AND the binary on PATH is verified as Rust Token Killer (a live two-stage identity probe — not a self-reported flag, and never a colliding same-name binary), warns (never blocks) "re-run wrapped with rtk" before a single verbose CLI command (git/npm/cargo/docker/…) — upstream reports 60–90% output-token savings (their estimate). Skips completeness-critical / piped / compound commands and git diff. No-op when rtk is absent, unverified, or a different tool. Its own activation charge is one advisory line under the 1,024 B default concern cap in src/config/hook-token-budget.json; the per-fire distribution is UNMEASURED — stated rather than estimated, because the saving above is a third-party output-token claim and not a standing-payload reduction this package measured.',
            ),
        }).prefault({}),
        design_slop: z.object({
            enabled: z.boolean().default(false).describe(
                'PreToolUse anti-slop nudge (road-to-anti-slop-detector Phase 3). Default off. When on, runs the lint_design_slop registry against about-to-be-written UI content and WARNS (never blocks) on P0/P1 aesthetic tells (side-stripe, gradient-text, magic z-index, …). Flags are rebuttable via DESIGN.md / design-slop-disable. Anti-loop: a file::rule signature surfaced 3x goes silent. Host-limited convenience layer; the universal gate is the lint_design_slop linter/CI.',
            ),
        }).prefault({}),
        design_pass: z.object({
            enabled: z.boolean().default(false).describe(
                'PostToolUse + stop design pass (road-to-frontend-power E1.1/E1.2/E1.3). Default off. One concern on two slots: on post_tool_use a write to a UI surface delivers the design findings as context and never blocks; on stop the same pass runs over every UI file touched this session, deduped against what the post pass surfaced, and a P0 objective floor (contrast, font size, heading skip, focus) blocks with a continuation. P1-P3 never block. post_tool_use rather than pre_tool_use for two measured reasons: pre_tool_use is declared by three hosts and honoured by one while post_tool_use is declared by six, and _lib/ui_surface.ts is a path predicate, so a pre-write gate cannot fire on the first write of a new surface. A pass that could not fully run reports verification: degraded with a reason rather than passing silently. Does not replace design_slop: two design keys is the honest state until the tiering experiment has a number.',
            ),
        }).prefault({}),
        design_consistency: z.object({
            enabled: z.boolean().default(true).describe(
                'Control consistency on a UI write (road-to-a-control-that-matches-its-neighbours 3.8). Default on, independent of design_pass. A raw select, input or textarea written where the project already has its own Select, Input or Textarea is recorded, and with shadow false delivered as one advisory line naming the project control; it never blocks. A file that cannot render the component (a server template, a handover prototype) is not measured. Turned on after a retroactive shadow window met all four conditions of the concern-activation policy. The box-metrics half stays in shadow: while this is enabled, every UI write adds a row to agents/runtime/state/design-consistency-shadow.jsonl and nothing is shown. Disabled, nothing runs and nothing is recorded.',
            ),
            shadow: z.boolean().default(false).describe(
                'With design_consistency enabled, true keeps the check running and recording to the shadow log but delivers no finding; false (the default since definitions are read by a scope-aware scanner, road-to-a-control-that-matches-its-neighbours 3.10) delivers the advisory line. Also the rollback of the activation policy reverse trigger: the rule returns to measurable shadow rather than off.',
            ),
        }).prefault({}),
        ui_route_nudge: z.object({
            enabled: z.boolean().default(false).describe(
                'PreToolUse UI-route nudge (road-to-frontend-skill-application Phase 4). Default off. When on, a Write/Edit to a UI surface with no design consultation latched this session WARNS (never blocks) naming the route — run existing-ui-audit, then the fe-design loop. A read or search touching fe-design / existing-ui-audit / design-review / design-intelligence latches consultation and silences it for the session. Anti-loop: at most 2 nudges per session. It does not read the rules: the UI-surface decision comes from _lib/ui_surface.ts and no code parses rule frontmatter, so this runs parallel to the two UI rules rather than consuming their triggers, and a test keeps the sets from drifting. It is a nudge, so their enforced_by: none stays accurate.',
            ),
        }).prefault({}),
        code_graph: z.object({
            enabled: z.boolean().default(false).describe(
                'PreToolUse code-graph nudge (ADR-124 Phase 4). Default off. When on AND a native code-graph cache or a consumer-shipped graph.json/SCIP index is present, warns once per session (never blocks) as the agent is about to Grep/Glob or Read a source file — query the graph first for who-calls/where-used/impact questions (or rebuild if stale, build if absent). Source G’s strict block-first-read mode is deliberately un-ported.',
            ),
        }).prefault({}),
        suggestion_capture: z.object({
            enabled: z.boolean().default(false).describe(
                'Suggestion-block capture (road-to-suggestion-block-capture Phase 2). Default off. Two slots: `stop` reads `last_assistant_message` — a payload field, so no transcript file is read — and latches that the assistant turn carried a numbered-options block; `user_prompt_submit` CONSUMES that latch and classifies the answering turn as option_n / as_is / other / stale_block. Consume-once is the correctness guard: the latch is deleted on read, so a bare "1" three turns later meets no latch and classifies `other`, and a latch past its TTL or unparseable is `stale_block` rather than a guess. Writes COUNTS ONLY to agents/runtime/state/audit/suggestion-capture.jsonl — the record type has no field able to hold a prompt, an option label or a command name, and a test asserts the written key set against src/config/suggestion-capture.json. Off by default because this is an INSTRUMENT rather than a feature: it exists so a capture rate can be measured on a maintainer workspace over a fixed soak window, and there is nothing in it for a consumer to gain.',
            ),
        }).prefault({}),
        // `turn_end_gate` is deliberately ABSENT. The stop-slot turn-end gate is
        // always armed (2026-08-12) and has no settings surface: whether it
        // fires is decided by each detector's own trigger conditions, not by a
        // flag. A leftover `hooks.turn_end_gate.*` block from an older install
        // warns once on stderr and is ignored — see REMOVED_KEYS in
        // `src/scripts/_lib/settings_removed_keys.ts`.
    }),
    decision_engine: z.object({
        min_confidence: confidenceBand.default('off').describe(
            'During Phase=Plan, refuse to advance to Phase=Implement if confidence is below this band. off (default) = no gate. low / medium / high = raise the floor; on miss, decision_engine.on_block decides what happens.',
        ),
        block_on_risk: confidenceBand.default('off').describe(
            'During Phase=Implement, refuse to act when the risk class meets or exceeds this band. off (default) = no gate. low / medium / high = stricter ceilings; pairs with decision_engine.on_block.',
        ),
        require_memory_hits: z.boolean().default(false).describe(
            'During Phase=Refine, require at least one relevant memory hit (skill, ADR, past decision) before the agent proceeds. Off by default; turn on for highly conventional codebases where memory should always inform decisions.',
        ),
        on_block: onBlock.default('stop').describe(
            'What the decision engine does when a gate (min_confidence / block_on_risk / require_memory_hits) fires. stop (default) = halt and surface the reason. ask = present numbered options. warn = log and continue.',
        ),
        ask_timeout_seconds: z.number().int().min(0).default(30).describe(
            'Non-TTY timeout (seconds) for decision_engine.on_block = ask. After this elapses without input, the engine stops (fail-safe). Default 30s; raise for slow human review, 0 = wait forever.',
        ),
    }),
    update_check: z.object({
        enabled: z.boolean().default(true).describe(
            'Once per day the agent checks the npm registry for a newer agent-config release and surfaces a one-line banner if one exists. Turn off in air-gapped environments or to silence the banner.',
        ),
    }),
    star_ask: z.object({
        mode: z.enum(['monthly', 'off']).default('monthly').describe(
            'Whether a session start asks you to star the agent-config repository on GitHub. monthly (default) asks at most once per 30 days, the first time 7 days after the first session; off never asks. Text only, no network. Read from the user-global layer only.',
        ),
        starred: z.boolean().default(false).describe(
            'Set to true once you have starred the repository; the ask then stops for good. The agent may set it when you tell it you have starred.',
        ),
    }).prefault({ mode: 'monthly', starred: false }),
    deliberation: z.object({
        mode: z.enum(['off', 'offer', 'auto']).default('off').describe(
            'Whether the agent offers /council, /arena or /panel when a question carries a real decision with trade-offs. off (default) never offers and never runs one unasked — it is switched on only when you ask, for one session or globally; offer lists the fitting one(s) as numbered options with the plain answer last; auto is an automatic mode you switch on: the agent runs the fitting one itself and answers its own implementation questions (approach, design, library) instead of asking, naming each decision with a one-line reason; it still asks before merge, deploy, push, release/tag, production data or infra, bulk deletion and any irreversible external action, and the tools\' own spend and seat rules still apply. A per-session override (agent-config deliberation:set <mode> --session <id>) wins for that session.',
        ),
    }).prefault({ mode: 'off' }),
    advisories: z.object({
        mode: z.enum(['off', 'notify']).default('notify').describe(
            'Whether the first session start of a day prints the advisory findings that need action today. notify (default) reads the local cache only — a session start never touches the network; off prints nothing, and agent-config audit:deps show still works.',
        ),
        egress: z.enum(['none', 'query']).default('query').describe(
            'What leaves the machine when agent-config audit:deps refresh runs. query (default) sends names and versions of public packages to api.osv.dev and reads endoflife.date and the PHP and Node release feeds; a private package name is never sent, and a native npm or composer audit, which sends the lockfile package list to the registry that tool is configured for, runs only for a lockfile with no private package. none sends nothing, and findings read unknown rather than clear.',
        ),
        kev: z.enum(['off', 'on']).default('on').describe(
            'Whether a refresh reads the CISA known-exploited catalog. on (default) downloads the whole catalog and matches it locally, so nothing about the project is sent, and a finding in it is raised one tier in a runtime scope; off leaves tiers to the other sources. Runs only where egress is query.',
        ),
    }).prefault({ mode: 'notify', egress: 'query', kev: 'on' }),
    security_ops: z.object({
        plan: z.boolean().default(false).describe(
            'The persisted answer to "plan a security & maintenance section?", offered once when /audit security or feature planning finds a deployed project with no lever inventory (ADR-304). true = the agent drafts the section with feature-planning and the control-section blueprint when the finding appears — it plans, never builds or throws a lever. false (default) = not planned; the finding stays in the report and the offer is made once while no answer is recorded (written with --source jit-answer). Prose-only reader: nothing can refuse the plan.',
        ),
    }).prefault({ plan: false }),
    update: z.object({
        mode: z.enum(['off', 'notify', 'ask', 'auto']).default('notify').describe(
            'What the agent may do about a newer release. notify tells you and installs nothing (the default, and what an absent key resolves to); ask behaves as notify until the ring-0 exit ships a prompt; auto installs a staged release at a session start when every gate passes and no other session is live; off says nothing at all. Read from the user-global layer only — a repository cannot set how your global install updates itself.',
        ),
    }).prefault({ mode: 'notify' }),
    reconstruction: z.object({
        observation_providers: z.array(z.object({
            server: z.string().regex(/^[A-Za-z0-9._-]+$/),
            kinds: z.array(z.enum(['runtime', 'browser', 'binary', 'device'])).min(1),
        })).default([]).describe(
            'Observation tools you have configured as MCP servers (server name plus the evidence kinds it yields: runtime, browser, binary, device) that /analyze:reference --transfer=adapt|rebuild may call for evidence against obligation-ledger rows. Empty (default) = no provider is called and the run records coverage: unknown for the runtime half. Read from the user-global layer only — a repository cannot choose which MCP server is called. Nothing is installed by this key. Which equivalence tiers a provider observation may verify: docs/contracts/reconstruction-obligations.md § Observation providers.',
        ),
    }).prefault({ observation_providers: [] }),
    legal_review_prep: z.object({
        acknowledged: z.boolean().default(false).describe(
            'I understand the legal-review-prep pack provides templates and general information ONLY — it is NOT legal advice, creates no attorney-client relationship, and never replaces a licensed lawyer. Individual cases require an attorney. The pack stays inactive until this is checked.',
        ),
        require_council: z.boolean().default(true).describe(
            'Gate legal work-product behind a multi-model AI-council / deep-research pass (defense-in-depth: documented multi-stage review + audit trail; fail-closed when no council is configured). Leave on for the safest posture. Turning it off lets single-model legal output through — not recommended for a high-risk pack.',
        ),
    }).prefault({ acknowledged: false, require_council: true }),
});

export type Settings = z.infer<typeof settingsSchema>;
