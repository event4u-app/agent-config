---
complexity: lightweight
status: ready
tree_pin: b2ac38bac9
execution:
  mode: autonomous
estate_offset_exempt: "Owner request of 2026-11-30: analyse the Claude Design failures across the last 40 sessions and plan + execute the fix in one run ending in a PR. No active roadmap owns Design-artifact round-trips: /design-system:sync (and its archived road-to-a-canvas-the-code-owns) covers design-SYSTEM projects through the host /design-sync only, and states the agent never writes to that canvas. This file is processed to closure in the same PR and archived there, so the active estate does not grow."
estate_growth_exempt: "One new skill (design-canvas-roundtrip, +1 skill, +43 description tokens). No existing skill can carry it: design-system-capture writes DESIGN.md decisions, design-review judges a built UI, and /design-system:sync is a command scoped to design-SYSTEM projects that must not write a canvas. Design-type artifact round-trips had no procedure at all, and 21 episodes across 9 sessions in one week failed for exactly that reason."
relates:
  - slug: road-to-a-canvas-the-code-owns
    relation: disjoint
    note: "Archived; owns design-SYSTEM projects reconciled through the host /design-sync, which only the user starts. Mechanism-match: this file covers Design-TYPE artifacts (prototypes / app canvases) updated through the Artifact tool at the owner's request — a different mechanism, so that file's never-write-the-canvas lock is neither reopened nor weakened here."
---
# Road to a design canvas that round-trips

> **Source:** owner request of 2026-11-30 — "analysiere die Probleme mit Claude
> Design … Warum kam es so oft zu Problemen? Können wir das verbessern?" over the
> last 40 sessions recorded by agent-switch. Evidence: four analyses run in this
> session — three transcript forensics (agent-switch Nov 23–24, agent-switch
> Nov 25–30, four other repositories) and one web / issue-tracker survey.
> Raw reports stay local (session scratchpad); the findings that drive each
> phase are restated below.

## Goal

An agent asked to "pull from", "push to" or "abgleichen mit" a Claude Design
canvas follows ONE written procedure that (a) picks the tool that can actually
reach that canvas, (b) knows which canvas, which account and which source tree
are meant before it touches anything, (c) never publishes a build that drops
another writer's work, and (d) never reports "online" without having looked.

## Findings — what went wrong (21 design-sync episodes, 9 sessions)

| # | Root cause | Seen | Strongest evidence |
|---|---|---|---|
| D1 | **Many writers, one compiled canvas — last publish wins.** Every board loads one uploaded bundle; a local session rebuilt it without the online design agent's branch and its work vanished. | 5 clobbers / races | "vorhin gingen die changes dann verloren" (11-24); v110 → v111 four minutes apart from two sessions (11-29) |
| D2 | **"Pull from Claude Design" read as "read and summarise".** Online changes live in the design agent's git branches / PRs; the agent read the canvas and 48 comment threads, wrote a summary, merged nothing. | 3 | "Es hat sich online einiges getan, doch lokal kann ich es nicht sehen" (11-24); PR #207 missed (11-25) |
| D3 | **No record of which tree built the published bundle**, so nobody could tell what a republish would drop. | underlies D1 | fixed by hand only at v80 |
| D4 | **Builds from a non-canonical tree** — a scratch build worktree with conflicts resolved only there, local unpushed commits, other sessions' WIP left out. | 4 | "nur im Build-Worktree gelöst" (11-30) |
| D5 | **Success claimed without looking at the published canvas.** | 5 | 3 of 3 local publishes in Nov 25–30 unverified |
| D6 | **Wrong tool for the canvas.** `DesignSync` is loaded in every session and never called — it reaches design-SYSTEM projects only; one agent concluded the canvas was unreachable and wrote a hand-off file instead. | 4 sessions | "Selbst bauen kann ich den Prototyp hier nicht" (elvau, 11-26) |
| D7 | **Artifact-tool ordering traps** — parallel upload + read, `files` without `file_path`, path-only read before publish → "published after the version you have". | 6 | known recipe in a session memory note, still hit 2 of 2 times |
| D8 | **Access preflight missing** — wrong claude.ai organisation (2 h 47 min to first contact), Artifact tool disabled, auto-mode classifier denials on publish. | 9 | "no such artifact, or not one this account can open" (11-23) |
| D9 | **No channel to the online design session**; the owner relays messages by hand, and a hand-off file is assumed delivered. | 4 | "das sagt claude design" (11-29) |
| D10 | **Vaguely named element fixed wrong** — no screenshot asked. | 1 | wrong tooltip, one extra round (11-29) |

Platform facts the procedure must respect (Anthropic docs, verified): Design
projects never sync back to the repo — only design systems do, and only code →
canvas; updating an artifact from another session needs its URL, otherwise a
new artifact is created; a publish built on a stale copy is refused and must be
merged onto the newer version; there is no version history yet and
simultaneous editing "may not work reliably"; standalone claude.ai/design closes
**2026-12-14**. Known platform defect: after a viewer publishes from inside the
page, an agent publish can fail even with `force` (claude-code issue #89786) —
surface, do not work around.

## Prerequisites

- [x] Read `src/domains/engineering-base/design-system/sync/command.md`,
      `src/rules/design-fidelity.md` and the `DesignSync` tool contract —
      confirmed the existing surface covers design systems only (D6).

## Phase 1 — The procedure, written once

- [x] **1.1** Create `src/skills/design-canvas-roundtrip/SKILL.md`: the tool <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      routing table (design system → host `/design-sync` via the existing
      command; Design-type canvas → `Artifact` read, then publish by `url`;
      neither reachable → say so and ask for the URL — never conclude
      "unreachable" from `DesignSync`'s scope), the canvas pointer, the
      preflight, PULL, PUSH, the conflict playbook, the verification gate,
      and the hand-off-is-not-delivery clause. Closes D2, D6, D7, D8, D9, D10.
- [x] **1.2** Define the canvas pointer file `.claude/design-canvas.json` <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      (canvas URL, account hint, canonical branch, design-branch pattern,
      entry file, build command) — created on first contact, one question
      when missing. Closes D3 (pointer half), D8.
- [x] **1.3** Register the skill where skills are counted / routed <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      (catalogue counts, pack membership) and run the skill linter on it.

## Phase 2 — The mechanical half, as a script

- [x] **2.1** `src/scripts/design_canvas.ts status`: read the pointer, list <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      every design branch (local + remote refs matching the pattern) with its
      ahead / behind count against the canonical branch, report whether the
      canonical tree is pushed, and whether the recorded canvas provenance sha
      is contained in HEAD. Exit 1 when a publish now would drop work. Closes
      D2, D3, D4.
- [x] **2.2** `design_canvas.ts provenance`: print the provenance block a <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      publish writes into the canvas entry file (canonical sha, merged design
      branch shas, dirty flag, writer, time) — refuses a dirty or unpushed
      tree. Closes D3, D4.
- [x] **2.3** `design_canvas.ts lease acquire|release|show`: a local <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      single-writer lease (session id, tree sha, TTL) in a gitignored file;
      a second writer is refused while the lease is live. Closes D1 for
      sessions on one machine; the skill states the cross-machine limit.
- [x] **2.4** Tests for all three verbs against throwaway git repos — red <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      first, then green.

## Phase 3 — Wire it in

- [x] **3.1** `/design-system:sync` command: one paragraph naming its scope <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      (design systems only), the 2026-12-14 shutdown, and the pointer to the
      new skill for Design-type canvases. The never-write-the-canvas lock for
      design systems stays unchanged.
- [x] **3.2** `docs/guidelines/design-fidelity-mechanics.md`: a "Canvas <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      round-trip" section linking the skill (no restated procedure).
- [x] **3.3** Downstream: the `design_sync_surface` carrier census, any <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      catalogue / count / cross-reference the new files touch, `task sync` +
      `task generate-tools`.

## Phase 4 — Verify

- [x] **4.1** Targeted gates green: vitest on the new + touched tests, <!-- receipt: class=R2 · shadow · would-skip=revalidation · bound=production code touched: src/scripts/design_canvas.ts -->
      production entry: `src/scripts/design_canvas.ts` (the CLI the design-canvas-roundtrip skill invokes via npx tsx)
      skill linter, reference checker, condensation byte-check, estate /
      roadmap lints.

## Out of scope

- Owner-side settings (auto-mode allow rule for publishing to one's own
  canvas, switching the claude.ai organisation): named in the skill's
  preflight as owner actions, never changed by an agent.
- A cross-machine lock or an agent↔cloud-design-session channel: no platform
  primitive exists; the skill names the gap and the manual relay.
- Editing any consumer repository's canvas.
