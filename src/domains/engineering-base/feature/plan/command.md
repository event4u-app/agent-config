---
model_tier: inherit
name: feature-plan
produces_roadmap: true
pack: engineering-base
visibility: internal
cluster: feature
sub: plan
skills: [feature-planning]
description: Interactively plan a feature — research, discuss, and create a structured feature document
argument-hint: "[description]"
suggestion:
  eligible: false
  rationale: "Cluster sub-command — reached via its cluster head's routing or its explicit /cluster:sub name; not independently suggested (surface-consolidation)."
workspaces:
  - agent-config-maintainer
packs:
  - meta
---

# /feature plan
## Instructions

### 0. Confidence gate (Gate C)

Before gathering, run the plan-confidence gate per
[`plan-confidence-gate`](../../contexts/execution/plan-confidence-gate.md):
read `planning.closure_pass` (missing = `true`), do the codebase
lookup, and assess the four 95%-conditions — **seed = the provided
description** (when none was provided, step 1's ask supplies it first).
Confident → single marker line, continue with step 1. Uncertain → route
into `/challenge-me vision` (inline degrade protocol without the command);
the pitch feeds steps 5c–6, and the C→R1 handoff state is written so the
risk-review step re-asks nothing. Explicit user bypass wins for the turn
and is counted.

### 1. Gather the idea

If the user provided a description, use it. Otherwise ask — **one question per
turn, waiting for the answer before the next**, per
[`ask-when-uncertain`](../../../../rules/ask-when-uncertain.md)'s Iron Law:

```
📋 Which feature do you want to plan, and what should it do?
```

Then, once that is answered:

```
📋 What problem does it solve?
```

### 2. Gather external context

**Auto-detect ticket from branch:**
Read the ticket ID from the current branch with `agent-config git:convention ticket` ([`commit-subject`](../../../../skills/git-workflow/references/commit-subject.md) § Reading the ticket).

If a ticket ID is found:
```
🔀 Branch: {branch-name}
🎫 Ticket detected: {TICKET-ID}

Load the ticket? (y/n)
```

If yes → fetch via Jira API and show summary.

**Then ask for additional sources:**
```
Any additional sources?

1. 🎫 Jira-Ticket(s) oder Epic(s) — Key(s) angeben (z.B. DEV-1234)
2. 🔴 Sentry-Issue(s) — URL(s) angeben (falls relevant)
3. 🔗 Andere Links — Confluence, Slack, Docs, etc.
4. ❌ No — start without additional sources
```

If the user provides ticket keys:
- Fetch each ticket via Jira API (`/issue/{key}`).
- For Epics: also fetch child issues (`/search/jql` with `"Epic Link" = {key}` or `parent = {key}`).
- Extract and summarize:
  - **Title & description** — the original requirement
  - **Acceptance criteria** — if defined in the description or subtasks
  - **Comments** — relevant discussion, decisions, or clarifications
  - **Status & priority** — current state
  - **Linked issues** — related tickets, blockers, dependencies
  - **Subtasks / child issues** — for Epics, list all child tickets with status

Show a structured summary:

```
📋 Jira context loaded:

  {KEY}: {title}
  Status: {status} | Priority: {priority}
  Description: {first 2-3 sentences}
  Acceptance criteria: {list or "none defined"}
  Comments: {count} ({summary of key points})

  {If Epic — show child issues:}
  Untertickets:
    ✅  {KEY}: {title} (Done)
    🔄 {KEY}: {title} (In Progress)
    ⏸️  {KEY}: {title} (To Do)
```

Use this as **foundation for the feature plan** — pre-fill Problem, Proposal, and Scope from the ticket data.
Challenge gaps: "The ticket says X, but there's no statement about Y. How should that work?"

### 3. Check for existing work

Run in parallel:
- Check `agents/features/` for existing plans that might overlap or relate.
- Check `agents/roadmaps/` for related roadmaps.

If a related feature plan exists:
```
ℹ️  Es gibt bereits ein verwandtes Feature:
📄 agents/features/{name}.md — {title}

Should I build on this or create a new feature?
```

### 4. Research the codebase

Before asking detailed questions, **proactively research**:

- Use `code-graph ask` to find:
  - Existing code related to the feature
  - Affected modules, models, services, controllers
  - Similar patterns already implemented
  - Database tables that would be affected
- Read module-level `agents/` docs if a specific module is involved.
- **Read the ADR index `docs/decisions/INDEX.md`** for active ADRs whose
  scope covers the affected modules. An ADR with `status: accepted` is a
  binding constraint — propose structure that respects it. If the feature
  needs to contradict an ADR, surface that as a decision for the user before
  drafting the plan.

**Share key findings with the user** — this informs the discussion:

```
I analyzed the code. Here's what I found:

🔍 Affected areas:
  - Module: Import (app/Modules/Import/)
  - Service: ImportService — already has similar logic
  - Model: ImportUpload — needs new fields
  - API: /api/v1/imports — new endpoint needed

💡 Existing patterns:
  - The ExportService uses a similar queue pattern
  - There's already an ImportUploadType enum
```

### 5a. Check for existing context

Check if a context document exists for the affected area:
- `agents/settings/contexts/` for project-wide contexts
- `{module_root}/{Module}/{agent_folder}/settings/contexts/` if a module is involved (resolved via `modules.root_paths` + `modules.agent_folder`; Laravel example: `app/Modules/{Module}/agents/settings/contexts/`)

If a context exists:
```
📄 There's a context for this area:
   {path/to/context.md} — {title}

I'll use it as the basis for the technical analysis.
```
Read it and use it to pre-fill Affected Areas and Technical Approach.

If no context exists, note this for step 8 (offer to create one after planning).

### 5b. Determine scope (module vs. project-wide)

Resolve module roots via `scripts/_lib/agent_settings.ts::enumerate_modules()`
(reads `modules.root_paths` + `modules.agent_folder` from
`.agent-project-settings.yml`). If at least one module is discovered, ask:

```
Does this feature belong to a specific module?

1. 📦 Yes — in a module (feature + roadmaps in module directory)
2. 🌐 No — project-wide (feature + roadmaps in root)
```

If the user chooses a module:
- Render the list of modules from `enumerate_modules()`.
- Ask which module, or accept the module name directly.
- Target directories become (Laravel example shown in parentheses):
  - Feature: `{module_root}/{Module}/{agent_folder}/features/` (`app/Modules/{Module}/agents/features/`)
  - Roadmaps (later): `{module_root}/{Module}/{agent_folder}/roadmaps/` (`app/Modules/{Module}/agents/roadmaps/`)
  - Create directories if they don't exist (with `.gitkeep`).

If project-wide:
- Target: `agents/features/` and `agents/roadmaps/`.

### 5c. Interactive planning

Walk through the feature plan sections **conversationally** — not as a form.

```
ONE DECISION PER ASK. PUT ONE QUESTION, WAIT FOR THE ANSWER, THEN THE NEXT.
NEVER LIST N OPEN QUESTIONS AND CLOSE WITH ONE COLLECTIVE QUESTION —
THAT IS ONE ASK CARRYING N DECISIONS, AND THE USER CANNOT ANSWER IT WITH ONE
REPLY WITHOUT LOSING TRACK OF WHICH ANSWER WENT WHERE.
```

This is [`ask-when-uncertain`](../../../../rules/ask-when-uncertain.md)'s Iron
Law applied to a planning interview: the rounds below are **sequences** of
single-decision asks, not four batched prompts. A round's later questions build
on the earlier answers, which is exactly why they cannot all be asked at once.

**Round 1 — Problem & Proposal.** Three asks, three turns:

```
Do I understand the problem correctly: {restate the problem}?
```

```
And the solution would be: {restate the proposal}?
```

```
What's missing or incorrect in that reading?
```

**Round 2 — Scope.** Two asks, two turns — the second is sharper once the
first is answered:

```
What definitely belongs in scope?
```

```
And what can we consciously leave out or defer?
```

**Round 3 — Technical Approach:**
Based on codebase research, present options:
```
For the implementation I see two approaches:

Option A: {approach} — {pros/cons}
Option B: {approach} — {pros/cons}

Was passt besser?
```

**Round 4 — Open Questions.** One turn **per open question**, never a list with
a collective closer. Name the question, put it, wait:

```
One open question before I write the plan: {question 1}?
```

```
Next one: {question 2}?
```

Repeat for each remaining question. A question that gets no answer is **not**
resolved by the plan file — it goes into the plan's `## Open Questions` section,
which the template marks as still owed to the user rather than as a place to
file it.
### 5d. Offer council idea-validation (B4 hook, verbosity-gated)

Once rounds 1–4 have converged but **before** step 6 writes the file,
read `verbosity.offer_council_in_delivery` from `.agent-settings.yml`
(default `false`):

- `false` (default): skip the prompt silently. When `ai_council.enabled:
  true`, emit one line: `→ council skipped (set
  verbosity.offer_council_in_delivery: true to enable, or run
  /council directly)`. When `ai_council.enabled: false`, emit nothing.
- `true`: ask (in the user's language):

  > 1. Run the council on this idea before writing the plan? (billable)
  > 2. Skip — write the plan now

  Also suppress when `personal.autonomy: on` (council is billable).

If picked **1**:

- Build a short prompt: the problem, the proposal, the scope, the
  open questions from round 4. **Do not** include the agent's
  framing or recommendations — neutrality preamble is mandatory.
- Run `/council prompt:"<assembled prompt>"` with `original_ask` set
  to the feature title from step 1.
- Surface convergent + divergent points back to the user. **Do not**
  rewrite the proposal autonomously; let the user decide which
  council points to fold in.
- After the user has reviewed, return to step 6 with the (possibly
  updated) proposal.

If picked **2** → continue.

### 6. Create the feature document

- Read `.augment/templates/features.md` for the structure.
- Create the feature file in the target directory determined in step 5a:
  - Module: `{module_root}/{Module}/{agent_folder}/features/{feature-name}.md` (Laravel example: `app/Modules/{Module}/agents/features/{feature-name}.md`)
  - Project-wide: `agents/features/{feature-name}.md`
- Fill in all sections based on the conversation.
- Set the `Module` field in the feature doc accordingly.
- Set status to `📋 Planned`.
- If Jira tickets were provided, add them to the `Jira` field and reference them in the feature doc.
- **Risk review (Gate R1)** — before saving, add a `## Risk Register`
  section per [`plan-review-gates § 1`](../../../docs/contracts/plan-review-gates.md):
  read the C→R1 handoff state from step 0 if present (resolved branches
  seed the risks — never re-ask them), rank the highest product and
  implementation risks descending, one mitigation per row, each row
  anchored to a section of this document. No material risks → the exact
  honest-null grammar. Self-review suffices.

**Ask for the filename:**
```
What should the feature be named?

Suggestion: {suggested-kebab-case-name}
{If module: "Target: {module_root}/{Module}/{agent_folder}/features/{name}.md"}
{If root: "Target: agents/features/{name}.md"}
```

### 7. Show the result

**Ask first, then summarise.** Every open question was put to the user in
Round 4 — one per turn — before this screen is drawn. The block below reports
what remains **unanswered after asking**; it never renders a number in place of
a question, which is the shape that lets a decision be filed instead of put.

Display a summary:

```
═══════════════════════════════════════════════
  📋 FEATURE GEPLANT
═══════════════════════════════════════════════

📄 agents/features/{name}.md
📊 Status: 📋 Planned

───────────────────────────────────────────────
OVERVIEW:
───────────────────────────────────────────────

Problem:    {one sentence}
Solution:   {one sentence}
Scope:      {in-scope summary}
Module:     {affected modules}

Still owed to you (asked, not yet answered — omit this block when none):
  • {unanswered question 1}
  • {unanswered question 2}

═══════════════════════════════════════════════
```

### 8. Next steps

If no context document exists for this area, offer to create one:

```
📄 No context document exists for this area yet.
   A context documents the current state (structure, key classes, DB, API)
   and helps with implementation.

   Should I create one? → /context-create
```

Then show next steps:

```
What's next?

1. 🗺️ Create roadmap → /feature-roadmap
2. 📄 Create context → /context-create
3. ✏️ Refine feature further → /feature-refactor
4. ✅ Done for now — continue later
```

### Rules

- **Do NOT commit or push.**
- **Do NOT skip codebase research** — always check what exists before planning.
- **Do NOT create roadmaps** — that's `/feature-roadmap`'s job.
- **Be collaborative** — ask questions, don't assume.
- **Challenge scope** — suggest what can be deferred.
- **Reference existing code** — link to files and patterns found in research.

## See also

- [`role-contracts`](../../docs/guidelines/agent-infra/role-contracts.md#po) — PO mode output contract (Goal / Assumptions / Acceptance criteria / Impacted modules / Risks / Open questions for stakeholder)
- [`refine-ticket`](refine-ticket.md) — optional upstream step: run first when the input is a Jira/Linear ticket rather than a fresh idea
- [`estimate-ticket`](estimate-ticket.md) — sibling of `refine-ticket`; size + risk + split recommendation for an already-refined ticket

## Closure — the last step, always

```
THIS COMMAND PRODUCES A ROADMAP, SO IT ENDS IN CLOSURE.
NEVER HAND BACK A PLAN CARRYING A DECISION PLANNING COULD HAVE CLOSED.
```

Declared by `produces_roadmap: true` in the frontmatter and enforced by
`lint_roadmap_producers`: a producer that does not end here reds CI.

Before the closure pass, the roadmap reconciles its estate per [`estate-reconciliation`](../../contexts/execution/estate-reconciliation.md):
`origin: feature:plan` in its frontmatter, the `## Estate reconciliation` section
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
