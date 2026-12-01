---
model_tier: inherit
name: jira-ticket
produces_roadmap: true
pack: product-basic
intent: "Read a Jira ticket from the branch and implement the feature or fix the bug"
routes_to: [jira-integration, feature-planning]
replaces: []
visibility: advanced
skills: [laravel]
description: Read Jira ticket from branch name, analyze linked Sentry issues, implement feature or fix bug
suggestion:
  eligible: true
  trigger_description: "implement the ticket on this branch, work on the Jira ticket from the branch"
  trigger_context: "branch name matching feat/PROJ-123-* or similar"
workspaces:
  - agent-config-maintainer
packs:
  - meta
---

# jira-ticket

## Instructions

### 1. Extract ticket ID from branch name

- Run `git branch --show-current` to get the current branch name.
- Extract the Jira ticket ID from the branch name (e.g. `fix/DEV-4673-some-description` → `DEV-4673`).
- If no ticket ID is found in the branch name, or the ticket cannot be found in Jira, **ask the user** for the ticket number or a direct Jira link. Do not guess or proceed without a valid ticket.

### 2. Fetch the Jira ticket

- Use the Jira API to fetch the ticket: `GET /issue/{ticketId}`
- Read and understand:
  - **Summary** and **description** — what needs to be done?
  - **Issue type** — Bug, Feature, Task, etc.
  - **Priority** and **status**
  - **Comments** — often contain additional context, decisions, or reproduction steps.
  - **Linked issues** — may reference related work.

### 3. Check for Sentry links

- Scan the ticket description and comments for Sentry URLs (e.g. `https://*.sentry.io/issues/*`).
- If Sentry links are found:
  - Fetch the Sentry issue details using `get_issue_details` with the URL.
  - Analyze the stacktrace, error message, and affected code.
  - Check tag distributions (browser, environment, URL) if relevant.
  - This gives you the real-world error context to understand the bug.

### 4. Analyze the codebase

- Use `code-graph ask` to find the relevant code based on what the ticket describes.
- Read the affected files and understand the current behavior.
- If it's a bug: reproduce the logic mentally by following the code path from the Sentry stacktrace or ticket description.
- If it's a feature: understand the existing architecture and where the new code should go.

### 5. Plan the implementation

- Create a task list with the planned changes.
- For bugs: identify the root cause and plan the fix.
- For features: break down into subtasks.
- Present the plan to the user and **ask for confirmation before making changes**.

### 6. Implement

- Apply the changes following all project coding standards (see AGENTS.md).
- Follow the project's coding standards in new files (strict typing, precise numeric helpers), etc.
- Write the code as if a senior developer would review it.

### 7. Verify

- Run `php -l` on all modified files.
- If the change is testable, suggest writing or running tests.

### Rules

- **Do NOT commit or push.** Only apply local changes.
- **Always ask before implementing** — present the plan first.
- If the ticket is unclear or missing information, ask the user for clarification.
- If the Sentry issue reveals a different/bigger problem than the ticket describes, flag it.

## See also

- [`role-contracts`](../../docs/guidelines/agent-infra/role-contracts.md#developer) — Developer mode output contract (Goal / Plan / Changes / Tests / Open questions)

## Closure — the last step, always

```
THIS COMMAND PRODUCES A ROADMAP, SO IT ENDS IN CLOSURE.
NEVER HAND BACK A PLAN CARRYING A DECISION PLANNING COULD HAVE CLOSED.
```

Declared by `produces_roadmap: true` in the frontmatter and enforced by
`lint_roadmap_producers`: a producer that does not end here reds CI.

Before the closure pass, the roadmap reconciles its estate per `contexts/execution/estate-reconciliation.md`:
`origin: jira-ticket` in its frontmatter, the `## Estate reconciliation` section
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
