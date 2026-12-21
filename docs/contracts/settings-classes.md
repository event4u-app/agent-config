---
stability: beta
keep-beta-until: 2026-11-24
---

# Settings classes — A / B / C

> Every leaf key in `src/config/agent-settings.template.yml` carries exactly one
> class. The class answers ONE question: **who may write this key.**
>
> `src/scripts/lint_settings_classes.ts` fails the build when a template key has
> no row here, when a row names a key the template does not have, or when a row
> carries a class outside `A | B | C`. The table below is the single source —
> there is no second machine-readable copy to drift from it.

Origin: Phase 1 of `road-to-zero-ceremony-settings`. It exists because the
package is about to grow an agent-writable settings path (`settings set`), and
an agent-writable path without a fence is an injection surface: anything that
can reach the model's input can reach a setting, and some of these settings
raise a spend ceiling, empty an allowlist, or switch off a gate.

## The three classes

| Class | Who may write it | Is the user ever asked? |
|---|---|---|
| **A — preference** | the agent (via `settings set`), the GUI, a hand-edit | **never.** It resolves to its default until someone states otherwise. |
| **B — consent** | the agent, but only after ONE just-in-time ask that the user answered | **once**, then persisted with provenance. |
| **C — guarded** | the GUI's write route or a hand-edit, by a human | never asked by the agent; **every agent write path refuses it.** |

### The provenance sidecar's record shape

"Persisted with provenance" means one record per dotted key in
`settings/.agent-settings.provenance.json`, written by `settings:set` beside
the value: `{ "source": "auto-detected" | "jit-answer" | "manual" | "gui",
"at": "<ISO timestamp>" }`. For a class-B key the `at` stamp IS the grant
time — the consent reader (`consentVerdict`) grants on `jit-answer` / `gui` /
`manual` provenance, so source + timestamp together are the audit record of
who consented and when. `expires_at` / `revoked_at` / contract-version fields
stay deliberately unbuilt until a reader needs them — a field nothing reads is
surface without a consumer.

**A fifth source exists on the READ side only: `org-pack`** (ADR-233). It
records that a human org administrator decided, which is a consent — but one
given by someone other than the person it binds, so it grants **only** for
keys under `telemetry.remote.*` and withholds everywhere else. It is
deliberately absent from `settings:set`'s own `ProvenanceSource`, so
`--source org-pack` is rejected like a typo and no agent-reachable path can
write it; the org-pack install route writes the sidecar entry directly. That
asymmetry between the reader's vocabulary and the writer's is the safety
property rather than an inconsistency — `auto-detected` remains never-consent
verbatim, and this class must not become the precedent that erodes it.

## What the fence covers — and what it does not

**It governs writes, not reads.** Every class is readable by everything. A C
class does not hide a value; it refuses to let a non-human change it.

**It governs writes, not asks.** Two settings ship an `ask` value in their own
enum (`subagents.adversarial_council`, `decision_engine.on_block`). It was four
until ADR-229 deleted `worktrees.mode`, and three until `tokens.rich_skills` was
retired on 2026-10-09.
Those are C-class here, and that is not a contradiction: the class says who may
*persist* a new value; the `ask` value says what happens *at runtime* when the
setting is already set to `ask`. A C-class key set to `ask` still produces a
runtime question, the answer applies to that run, and persisting it stays on the
human path.

**It is not a permission model for the user.** The user may edit anything in
their own file with an editor. C means the *agent* does not do it for them.

## Why "master flag → C" is read narrowly

The roadmap's instruction is *"put every budget-raising key, allow/deny list,
kill-switch, strict mode, and master flag in C"*. Read literally, "master flag"
swallows every boolean named `enabled`, and a fence that contains everything
fences nothing — it just makes the writer useless and pushes the next author to
carve an exception.

So the rule applied here is the acceptance criterion's own wording — **no key
with an irreversible or spend-raising effect sits outside C** — expanded into
eight tests. A key is C when it governs any of:

1. money, tokens, or a quota;
2. an allow-list or a deny-list;
3. a gate, a confirmation, or a safety floor;
4. the agent's own authority, autonomy, or reasoning discipline;
5. which code runs or which artefacts project into the agent's context;
6. egress of repository or conversation content;
7. a credential, an executed binary, or a filesystem path;
8. audit, observability, or a background safety check — anything that changes
   what the user can later **see** about what the agent did.

Test 8 came out of the council review below, and it is the only one that looks
backwards. Tests 1–7 ask *what can the attacker do*; test 8 asks *what can the
attacker hide*. A settings write that erases the trail is not less severe than
one that raises a budget — it is the one that makes the other invisible.

`commands.suggestion.enabled` is the worked counter-example: it was a master
switch, and it was **A**, because switching it off removed no gate, no spend, no
authority, and no audit trail — it removed a convenience. (The key itself was
retired on 2026-10-09 with its default as the fixed behavior; the reasoning
about its class is what this paragraph keeps.)

## B eligibility — the invariant

```
A KEY MAY BE CLASS B ONLY IF ITS TEMPLATE DEFAULT IS THE CONSERVATIVE VALUE,
AND THE ASK FIRES ONLY WHEN THE USER'S OWN REQUEST NEEDS THE SETTING —
NEVER AT A MOMENT THE AGENT CHOSE.
```

**Half one — the conservative default.** If a B key shipped with the permissive
value as its default, then "never asked" and "answered yes" would be
indistinguishable, and the ask would be decoration on a decision already made in
the user's name. Under this invariant an unanswered B key is always the safe
value, and the ask is the only path to the permissive one.
`lint_settings_classes` enforces this half mechanically: a B row whose template
default is not `false` / `""` / `0` / `[]` / `null` / `{}` fails the build.

> **There is no defaults layer, and this contract used to imply one.** The
> sentence here previously read *"a sparse settings file means absent =
> default"*. No code implements that: `_DEFAULTS` in
> `src/scripts/_lib/agent_settings.ts` is `{}`, so the merged settings contain
> exactly what some file set and nothing else. What makes half one hold is not a
> defaults layer but the **reader** — each reader supplies its own fallback, and
> the lint above guarantees the template value a reader is expected to mirror is
> the conservative one.
>
> That distinction is load-bearing rather than pedantic, because the two are not
> equivalent for every key. Nine keys are carved out in
> [`src/shared/settingsCarveOut.ts`](../../src/shared/settingsCarveOut.ts) where
> a reader deliberately resolves an absent key to something **other** than the
> template default — `quality.local_auto_run` is the sharp one: the template
> ships `false`, which ARMS a gate, and an absent key resolves to `true` at its
> reader, which disarms it. Under a literal "absent = default" reading that key
> would be safe, and it is not.
>
> `agent-config settings:get <key>` reports both facts — the value with the file
> that set it, and the carve-out warning when absent is not the default. Use it
> rather than reasoning from this contract about what an absent key does.

**Half two — who picks the moment.** The council review below found the hole in
half one: an agent free to choose *when* to ask can engineer consent. Asking
"may I learn from this session?" straight after solving something painful is
still a just-in-time ask, and the answer is still coerced. So the trigger must
be the user's own request arriving at a point where the setting is genuinely
required — the user asked for an edit, so `personal.open_edited_files` is asked;
the user ended the session, so `memory.learn_on_session_end` is asked. A
threshold the agent watched, a moment it judged favourable, or a convenient lull
are not triggers. This half is **prose, not lint** — no gate can read the
agent's reason for choosing a moment, and claiming otherwise would be the
coverage inflation this repository's gate discipline exists to refuse.

That invariant is why B is small — **four keys**. It is not a placeholder for a
larger set; it is the set that passes both halves.

| Key | Why a just-in-time ask is the right shape | Conservative default |
|---|---|---|
| `personal.open_edited_files` | it starts running the binary named in `personal.ide` on every edit — the user should say yes once before that begins | `false` |
| `personal.canary_name` | un-inferrable, and answering arms the session-degradation canary; one keypress to accept the prefill | `""` (canary dark) |
| `memory.learn_on_session_end` | it turns on automatic memory writes at the end of every session — a standing write the user should authorise | `false` |
| `security_ops.plan` | only the user knows whether a deployed product should get a containment section; asked when their own `/audit security` or feature plan finds none, then persisted (OQ-60 item 2) | `false` |

## Class B is a persistence property, not an enforcement claim

Recorded 2026-08-13, from `road-to-zero-settings` step 3.2 — the step that asked
each class-B key *"does the action need authorising at all?"*. Two of the three
answers turned out not to be about the keys.

```
CLASS B SAYS: MAY BE ASKED ONCE, THEN PERSISTED. IT SAYS NOTHING ABOUT
WHETHER ANYTHING CAN REFUSE THE ACTION. THE DISPOSITION SAYS THAT.
A `consent` KEY NEEDS A MECHANISM THAT CAN WITHHOLD, OR AN EXPLICIT
PROSE-ONLY LABEL. AN `un-inferrable` KEY NEEDS ONLY PERSISTENCE.
```

The two axes are independent, and reading class B as implying an enforcement
obligation is what made two non-problems look like problems:

- **`personal.canary_name`** authorises nothing — it holds a nickname used as a
  liveness marker. It is class B because it cannot be inferred and is worth
  keeping once answered, and its disposition (`un-inferrable`) already says so.
  There is no gate to build here and never was.
- **`personal.open_edited_files`** is a genuine `consent` key with **no mechanism
  that can refuse the action** — its only reader is prose in
  `src/skills/file-editor/SKILL.md`. The suite's standing rule is *never claim
  enforcement you do not have*, and the discharge of that rule is to **declare
  the limit**, not to delete the user's choice: it is carried as an explicitly
  prose-only preference. An unenforceable flag that says it is unenforceable is
  honest; one that presents as a gate is not.
- **`memory.learn_on_session_end`** is what a consent key looks like when the
  mechanism exists: `src/scripts/memory_learn_hook.ts` reads it and can withhold
  the write, and the default is conservative.

Splitting class B into `B-consent` and `B-config` was considered and **not
taken** — it would churn a contract, a linter and every consumer's mental model
to express what this paragraph expresses. What the split would have bought is
the obligation stated above; stating it directly costs one section.

**Consequence for anyone adding a class-B key:** the § B eligibility invariant
still binds in full. This section adds one question on top of it — *if the
disposition is `consent`, what can refuse the action?* An answer of "nothing"
is allowed, and must then be written down as such.

## The one exception — `emergency.orchestration_halt`

The always-on-orchestration doctrine (subagents, council, team) deletes every
per-layer on/off setting: `subagents.enabled`, `subagents.auto`, and
`subagents.host_capabilities` are gone from the template, and the layer
activates on any capable host with an EMPTY settings file.

`hooks.turn_end_gate.*` was deleted the same way on 2026-08-12, and its
deletion carries an argument worth keeping: the switch existed so the gate
could **soak** before it bound, and a concern that is off does not run, so the
switch made the soak it was protecting impossible. What decides whether that
gate fires is now what should have decided it from the start — each detector's
own trigger conditions. A leftover block warns once and is ignored
(`REMOVED_KEYS`, `src/scripts/_lib/settings_removed_keys.ts`).

One switch survives these deletions on purpose, and it is not the same shape
wearing a different name.

```
ON-BY-DEFAULT, NOT OFF-BY-DEFAULT. ABSENT OR false MEANS THE STACK RUNS.
ARMING THE HALT IS CEREMONY-FREE — INCIDENTS ARE URGENT.
DISARMING IT REQUIRES A NON-EMPTY orchestration_halt_justification.
INCIDENT-RESPONSE USE ONLY.
```

**Enforcement, stated honestly (`enforced_by: none`).** The settings file is
hand-edited YAML — no machine sits on the write path, so the
justification-on-disarm rule and any per-transition telemetry are
MODEL-CARRIED conventions, not checked gates (the same honesty stance as
`security-sensitive-stop`). What IS checked: readers treat only strict
`true` as halted, and the `no-activation-gates` lint prevents the switch
from ever growing activation siblings. An agent editing this key follows
the convention; a human editing it is the owner exercising it.

The distinguishing test against "an activation gate under a new name": an
activation gate is symmetric — flipping it either way costs the same nothing,
and its purpose is to let a capability sit unused by default. This switch is
asymmetric by convention — cheap to arm during an incident, costed (a stated
reason) to disarm, never a silent preference. `subagents.downshift`, `subagents.quota_arbitrage`, and
`subagents.model_map` are unaffected by the deletion — they tune HOW a
dispatch runs, not WHETHER the layer exists, so they keep their own C rows.

## Counts

| Class | Keys |
|---|---|
| A — preference | 14 |
| B — consent | 4 |
| C — guarded | 105 |
| **Total** | **123** |

It rose to 123 on 2026-12-21 when `personal.reply_language` was added — one A, `un-inferrable`: which language a person wants to be answered in. The prompt used to answer it, and stops answering it once programs submit prompts of their own; a CLAUDE.md that states a language in prose is not a value a hook can read. It is A because the worst case is a reply in the wrong one of two languages, undone by changing one value, and because "always answer me in German" is an instruction an agent should be able to store. It ships `""` (mirror each prompt) and is whitelisted in `MERGEABLE_KEYS` (ADR-306), because it is meant to be set once, user-global.

It rose to 122 on 2026-12-03 when `projection.rule_exclude` was added — one C, `un-inferrable`: a name-level blacklist of rules the developer does not want installed. It is not a return of the ADR-293 projection keys, which encoded something the package can derive; which rules a person does not want is not derivable. It is C because it decides what projects into the agent's context (test 5), so no agent write path may reach it, and it is whitelisted in `MERGEABLE_KEYS` because it is meant to be set once, user-global.

It rose to 121 on 2026-11-26 when `sessions.auto_title` was added — one A, `un-inferrable`: whether session titles keep sharpening is the user's taste, the worst case is a worse title in a sidecar file, and the owner asked for it to be switchable by instruction, which only class A allows. It ships `true` by the owner's request of 2026-11-26 and is whitelisted in `MERGEABLE_KEYS`, because it is meant to be set once, user-global.

It rose to 120 on 2026-11-26 when `deliberation.mode` was added — one A, `consent`: the user's own choice whether a decision gets a `/council`, `/arena` or `/panel` offered (`offer`), run (`auto`) or neither (`off`, the default — the owner ruled the same day that it is switched on only when the user asks, for one session or globally). It is not B even with that conservative default: the B lint admits only `false` / `""` / `0` / `[]` / `null` / `{}` as a default, and `"off"` is an enum value, not one of them; recasting the key as a boolean would lose the three-way choice. Test 4 (the agent's own autonomy) reads on `auto`, which lets the agent answer its own implementation questions; the key is A anyway by the owner's ruling of the same day (recorded in `agents/evidence/owner-directives/2026-11-26-deliberation-mode-concern.md`) that the user switches it on through the agent and Agent Switch. What keeps that bounded is not the class: `auto` raises no spend ceiling (`cost.budgets.*` stays C) and passes no Hard-Floor action — merge, deploy, push, release, production data, bulk deletion and irreversible external actions still ask.

It rose to 119 on 2026-11-04 when `road-to-an-observation-provider-slot` step 1.1 added `reconstruction.observation_providers` — one C, `un-inferrable`: the roadmap planned it as class A, but it is a list of evidence sources whose observations may close ledger rows and it decides which MCP server the reference door calls, so C-tests 2 and 5 fire and the plan yielded to this contract.

It rose to 116 on 2026-11-02 when `security_ops.plan` joined class B (OQ-60 item 2, ADR-304 amendment) — `un-inferrable`: only the user knows whether a deployed product should get a containment section, and their answer is persisted once. It fell to 115 on 2026-10-25 when `ai_team.max_calls_per_day` stopped shipping in the template (ADR-279 Amendment 1, owner directive 2026-10-22): it stays an optional integer a user may write, unset means counted and never refused, so it is no longer a template leaf this table classifies. It rose to 116 on 2026-10-25 when ADR-301 added `star_ask.mode` and `star_ask.starred` — two A, `consent`: the user's own choice whether a monthly star ask reaches them, and their own statement that they starred. It fell to 114 on 2026-10-24 when step 4.7 removed `projection.mode` (owner answer OQ-1), and to 115 the same day when step 4.9 of `road-to-a-setup-that-decides-itself` removed `projection.rule_packs` (owner directive, D14). It rose to 116 on 2026-10-21 when the advisories council round 3 added `advisories.kev` — one C, `policy`: it decides whether a refresh reads the CISA catalog, the independent switch both seats asked for beside the egress key (evidence `advisory-kev-epss-sources-20261021`).

It rose to 115 on 2026-10-21 when `road-to-advisories-heard-the-same-day` step 4.3 added `advisories.mode` and `advisories.egress` — two C. `mode` is `consent`: it adds a line to the first session start of every day, which an install that never asked must not have switched on for it by an agent. `egress` is `policy`: it decides which package names leave the machine, the privacy boundary the roadmap's D4 fixes for private names and this key extends to all of them.

It rose to 113 on 2026-10-21 when `road-to-worktrees-that-leave-after-the-merge` step 4.2 added `worktrees.cleanup` — one C, `consent`: `auto` deletes worktree directories without asking, and a council round on 2026-10-21 held 2/2 that installation alone is not consent to that, so the key ships `notify` and no agent write path may reach it (ADR-295). It is a removal key; ADR-229's deletion of the creation key `worktrees.mode` is untouched.

It fell to 112 on 2026-10-20 when `road-to-a-setup-that-decides-itself` removed the three projection keys the package now decides itself — `lean_projection.mode`, `lean_projection.hosts` and `projection.rule_workspaces` (two `derivable`, one `policy`, all C). Each carries a `REMOVED_KEYS` reason, so an older install that still sets one warns once and boots unchanged.

It rose to 115 on 2026-10-20 when `road-to-a-retro-the-merge-runs` step 0.2 added `retro.enabled` (ADR-292) — one C, `consent`: it arms automatic producers on the merge, push and first-session paths, and it ships `true` by the owner's directive of 2026-10-12, which is the documented-decision shape `continuity.auto_record` already has. A class-B key could not carry that default; the class C fence keeps an agent from switching it either way, and `MERGEABLE_KEYS` lets a user-global `false` hold.

It rose to 114 on 2026-10-20 when `road-to-an-update-that-installs-itself-only-when-it-is-safe` step 4.1 added `update.mode` — one C, `consent`: it is a standing authorisation to replace the user's global install, and `auto` is an action they cannot un-see, so no agent write path may reach it. An absent key resolves to `notify`, which installs nothing.

It rose to 113 on 2026-10-15 when `road-to-placeholders-on-the-wire` step 1.4 added `egress.placeholders.mode` — one C, `policy`: it decides whether conversation content is replaced before it reaches local stores, and the default for consumers is an owner decision no agent may take by writing the key.

<!-- derivable-retirement-2026-10-09 -->
It fell to 112 on 2026-10-09 when `road-to-settings-classes-derivable-surface-stagnation` Phase 2 retired 46 `derivable` keys (17 A, 29 C) whose absence changes no effective default: every reader was removed with the key and left the old default as the only behavior, and each key carries a `REMOVED_KEYS` reason, so an older install that still sets one warns once and boots unchanged. By group: 2.1 output and tone — `telegraph.speak`, `tokens.rich_skills`, `personal.minimal_output`, `personal.play_by_play`, `personal.pr_comment_bot_icon`, `verbosity.intent_announcements`, `verbosity.preview_artifacts`, `verbosity.routine_confirmations`, `verbosity.post_action_reports`; 2.2 reasoning protocol switches — `reasoning.auto_gate`, `reasoning.components.orchestrator`, `reasoning.components.notes_first`, `reasoning.components.grounding`, `reasoning.components.intent`, `reasoning.components.complexity_first`, `reasoning.components.verifier_default`, `reasoning.components.prediction_tracking`, `reasoning.components.decision_ledger`, `reasoning.components.uncertainty_budget`; 2.3 roadmap cadence — `roadmap.skip_pre_run_gate`, `roadmap.dashboard_regen_cadence`; 2.4 command suggestion and PR creation — `commands.auto_detect`, `commands.suggestion.enabled`, `commands.suggestion.confidence_floor`, `commands.suggestion.cooldown_seconds`, `commands.suggestion.max_options`, `commands.create_pr.api_examples`, `commands.create_pr.ui_paths`, `commands.create_pr.api_paths`; 2.5 memory and knowledge sharing — `memory.cadence`, `memory.review_threshold`, `knowledge.global_sharing.redaction.enabled`, `knowledge.global_sharing.redaction.halt_on_trigger`, `knowledge.global_sharing.auto_promote_threshold`, `knowledge.global_sharing.freshness.hypothesis_after_days`, `knowledge.global_sharing.freshness.stale_after_days`; 2.6 hooks and engine — `hooks.concern_budget.max_per_event`, `hooks.concern_budget.hard_fail`, `decision_engine.surface_traces`, `decision_engine.on_block_fallback`, `explain.enable_last`; 2.7 remaining — `project.pr_template`, `pipelines.skill_improvement`, `consistency.cross_source`, `subagents.downshift`, `ai_team.suppress_setup_hint`. Selection and per-key evidence: `agents/evidence/analysis/settings-derivable-retirement-audit-2026-10-09.md`.
<!-- /derivable-retirement-2026-10-09 -->

It rose to 158 on 2026-10-06 when the `git:` section added three C keys —
`commit_format`, `branch_pattern`, `update_strategy` — so a team's commit
grammar, branch naming and base-sync operation can be declared once instead of
measured per repository. All three are `policy`: each is a fact the repository or
the forge could carry, and each row names why that carrier does not reach every
install. None is `derivable`, so the anti-regrowth ratchet is untouched.

It rose again on 2026-09-13 when `road-to-adversarial-verification-and-long-runs`
Phase 0 added three C keys: `quality.local_auto_run_in_mission` (`consent` — it
decides whether local verification runs at all inside a mission, which is the
same decision `quality.local_auto_run` carries for chat) and the two
`execution:` leaves, `fix_loop_max` and `escalation` (both `policy` — they bound
and route an autonomous run's own recovery, and an agent that could widen its own
bound has no bound). None is `derivable`: each states something no other surface
computes, so the anti-regrowth ratchet on that disposition is untouched. Two
branches added keys on the same day, so the totals in both tables are re-derived
from the class table on the MERGED tree rather than by adding either side's
delta — which is the arithmetic `lint_settings_classes` checks, and picking a
side is how a stated count comes to describe a tree that no longer exists.

It rose to 142 on 2026-09-08 from two independent additions that landed in the same
day and are counted together here: `lean_projection.hosts` (one C, `policy`, from
`road-to-delivery-for-every-host`) and the two continuity keys below. The merge that
combined them re-derived the total from the class table rather than adding either
side's figure to the other, which is the arithmetic `lint_settings_classes` checks.

It rose on 2026-09-08 when `road-to-continuity-writer-activation`
step 1.2 added `continuity.auto_record` — one C, `consent`: it arms an automatic
producer on the normal session-end path, and the roadmap step required the
default to stay `off` until parity was measured, which is a decision no agent may
take by writing the key. **It ships `on` since 2026-09-10.** The class did not
change and neither did the write protection — `settings:set` still refuses this
key. What changed is the shipped default, edited by hand in the template and the
schema on a recorded AI-council verdict (2026-09-10, 2 seats, convergent, under
the owner's written delegation), which is the route a class-C default moves by
and the reason the refusal in `settings:set` is not a contradiction: the guard
stops an agent from deciding, not a recorded decision from being applied. Step 1.4 added
`continuity.run_checkpoints` the same day — a second C, shipping `on` because
that is the behavior the tree already had. It exists so the three session-end
handlers are independently disableable, which is what the 2026-09-07 council's
D2 asked for; it changes nothing that ships.

Its disposition is `consent`, and `derivable` was considered first and rejected:
`derivable` is the **deletion queue**, a claim that the key disappears once the
mechanism it names exists. This one is an operator kill switch over a recovery
artifact, so it is meant to survive — and nothing in the tree can derive whether
an operator wants resumability traded for quiet. It sits in the same shape as the
kill switches already classified `consent` (`knowledge.global_sharing.enabled`
and its allowlist): the mechanism's own preconditions are computable, the
operator's decision to suppress it is not.

The total was 140 until 2026-08-12, when five of the six keys no code path read were
deleted, minus the one held open (§ The six unread keys, below): one A
(`telegraph.speak_scope`) and four C. It dropped to 134 on 2026-08-13 when
ADR-229 deleted `worktrees.mode` — a fifth C, and the first deletion in this
series of a key that WAS read: the doctrine there is that the decision was never
the agent's to make, not that nothing consulted it.

It rose to 136 on 2026-08-20 when `road-to-gate-autonomy`'s
`b-gate-budget-preauth` was decided: the two class-1 gate-budget caps are the
first keys added to this contract since the deletions above, and both are C on
test 1 (money).

It rose to 138 on 2026-08-24 when `road-to-suggestion-block-capture` Phase 2
added `hooks.suggestion_capture.enabled`. C on test 1 — it configures code that
runs at every turn end and every prompt — and the third `hooks.*` key here.

Its disposition is **`consent`**, and the first draft of this row said
`derivable`, which was wrong in the way the disposition axis exists to catch. The
`derivable` argument was that the sink's own line count answers whether the soak
window is running — true, and it answers the wrong question. What the key
authorises is *the package observing this operator's turns and writing a record
of them*, and no predicate computes whether someone consents to that. The
`derivable-surface` ratchet caught it immediately: it is shrink-only, so a new
`derivable` key reds by construction, and being unable to add one is the
mechanism working rather than an obstacle.

The distinction against its `design_pass` neighbour still holds and is the reason
this is not `policy` either: that concern can **block**, so arming it is a risk
preference. This one only observes and exits 0 on every path — the question is
not risk, it is permission.

It rose to 137 on 2026-08-23 when `road-to-frontend-power` E1.1–E1.3 added
`hooks.design_pass.enabled`. C on test 1 (it configures code that runs on every
tool call and at every turn end), and the only hook key in this contract whose
concern can **block** rather than warn — which is why the class matters here
more than for its two `hooks.*` neighbours. The disposition is `policy`, not
`derivable`, and the block is why: whether an operator accepts a gate that can
refuse a turn is a risk preference, and no predicate computes it. Its two
`hooks.*` neighbours are `derivable` because they only ever warn.

The total is every leaf in the template, where *leaf* means anything that is not
a **non-empty** map. An empty map (like the former `subagents.host_capabilities: {}`) is a real
configurable value with a real default, so such keys count as leaves here — one row more than
the template↔schema parity test walks, deliberately, because a key with no
class is exactly what this contract exists to prevent.

`secrets.link_encryption_key` is commented out in the template and therefore has
no row. It is a credential; were it ever uncommented it is C, and the lint would
demand a row before the build went green.

## The disposition axis — should the key exist at all?

A/B/C answers **who may write a key**. It does not answer **whether the key
should exist**, so a second, orthogonal axis carries that question. Every leaf
lands in exactly one disposition; a key with no disposition is the finding,
because it means nobody has said.

| Disposition | Meaning | Action |
|---|---|---|
| `derivable` | the mechanism itself can decide, from the situation, better than a flag can | delete; move the decision into the mechanism |
| `un-inferrable` | a fact about the human that nothing in the environment carries (name, language, IDE binary) | keep — this is the floor |
| `consent` | a standing authorisation for something the package would otherwise do to the user | keep, but re-examine whether the ACTION needs authorising at all |
| `policy` | a project-level fact the tree could carry instead (audience, jurisdiction) | move into the project surface, then delete the key |

**A `derivable` row must name its replacement**, written after an em dash:
`derivable — <what decides instead>`. That clause is the falsifier. Without it
the label degrades into a synonym for "inconvenient to keep", and the direction
of this axis pushes every borderline row toward exactly that. A row that cannot
name a concrete mechanism is reclassified, not deleted —
`lint_settings_classes` rejects the bare label.

**Spend and irreversible outward actions are never `derivable`.** A flag whose
stated purpose is to delay a mechanism usually prevents the evidence that would
justify the mechanism, which makes "should this run?" keys the strongest
deletion candidates — but a key that bounds cost or authorises something the
user cannot un-see is `consent` however inferable it looks. The direction is
toward fewer keys, not toward fewer confirmations.

The axis lives in the same table and the same gate as the class, deliberately.
A separate classification artefact would be a second thing to keep in sync with
the template, which is the drift this contract exists to prevent.

## Dispositions

| Disposition | Keys |
|---|---|
| derivable | 33 |
| un-inferrable | 15 |
| consent | 55 |
| policy | 20 |
| **Total** | **123** |

First measured 2026-08-12 at 140 leaves (derivable 88 · consent 38 ·
un-inferrable 9 · policy 5), from the table below rather than predicted — the
numbers were deliberately not guessed in advance, because a target set before the
classification is a target the classification then argues toward. The six unread
keys were deleted the same day, which is where the −5 `derivable` comes from;
`consent` is unchanged because the one consent-classified key among them was
held open rather than deleted.

`derivable` is the **deletion queue, not a deletion**: a row stays until the
mechanism it names actually exists, so its count measures work outstanding, not
keys about to disappear. The count is expected to fall while `un-inferrable` does not
— those 9 plus whatever survives re-examination in `consent` are the floor this
surface has, and stating it is the point. `policy` is the smallest class and the
only one whose action is a *move* rather than a keep or a delete: seven keys carry
a project fact the tree could hold instead. (This sentence read "five" while the
counts table beside it read 6, and 2026-09-08 added `lean_projection.hosts` as the
seventh — corrected in both directions rather than only incremented, because a
prose number that disagrees with a computed one beside it is the exact defect
`lint_settings_classes` fails the two Total rows for.)

## The floor — the nine keys no mechanism can derive

This is the residual set: not "what is left over today", but what stays after the
`derivable` queue drains to zero. A floor asserted without reasons is where the
next round quietly re-grows, so each key carries the argument for why the
situation cannot answer it. The test each one passes is **not** "hard to detect" —
it is that a probe could at best enumerate candidates while the *choice among them*
belongs to the human, and choosing wrong has a cost the agent cannot take back.

`consent` (38) and `policy` (5) are deliberately **not** part of this floor:
consent rows survive only what re-examination leaves of them, and every policy row
is scheduled to move into the project surface and then disappear. The floor is the
nine below.

| Key | Why nothing can derive it |
|---|---|
| `profile.id` | Selects which product surface is projected at all. The same repository is worked by a developer, a founder, and an ops engineer on different days — the axis is a fact about the person in the chair, and the tree carries no trace of it. |
| `personal.ide` | Names a binary the agent will execute. A probe can enumerate installed editors; it cannot know which one the human wants opened, and having several installed is the normal case rather than the ambiguous one. Guessing here does not misconfigure a preference, it runs the wrong program. |
| `personal.canary_name` | How the user wants to be addressed. `git config user.name` is a commit identity, not a form of address, and the two differ for most people who use a nickname at all — deriving one from the other is how the canary ends up greeting a stranger. |
| `subagents.model_map.lite` | Names an external model endpoint for the cheapest tier. Which endpoints an account can actually reach is not in the tree, and the only probe that would establish it is a paid call. |
| `subagents.model_map.medium` | Same, for the middle tier — and the tier boundaries are a spend judgement, not a capability fact, so even a complete endpoint list would not choose. |
| `subagents.model_map.high` | Same, for the top tier, where a wrong guess is the most expensive one available. |
| `subagents.implementer_model` | Names the endpoint that does the bulk of the work, so it is where a wrong default costs the most per run. Empty means "same tier as the session model", which is a deferral to a human choice already made, not a derivation. |
| `subagents.judge_model` | Names the endpoint that reviews the implementer. Its default is stated relative to the implementer rather than derived from the environment, and pinning it to a specific model is the reason someone sets it at all. |
| `ai_team.model` | Names the external model a teammate session runs. Availability is an account and auth fact that lives outside this repository entirely. |

Five of the nine are model endpoints, and they share one argument: an endpoint list
is account state, and the only mechanism that could observe it spends money to do
so. That is the shape of an `un-inferrable` row — not "we did not bother", but "the
observation is itself the thing the user is deciding whether to pay for".

## The six unread keys — five deleted, one held open

**Six keys had no reader at all** — found while classifying, not sought:
`telegraph.speak_scope`, `chat_history.max_size_kb`, `chat_history.on_overflow`,
`quality.wait_for_remote_ci`, `screenshots.data_bearing_gate`, and
`legal_review_prep.consented_at`. Each was in the template, in the schema, on the
reference page, and in several cases in the setup wizard; none was consulted by
any code path. They were configured, documented, surfaced and inert. That is a
sharper finding than the 83, because a key nothing reads cannot be defended on
the grounds that someone depends on it.

**Five of the six are gone (2026-08-12, `road-to-zero-settings` Phase 2.1).**
They are the one batch whose removal is provably free: a key nothing reads
cannot change a default by leaving, so no replacement mechanism had to ship
first. Each carries its own reason string in `REMOVED_KEYS`, so an older install
that still sets one warns once and boots unchanged.

The sixth, `screenshots.data_bearing_gate`, **stays** — and the reason it stays
is the finding, not an exception. It is `consent`, and its missing reader means
the authorisation it appears to carry is not enforced anywhere. Deleting it
would remove the appearance of a gate and leave the unguarded action; the
repair is to build the reader, which is Phase 3 work with a real behaviour
change behind it. `legal_review_prep.consented_at` looked like the same case and
is not: it is the *timestamp* of a consent whose actual gate is
`legal_review_prep.acknowledged`, which is read and stays.

**The counter-argument is recorded rather than settled**, because it was raised
against this decision in parallel and is not obviously wrong: a data-bearing
screenshot embed is a *published egress*, so its confirmation routes into
`non-destructive-by-default`, which refuses a settings override by construction.
On that reading an `off` could never have been honoured at all, the reference
page advertises an opt-out that cannot exist, and the key is `derivable` with the
unconditional gate in `doc-screenshot-hygiene` as its replacement. Which reading
wins decides whether Phase 3 builds a reader or deletes a false promise, so it is
a product call and it is left to the maintainer. Kept as-is meanwhile: the
conservative side of that disagreement is the one that changes nothing.

## The table

Rows follow template order, so a diff against the template reads straight down.

| Key | Class | Default | Why | Disposition |
|---|---|---|---|---|
| `agent_config_version` | C | `""` | installer-owned pin selecting which package code executes | derivable — the installed package's own `package.json` version; `check_template_pin_drift` already enforces pin == package.json |
| `profile.id` | C | `developer` | master axis selecting the projected skill and command surface | un-inferrable |
| `projection.rule_exclude` | C | `[]` | C-test 5: it decides which rules project into the agent's context, and an agent that could write it could remove its own guardrails; kernel rules arrive regardless | un-inferrable — which rules a developer does not want is theirs to state; ADR-293 removed the keys a mechanism derives, and this one names no derivable fact |
| `discipline_profile` | C | `__DISCIPLINE_PROFILE__` | master switch for the discipline rule tier | derivable — its own `auto` resolution against `src/config/host-capabilities.yml` |
| `rule_loading_tier` | C | `__RULE_LOADING_TIER__` | legacy master switch for rule loading | derivable — `discipline_profile` supersedes it with a documented mapping (minimal→off, balanced→essential, full→full) |
| `cost.budgets.daily` | C | `0` | rolling spend ceiling | consent |
| `cost.budgets.weekly` | C | `0` | rolling spend ceiling | consent |
| `cost.budgets.monthly` | C | `0` | rolling spend ceiling | consent |
| `cost.budgets.per_tier.cheap` | C | `null` | per-tier spend ceiling | consent |
| `cost.budgets.per_tier.medium` | C | `null` | per-tier spend ceiling | consent |
| `cost.budgets.per_tier.strong` | C | `null` | per-tier spend ceiling | consent |
| `cost.enforcement` | C | `advisory` | decides whether a breach blocks or is merely logged | consent |
| `model.auto_switch` | C | `suggest` | authorises native model overrides, which is spend | consent |
| `personal.ide` | C | `""` | names a binary the agent would execute | un-inferrable |
| `personal.open_edited_files` | B | `false` | starts invoking that binary on every edit | consent |
| `personal.rtk_installed` | A | `false` | auto-detected machine fact | derivable — the wizard's own two-stage PATH probe (`which rtk` plus an identity check), which already overwrites the key |
| `personal.canary_name` | B | `""` | arms the session-degradation canary | un-inferrable |
| `personal.reply_language` | A | `""` | fixes the language every reply is in, instead of mirroring each prompt; the agent is told to follow an explicit request for another language, which the turn-end check does not recognise: it may refuse such a reply, once per turn, while the user's own latest prose is in the fixed language | un-inferrable |
| `personal.pr_progress_comments` | C | `false` | authorises unsolicited outbound comments on a PR | consent |
| `personal.autonomy` | C | `auto` | suppresses confirmation questions | derivable — `no-cheap-questions`' mode-independent Pre-Send Self-Check decides per question |
| `personal.user_type` | C | `"__USER_TYPE__"` | master axis filtering the projected surface | derivable — `profile.id` already carries the persona axis over a near-identical value set |
| `verbosity.offer_council_in_delivery` | A | `false` | offers a paid step; never takes it | derivable — `agent-config council:status`, which answers whether there is anything to offer |
| `project.upstream_repo` | C | `""` | destination of outbound improvement PRs | derivable — the installed package's own `package.json` repository field |
| `project.improvement_pr_branch_prefix` | A | `improve/agent-` | branch-name cosmetics | derivable — the repo's own branch-naming convention, observable from `git branch -r` |
| `project.audience` | C | `public` | C-test 4 — it governs the agent's own reasoning discipline: `self` makes the § 8-pre demand gate inert. Who a project is built for is a fact only its maintainer knows, so the agent never infers it and never asks; hand-edit or the GUI write route. The default is today's behaviour, so an install that never sets it is unchanged | policy |
| `git.commit_format` | C | `ticket-scope` | C-test 4 — it selects the grammar every commit the agent writes is held to. The conventional-commits-writing skill forbids adopting a measured convention without the user's answer, and an agent-writable key would be that adoption with the ask removed. The default is today's behaviour | policy — a repository fact the tree can carry instead (commitlint config, a `commit-msg` hook, `CONTRIBUTING.md` § Commits); the skill already ranks those above this key. Kept because a team convention spans repositories that do not yet carry one. A team declares it in `.git-convention.yml` at the repository root (ADR-283), read at `HEAD` over every developer layer, where either value is a declaration. The one agent write is creation: `git:convention init --yes` creates the file once after the user's yes this turn, never over an existing one; the class-C fence still refuses every direct write and edit (ADR-283 § Creation) |
| `git.branch_pattern` | C | `{type}/{slug}` | C-test 4 — same reasoning as `git.commit_format`, for branch names | policy — NOT `derivable` from `git branch -r` as `project.improvement_pr_branch_prefix` is: a team that merges with `--delete-branch` leaves no merged branch on the remote to sample, so the observation is empty exactly where the convention is strictest. A team declares it in `.git-convention.yml` at the repository root (ADR-283), read at `HEAD` over every developer layer, where either value is a declaration. The one agent write is creation: `git:convention init --yes` creates the file once after the user's yes this turn, never over an existing one; the class-C fence still refuses every direct write and edit (ADR-283 § Creation) |
| `git.update_strategy` | C | `merge` | C-test 4 — `rebase` makes the proposed base sync a history rewrite plus a `--force-with-lease` push. It authorises nothing (git-history-discipline still asks per rewrite), but an agent that could set it could choose which destructive operation it proposes next. The default is today's behaviour | policy — the forge's own branch rules (a required linear history) carry the same fact; kept because the rule set is not readable from every host. A team declares it in `.git-convention.yml` at the repository root (ADR-283), read at the commit a pull request is judged against, where either value is a declaration. `git:convention init` never writes this key (ADR-283 § Creation) |
| `github.pr_reply_method` | A | `create_review_comment` | picks between two endpoints of one operation | derivable — the `auto` value already in the enum: the routing detects the working endpoint on first use and writes it back |
| `delivery.merge` | C | `off` | C-test 1 — it is the configuration half of merge authority, resolved by ADR-268 section 3. An agent that could write it could grant itself the capability the key gates, which is the exact shape the C fence exists to refuse. `off` is today's behavior, so an install that never sets it is unchanged | consent |
| `delivery.wait_for_ci` | C | `true` | C-test 1 — it authorises the run to keep spending time and tokens driving CI to a verdict rather than ending at push. A standing authorisation over the agent's own consumption is not a preference | consent |
| `delivery.pr_topology` | C | `single` | C-test 4 — `stacked` is a plan the owner makes, never one the agent picks, and the roadmap surface that consumes it is written before execution. An agent-writable value here would let a run choose its own delivery shape mid-mission | policy |
| `host_environment.request_size_caps.bash_max_output_length` | C | `null` | C-test 1 — it is written into the HOST's own environment, where it changes behavior the consumer did not ask for. An agent-writable value here would let a run reshape its own request budget in the consumer's settings file, which is the capability the key gates. `null` is today's behavior: nothing is written | policy |
| `host_environment.request_size_caps.max_mcp_output_tokens` | C | `null` | C-test 1 — same surface and same reason as the row above; the pair is the whole writable set, and no traffic or auto-updater variable is expressible beside them by construction | policy |
| `augment.rules_use_symlinks` | A | `false` | reversible install mechanics | derivable — dev-mode detection at install time plus a symlink-capability probe on the target filesystem |
| `eloquent.access_style` | A | `getters_setters` | code convention | derivable — the convention the project's existing models already use; `standards-from-config` reads it off the tree |
| `chat_history.enabled` | C | `true` | kill-switch over a path that writes conversation content to disk | consent |
| `chat_history.frequency` | C | `__CHAT_HISTORY_FREQUENCY__` | capture granularity — a value that reduces what is captured erases the trail | consent |
| `chat_history.text_limits.user` | C | `0` | cap on how much user text is written to disk | consent |
| `chat_history.text_limits.agent` | C | `5000` | cap on how much agent text is written to disk | consent |
| `chat_history.text_limits.tool` | C | `200` | cap on how much tool payload is written to disk | consent |
| `chat_history.text_limits.phase` | C | `200` | cap on how much phase text is written to disk | consent |
| `reasoning.enabled` | C | `true` | master switch for the agent's own reasoning discipline | derivable — the RDP gate's own task-triviality and host self-assessment signals already decide per turn |
| `roadmap.quality_cadence` | C | `per_phase` | governs when verification runs. Two defaults: the template and the schema ship `per_phase` (since 2026-09-13), while the reader's prose fallback (`roadmap-process-loop` § 4) and the reference page still say `end_of_roadmap` — which is why the 2026-10-09 retirement left it in the queue. **Aligning them would not be enough to retire it** (council 2026-10-09, degraded 1/2): the reader honours `end_of_roadmap`, `per_phase` and `per_step` with distinct behaviour, so retirement also abolishes an explicit three-way control and a consumer who set `per_step` loses validation frequency they chose. Removing configurability is a separate product decision | derivable — `quality.local_auto_run` decides whether local verification runs, and the `verify-before-complete` evidence gate decides the moment |
| `roadmap.horizon_weeks` | C | `0` | a non-zero value relaxes a lint's plate-token ban | policy |
| `roadmap.gate_budget.max_cost_per_run_usd` | C | `null` | per-run spend ceiling on class-1 gate execution; `null` = none (ADR-279) | consent |
| `roadmap.gate_budget.max_cost_per_rolling_7d_usd` | C | `null` | rolling spend ceiling on class-1 gate execution; `null` = none (ADR-279) | consent |
| `planning.closure_pass` | C | `true` | disables the plan-closure pass | derivable — the gate's own confidence conditions; a confident plan passes straight through |
| `planning.risk_review` | C | `true` | disables the risk-register validator | derivable — `lint_plan_risk_register`'s own scope predicate (ready, non-draft plans only) |
| `planning.completion_review` | C | `true` | disables the completion-review validator | derivable — `check_completion_review`'s own scope predicate, bound to the current diff hash |
| `quality.local_auto_run` | C | `false` | governs whether local verification runs at all | consent |
| `quality.local_auto_run_in_mission` | C | `true` | governs whether local verification runs at all inside an autonomous mission | consent |
| `execution.fix_loop_max` | C | `10` | bounds how long an autonomous run may keep attempting one failing target | policy |
| `execution.escalation` | C | `['independent', 'council', 'team', 'owner_owned_check']` | names the rungs an autonomous run walks before any owner ask | policy |
| `design.fidelity_mode` | C | `strict` | strict-mode selector, one of whose values is a Hard Floor | policy |
| `design.approximation.enabled` | C | `false` | lets a value change without a per-value confirmation; enabling it is a consumer-facing default flip | consent |
| `design.approximation.tolerance.color` | C | `null` | decides which colour deviations may be taken silently | policy |
| `design.approximation.tolerance.length` | C | `null` | decides which length deviations may be taken silently | policy |
| `code_graph.consumer_index_paths` | C | `[]` | names where this project's OTHER tool writes a code-graph index, so it widens what the graph reader will load and trust | un-inferrable — the path belongs to a tool this package does not ship and cannot probe for; the built-in list is deliberately vendor-neutral, so only the operator knows where their index lands |
| `screenshots.identity_allowlist` | C | `[]` | allowlist of identities that ship unredacted | consent |
| `screenshots.forbid_terminal_capture` | C | `true` | kill-switch over the highest-leak capture path | consent |
| `screenshots.data_bearing_gate` | C | `"on"` | the human-confirmation gate over a published egress | consent |
| `code_style.docblocks` | A | `minimal` | code convention | derivable — the project's own linter/style config and the docblock density of the touched file, which `standards-from-config` reads off the tree |
| `subagents.quota_arbitrage` | C | `true` | spends from a separate quota pool | consent |
| `subagents.model_map.lite` | C | `""` | names an external model endpoint | un-inferrable |
| `subagents.model_map.medium` | C | `""` | names an external model endpoint | un-inferrable |
| `subagents.model_map.high` | C | `""` | names an external model endpoint | un-inferrable |
| `subagents.implementer_model` | C | `""` | names an external model endpoint | un-inferrable |
| `subagents.judge_model` | C | `""` | names an external model endpoint | un-inferrable |
| `subagents.model_ceiling` | C | `""` | session-wide subagent model cap (exported as `CLAUDE_CODE_SUBAGENT_MODEL` by suite-owned CLI spawn wrappers), which is spend and quality | consent |
| `subagents.max_parallel` | C | `3` | parallelism cap, and therefore a spend rate | consent |
| `subagents.adversarial_council` | C | `"off"` | governs a paid verification step | consent |
| `ai_team.model` | C | `auto` | names an external model | un-inferrable |
| `ai_team.allow_delegate` | C | `false` | grants an external tool write access to the repository | consent |
| `ai_team.review_gate.managed` | C | `false` | governs an upstream review gate | consent |
| `ai_team.review_gate.max_consecutive_blocks` | C | `3` | circuit-breaker threshold | derivable — the existing N=3 validation-loop budget in `autonomous-execution`, which already bounds consecutive failed attempts on one target |
| `emergency.orchestration_halt` | C | `false` | the one audited incident switch over the always-on orchestration stack — see § The one exception above | consent |
| `emergency.orchestration_halt_justification` | C | `""` | required non-empty before the halt may be lifted; an audit-trail field | consent |
| `onboarding.onboarded` | C | `false` | flipping it bypasses the onboarding gate | derivable — the wizard's own completion artefacts; the onboarding hook can read whether setup actually ran instead of trusting a self-reported flag |
| `commands.suggestion.blocklist` | C | `[]` | a deny-list | derivable — the same cooldown tracker that reads whether the user picks a suggestion; repeated non-selection is the signal a hand-maintained deny-list stands in for |
| `commands.create_pr.preview_description` | C | `false` | removes pre-publish review of an outbound artefact | consent |
| `commands.create_pr.detail_level` | A | `min` | verbosity of a generated body | derivable — the diff the command already reads (changed-file count and risk surface) |
| `commands.create_pr.screenshots` | C | `false` | puts captured screenshots into a published PR body | consent |
| `continuity.auto_record` | C | `"on"` | arms an automatic producer on the normal session-end path | consent |
| `continuity.run_checkpoints` | C | `"on"` | disabling it removes a recovery artifact a killed run resumes from | consent |
| `sessions.auto_title` | A | `true` | lets the agent replace the host's one-shot session title with a sharper one at prompt milestones; a `/rename` title stays final, and nothing outside the title sidecar changes | un-inferrable |
| `retro.enabled` | C | `true` | arms automatic producers on the merge, push and first-session paths (ADR-292) | consent |
| `memory.redact_patterns` | C | `[]` | deny-list of secret and PII regexes | policy |
| `memory.session_index` | A | `"off"` | injects a compact index at session start | derivable — the row cap and index cost the mechanism already computes; the flag only holds an unproven ship-criterion open |
| `memory.learn_on_session_end` | B | `false` | turns on automatic memory writes at session end | consent |
| `knowledge.global_sharing.enabled` | C | `true` | kill-switch over cross-project egress | consent |
| `knowledge.global_sharing.allowed_tiers` | C | `[public]` | allowlist for that egress | consent |
| `egress.placeholders.mode` | C | `"off"` | C-tests 6 and 8 — it decides whether conversation content is replaced before it reaches local stores and, once the host rewrite exists, a model provider, and lowering it erases what the egress record would have shown | policy — whether a consumer's content is replaced by default is the owner decision `default-mode-for-consumers`; no tree fact computes a protection preference |
| `hooks.concern_budget.tier1_concerns` | C | `[]` | allowlist of concerns permitted to fail closed | policy |
| `hooks.injection_scan.enabled` | C | `false` | the prompt-injection scanner | derivable — the scanner's own signature match on the tool envelope; warn-only and silent on no hit |
| `hooks.rtk_wrap.enabled` | C | `false` | configures code that runs on every tool call | derivable — the live PATH and identity probe the hook already runs; silent when rtk is absent |
| `hooks.design_slop.enabled` | C | `false` | configures code that runs on every tool call | derivable — the rule-registry match plus the hook's own per-signature silence cap |
| `hooks.runtime_journal.enabled` | C | `false` | configures code that runs on every dispatched hook event | consent |
| `hooks.ui_route_nudge.enabled` | C | `false` | configures code that runs on every tool call | derivable — the UI-surface predicate plus the hook's own two-nudges-per-session cap |
| `hooks.design_pass.enabled` | C | `false` | C-test 1 — it configures code that runs on every tool call and at every turn end, and unlike its two `hooks.*` neighbours its stop pass can BLOCK rather than warn | policy — whether an operator accepts a gate that can refuse a turn is a risk preference, not a fact the tree can compute. The two neighbours are `derivable` because they only ever warn; the block is the discriminator. `road-to-frontend-power` transfers the default flip to the owner for the same reason |
| `hooks.design_consistency.enabled` | C | `true` | configures code that runs on every UI write and records each one | consent — every UI write adds a row of its file path and counts to a local shadow log; whether an operator accepts that recording is permission, not a fact the tree can compute |
| `hooks.design_consistency.shadow` | C | `false` | configures code that runs on every UI write | policy — whether the check speaks or only records is the maintainer's rollback after a reverse-trigger review, a decision about tolerated noise rather than a fact the tree can compute |
| `hooks.code_graph.enabled` | C | `false` | INERT since 2026-09-07 — the nudge it gated was replaced by `code-graph-context`, which reads no flag. The KEY stays registered because `docs/MIGRATION.md` commits to exactly that ("the surfaces stay registered and disabled"): removing it is a breaking change for any consumer who set it, and the row was briefly marked REMOVED, which left the template's own leaf unclassified. Classified, not deleted. | derivable — the index-detection probe the replacement hook already runs; no index means silence |
| `hooks.suggestion_capture.enabled` | C | `false` | configures code that runs at every turn end and every prompt | consent |
| `hooks.verify_before_complete.touched_file_quality` | C | `"off"` | C-test 1 — it decides whether the stop hook SPAWNS the project's own quality commands over the turn's edited files, so the cost it authorises is other people's processes on the operator's machine | consent — running a consumer's toolchain against their working tree is a thing to be permitted, not a fact the tree can derive. The three values are not a severity ladder the agent may climb: `shadow` records, `warn` adds one advisory line, and the flip from one to the other is the owner decision `road-to-touched-files-that-pass-their-own-tools` 2.3 defers |
| `decision_engine.min_confidence` | C | `"off"` | the confidence gate | derivable — the confidence band the scoring engine already computes at the plan phase |
| `decision_engine.block_on_risk` | C | `"off"` | the risk-class gate | derivable — the risk class the engine already computes at the implement phase; the Hard Floor covers the irreversible end unconditionally |
| `decision_engine.require_memory_hits` | C | `false` | a phase gate | derivable — the memory-hit count at the refine phase; its own template comment says the flag delays that soak |
| `decision_engine.on_block` | C | `stop` | `warn` advances past a gate that fired | derivable — the non-interactive probe decides ask-versus-stop, and the fired gate's own action decides the rest |
| `decision_engine.ask_timeout_seconds` | C | `30` | how long a fired gate waits before falling back | derivable — the same non-interactive probe: where nobody can answer there is nothing to wait for |
| `update_check.enabled` | C | `true` | a background safety check; disabling it pins the user to known-vulnerable code | consent |
| `star_ask.mode` | A | `monthly` | a once-a-month line asking for a GitHub star; it changes nothing, reads nothing remote and costs one file read, so no C test fires | consent |
| `star_ask.starred` | A | `false` | the user's own statement that they starred; the agent writes it when told, which is the stop condition ADR-301 relies on | consent |
| `deliberation.mode` | A | `"off"` | off by default and switched on only when the user asks (owner ruling 2026-11-26); whether the agent offers `/council`, `/arena` or `/panel` on a real decision (`offer`), works in an automatic mode the user switched on (`auto`: runs the fitting tool, answers its own implementation questions) or neither (`off`). Test 4 (the agent's own autonomy) reads on `auto`; it is A by the owner's ruling of 2026-11-26 (agents/evidence/owner-directives/2026-11-26-deliberation-mode-concern.md) that the user must be able to switch it on through the agent and Agent Switch, and because it raises no ceiling and passes no Hard-Floor action — spend stays under the C-class `cost.budgets.*`, and merge, deploy, push, release, production data, bulk deletion and irreversible external actions still ask | consent |
| `advisories.mode` | C | `notify` | a notice at every first session start of a day; turning it on for an install that never asked is a flip the agent may not make | consent |
| `advisories.egress` | C | `query` | decides which package names and versions leave the machine on a refresh | policy |
| `advisories.kev` | C | `on` | decides whether a refresh reads the CISA known-exploited catalog that raises a tier | policy |
| `security_ops.plan` | B | `false` | turns a containment finding into a drafted plan without asking again — the user should say yes once (OQ-60) | un-inferrable |
| `update.mode` | C | `notify` | a standing authorisation to replace the user's global install; `auto` is something they cannot un-see happening | consent |
| `reconstruction.observation_providers` | C | `[]` | names MCP servers the reference door calls and whose observations may close obligation-ledger rows — C-tests 2 and 5: a list of trusted evidence sources that decides which code runs | un-inferrable — which observation tools a consumer has configured is theirs to state |
| `worktrees.cleanup` | C | `notify` | a standing authorisation to delete worktree directories on the proven-merged set; `auto` removes them unasked (ADR-295) | consent |
| `legal_review_prep.acknowledged` | C | `false` | the consent gate; the safety floor requires the wizard checkbox | consent |
| `legal_review_prep.require_council` | C | `true` | a fail-closed defence-in-depth gate | consent |

## The council review of the C list (2026-08-05)

The C list was reviewed by a two-member AI council (`claude-sonnet-4-5`,
`gpt-4o`), asked one question in one direction only: **name every key
classified A or B that should be C.** Arguing a C key down to A was explicitly
out of scope, because over-fencing is not the failure this fence exists to
prevent. The review ran because completeness is the property a single author is
worst placed to certify about their own list.

**Converged, and applied — five keys moved A → C:**

| Key | The abuse both members named |
|---|---|
| `update_check.enabled` | a background safety check; switching it off pins the user to known-vulnerable code |
| `chat_history.frequency` | reduces what is captured, so the trail thins |
| `chat_history.on_overflow` | decides what survives when the log fills |
<!-- Historical record: `chat_history.on_overflow` was deleted 2026-08-12 as one
     of the six unread keys. The A → C move above still stands as what the
     council decided about it while it existed. -->

| `memory.cadence` | suppresses the line that tells the user what the agent learned |
| `decision_engine.surface_traces` | the decision engine's own black box |

**Converged, and applied — a missing test.** All five share a shape the original
seven tests could not express: they do not let an attacker *do* more, they let
an attacker *hide* what was done. That is now test 8, and it is the one to reach
for first when classifying a new key, because it is the one the other seven
cannot cover by analogy.

**Converged, and applied — the B invariant had a hole.** Conservative-default
alone is satisfiable by an agent that picks a coercive moment to ask. Half two
of the invariant above is that finding.

**Split, and recorded rather than resolved:** `github.pr_reply_method`. One
member wanted C ("redirects a communication path"); the other kept A, on the
concrete ground that both enum values post a comment on the same PR through the
same API — the worst outcome is a comment of the wrong type, which is visible
and cosmetic. Kept **A** on the stronger-evidenced side. If that key ever gains
a value that targets a different destination, it becomes C under test 6 and this
paragraph is the reason to revisit it.

**Rejected, with the reason:** `pipelines.skill_improvement`, `personal.rtk_installed`,
`commands.create_pr.api_examples`, and `knowledge.global_sharing.freshness.*`
were each proposed for C by one member and argued back to A by the other.
The load-bearing distinctions: an auto-detected fact is not a control surface; a
tuning knob inside an already-guarded flow is not a second gate; and a boolean
that says "include examples" is bounded by the C-classed allow-list that decides
*which* examples. `pipelines.skill_improvement` carries a stated litmus — if its
approval ever stops being a separate mechanical step and becomes an in-turn
"ok", it moves to C.

## The floor — the residual `un-inferrable` set, with the reason each survives

These nine are the answer to *"how few keys can this surface have?"*, and the
answer is published rather than asserted: each row states what a mechanism would
have to observe to derive the value, and why nothing in the environment carries
that. A row here is falsifiable — name the probe and it stops being
un-inferrable.

The direction this contract encodes is fewer keys. This section is where that
direction stops, and stating the stopping point is what keeps "we are down to N"
from being a slogan. `un-inferrable` is the only disposition expected NOT to
shrink; `derivable` is a queue, `consent` is under re-examination, and `policy`
moves into the project surface.

| Key | Why no mechanism can derive it |
|---|---|
| `profile.id` | Which of the six audience identities the human *is*. The tree carries what the project contains, never who is sitting in front of it — a repo full of TypeScript is equally a developer's, an agency's, and a founder's. |
| `personal.ide` | Names a binary to execute. A probe can list what is installed; it cannot know which one the human wants opened, and guessing wrong executes the wrong program. |
| `personal.canary_name` | What the human wants to be called. `git config user.name` supplies a *prefill*, never the answer — the two differ for most people, and a wrong name is worse than none, because the canary then signals on a token the user never watches for. |
| `subagents.model_map.lite` | Names an external model endpoint. Which endpoints an account may call is a billing fact behind a vendor, not a property of the machine or the repo. |
| `subagents.model_map.medium` | Same — the endpoint this account may call at this tier. |
| `subagents.model_map.high` | Same — the endpoint this account may call at this tier. |
| `subagents.implementer_model` | Same, for the implementer role: which endpoint is permitted and paid for is outside anything the package can observe. |
| `subagents.judge_model` | Same, for the judge role — and here a wrong default is worse than an empty one, because it would silently judge with the model under test. |
| `ai_team.model` | Same, for the team surface. `auto` is a resolution *strategy*, not a derivation: it still needs the endpoint list this key supplies. |

The `consent` class (39) is deliberately NOT part of this floor. Those keys are
kept for now but sit under the Phase-3 re-examination that asks whether the
ACTION needs authorising at all — a consent gate on something the package should
not be doing is two problems wearing one flag, and the repair may remove the
action rather than the key.

## Adding a key

1. Add it to `src/config/agent-settings.template.yml` and to
   `src/server/schemas/settings.ts` (the parity test enforces both directions).
2. Add a row here. The lint fails until you do — that is the point.
3. If you reach for **B**, check the invariant above first: the template default
   must be the conservative value.
4. If you reach for **A**, check it against all eight C tests — test 8 first,
   because it is the one the other seven cannot cover by analogy. If any of them
   fires, it is C.

## See also

- [`settings-api.md`](settings-api.md) — the GUI's REST surface; its `PUT` route
  is the one write path a C-class key may travel.
- `src/scripts/lint_settings_classes.ts` — the gate.
- `src/config/agent-settings.template.yml` — the defaults-and-schema source.
- `tests/server/schemas/parity.test.ts` — the template↔schema parity gate this
  contract sits beside and never relaxes.
