---
model_tier: inherit
name: roadmap-create
produces_roadmap: true
pack: product-basic
visibility: internal
cluster: roadmap
sub: create
skills: [agent-docs-writing]
description: Interactively create a new roadmap file in agents/roadmaps/
suggestion:
  eligible: false
  rationale: "Cluster sub-command — reached via its cluster head's routing or its explicit /cluster:sub name; not independently suggested (surface-consolidation)."
workspaces:
  - agent-config-maintainer
packs:
  - meta
---

# /roadmap create
## Instructions

### 0. Confidence gate (Gate C)

Before anything else, run the plan-confidence gate per
[`plan-confidence-gate`](../../contexts/execution/plan-confidence-gate.md):
read `planning.closure_pass` (missing = `true`), do the codebase
lookup, and assess the four 95%-conditions against the seed.

- **Confident** (all four hold) → emit the single marker line and continue
  with step 1.
- **Uncertain** → route into `/challenge-me vision` with the ask as seed
  (inline degrade protocol when the command is unavailable); the resulting
  pitch pre-fills steps 3–4, and the C→R1 handoff state is written per the
  context doc so the risk-review step re-asks nothing.
- **Explicit user bypass** ("just write it") → skip the gate for this turn;
  count the bypass.

### 0b. Context probe — before step 1

```bash
agent-config roadmap:context
```

Run it before gathering any content, and surface its hits to the user as ONE
list:

- an `agents/tmp/` inbox note on the same topic (names only — the probe never
  reads the bodies);
- a sibling roadmap in `later/`, `stubs/`, `archive/` or the active set whose
  slug or title shares the topic;
- an open PR touching the paths the new roadmap would cite.

This is the axis step 6's collision check cannot reach. That check is a
recursive `find -iname`, so it already covers `later/`, `stubs/` and `archive/`
— **lexically**. Same topic under a different name passes it clean, and the
probe is the semantic half.

Naming an overlap is **required**, not optional, and it is coordination rather
than content generation — see the amended rule below.

**Then write the `relates:` block from the hits** (template rule 18). One
numbered-options question per hit — `extends` / `supersedes` / `depends` /
`disjoint` — and the relation is never inferred: `extends` and `supersedes` rest
on the same lexical evidence and are opposite decisions, so guessing manufactures
the reflex-empty failure in a louder form. A `depends` answer mirrors into
`depends:` in the same edit.

Zero hits needs no question — it is fully determined, so write it silently:

```bash
agent-config roadmap:context --relates    # prints the block, ready to paste
```

```yaml
relates: []   # scanned: 716 roadmap file(s), 0 sibling hits
```

The `scanned:` count is what separates *somebody looked and found nothing* from
*nobody looked*; without it the empty list carries no information and is worse
than an absent field.

### 1. Determine location

Ask the user (in their language) where the roadmap should be created:

> 1. Project root (`agents/roadmaps/`)
> 2. In a module (`{module_root}/{Name}/{agent_folder}/roadmaps/`)

If the user picks a module → resolve module roots via
`scripts/_lib/agent_settings.ts::enumerate_modules()`, list available
modules from `modules.root_paths`, and ask which one. The target
directory is `{module_path}/{modules.agent_folder}/roadmaps/`
(default `agent_folder` = `agents`).
Create the `roadmaps/` directory if it doesn't exist at the chosen location.

### 2. Read the roadmap template

- Read `.augment/templates/roadmaps.md` for the roadmap structure.
- Use its structure as the basis for the new roadmap.

### 3. Gather content interactively

Ask the user (in their language) step by step:

1. **Title / goal**: What is the goal of this roadmap? (one sentence)
2. **Context**: What context is important? (module, affected classes, Jira tickets, etc.)
3. **Phases**: What phases does the roadmap have? (e.g. "Phase 1: Preparation, Phase 2: Migration, Phase 3: Cleanup")
4. For each phase → What steps belong in Phase {N}?

After each input, show what you've captured and ask the user (in their language) to confirm or adjust.

**Important:** The user may answer in any language, but the roadmap file must be written in **English**.
Translate user input to English when writing the file.

### 4. Build the roadmap file

Use the template structure:

```markdown
# Roadmap: {title}

> {One sentence goal}

## Prerequisites

- [ ] Read `AGENTS.md` and relevant module docs
- [ ] {any specific prerequisites}

## Context

{Context from user input}

## Phase 1: {name}

- [ ] **Step 1:** {description}
- [ ] **Step 2:** {description}
- [ ] ...

## Phase 2: {name}

- [ ] **Step 1:** {description}
- [ ] ...

## Acceptance Criteria

- [ ] {criteria}
- [ ] All quality gates pass (static analysis, linter, tests)

## Notes

{Optional notes}
```

### 5. Review loop

Show the complete roadmap to the user and ask (in their language) if anything should be added or changed.

- If yes → apply changes, show again.
- Repeat until the user says it's done.

### 5b. Risk review (Gate R1) — after draft, before save

Unless the roadmap will be saved as `status: draft`, add a
`## Risk Register` per
[`plan-review-gates § 1`](../../../docs/contracts/plan-review-gates.md):
read the C→R1 handoff state from step 0 if present (resolved branches
seed the risk list — never re-ask them), identify the highest product and
implementation risks, rank descending, write a mitigation per row, and
anchor every row to a phase/step of this roadmap. No material risks → the
exact honest-null grammar from the contract. Self-review suffices.
`lint_plan_risk_register` enforces this at pre-push + CI; drafts are
exempt until flipped to ready.

### 5c. Release-holds self-check (template rule 28) — before save

Ask once: *does any intermediate tree state of this roadmap have to stay
unpublished?* The default answer is **no**, and a roadmap declaring no hold is
the normal shape. Roadmap *incompleteness* is never a release condition.

If the answer is yes, walk rule 28's authoring order and stop at the first rung
that works — **re-sequence → guard → hold**. A hold is the last resort and its
entry carries a mandatory `Why not a guard:` field.

**Record the outcome either way.** Reaching rung 1 or 2 writes the one-line
`resequenced:` / `guarded:` note inside the commented `## Release holds` block
the skeleton emits; reaching rung 3 uncomments the entry. A considered hold that
was avoided is a counted outcome — see
[`roadmap-writing § 5b-holds`](../../../../skills/roadmap-writing/SKILL.md).
Checked by `./scripts-run src/scripts/check_release_holds --lint`.

### 6. Save the file

- Generate a filename from the title: kebab-case, e.g. `optimize-webhook-jobs.md`.

**Before saving, check for filename collisions across the entire
roadmap namespace** — active, `archive/`, `skipped/`, and any nested
subdirs (e.g. `agent-memory/`). A new roadmap that shadows an
archived or skipped one silently buries history; never overwrite,
never auto-suffix without the user's pick.

```bash
NAME="<kebab-case-name>.md"
# Project-root roadmaps:
find agents/roadmaps -type f -iname "$NAME" 2>/dev/null
# Module-scoped roadmaps (only if step 1 picked a module):
# resolve <ModuleRoot>/<Module>/<AgentFolder>/roadmaps/ via enumerate_modules()
find <ModuleRoot>/<Module>/<AgentFolder>/roadmaps -type f -iname "$NAME" 2>/dev/null
```

Use `-iname` (case-insensitive) so case-only differences still count
as a collision on case-sensitive filesystems.

If the search returns one or more hits → **STOP**. Show the matches
and ask (in the user's language):

> Found N existing roadmap(s) with this name:
>   - `agents/roadmaps/archive/<file>.md` (archived)
>   - `agents/roadmaps/skipped/<file>.md` (skipped)
>
> 1. Pick a different name — suggest `<name>-v2`, `<name>-<scope>`, or `<name>-<YYYY-MM>`
> 2. Open the existing file first — revival or extension may be the right move
> 3. Abort creation

- **1** → re-prompt for name, re-run the collision check, repeat until clean.
- **2** → read the existing roadmap, summarize state, hand back to the user.
- **3** → stop without writing anything.

Only when the search is empty: save to the chosen location and show the final path.

### 7. Move consumed inbox file (if applicable)

If the user provided the roadmap content by pointing to a file in `agents/tmp/`
(e.g. "create a roadmap from `agents/tmp/my-idea.md`"):

```bash
# Move the consumed file to agents/tmp.old/ in the same reply as saving the roadmap.
mv agents/tmp/<filename> agents/tmp.old/<filename>
```

Do this automatically — no confirmation needed (file is gitignored, local-only,
reversible). Only move files that were explicitly named as INPUT to this command.
Never touch other files in `agents/tmp/`.

### 8. Update the progress dashboard

Regenerate `agents/roadmaps-progress.md` so the new roadmap shows up:

```bash
./agent-config roadmap:progress
```

Mention the new overall count to the user.

### 9. Council review — a step, not an offer

```
UNDER A MISSION THE COUNCIL IS A STEP. NEVER AN OFFER.
AVAILABILITY IS `agent-config council:status`. NOTHING ELSE DECIDES IT.
```

The offer that used to sit here was verbosity-gated and suppressed under
`personal.autonomy: on`, on the stated ground that the council is billable.
That premise is false: the transport resolves CLI-first
(`src/scripts/ai_council/transport_resolver.ts`), so the ordinary path spends
no metered USD, and a question asked to avoid spend that does not happen is a
cheap question under `no-cheap-questions`. Where an API rung genuinely would
cross the configured ceiling, the answer is `spend-exhaustion` — pause and
report (ADR-268 § 8) — never a question either.

Run the free availability probe — no API call, no spend, any directory:

```bash
agent-config council:status
```

- **CONFIGURED** → run `/council roadmap:<path>` as a step, carrying the
  user's original ask from step 1 as `original_ask` (the handoff preamble
  carries it verbatim, see `scripts/ai_council/prompts.ts`). Append the
  findings as a `## Council review (<UTC date>)` section at the bottom of the
  roadmap, inlined with date and members per the council record contract.
  Do **not** rewrite the roadmap from the findings — surface them; a technical
  verdict resolves per the ownership table, an owner-owned one becomes a
  `## Decisions` row.
- **NOT CONFIGURED** → state the resolver's own message in one line and
  continue. Never infer this from the project tree: the config is
  user-global (ADR-104), and the missing-file reflex is the measured failure
  `council-availability` exists over.

### 10. Ask the execution mode — ONE question, then write frontmatter

Ask (in the user's language) exactly one numbered-options question:

> How should this roadmap be executed later?
>
> 1. Fully autonomous — one run-start contract confirmation, then the
>    only halts are the safety floors, a quality-red, and a step that
>    reveals out-of-roadmap work
> 2. Checkpoint at phase boundaries — compact status + continue prompt
>    per phase
> 3. Interactive — every gate fires as today
>
> **Recommendation:** 1

Write the pick to frontmatter as `execution.mode:`
(`autonomous` | `phase-checkpoints` | `interactive`). Rules:

- Pick 3 → omit the field entirely (`interactive` is the absent-field
  default; don't write noise).
- Follow-up roadmaps (`parent_roadmap` set): pre-select the parent's
  mode as the recommended option, but still ask — mode never inherits
  silently (per template rule 18).
- This question is about a **future** run's interaction pattern. It is
  a declaration of intent, never a permission grant, and it does NOT
  soften the step-11 hard stop: asking it must not morph into offering
  execution now.
- Semantics + contract mechanics:
  [`templates/roadmaps.md` rule 18](../../templates/roadmaps.md) and
  [`roadmap-execution-contract`](../../contexts/execution/roadmap-execution-contract.md).
- **Authoring check for pick 1 (`autonomous`):** scan the drafted steps
  for vague phrasings (`improve/optimize` without a target, `make it
  better/cleaner`, `clean up` without scope, `fix this` without a
  symptom, `use best practices`, `handle errors properly`) and for
  pre-existing `[~]` items. Surface each finding to the user for a
  quick rephrase **before saving** — vagueness is cheap to resolve now
  and expensive as a mid-run ambiguity halt; pre-existing `[~]` items
  guarantee the archival gate interrupts the run.
  `lint_roadmap_complexity` warns on the same patterns as a backstop.
- **Human-gate scan (ALL picks):** scan the drafted steps for human-gate
  patterns (`user verifies/reviews/approves`, `manually check`,
  `sign-off`, `wait for approval`, `ask the user`, "Review / Sign-off"
  phases). Human checkpoints default to **zero** (template rule 22) —
  rewrite each hit as an agent-verifiable check (a command, a targeted
  test) **before saving**, or promote it to a structured `## Blockers`
  entry: a **human gate** only when only a human can decide/authorize
  (Hard-Floor authorization, billable spend, or a decision bound to
  preference, risk appetite, or product intent). A contested **technical**
  decision is not a human gate while a council is configured — it is a
  step whose first action runs the council (template rule 22); an
  **external dependency** becomes a blocker whose `Resolved when:`
  names an agent-checkable status probe — never a human gate. Do not
  author safety floors as steps — they fire at run time on their own.
  `lint_roadmap_complexity` warns on the same patterns as a backstop.

### 11. Hand back — HARD STOP, never auto-offer execution

```
ROADMAP SAVED → STOP. NEVER ASK "READY TO START?" / "BEGIN PHASE 1?"
/ "SOFORT AUSFÜHREN?". CREATE = ARTIFACT ONLY. EXECUTION NEEDS A
FRESH, EXPLICIT EXECUTION VERB FROM THE USER.
```

Emit a single hand-back line citing the saved path and (if regenerated)
the new dashboard count. Then **stop the turn**.

- Do **not** present numbered options for "start execution / pick
  process-phase / pick process-step / pick process-full". The user
  picks the next move when they're ready — silence on execution.
- Do **not** soft-route ("*the roadmap is ready, kicking off E1.1…*").
  That is a hand-off to execution disguised as a status line.
- Do **not** include "Recommended next step: `/roadmap:process-phase`"
  in the hand-back. Mentioning the command back-channels the same
  ask.
- The user resumes with an explicit execution verb (`implement`,
  `build`, `start Phase A`, `arbeite die Roadmap ab`, `mach weiter
  mit Phase 1`) on a **later turn**. That verb — not this command —
  authorizes execution. See [`scope-mechanics § Post-artifact hard
  stop`](../../contexts/authority/scope-mechanics.md).

Failure modes covered by this hard stop:

- Asking *"Soll ich jetzt mit Phase A anfangen?"* after the save line.
- Offering *"1. Start now / 2. Review first / 3. Cancel"* — the user
  did not ask for an execution menu, the create verb covered authoring
  only.
- Treating a thumbs-up / *"sieht gut aus"* / *"passt"* as authorization
  to start. None of those are execution verbs.

### Rules

- **Do NOT auto-generate content** — always ask the user for input.
- **Naming an overlap is coordination, not content generation, and it is
  required.** The rule above governs the roadmap's *substance*; it never
  licenses staying silent about a sibling roadmap, an inbox note, or an open PR
  that step 0b's probe surfaced. Report every hit, let the user decide what it
  means, and write the outcome into the `relates:` block (template rule 18).
- **Do NOT commit or push.**
- **Do NOT offer execution after save** — Step 11 is a hard stop.
  Execution starts on a later turn with an explicit execution verb
  ([`scope-control § Authoring vs. implementation`](../rules/scope-control.md#authoring-vs-implementation)).
- **Do NOT include commit steps in the roadmap** unless the user explicitly
  requested them. See [`commit-policy`](../rules/commit-policy.md#never-write-commit-steps-into-roadmaps-unsolicited).
  Roadmaps plan **work**; commits are a separate delivery decision.
- **Every phase MUST contain at least one `- [ ]` checkbox.** A roadmap
  without checkboxes is invisible to `agents/roadmaps-progress.md` and
  violates [`roadmap-progress-sync`](../rules/roadmap-progress-sync.md)
  Iron Law #2.
- **Status is binary: `ready` (default) or `draft`.** Create new
  roadmaps as **ready** — no `status:` field needed.
  Only mark `status: draft` (in YAML frontmatter) when the
  user explicitly says it should be hidden from the dashboard (still
  being authored, awaiting upstream decisions, capture-only synthesis
  without executable phases). If the user wants draft, ask once at
  step 3 — do not infer it.
- Follow the roadmap template from `.augment/templates/roadmaps.md`; write in English (project convention).
- Keep the file focused: 500–1000 lines max. If larger, suggest splitting.
- **Never overwrite an existing roadmap.** Step 6 scans `active/`, `archive/`, `skipped/` (+ subdirs); on collision → STOP, present rename / open / abort. Auto-suffix requires explicit pick.

## Closure — the last step, always

```
THIS COMMAND PRODUCES A ROADMAP, SO IT ENDS IN CLOSURE.
NEVER HAND BACK A PLAN CARRYING A DECISION PLANNING COULD HAVE CLOSED.
```

Declared by `produces_roadmap: true` in the frontmatter and enforced by
`lint_roadmap_producers`: a producer that does not end here reds CI.

Before the closure pass, the roadmap reconciles its estate per [`estate-reconciliation`](../../contexts/execution/estate-reconciliation.md):
`origin: roadmap:create` in its frontmatter, the `## Estate reconciliation` section
and the foresight checks, verified with
`./scripts-run src/scripts/analysis_validate --estate --root . <roadmap-path>`.

Read `planning.closure_pass` (missing = `true`). When active, run
`/challenge-me closure` on the
roadmap this command just produced, before handing back:

```bash
./scripts-run src/scripts/closure_scan <roadmap-path>
```

Every detected decision is resolved at the lowest rung that owns it and written
into the roadmap's `## Decisions` table. Owner-owned residue is asked **now**,
one question per turn, and its answer recorded — never handed back as *"the
open questions are in the file"*.

An explicit *just write it* drops the pass and is recorded as a **bypass** on
its own axis, never as an absent closure. A mission grant is not a bypass.
