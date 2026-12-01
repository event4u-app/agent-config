# Estate reconciliation

The inward half of every plan. A command that produces a roadmap
(`produces_roadmap: true`) or any refactoring plan looks outward by nature:
what to add. Removal is overlooked unless it is asked for explicitly, and an
area grows unless work is spent to shrink it. So every producer also turns
**inward** on the area its plan touches, and plans one or two steps past the
literal ask. Each producer points here in one line; `lint_roadmap_producers`
refuses one that does not. The checker is
`src/scripts/_lib/estate_reconciliation.ts`.

```
A PLAN RECONCILES THE AREA IT TOUCHES BEFORE IT ADDS TO IT.
EVERY EXISTING ARTIFACT AND OPEN ROADMAP IN SCOPE GETS ONE DISPOSITION.
EVERY NEW ARTIFACT NAMES WHAT IT REPLACES, OR WHY NOTHING.
KNOW WHY SOMETHING EXISTS BEFORE PROPOSING TO CHANGE IT.
A RUN NEVER REMOVES, MERGES, REPLACES OR WEAKENS A GUARD.
DROPPING OR CUTTING A ROADMAP IS THE OWNER'S DECISION.
```

## Foresight — before the plan is shaped

The owner steers several agents and can no longer hold the whole picture. The
plan holds it:

1. **Measure sibling overlap.** Before planning work in one app, package or
   module, compare it with its siblings: near-identical files, modules and
   flows. An existing copy makes the shared unit the default home of the
   work — the plan schedules the extraction instead of extending both copies.
2. **Deferral never licenses new duplication.** Deferring the extraction of
   duplicates that exist is legal; adding a new duplicate is not. New code two
   consumers need goes into the shared unit from the first step, or its row
   says why not.
3. **A superseded decision sweeps its dependents.** When the plan replaces a
   decision, the sibling roadmaps, dashboards and open lanes that rest on it
   are updated in the same change, never left to contradict it.
4. **Plan one or two steps ahead, as proposals.** Name the next refactoring,
   consolidation or follow-up the plan makes likely, in a `## Foresight`
   section of the roadmap. It is a proposal the owner accepts, never scope the
   plan silently takes on.
5. **Prefer the cheaper shape.** Of two plans that reach the goal, choose the
   one with fewer runs, fewer tokens and less compute: no duplicate work in
   parallel worktrees, one read per artifact, the extraction once instead of
   the same change twice.

## The three questions

The reconciliation rides whatever lenses the producer already runs; there is
no extra loop. In the analysis family it binds to the three lenses of
`analysis-loop`.

- **What is there** — name the scope terms (at least one occurs in the
  roadmap's title or file name) and list what they match: skills, rules,
  commands, contexts, guidelines, scripts, configs, guards, the open and
  parked roadmaps, and sibling copies.
- **Why does it exist** — for each row, the commit, ADR or incident that
  introduced it, and who consumes it.
- **What becomes of it** — one disposition per row, and the order.

## Dispositions

| Disposition | Means | Counts |
|---|---|---|
| `keep` | stays as is. Legal, and the common answer. The only disposition for a directory row (`<dir>/`), which must itself match a scope term and never stands in for a roadmap or for a file a step touches | — |
| `optimize` | stays, made smaller or sharper | — |
| ``merge → `<target>` (deprecate: Phase N; redirect: Phase M; remove: Phase K)`` | folded into an existing artifact, in stages. A roadmap is carried with ``merge → `agents/roadmaps/<carrier>.md` `` and no stages | removal |
| ``replace → `<successor>` (deprecate: Phase N; redirect: Phase M; remove: Phase K)`` | replaced in stages over this roadmap's phases, N ≤ M < K | removal |
| `remove (deprecate: Phase N; remove: Phase K)` | deletion with no successor, still deprecated first | removal |
| `owner-decides (proposes: …)` | the run does not decide; it says what it would propose | — |
| ``new (replaces: `<row>` \| none — <reason>)`` | an artifact the plan creates | addition |

## Staged replacement over releases

Consumers invoke artifacts by name, so nothing disappears in one step:

1. **Deprecate** — mark it, naming the successor and the removal phase
   (`lifecycle: deprecated` in the frontmatter of a skill, rule, command or
   subagent; a `> Deprecated: superseded by … — removed in Phase K of <roadmap>`
   line at the top of a context, guideline or script).
2. **Redirect** — a step points callers at the successor, or leaves a shim.
3. **Remove** — the deleting step carries
   `<!-- blocked-by: <id> | asked: no — <reason> -->` against a
   `### blocker: <id>` whose `Resolved when:` line names a release containing
   the deprecate phase. Such a step is owner work, so deprecate and remove
   never share one autonomous run.

Stages name phases and releases, never a version or a date.

## Floors

- **The steps agree with the table.** A step that deletes, moves, merges or
  folds an artifact ("Delete `x`", "Merge `x` into `y`") needs a merge,
  replace or remove row, and a deleting step sits in that row's remove phase.
  Work inside a file ("Remove the stale branch from `x`") is `optimize`.
- **Guards.** A file is a guard whatever its Kind cell says when it is a CI
  workflow, a hook directory, a Taskfile or Makefile, a `check_*`/`lint_*`
  script, a script named `*hook*`, `*gate*` or `*guard*`; in this suite's
  layout anything under `src/rules/`, `src/agent-src/startup-contracts/`,
  `src/agent-src/contexts/authority/` or `src/config/`; a file sharing a
  basename with a rule; or a body carrying an Iron Law heading or
  `fail_closed`. A guard row is `keep`, `new`, or
  `owner-decides (proposes: strengthen — <what>)`, and no step names a guard
  with a removing, moving or weakening verb.
- **Roadmaps** are kept, carried, or handed to the owner; no step deletes one.
- **Owner decisions are carried.** Every `owner-decides` row has a deferred
  step (`- [~] **N.M**`) naming the artifact in backticks, held by
  `<!-- blocked-by: <id> | asked: no — <reason> -->` on a `### blocker: <id>`
  whose `Owner:` is the owner. It is then never dropped from the table
  silently, never run autonomously, and never archived unresolved.
- **Net accounting, not a cap.** Additions are the `new` rows (the roadmap
  file itself is counted by `check_estate_count`); removals are the merge,
  replace and remove rows. Growth is legal — the estate shrinks by finishing,
  not by a cap — but it needs a real reason on the Net line.

## The section

Every produced roadmap declares `origin: <cluster>:<sub>` in its frontmatter
(the producing command, e.g. `origin: feature:plan`; a command without a
cluster writes its name, e.g. `origin: implement-ticket`) and carries the
section before its Risk Register:

```markdown
## Estate reconciliation

Scope terms: `<term>`, `<term>`
Net estate: +<added> -<removed> (net <n>)[ — growth: <why the area must grow>]

| Artifact | Kind | Why it exists | Disposition | Evidence |
|---|---|---|---|---|
| `<path, dir/ or id>` | <skill|rule|command|context|guideline|script|config|guard|roadmap|test|other> | <reason> | <disposition> | <executed|read>: `<anchor>` |
```

- Every row says why the artifact exists and rests on executed or read
  evidence. An existing path a step touches has a row of its own; a path a
  step creates is a `new` row.
- An area that holds nothing writes
  ``No existing artifact in scope. Evidence (executed): `<search>`.``
- A sub-roadmap of the same emission may write ``Reconciled in `<file>`.``
- A roadmap that names a producer but plans nothing (a note, a retro)
  declares `estate_exempt: <reason of at least 20 characters>` in its
  frontmatter instead. An automatic `-carried` follow-up inherits its
  parent's reconciliation.

## Where it is checked

- The analysis validate stage refuses an emitted roadmap without a valid
  section.
- `./scripts-run src/scripts/analysis_validate --estate --root <project> <roadmap>…`
  checks a drafted one on any project; a producer runs it before it offers
  the roadmap.
- In this repository the CI pipeline runs `check_roadmap_estate_section` on every
  produced roadmap a change adds or extends (a new phase, a new step, the
  section changed), committed or not. Existing roadmaps are never retro-fitted;
  a pure move to `later/` and back is not an extension.

Each check enumerates the tracked paths matching the scope terms itself and
refuses any the table does not reconcile.

**What no gate sees** — a plausible but false *Why* cell; a scope term that is
on-topic but too narrow; a guard outside every marker above; a removal phrased
with a verb outside the checker's list; a sibling copy the coverage question
never compared. The adversarial question owns all five.
