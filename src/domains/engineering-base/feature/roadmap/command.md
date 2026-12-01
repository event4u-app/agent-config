---
model_tier: inherit
name: feature-roadmap
produces_roadmap: true
pack: engineering-base
visibility: internal
cluster: feature
sub: roadmap
skills: [agent-docs-writing]
description: Generate implementation roadmap(s) from a feature plan and link them
argument-hint: "[feature-name]"
suggestion:
  eligible: false
  rationale: "Cluster sub-command — reached via its cluster head's routing or its explicit /cluster:sub name; not independently suggested (surface-consolidation)."
workspaces:
  - agent-config-maintainer
packs:
  - meta
---

# /feature roadmap
## Instructions

### 1. Find the feature

- List feature plans in `agents/features/`.
- Also check module-level feature dirs via `enumerate_modules()` — for
  each module, look in `{module_path}/{modules.agent_folder}/features/`
  (Laravel shape: `app/Modules/*/agents/features/`).

If the user specified a feature name, load it directly.
Otherwise show a list and ask:

```
📂 Feature plans:

  #  Name                              Status
  ─  ──────────────────────────────    ──────
  1  import-csv-validation.md          📋 Planned
  2  webhook-retry-logic.md            📋 Planned

Which feature should get a roadmap?
```

If no features exist or all are `💡 Idea`:
```
⚠️  No feature ready for a roadmap.
Create a plan first with /feature-plan or refine with /feature-refactor.
```
Stop.

### 2. Analyze the feature

- Read the feature file completely.
- Read the roadmap template at `.augment/templates/roadmaps.md` for the structure.
- Research the codebase for affected areas mentioned in the feature.

**Confidence gate (Gate C)** — after reading the feature plan, run
[`plan-confidence-gate`](../../contexts/execution/plan-confidence-gate.md)
with the **feature document as seed** (`planning.closure_pass`,
missing = `true`). All four 95%-conditions hold → single marker line,
continue. A gap that would change the phases or acceptance criteria →
`/challenge-me vision` interview (or inline degrade protocol) **before**
proposing roadmaps; the C→R1 handoff state is written so the risk-review
step re-asks nothing. Explicit user bypass wins for the turn and is counted.

Determine how many roadmaps are needed:

- **Single roadmap:** Small/medium features that fit in one document.
- **Multiple roadmaps:** Large features that span multiple phases or modules.

```
I've analyzed the feature:

📄 {feature title}
📐 Scope: {scope summary}
🔧 Affected areas: {modules, models, services}

───────────────────────────────────────────────
ROADMAP PROPOSAL:
───────────────────────────────────────────────

{Option A: Single roadmap}
  📄 agents/roadmaps/{feature-name}.md
  Phasen: {phase count}
  Estimated effort: {rough estimate}

{Option B: Multiple roadmaps — only if feature is large}
  📄 agents/roadmaps/{feature-name}-database.md (Schema & Migrations)
  📄 agents/roadmaps/{feature-name}-backend.md (Services, API)
  📄 agents/roadmaps/{feature-name}-frontend.md (UI, if applicable)

Which fits better? Or do you have a different breakdown in mind?
```

### 3. Plan the phases

For each roadmap, work through the phases interactively:

**Phase planning questions:**
- "What order makes sense? I suggest: {order}"
- "Soll {X} ein eigener Schritt sein oder Teil von {Y}?"
- "Are there dependencies between the steps?"

**Use codebase knowledge:**
- Reference specific files that need changes.
- Identify existing patterns to follow.
- Flag potential conflicts with other work.

**Phase structure per roadmap step:**
```markdown
### Phase {N}: {title}

- [ ] {concrete task with file reference}
- [ ] {concrete task}
- [ ] Tests: {what to test}
- [ ] Quality: project's type-checker + auto-fixer (see `quality-tools` skill — e.g. PHPStan + Rector for PHP, tsc + eslint --fix for TS, mypy + ruff for Python)
```

### 4. Generate the roadmap(s)

- Read `.augment/templates/roadmaps.md` for the format.
- Determine the target directory from the feature's location:
  - Feature in `agents/features/` → roadmap in `agents/roadmaps/`
  - Feature in `{module_root}/{Module}/{agent_folder}/features/` → roadmap in `{module_root}/{Module}/{agent_folder}/roadmaps/` (Laravel example: `app/Modules/{Module}/agents/features/` → `app/Modules/{Module}/agents/roadmaps/`)
- Create the target directory if it doesn't exist.

**Naming convention:**
- Single: `agents/roadmaps/{feature-name}.md`
- Multiple: `agents/roadmaps/{feature-name}-{aspect}.md`

**Collision check before writing.** For each planned filename, scan
the entire roadmap namespace — active, `archive/`, `skipped/`, and
nested subdirs:

```bash
find agents/roadmaps -type f -iname "{feature-name}.md" 2>/dev/null
# Module-scoped (Laravel example shown; substitute the discovered module path):
find {module_root}/{Module}/{agent_folder}/roadmaps -type f -iname "{feature-name}.md" 2>/dev/null
# e.g. find app/Modules/{Module}/agents/roadmaps -type f -iname "{feature-name}.md"
```

If any planned name already exists anywhere under the namespace,
**STOP** and ask (in the user's language):

> Filename `{feature-name}.md` already exists at `<path>` (archived/skipped/active).
>
> 1. Pick a different name — suggest `{feature-name}-v2` or `{feature-name}-{scope}`
> 2. Open the existing roadmap first — revival or extension may fit
> 3. Abort

Re-run the check after a rename. Never silently overwrite, never
auto-suffix without the user's pick.

**Risk review (Gate R1)** — every generated roadmap that is saved ready
(non-draft) carries a `## Risk Register` per
[`plan-review-gates § 1`](../../../docs/contracts/plan-review-gates.md):
read the C→R1 handoff state from step 2 if present (resolved branches
seed the risks — never re-ask them), rank the highest product and
implementation risks descending, one mitigation per row, each row
anchored to a phase/step of that roadmap. No material risks → the exact
honest-null grammar. `lint_plan_risk_register` enforces this at
pre-push + CI; drafts are exempt until flipped to ready.

### 5. Link roadmaps in the feature plan

Update the feature file's `## Roadmaps` section:

```markdown
## Roadmaps

- [`agents/roadmaps/{feature-name}.md`](../roadmaps/{feature-name}.md) — Main implementation roadmap
```

Or for multiple:
```markdown
## Roadmaps

- [`agents/roadmaps/{name}-database.md`](../roadmaps/{name}-database.md) — Schema & Migrations
- [`agents/roadmaps/{name}-backend.md`](../roadmaps/{name}-backend.md) — Services & API
- [`agents/roadmaps/{name}-frontend.md`](../roadmaps/{name}-frontend.md) — UI Components
```

Update the feature status to `🗺️ Roadmapped`.

### 6. Show the result

```
═══════════════════════════════════════════════
  🗺️ ROADMAP(S) CREATED
═══════════════════════════════════════════════

Feature: {title}
Status:  🗺️ Roadmapped

───────────────────────────────────────────────
DATEIEN:
───────────────────────────────────────────────

  📄 agents/roadmaps/{name}.md ({phase count} Phasen)
  📄 agents/features/{name}.md (status updated, roadmaps linked)

───────────────────────────────────────────────
PHASE OVERVIEW:
───────────────────────────────────────────────

  Phase 1: {title} — {summary}
  Phase 2: {title} — {summary}
  Phase 3: {title} — {summary}

═══════════════════════════════════════════════
```

### 7. Next steps

```
What's next?

1. 🚀 Start with Phase 1
2. ✏️ Adjust roadmap
3. ✅ Done for now
```

- **Option 1:** Start Phase 1 using the roadmap context.
- **Option 2:** Discuss changes and update the roadmap.
- **Option 3:** Done.

### Rules

- **Do NOT commit or push.**
- **Do NOT include commit steps in the roadmap** unless the user explicitly
  requested them. See [`commit-policy`](../rules/commit-policy.md#never-write-commit-steps-into-roadmaps-unsolicited).
- **Do NOT modify the feature plan** beyond updating the Roadmaps section and status.
- **Always link roadmaps back to the feature** and vice versa.
- **Use the roadmap template** at `.augment/templates/roadmaps.md`.
- **Reference specific files** in roadmap tasks — not vague descriptions.
- **Include quality gates** in every phase — the project's type-checker, auto-fixer, and full test run. Look up the actual commands via `quality-tools` instead of hardcoding stack-specific tool names in the roadmap.
- **Research the codebase** to make tasks concrete and realistic.

## See also

- [`role-contracts`](../../docs/guidelines/agent-infra/role-contracts.md#planner) — Planner mode output contract (Goal / Constraints / Option set / Recommendation / Dependencies / Rollback)

## Closure — the last step, always

```
THIS COMMAND PRODUCES A ROADMAP, SO IT ENDS IN CLOSURE.
NEVER HAND BACK A PLAN CARRYING A DECISION PLANNING COULD HAVE CLOSED.
```

Declared by `produces_roadmap: true` in the frontmatter and enforced by
`lint_roadmap_producers`: a producer that does not end here reds CI.

Before the closure pass, the roadmap reconciles its estate per [`estate-reconciliation`](../../contexts/execution/estate-reconciliation.md):
`origin: feature:roadmap` in its frontmatter, the `## Estate reconciliation` section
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
