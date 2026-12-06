---
complexity: lightweight
status: later
tree_pin: 92344da06f
origin: analyze:inbox
review_by: 2027-01-31
estate_growth_exempt: "+1 later_roadmaps, round inbox-2026-12-h (platform repository). Parked, not active: AC's active estate (33) is above the WIP cap of 25; the owner asked for the round's roadmaps to be written, not for an active slot."
estate_offset_exempt: "Owner search at 92344da06f (grep -rlF for suggest_skill_for_task, mcp-builder, programmatic tool, code mode, purpose screen, EFFORT_LEVELS over agents/roadmaps incl. later/ and stubs/): six files mention one of them in passing (routing-assurance live floors, a host-name stub, SEP-2640 resources, skill-tiering arm, instruction-path obligation, an MCP start without npm); none owns finding skills outside the tree, many tool calls at the cost of one, a purpose screen at intake, or the council's effort ceiling."
entry_condition:
  what: "a free active slot (WIP cap 25)"
  when: "when an active roadmap closes and this is pulled"
  who: owner
---

# Road to tools found and called at their price

> **Source:** platform round `inbox-2026-12-h` (2026-12-06): short social videos, each tool
> pinned to its canonical source and checked; evidence in the platform repository under
> `agents/runtime/analysis/inbox-2026-12-h/research/` (gitignored, reports A, B, D).
> **Arrivals:** 1 — `inbox-2026-12-h` (2026-12-06).

## Goal

An agent that needs a skill the tree does not have can find one outside it without
installing blind; a chain of tool calls costs about one call of context; a repository
whose purpose is unlawful is refused before anyone reads its code; and the council can ask
for more reasoning than `high` without the agent raising its own ceiling.

## Verified at the pin

| # | Reading | Evidence |
|---|---|---|
| T1 | Skill search stops at the tree: `suggest_skill_for_task` and `route:explain` rank `SKILL.md` frontmatter only | rule `missing-skill-recovery` § What to do |
| T2 | A public skill directory's search skill installs with an auto-yes flag; copies of it under other owners are flagged by scanners | report A (round `-h`), item 1 |
| T3 | Neither `mcp-builder` nor `mcp-tool-use` says when to run a chain of calls as one script with only the result in context, nor that the vendor's programmatic calling cannot reach MCP-connector tools | report B, item S27; both skills read |
| T4 | `supply-chain-intake` reviews licence and code, not purpose | report D, item S5 |
| T5 | Council effort stops at `high` | `src/scripts/ai_council/effort.ts:17` |

## Phase 1 — Found, called, screened

- [ ] **1.1 An external rung for skill search.** After `suggest_skill_for_task` and
      `route:explain` find nothing, one more rung queries a public skill directory and
      returns candidates only; installing goes through `supply-chain-intake`, never with an
      auto-yes flag; a copy of the same skill under another owner is named as a copy.
      verify: a recorded directory answer yields candidates and no install; an install
      request that skips intake is refused.
- [ ] **1.2 One script instead of N tool turns.** `mcp-builder` and `mcp-tool-use` gain a
      section: when a chain of calls can run as one script in a sandbox with only the
      result returned; the limit that programmatic calling cannot reach MCP-connector
      tools; and "a CLI before an MCP" when the program's CLI or source exists, since a
      generated CLI degrades on closed-source programs.
      verify: lint-skills green; one worked example with the context tokens before and after.
- [ ] **1.3 A purpose screen at intake.** `supply-chain-intake` refuses, before licence
      or code review and without suggesting it again, a repository whose purpose is to
      download from platforms that forbid it, to bypass a paywall or a licence check, or
      to aggregate pirated media.
      verify: three category fixtures refused with the reason; an ordinary tool passes.
- [ ] **1.4 Council effort above `high`.** Allow `xhigh` under the tier ceiling; `max`
      only where a tier permits it; the agent never raises its own ceiling.
      verify: effort tests; a T2 table cannot request `max`.

## Not taken, with the reason

| What | Why |
|---|---|
| Importing a public collection of ~290 role prompts | 32 personas and the subagent set exist; single roles may be studied, not bulk-imported |
| A third-party broker for social accounts | it holds the logins and DMs; posting is a Hard-Floor action |
| A router that falls back to free model providers | a Nexus non-goal (no request-level routing); code would reach unknown providers |
| A project-wide knowledge-graph plugin | AC's own code-graph measured a tie with grep |

## Risk register

| Risk | Guard |
|---|---|
| A directory skill carrying a payload | 1.1 never installs; intake reads it first |
| Code-mode advice running untrusted code | the script runs in a sandbox the host provides; no new runtime in AC |
| The purpose screen refusing a legitimate tool | category fixtures plus a named override the owner records |

## Estate reconciliation

Scope terms: `found-and-called`, `tools found`

| Artefact | Kind | Why it exists | Disposition | Evidence |
|---|---|---|---|---|
| `agents/roadmaps/later/road-to-tools-found-and-called-at-their-price.md` | roadmap | holds the four steps of this round that no existing roadmap owns | new (replaces: none — no roadmap owns external skill search, code-mode calling, a purpose screen or the council's effort ceiling) | executed: `grep -rlF over agents/roadmaps incl. later/ and stubs/ (see estate_offset_exempt)` |
| `src/rules/missing-skill-recovery.md` | rule | the in-tree skill-search ladder; 1.1 adds its next rung | keep | read: `src/rules/missing-skill-recovery.md` |
| `src/skills/supply-chain-intake/SKILL.md` | skill | the intake gate 1.1 routes installs through and 1.3 extends | keep | read: `src/skills/supply-chain-intake/SKILL.md` |
| `src/skills/mcp-builder/SKILL.md` | skill | gains the one-script section in 1.2 | keep | read: `src/skills/mcp-builder/SKILL.md` |
| `src/skills/mcp-tool-use/SKILL.md` | skill | gains the one-script section in 1.2 | keep | read: `src/skills/mcp-tool-use/SKILL.md` |
| `src/scripts/ai_council/effort.ts` | script | the effort ceiling 1.4 raises under the tier cap | keep | read: `src/scripts/ai_council/effort.ts` |
| `agents/roadmaps/stubs/road-to-skill-retirement-signal.md` | roadmap | the per-skill cost reading from the same round | keep | read: `agents/roadmaps/stubs/road-to-skill-retirement-signal.md` |

Net estate: +1 -0 (net 1) — growth: parked in `later/`, not active; four steps no existing roadmap owns
