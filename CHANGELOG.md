# Changelog

All notable changes to `event4u/agent-config` are documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning policy is documented in [CONTRIBUTING.md](CONTRIBUTING.md#versioning-policy).
Entry-shape contract: [`docs/contracts/CHANGELOG-conventions.md`](docs/contracts/CHANGELOG-conventions.md).

> Entries before 1.3.3 were reconstructed from git history after the fact.
> Early releases did not maintain release notes.
>
> History is split into **eras**. The current era keeps full entries
> inline; prior eras collapse into a single pointer to an archive file
> under [`docs/archive/`](docs/archive/). A drift test
> (`tests/lib/changelog_eras.test.ts`) forces an era split before the
> current era grows past 250 lines.

> **Retro-curation disposition, 2026-09-01** — roadmap
> `road-to-publication-integrity-hard-fail`, blocker `b-retro-curation-scope`,
> option (c). The `### Release highlights` heads of 14.9.0 through 14.13.0 were
> written by the release generator and published without the editorial pass they
> ask for. Two things were repaired: the generator's own authoring instruction,
> which was never release content, is deleted from this file, and the writer no
> longer emits it. The generator-derived head lines below are **preserved as
> published** and deliberately not paraphrased — rewriting a derived claim is
> editorial judgement two prior councils reserved, and a paraphrase of the
> generator's own reason would be truthfully documented uselessness.
> [`docs/archive/`](docs/archive/) is left untouched as historical record. The
> annotated tag messages and the published GitHub Release bodies for 14.9.0
> through 14.13.0 are **immutable** and cannot be repaired at all.

## [Unreleased]

### Added

* **deliberation:** a new user-global setting `deliberation.mode` (class A,
  default `off`) decides what happens when a question carries a real decision
  with trade-offs. It stays off until the user asks to switch it on, for one
  session or globally. `offer` lists the fitting `/council`, `/arena` or `/panel` as
  numbered options with the plain answer last; `auto` is an automatic mode the
  user switches on — the agent runs the fitting tool and answers its own
  implementation questions instead of asking, while merge, deploy, push,
  release, production data or infra, bulk deletion and irreversible external
  actions still ask; `off` never offers one. `agent-config deliberation:get [--session <id>]
  [--json]` prints the effective mode and its source (`session`, `global`,
  `default`); `agent-config deliberation:set <off|offer|auto|inherit>
  [--session <id>]` writes it globally through `settings:set` or as a
  per-session override at `~/.event4u/agent-config/state/deliberation/<id>.json`.
  The `deliberation-mode` hook concern (`user_prompt_submit`, kill switch
  `AGENT_CONFIG_NO_DELIBERATION_HINT=1`) delivers the mode per prompt; the
  command `/deliberation` and the `ai-council` skill carry the procedure. No
  rule file, so the per-spawn preamble does not grow.
* **arena:** `agent-config bracket name --run <id> --text "…"` /
  `--decision "…"` writes `name.json` beside `bracket.json` — the run's human
  name and its one-line decision with the current champion, as Agent Switch
  shows them. A field the user set is kept unless `--force`; an empty value
  clears it. `/judge bracket` and `/arena` now name the run right after `init`
  and record the decision at `done`.
* **install:** rules can be excluded by name. `projection.rule_exclude` (class
  C, default `[]`, user-global through `MERGEABLE_KEYS`) and a profile's
  `profile.rule_exclude` list rule ids the install leaves out; both lists
  apply. Kernel rules (`type: always`) are installed regardless, and the
  install names every id that is a kernel rule or no shipped rule instead of
  ignoring it silently. With delivery on, an excluded rule is also never
  injected, because delivery serves only the rules the host has.

### Fixed

* **install:** the claude-code rule rewrite and the thin-layer stubbing touched
  every file in `.claude/rules`, not only the ones the run deployed. A rule the
  package had retired was rewritten into a stub before the reaper ran, its bytes
  no longer matched the recorded digest, and the reaper kept it as a user edit,
  so retired rules stayed loaded forever. Both passes, and the session-start
  promotion, now act only on files this run deployed.
* **settings:get:** a key the package removed was reported as "not mergeable"
  with a hint to move it to the project file. It now says the key was removed,
  names its replacement and the file that still sets it.
* **explain config:** a preset id crashed on an installed package, which ships
  presets under `dist/agent-src/presets` only. The preset lookup now falls back
  to that tree, as the profile lookup already did.
* **install:** the staged snapshot of the claude rule layer, which a demotion
  restores, was taken before the reaper ran and so kept rules the run no longer
  ships — retired ones and ones excluded by `rule_exclude`. A demotion brought
  them back in full length. The snapshot now holds only the files this run
  deployed.
* **layer-promote:** the session-start step read the arrival record of the
  session that was starting, while the host was still writing it. The partial
  record read as a missing standing law and demoted the thinned rule layer to
  full length. The starting session's own record is no longer evidence; the
  next session's settled record is.

### Changed

* **claude plugin:** the marketplace plugin root is `./.claude-plugin`, no
  longer the repo root. Claude Code loads `<plugin root>/agents/` as
  subagents, so the old root shipped the repo's whole `agents/` tree and
  pushed every session past the agent-description budget. The plugin keeps
  its hooks (`.claude-plugin/hooks` links the generated `hooks/`) and the
  pointer skill; `lint_marketplace` now fails on a wider root, on a
  `.claude-plugin/agents/` dir and on missing plugin hooks. The host-loadability
  smoke installs into a throwaway `CLAUDE_CONFIG_DIR` as well as `HOME`, so
  `task ci` no longer rewrites a developer's real marketplace source.
* **code-graph (Laravel):** the route lane reads a package's own route files —
  those a provider loads with `loadRoutesFrom(__DIR__ …)` or `group(__DIR__ …)`,
  and the files they `require` — and resolves `Route::controller(C::class)`
  groups with bare method-name handlers. Views resolve by namespace
  (`loadViewsFrom`, `Blade::anonymousComponentPath`) for `view('ns::…')`,
  `@include('ns::…')` and `<x-ns::…>`.
* **detectors:** the silent-catch entry-path reading starts at a template the
  graph states is rendered or included, and walks `renders` / `includes` edges,
  so inline script in a routed page is read instead of left unanswered.
* **self-review gate workflow:** a separate, advisory `graph-checks` job reports
  the code graph's three review checks beside the gate (job summary and a
  `code-graph-checks` artifact, never a PR comment). It is not a required check;
  the dispositions ledger refuses its artifact. Off switch: repository variable
  `GRAPH_CHECKS_JOB=off`.

* **skills:** `/mcp` and `/code-review` open Claude Code's own commands again.
  The package skills that shadowed them are renamed `mcp-tool-use` and
  `code-review-lens`; `user-invocable: false` had only hidden them from the
  menu, it never gave the name back. The next update removes the old
  `skills/mcp/` and `skills/code-review/` directories the package recorded
  writing; a same-name skill you wrote yourself is kept.
* **mcp:** the lite MCP server (`agent-config mcp`) now returns
  `isError: true` when `suggest_skill_for_task` or `read_skill` fails (status
  `error`, `not_found` or `no_catalogue`); `structuredContent.status` is
  unchanged. `suggest_skill_for_task` caps `limit` at 20 and reports
  `clamped_from`, and both tools publish an open `outputSchema`. A kernel
  discovery stub's `not_implemented` envelope is returned as a tool error too.
* **mcp:render:** keeps MCP servers and comments it did not write, writes a
  `.agent-config.bak` before changing a host config (refreshed on every changing
  write, and ignored by the managed `.gitignore` block), and refuses a file with
  a duplicate key at any depth when it would rewrite it. A server you remove
  from `mcp.json` is no longer deleted from the targets.
* **web-launch gate:** attribute order, quote style and case no longer change a
  verdict; a robots.txt block aimed only at AI-training crawlers is no longer
  reported as a critical staging leftover; every canonical is checked; two new
  checks (`snippet-eligibility`, `structured-data-parses`); every check names
  the basis it rests on.
* **humanizer:** `detect_ai_tells --baseline` also reports number words, status
  qualifiers, negation and attribution changes, and no longer reads German
  sentence openers as names (a sentence-initial name such as "Deutsche Bahn"
  stays whole); a three-digit decimal such as "2.125 seconds" is no longer read
  as a thousands group in English text; range dashes ("12–14") are no longer
  counted.
* **code-graph:** `parent::m()` (and C# `base.m()`) resolves to the parent's
  method instead of the method it is written in, and a bare `f()` in PHP,
  TypeScript, JavaScript, Python or Go no longer binds to a same-named method —
  `redirect()` inside a controller's `redirect()` was a self-edge. A merged
  `index.scip` now lands on the right node in a file holding U+2028, U+2029 or a
  lone CR, which end a line for TypeScript but not for the graph.
* **code-graph:** a consumer's node-link graph export keeps its import and
  reference edges: `imports_from`, `re_exports`, `dynamic_import` and `includes`
  load as imports, and `references_constant`, `uses_static_prop` and `mixes_in`
  (trait use) as uses. They were dropped as unmapped relations before.
* **code-graph:** `review-risk` no longer reads a lane-backed term as `0` when its
  lane never ran (a `--no-lanes` build, an older or a foreign graph): a term that
  counted nothing then reads `unknown (lane not run)` and the band reads `unknown`.
  Facts the graph does carry still count.

Twenty entries that had accumulated here were drained to
[`docs/archive/CHANGELOG-unreleased-drain-2026-10.md`](docs/archive/CHANGELOG-unreleased-drain-2026-10.md)
on 2026-10-13; every one of them had already shipped, the oldest in 9.7.0.
An entry belongs under a dated release section, not here — see
[`docs/contracts/CHANGELOG-conventions.md`](docs/contracts/CHANGELOG-conventions.md).

# Era: pre-4.5.0 — archived

> All entries before `4.5.0` live in
> [`docs/archive/CHANGELOG-pre-4.5.0.md`](docs/archive/CHANGELOG-pre-4.5.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-5.4.0 — archived

> All entries before `5.4.0` live in
> [`docs/archive/CHANGELOG-pre-5.4.0.md`](docs/archive/CHANGELOG-pre-5.4.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-5.9.0 — archived

> All entries before `5.9.0` live in
> [`docs/archive/CHANGELOG-pre-5.9.0.md`](docs/archive/CHANGELOG-pre-5.9.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-6.0.0 — archived

> All entries before `6.0.0` live in
> [`docs/archive/CHANGELOG-pre-6.0.0.md`](docs/archive/CHANGELOG-pre-6.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-7.0.0 — archived

> All entries before `7.0.0` live in
> [`docs/archive/CHANGELOG-pre-7.0.0.md`](docs/archive/CHANGELOG-pre-7.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-8.0.0 — archived

> All entries before `8.0.0` live in
> [`docs/archive/CHANGELOG-pre-8.0.0.md`](docs/archive/CHANGELOG-pre-8.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-8.1.0 — archived

> All entries before `8.1.0` live in
> [`docs/archive/CHANGELOG-pre-8.1.0.md`](docs/archive/CHANGELOG-pre-8.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-8.9.0 — archived

> All entries before `8.9.0` live in
> [`docs/archive/CHANGELOG-pre-8.9.0.md`](docs/archive/CHANGELOG-pre-8.9.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-8.12.0 — archived

> All entries before `8.12.0` live in
> [`docs/archive/CHANGELOG-pre-8.12.0.md`](docs/archive/CHANGELOG-pre-8.12.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-9.2.0 — archived

> All entries before `9.2.0` live in
> [`docs/archive/CHANGELOG-pre-9.2.0.md`](docs/archive/CHANGELOG-pre-9.2.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-9.9.0 — archived

> All entries before `9.9.0` live in
> [`docs/archive/CHANGELOG-pre-9.9.0.md`](docs/archive/CHANGELOG-pre-9.9.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.10.0 — archived

> All entries before `9.10.0` live in
> [`docs/archive/CHANGELOG-pre-9.10.0.md`](docs/archive/CHANGELOG-pre-9.10.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.13.0 — archived

> All entries before `9.13.0` live in
> [`docs/archive/CHANGELOG-pre-9.13.0.md`](docs/archive/CHANGELOG-pre-9.13.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.15.0 — archived

> All entries before `9.15.0` live in
> [`docs/archive/CHANGELOG-pre-9.15.0.md`](docs/archive/CHANGELOG-pre-9.15.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.18.0 — archived

> All entries before `9.18.0` live in
> [`docs/archive/CHANGELOG-pre-9.18.0.md`](docs/archive/CHANGELOG-pre-9.18.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.23.0 — archived

> All entries before `9.23.0` live in
> [`docs/archive/CHANGELOG-pre-9.23.0.md`](docs/archive/CHANGELOG-pre-9.23.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.27.0 — archived

> All entries before `9.27.0` live in
> [`docs/archive/CHANGELOG-pre-9.27.0.md`](docs/archive/CHANGELOG-pre-9.27.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.31.0 — archived

> All entries before `9.31.0` live in
> [`docs/archive/CHANGELOG-pre-9.31.0.md`](docs/archive/CHANGELOG-pre-9.31.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.34.0 — archived

> All entries before `9.34.0` live in
> [`docs/archive/CHANGELOG-pre-9.34.0.md`](docs/archive/CHANGELOG-pre-9.34.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-9.36.0 — archived

> All entries before `9.36.0` live in
> [`docs/archive/CHANGELOG-pre-9.36.0.md`](docs/archive/CHANGELOG-pre-9.36.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-10.3.0 — archived

> All entries before `10.3.0` live in
> [`docs/archive/CHANGELOG-pre-10.3.0.md`](docs/archive/CHANGELOG-pre-10.3.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-12.0.0 — archived

> All entries before `12.0.0` live in
> [`docs/archive/CHANGELOG-pre-12.0.0.md`](docs/archive/CHANGELOG-pre-12.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.0.0 — archived

> All entries before `14.0.0` live in
> [`docs/archive/CHANGELOG-pre-14.0.0.md`](docs/archive/CHANGELOG-pre-14.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.3.0 — archived

> All entries before `14.3.0` live in
> [`docs/archive/CHANGELOG-pre-14.3.0.md`](docs/archive/CHANGELOG-pre-14.3.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.5.0 — archived

> All entries before `14.5.0` live in
> [`docs/archive/CHANGELOG-pre-14.5.0.md`](docs/archive/CHANGELOG-pre-14.5.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.8.0 — archived

> All entries before `14.8.0` live in
> [`docs/archive/CHANGELOG-pre-14.8.0.md`](docs/archive/CHANGELOG-pre-14.8.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.9.0 — archived

> All entries before `14.9.0` live in
> [`docs/archive/CHANGELOG-pre-14.9.0.md`](docs/archive/CHANGELOG-pre-14.9.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.12.0 — archived

> All entries before `14.12.0` live in
> [`docs/archive/CHANGELOG-pre-14.12.0.md`](docs/archive/CHANGELOG-pre-14.12.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.14.0 — archived

> All entries before `14.14.0` live in
> [`docs/archive/CHANGELOG-pre-14.14.0.md`](docs/archive/CHANGELOG-pre-14.14.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.17.0 — archived

> All entries before `14.17.0` live in
> [`docs/archive/CHANGELOG-pre-14.17.0.md`](docs/archive/CHANGELOG-pre-14.17.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.18.0 — archived

> All entries before `14.18.0` live in
> [`docs/archive/CHANGELOG-pre-14.18.0.md`](docs/archive/CHANGELOG-pre-14.18.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.19.0 — archived

> All entries before `14.19.0` live in
> [`docs/archive/CHANGELOG-pre-14.19.0.md`](docs/archive/CHANGELOG-pre-14.19.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.20.0 — archived

> All entries before `14.20.0` live in
> [`docs/archive/CHANGELOG-pre-14.20.0.md`](docs/archive/CHANGELOG-pre-14.20.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-14.23.0 — archived

> All entries before `14.23.0` live in
> [`docs/archive/CHANGELOG-pre-14.23.0.md`](docs/archive/CHANGELOG-pre-14.23.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-16.0.0 — archived

> All entries before `16.0.0` live in
> [`docs/archive/CHANGELOG-pre-16.0.0.md`](docs/archive/CHANGELOG-pre-16.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-16.1.0 — archived

> All entries before `16.1.0` live in
> [`docs/archive/CHANGELOG-pre-16.1.0.md`](docs/archive/CHANGELOG-pre-16.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-16.2.0 — archived

> All entries before `16.2.0` live in
> [`docs/archive/CHANGELOG-pre-16.2.0.md`](docs/archive/CHANGELOG-pre-16.2.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-16.3.0 — archived

> All entries before `16.3.0` live in
> [`docs/archive/CHANGELOG-pre-16.3.0.md`](docs/archive/CHANGELOG-pre-16.3.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-16.5.0 — archived

> All entries before `16.5.0` live in
> [`docs/archive/CHANGELOG-pre-16.5.0.md`](docs/archive/CHANGELOG-pre-16.5.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-17.1.0 — archived

> All entries before `17.1.0` live in
> [`docs/archive/CHANGELOG-pre-17.1.0.md`](docs/archive/CHANGELOG-pre-17.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-17.4.0 — archived

> All entries before `17.4.0` live in
> [`docs/archive/CHANGELOG-pre-17.4.0.md`](docs/archive/CHANGELOG-pre-17.4.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-18.1.0 — archived

> All entries before `18.1.0` live in
> [`docs/archive/CHANGELOG-pre-18.1.0.md`](docs/archive/CHANGELOG-pre-18.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-19.0.0 — archived

> All entries before `19.0.0` live in
> [`docs/archive/CHANGELOG-pre-19.0.0.md`](docs/archive/CHANGELOG-pre-19.0.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-19.1.0 — archived

> All entries before `19.1.0` live in
> [`docs/archive/CHANGELOG-pre-19.1.0.md`](docs/archive/CHANGELOG-pre-19.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.1.0 — archived

> All entries before `20.1.0` live in
> [`docs/archive/CHANGELOG-pre-20.1.0.md`](docs/archive/CHANGELOG-pre-20.1.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.2.0 — archived

> All entries before `20.2.0` live in
> [`docs/archive/CHANGELOG-pre-20.2.0.md`](docs/archive/CHANGELOG-pre-20.2.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.3.0 — archived

> All entries before `20.3.0` live in
> [`docs/archive/CHANGELOG-pre-20.3.0.md`](docs/archive/CHANGELOG-pre-20.3.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.6.0 — archived

> All entries before `20.6.0` live in
> [`docs/archive/CHANGELOG-pre-20.6.0.md`](docs/archive/CHANGELOG-pre-20.6.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.7.0 — archived

> All entries before `20.7.0` live in
> [`docs/archive/CHANGELOG-pre-20.7.0.md`](docs/archive/CHANGELOG-pre-20.7.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.8.0 — archived

> All entries before `20.8.0` live in
> [`docs/archive/CHANGELOG-pre-20.8.0.md`](docs/archive/CHANGELOG-pre-20.8.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: pre-20.12.0 — archived

> All entries before `20.12.0` live in
> [`docs/archive/CHANGELOG-pre-20.12.0.md`](docs/archive/CHANGELOG-pre-20.12.0.md).
> The archive is read-only; git tags remain the canonical
> source for what shipped. Splitting them out of the main file
> keeps the active era under the 250-line drift cap enforced by
> `tests/test_changelog_eras.py`.

# Era: 20.12.x — current

> Started at `20.12.0`. Full entries live inline below.
> The drift test caps this era at 250 lines of entry body; growth past
> that forces a new era split (`# Era: 20.13.x`, etc.) — see
> [`docs/contracts/CHANGELOG-conventions.md § Era splits`](docs/contracts/CHANGELOG-conventions.md).

## [20.14.0](https://github.com/event4u-app/agent-config/compare/20.13.0...20.14.0) (2026-12-22)

### Release highlights

- **Behaviour changes:** say when the gate may refuse a requested language (review) (c075c9f); only the owner's own prose binds the gate under a fixed language (review R1-1, R1-2) (255a367); personal.reply_language fixes the language of every reply (ADR-306) (574c217).
- **Default changes + migration:** default to band aliases and size-fit on current models (3cebbb7).
- **Security and correctness:** only the owner's own prose binds the gate under a fixed language (review R1-1, R1-2) (255a367); agent-authored prompts are not user complaints (e5001da); lint_blocker_citations self-test fixture no longer ages out (fdff9eb); platform scope runs on plain node again (ea7c86b); declare model_alias as a fixed-corpus egress sender (efc54bf); never demote on the starting session's own arrival record (7fc763d); +4 more.
- **Honest nulls:** _none_
- **Known limitations:** snapshot only the rules this run deployed (src/scripts/install.ts declares a residual) (44aaaf0); rewrite and thin only the rules this run deployed (src/scripts/install.ts declares a residual) (87062b1).

> **Governance mix:** governance-only 14 vs consumer-only 7 (mixed 14, maintenance 8; taxonomy 1.1.0; range 2aa3f82c02dc..64a8729fd369).

### Measured in this release


**Overdue** — unmeasured past their review date:

- `ac-worker-tier` — unmeasured, review_by 2026-12-15
- `ac-researcher-tier` — unmeasured, review_by 2026-12-15
- `ac-researcher-web-never-lite` — unmeasured, review_by 2026-12-15
- `ac-worker-instruction-skip` — unmeasured, review_by 2026-12-15
- `ac-researcher-instruction-skip` — unmeasured, review_by 2026-12-15
- `max-parallel` — unmeasured, review_by 2026-12-15
- `council-min-rounds` — unmeasured, review_by 2026-12-15
- `council-deep-min-rounds` — unmeasured, review_by 2026-12-15

### Features

* **hooks:** the language pin and the turn-end gate honour a fixed reply language ([e28b7f2](https://github.com/event4u-app/agent-config/commit/e28b7f2fac5b6a5ced27bb31166a06abdba9f0c4))
* **settings:** personal.reply_language fixes the language of every reply (ADR-306) ([574c217](https://github.com/event4u-app/agent-config/commit/574c2174b0ea7586c2116de25279a48d193bfdd6))
* **council:** default to band aliases and size-fit on current models ([3cebbb7](https://github.com/event4u-app/agent-config/commit/3cebbb72c71009f5b940bf9d1bab4cc39cfaeb9a))
* **council:** resolve Claude band aliases to the newest model id ([aa6ab66](https://github.com/event4u-app/agent-config/commit/aa6ab6686037f3a111c00e43dccbe28941f667b5))
* **install:** exclude rules by name, globally and per profile ([770b032](https://github.com/event4u-app/agent-config/commit/770b0325fc0ffa0960c49b2f80d1a21eb28e6821))

### Bug Fixes

* **hooks:** only the owner's own prose binds the gate under a fixed language (review R1-1, R1-2) ([255a367](https://github.com/event4u-app/agent-config/commit/255a367a1d9019a815cc7c3776cd97bb835f0b65))
* **self-repair:** agent-authored prompts are not user complaints ([e5001da](https://github.com/event4u-app/agent-config/commit/e5001da708576306a282520458c35606ab1d4f2d))
* **gates:** lint_blocker_citations self-test fixture no longer ages out ([fdff9eb](https://github.com/event4u-app/agent-config/commit/fdff9eb1bd15414032368808edfb55dcfd896072))
* **ci:** platform scope runs on plain node again ([ea7c86b](https://github.com/event4u-app/agent-config/commit/ea7c86ba5f4d68bdbcd1f28b42ec8b18d2e06621))
* **council:** declare model_alias as a fixed-corpus egress sender ([efc54bf](https://github.com/event4u-app/agent-config/commit/efc54bfb42c22c71421af775db4457e467a4777b))
* **packs:** founder-strategy suggests gtm-marketing; pack-boundary baseline 120 -> 106 ([746e725](https://github.com/event4u-app/agent-config/commit/746e72581e2e37263c4b6decb7bc7454f7707ecb))
* **hooks:** never demote on the starting session's own arrival record ([7fc763d](https://github.com/event4u-app/agent-config/commit/7fc763dd48600893864367da93b81444857cd118))
* **install:** snapshot only the rules this run deployed ([44aaaf0](https://github.com/event4u-app/agent-config/commit/44aaaf066cf24411cec96cef946c24ec1957c56f))
* **config:** find presets in the shipped dist tree ([3455ada](https://github.com/event4u-app/agent-config/commit/3455ada5c74a698f4adc038558b19694f2a5f727))
* **settings:** settings:get names a key the package removed ([325a89a](https://github.com/event4u-app/agent-config/commit/325a89a84f3fe9219808fc531df10944f2b80713))
* **install:** rewrite and thin only the rules this run deployed ([87062b1](https://github.com/event4u-app/agent-config/commit/87062b199e92f44b291f3aebf922f92d2d1058bc))

### Documentation

* **settings:** say when the gate may refuse a requested language (review) ([c075c9f](https://github.com/event4u-app/agent-config/commit/c075c9f9fa536f1c1216d89bfb631fba1ab4d914))
* **adr:** ADR-306 records the owner's go-ahead and the refusal count ([f258320](https://github.com/event4u-app/agent-config/commit/f258320b2a57494d69e15ca47de8f9230bf255e9))
* **roadmap:** re-review the owner-overrides risk register after items 5.9-5.11 ([7567dc7](https://github.com/event4u-app/agent-config/commit/7567dc7ccb5317d1766834d5bcf9e58dfc1fbf4d))
* **evidence:** close the #3056 bypass review, carry the guard findings ([bfa97c2](https://github.com/event4u-app/agent-config/commit/bfa97c21d1f6b3ca58c4bf6fcc3c9bf33361445f))
* **evidence:** amend the #3056 bypass record; round 2 still not discharged ([2d28744](https://github.com/event4u-app/agent-config/commit/2d28744735f56cfc710db6fc295de377b17ca767))
* **evidence:** after-the-fact council review of the #3056 bypass, round 1 split ([ffa103e](https://github.com/event4u-app/agent-config/commit/ffa103e5e13b587d0d8402c496798c95fba3acd6))
* **contexts:** split orchestration-telemetry's field table, depth baseline 3 -> 2 ([09943f2](https://github.com/event4u-app/agent-config/commit/09943f2c19705927afbaa7933b3b7e5389a38b7c))
* **evidence:** after-the-fact council review of the #3037 bypass ([e9534e5](https://github.com/event4u-app/agent-config/commit/e9534e59b8f726c0c593d72e7f8ca99ed796a45e))
* **evidence:** after-the-fact council review of the #3049 bypass ([221adbc](https://github.com/event4u-app/agent-config/commit/221adbc39d27a3753dd851ec08bb1fe635f9e676))
* **council:** document band aliases and billable-only coupling gate ([92924d6](https://github.com/event4u-app/agent-config/commit/92924d6d21f2b1a1e27bfff2147683a41d566d99))
* **roadmaps:** a roadmap is not its own estate row ([048c7fd](https://github.com/event4u-app/agent-config/commit/048c7fd9f7ba4f4e21e3ddce21f644e293302f83))
* **roadmaps:** estate table for tools found and called; regenerate owned digest ([455c343](https://github.com/event4u-app/agent-config/commit/455c343c82d533316cb1e6b3c5386b8e57091631))
* **roadmaps:** arrivals and steps from platform round inbox-2026-12-h ([23e376f](https://github.com/event4u-app/agent-config/commit/23e376f475681803d9e15bd87758a83984c1f712))
* **roadmaps:** tools found and called at their price (later) ([8e71a51](https://github.com/event4u-app/agent-config/commit/8e71a51fe8e07e8665db77cd6dbdb3c121037295))
* **settings:** regenerate the settings reference for projection.rule_exclude ([47f7698](https://github.com/event4u-app/agent-config/commit/47f7698a792b12729bb8499815df79b77cfa56c0))

### Refactoring

* **loops:** retire three lapsed experimental loop instruments ([0feb9bb](https://github.com/event4u-app/agent-config/commit/0feb9bb8b67ff45a407d3655480136ee9cc5a450))

### Tests

* **ai-video:** pin the window in the no-warning recheck test ([f3d81e1](https://github.com/event4u-app/agent-config/commit/f3d81e1fb68c0f0abd2bb9d703f7604d7655128b))

### Chores

* **gates:** the shape-baseline note counts four community lists (review R1-1) ([d186544](https://github.com/event4u-app/agent-config/commit/d1865448b5272a3e60c8d0e18929f82a6261fe8e))
* **gates:** describe harvested sources in the brand assets, shape baseline 148 -> 143 ([b28dcd8](https://github.com/event4u-app/agent-config/commit/b28dcd8e6568efde1a81a7586277ffad6cb0deb8))
* **roadmaps:** step 1.1 carries its receipt on the checkbox line ([ab94fcd](https://github.com/event4u-app/agent-config/commit/ab94fcd794636e993876a93c3e5e3f09519c2742))
* **gates:** satisfy the gates the review and retirement commits touch ([527b0a9](https://github.com/event4u-app/agent-config/commit/527b0a9bc8cb6a65336b8afb57c335335d3d2968))
* **gates:** reaffirm ci-parity:local-only baseline at 22 ([6a37272](https://github.com/event4u-app/agent-config/commit/6a37272f8ab13d0d5bb1f971e45a79cc3df085b1))
* **evaluator:** refresh the nightly measurement record ([eefff7c](https://github.com/event4u-app/agent-config/commit/eefff7c191c677576fd36d9f117274fde0922a8f))
* **deps:** bump actions/setup-node ([15ce2fd](https://github.com/event4u-app/agent-config/commit/15ce2fd9a07f0e35ce27ed04bb5fa3941d588419))
* **gates:** reaffirm lint_canonical_terms baseline at 1003 ([c315f9b](https://github.com/event4u-app/agent-config/commit/c315f9b2094346067691268d7c6eee43a9d55397))
* **packs:** regenerate founder-strategy pack.yaml for the new suggests edge ([edb6c1e](https://github.com/event4u-app/agent-config/commit/edb6c1e0f2df3b0197e430c4bf889f22b680cbd1))
* **deps-dev:** bump @cloudflare/workers-types ([e68239a](https://github.com/event4u-app/agent-config/commit/e68239a79e5b10290af42b0f2387ac657cc23203))

Tests: 41425 (+3 since 20.13.0)

## [20.13.0](https://github.com/event4u-app/agent-config/compare/20.12.1...20.13.0) (2026-12-03)

### Release highlights

- **Behaviour changes:** name the question-walk context instead of linking it (d96e944); fit the question walk under the preamble-payload ratchet (afd9caf); offer a one-at-a-time walk when several questions are open (7257097).
- **Default changes + migration:** _none_
- **Security and correctness:** _none_
- **Honest nulls:** _none_
- **Known limitations:** _none_

> **Governance mix:** governance-only 3 vs consumer-only 5 (mixed 6, maintenance 0; taxonomy 1.1.0; range 8140c58f8386..0bfcce554a59).

### Features

* **commands:** /guide-me — attempt-gated hint ladder, check question, recap ([fecd127](https://github.com/event4u-app/agent-config/commit/fecd127b79084e7d4b03ceddd424d052e2fb9248))
* **user-interaction:** offer a one-at-a-time walk when several questions are open ([7257097](https://github.com/event4u-app/agent-config/commit/7257097e5e037dd60a7d558792eb1c7a698cbcda))
* **commands:** /guide-me — mentor mode where the developer implements and the agent plans, explains and reviews ([cb4ce96](https://github.com/event4u-app/agent-config/commit/cb4ce96ea5aef424151ffba24673f7355736e9ad))

### Bug Fixes

* **commands:** close the /guide-me review findings on gates and resume ([d583a0d](https://github.com/event4u-app/agent-config/commit/d583a0dad988495244495e9820e1a07a07a234ac))
* **contexts:** link the question-walk context from context-carrying-asks ([d8a725a](https://github.com/event4u-app/agent-config/commit/d8a725a5442f97002d4fab5b43e39af0fdd0fc93))
* **user-interaction:** name the question-walk context instead of linking it ([d96e944](https://github.com/event4u-app/agent-config/commit/d96e944dbe1337b976b59e72c67c44e613bd6fd0))
* **user-interaction:** fit the question walk under the preamble-payload ratchet ([afd9caf](https://github.com/event4u-app/agent-config/commit/afd9caf414660e077c55c273078bf955ac6cf50c))
* **commands:** register /guide-me as a locked cluster and close the gaps its review found ([037188b](https://github.com/event4u-app/agent-config/commit/037188b005bcb4316fa5fbdef2a5afa651b4872a))

### Documentation

* **contracts:** name the /guide-me session state under agents/state/ ([99ac476](https://github.com/event4u-app/agent-config/commit/99ac4764f0512fb2b3a3b781c7f80f99c6c3c996))

### Chores

* **reviews:** re-declare the completion-review skip after merging main ([2b6dcf5](https://github.com/event4u-app/agent-config/commit/2b6dcf5d12891d3453e6a618710507d5a036d947))
* **host-cost:** re-emit the standing-payload census after the user-interaction edit ([81a5df2](https://github.com/event4u-app/agent-config/commit/81a5df24420ffcd8a64aa00faa5d855fad67e4f1))
* **ownership:** regenerate the file-ownership matrix for the question-walk context ([d5d19a7](https://github.com/event4u-app/agent-config/commit/d5d19a7d2256abd267257d5ff44e86d65bfb6c69))
* **reviews:** re-declare the completion-review skip for the corrected /guide-me scope ([10c5e43](https://github.com/event4u-app/agent-config/commit/10c5e43839e6fb297c0a6746e2abed63594be00b))
* **reviews:** record the completion-review skip for the /guide-me command ([7a3e6ea](https://github.com/event4u-app/agent-config/commit/7a3e6ea5104a7f648f6953235c20e9d9affc4df3))

Tests: 41422 (+0 since 20.12.1)

## [20.12.1](https://github.com/event4u-app/agent-config/compare/20.12.0...20.12.1) (2026-12-02)

### Release highlights

- **Behaviour changes:** fit the Iron Law 3 law section under its 2,000-char ceiling (7d4620e); re-ask a pending decision only when the user writes or it changes (4d2a131).
- **Default changes + migration:** _none_
- **Security and correctness:** stop demanding a re-asked question after an automated event (638206c).
- **Honest nulls:** _none_
- **Known limitations:** stop demanding a re-asked question after an automated event (src/scripts/_lib/dropped_decision.ts declares a residual) (638206c).

> **Governance mix:** governance-only 0 vs consumer-only 3 (mixed 1, maintenance 1; taxonomy 1.1.0; range 5678f0c8742f..00dfca64f819).

### Bug Fixes

* **user-interaction:** fit the Iron Law 3 law section under its 2,000-char ceiling ([7d4620e](https://github.com/event4u-app/agent-config/commit/7d4620e907ed9903bd5aed437c1b5a00a0f35e9b))
* **user-interaction:** re-ask a pending decision only when the user writes or it changes ([4d2a131](https://github.com/event4u-app/agent-config/commit/4d2a1317a6cf08644fd39d0a2e65ee9c48688107))
* **turn-end-gate:** stop demanding a re-asked question after an automated event ([638206c](https://github.com/event4u-app/agent-config/commit/638206c2a90e1418eeb57e4cab5fb85d257a3f07))

### Documentation

* **user-interaction:** tighten the Iron Law 3 mechanics under the depth ceiling ([356782e](https://github.com/event4u-app/agent-config/commit/356782eb899785dfafa7675b87cb8c873d3fc0fc))

### Chores

* **host-cost:** re-emit the standing-payload census after the user-interaction edit ([82729a5](https://github.com/event4u-app/agent-config/commit/82729a5260748103b86420c064154e2ccd712cbe))

Tests: 41422 (+5 since 20.12.0)

## [20.12.0](https://github.com/event4u-app/agent-config/compare/20.11.0...20.12.0) (2026-12-02)

### Release highlights

- **Behaviour changes:** never call a seat's model family unavailable without the probe (ceebe2d); carry the license gate in senior-engineering-discipline (removes src/rules/dependency-license-gate.md) (0d6b449); keep dependency-license-gate ecosystem-neutral (0980e42); gate dependency upgrades on a changed LICENSE file (0665cf0); keep the reversibility rationale and revisit trigger in the retired stub (f435221); retire no-attribution-footers to type manual instead of deleting (5673586); +1 more.
- **Default changes + migration:** _none_
- **Security and correctness:** re-request the human reviewers instead of posting @claude review (2fb9d5c); set the exit code instead of exiting over an unflushed pipe (e132289); set the exit code instead of exiting over an unflushed pipe (e1d63b5); keep stdout and stderr apart, and no auto-gc in the scratch repos (9958c6d); keep the git buffer out of single-object reads that fixtures copy (10777b1); copy the git buffer's modules into the self-test fixture (594e727); +18 more.
- **Honest nulls:** _none_
- **Known limitations:** give git reads that grow with the repository a 512 MiB buffer (src/scripts/check_branch_work_committed.ts declares a residual) (285ce9d); count only the package's own commits and tags (src/scripts/_lib/release_highlights.ts declares a residual) (1f15e40).

> **Governance mix:** governance-only 18 vs consumer-only 10 (mixed 25, maintenance 28; taxonomy 1.1.0; range c582f252d39b..6ec914af8221).

### Features

* **fix:** pr-comments-loop prefers external Claude/Codex reviewers over Copilot ([bb9a25b](https://github.com/event4u-app/agent-config/commit/bb9a25bd45cc960f90ff9a803b093cbb1ae84cd9))
* **nested-layout:** give the host an origin, a host's files and the test files ([eb61aae](https://github.com/event4u-app/agent-config/commit/eb61aae01abf5ec1736b0731b042faff2210e1e2))
* **planning:** every roadmap producer reconciles the estate and plans ahead ([effaede](https://github.com/event4u-app/agent-config/commit/effaede5f810470def7a92494d2132b85a6d21bd))
* **analysis:** check that a planning roadmap reconciles the estate it touches ([c597ec1](https://github.com/event4u-app/agent-config/commit/c597ec16711cc7ec064ec8ee6b34395507793b71))
* **bracket:** probe model families before a jury may be waived ([ea3d243](https://github.com/event4u-app/agent-config/commit/ea3d2434f90bcd254d5221b99f2708c15f8244a2))
* **rules:** gate dependency upgrades on a changed LICENSE file ([0665cf0](https://github.com/event4u-app/agent-config/commit/0665cf0507cb3f3369e5da1eafab39bf89e36633))
* **hooks:** keep local-only agent artefacts out of every commit ([f988b44](https://github.com/event4u-app/agent-config/commit/f988b443bf8b3ce1740d05990c4f40b10e01f3b6))

### Bug Fixes

* **fix-pr-comments-loop:** re-request the human reviewers instead of posting @claude review ([2fb9d5c](https://github.com/event4u-app/agent-config/commit/2fb9d5cdde1dd96aca5dadceae525fa852dc0086))
* **beta-review-markers:** set the exit code instead of exiting over an unflushed pipe ([e132289](https://github.com/event4u-app/agent-config/commit/e13228988b39cf7c8a3af9da392ae793d629101d))
* **source-size-budget:** set the exit code instead of exiting over an unflushed pipe ([e1d63b5](https://github.com/event4u-app/agent-config/commit/e1d63b52763d9c94a03b32d3e4b68e64c18ea3a6))
* **release-mix:** classify a package-level project.json as maintenance ([00a44b0](https://github.com/event4u-app/agent-config/commit/00a44b0b8697de9ea6211ba9701ad6e73280b893))
* **nested-layout:** keep stdout and stderr apart, and no auto-gc in the scratch repos ([9958c6d](https://github.com/event4u-app/agent-config/commit/9958c6d18b1236184531f6a79258fc9d910f7ee4))
* **scripts:** keep the git buffer out of single-object reads that fixtures copy ([10777b1](https://github.com/event4u-app/agent-config/commit/10777b1604440832b8c478eb222a5cfd0b057d65))
* **claims:** copy the git buffer's modules into the self-test fixture ([594e727](https://github.com/event4u-app/agent-config/commit/594e727e898d0f3778ab910786fb8c7f3c635798))
* **scripts:** keep GIT_MAX_BUFFER out of the dispatcher's new imports ([9eef79b](https://github.com/event4u-app/agent-config/commit/9eef79b215cba539c2d4183fd3f5cfd1d07f054a))
* **nested-layout:** no forge for the gates, and the source's mtimes on the copy ([d91a9dd](https://github.com/event4u-app/agent-config/commit/d91a9ddf7da82b0dffce431495b84dadf311fae8))
* **test-weakening:** read the full diff with the shared git buffer ([815e0b3](https://github.com/event4u-app/agent-config/commit/815e0b3720f308f3b03db18cea9e3bf058237a1b))
* **step-reach:** plan a step id ticked twice in one file once ([65d90b9](https://github.com/event4u-app/agent-config/commit/65d90b98b2a4bfaaaadd9576c51f63a3efdacea1))
* **bench:** read corpus blobs relative to the package ([bef9776](https://github.com/event4u-app/agent-config/commit/bef97762046a3b4c3e771cb8104c6270effd28af))
* **checkpoint:** resolve HEAD from the enclosing repository's .git ([8c88832](https://github.com/event4u-app/agent-config/commit/8c88832915820c78ed43967f061e119e46345dbc))
* **portability:** name a nested package by its manifest, not the outer origin ([d8d6554](https://github.com/event4u-app/agent-config/commit/d8d655407e71bfa22edbe09dae0a5ab96d6a058b))
* **scripts:** give git reads that grow with the repository a 512 MiB buffer ([285ce9d](https://github.com/event4u-app/agent-config/commit/285ce9dd689e5103b38655b748df98d2a6f135dc))
* **ci:** run the estate gate in rule-backstops and refuse unknown flags ([5c507d5](https://github.com/event4u-app/agent-config/commit/5c507d59b90a9fa70ce9897e9540be8ae09e6fb7))
* **nested-layout:** show both sides of an output difference ([6b12c52](https://github.com/event4u-app/agent-config/commit/6b12c52dd43b28a839a0af51e7c1ac32ac7cb08a))
* **deps:** lift cross-spawn to 7.1.2 for GHSA-ghv9-86vm-4v8m ([eb43a6c](https://github.com/event4u-app/agent-config/commit/eb43a6c3dfb16c75ce999c24108baeafb6843086))
* **ci:** compare build-state gates of the nested-layout check by exit code ([309c71b](https://github.com/event4u-app/agent-config/commit/309c71b705ff13c2782f233556eba3ae8d465fa2))
* **scripts:** carry node_bin into self-test fixtures and the bench-ui grader ([4e09794](https://github.com/event4u-app/agent-config/commit/4e0979400e4f0fa8cc08a927b0ef4805d83fe864))
* **dev:** hooks and the script runner work from a subfolder ([2a8f25a](https://github.com/event4u-app/agent-config/commit/2a8f25a6d8a09ec27170a0054f15939a6b75798d))
* **release:** count only the package's own commits and tags ([1f15e40](https://github.com/event4u-app/agent-config/commit/1f15e4070cd526b5617ad43e9d032fc4c84be57b))
* **scripts:** read git paths and dependency binaries relative to the package ([da994b1](https://github.com/event4u-app/agent-config/commit/da994b19e89dfcdb72bb2bd0b34cc8bfe0107e20))
* **config:** keep the ghostwriter README tracked under the agents allowlist; the map is local ([18d3345](https://github.com/event4u-app/agent-config/commit/18d3345e00a800c3c7b7d4e5ede9c78ce4d556a2))
* **rules:** keep dependency-license-gate ecosystem-neutral ([0980e42](https://github.com/event4u-app/agent-config/commit/0980e42b5883ecef7f99ef3bedc89ce5f373d6ab))
* **hooks:** take pathspec-file entries verbatim; a quoted line checks the whole repo ([5b15238](https://github.com/event4u-app/agent-config/commit/5b15238d85ad2ab853ce2fffc650159b86214c47))
* **hooks:** block-agent-artifact-commits reads --pathspec-from-file ([417f4bd](https://github.com/event4u-app/agent-config/commit/417f4bd695595db274612f80196ddbfd98bc32a6))

### Reverts

* **scripts:** leave check_platform_anchor as it was ([cd284f4](https://github.com/event4u-app/agent-config/commit/cd284f44d2518fbfb8a6a51e4526e4be39008f9d))

### Documentation

* **evidence:** record the owner-run bypass merge of #3056 ([0999258](https://github.com/event4u-app/agent-config/commit/0999258f9182309b61482db8c998e3441df7ac4e))
* **contracts:** re-emit the per-host standing-payload census after the rule edit ([e49a889](https://github.com/event4u-app/agent-config/commit/e49a889ca928df377a5b6e44eb03cbb92a3396c8))
* **rules:** never call a seat's model family unavailable without the probe ([ceebe2d](https://github.com/event4u-app/agent-config/commit/ceebe2dc710500e32cfab380795c5dfe919a6edc))
* **contracts:** re-emit the per-host standing-payload census after the bullet growth ([7f344c7](https://github.com/event4u-app/agent-config/commit/7f344c7d9f5b1acb70d7f876c51ccad4da8ada21))
* **proof:** count the new rule (122 -> 123) ([a0ecccc](https://github.com/event4u-app/agent-config/commit/a0ecccc19f032d891338046fe549e64b4b8919c5))
* **evidence:** ratification record for block-agent-artifact-commits, owner decision on the split ([72b5e6a](https://github.com/event4u-app/agent-config/commit/72b5e6aecefec2e59cd19e96658c0c890f2aed58))
* **evidence:** ratification prompt for block-agent-artifact-commits, round 3 ([7ec9980](https://github.com/event4u-app/agent-config/commit/7ec99802317a18b7706db1e12528f0cbc9b8bd78))
* **evidence:** ratification prompt for block-agent-artifact-commits, round 2 ([485270f](https://github.com/event4u-app/agent-config/commit/485270fccdbf60be9fa76ed94805a4bbb9c84b80))
* **evidence:** trim the round-1 ratification prompt under the council bundle ceiling ([3d92374](https://github.com/event4u-app/agent-config/commit/3d92374d7038093514694eaa32aa01607b35ddef))
* **evidence:** ratification prompt for block-agent-artifact-commits, round 1 ([f430f1a](https://github.com/event4u-app/agent-config/commit/f430f1a5085360acfca7797d8a3faf76ef95d805))
* **maintainers:** regenerate doc-path inventory ([4061308](https://github.com/event4u-app/agent-config/commit/4061308d7fccfe209bd853f3782cd5bcacf213ab))
* **contracts:** re-emit the per-host standing-payload census after the rule retirement ([eaa41e7](https://github.com/event4u-app/agent-config/commit/eaa41e7297ec9a79241886b8361ca7ecf245bab4))
* **evidence:** ratification record and owner decision on the consequence-class split ([aa397dc](https://github.com/event4u-app/agent-config/commit/aa397dc80aaed30b84dbec7e89f3af0c056c943d))
* **evidence:** council ratification prompt, round 2 ([58f46b4](https://github.com/event4u-app/agent-config/commit/58f46b421cf2896463f4582cf277af1fd999a300))
* **rules:** keep the reversibility rationale and revisit trigger in the retired stub ([f435221](https://github.com/event4u-app/agent-config/commit/f435221f2b58a798008e540fc82b1dc54c740193))
* **evidence:** council ratification prompt for the consequence-class change ([970cfa7](https://github.com/event4u-app/agent-config/commit/970cfa7a24736861323aa53b37baff23a4b85bd7))
* **proof:** rebuild from CLAIMS after rule removal ([a93faa6](https://github.com/event4u-app/agent-config/commit/a93faa674007fe85c8a08393f061678b43eb956e))
* **evidence:** drop dead path from the review prompt quote ([01b34c3](https://github.com/event4u-app/agent-config/commit/01b34c393e0a45ac884831ede51e9bffebfbbae3))
* **evidence:** type the test-removal review as original-review ([3bd3c03](https://github.com/event4u-app/agent-config/commit/3bd3c036d07015f44952d8cf4455d042ae9aa183))
* **evidence:** independent verdict on the attribution-rule test removals ([88e83d5](https://github.com/event4u-app/agent-config/commit/88e83d54da19c07c2cf4b4b7b6d5b1535478537b))

### Refactoring

* **skills:** move the license gate into dependency-upgrade/references ([4e58414](https://github.com/event4u-app/agent-config/commit/4e5841437ecdf05754c21449837d7bb1dc5a1f37))
* **rules:** carry the license gate in senior-engineering-discipline ([0d6b449](https://github.com/event4u-app/agent-config/commit/0d6b4490ca162f1e34f1abba1b9830a9172a5324))

### Tests

* **code-graph:** a history of bulk commits only owes the named skip at any layout ([47da8a4](https://github.com/event4u-app/agent-config/commit/47da8a43d1c555e9cecaa6776bff63caa84d92a0))
* **code-graph:** accept a nested package whose only own history is the bulk move ([e1ab4aa](https://github.com/event4u-app/agent-config/commit/e1ab4aaeb51c8ba9c90de28f82ba03e6d21d63a1))
* **merge-risk:** restore the clone's node_modules from where tsx was found ([0209be6](https://github.com/event4u-app/agent-config/commit/0209be6b456fcd473c7b5e4a7c00d1ab8cd3f329))
* **scripts:** fixtures that read this checkout work with the package nested ([ec4ec98](https://github.com/event4u-app/agent-config/commit/ec4ec9891dfc2c9618dbd45a5013fcb77de559c1))
* **ci:** compare the task ci gates at the root and nested in a subfolder ([90e79f4](https://github.com/event4u-app/agent-config/commit/90e79f4298d9ebd34a166a9ad02b151ba79f4b50))
* **code-graph:** assert each map file stays untracked under the agents allowlist ([e8964f6](https://github.com/event4u-app/agent-config/commit/e8964f66ae3159311a11a737a5e5e74d3a465523))
* **hooks:** pin pathspec-file value consumption and quoted entries anywhere in the list ([6b84c90](https://github.com/event4u-app/agent-config/commit/6b84c900853da1dd428aadaf2dc26764cc30f8ce))
* **ranker:** re-take the tie-metric population pins after the matrix removal ([08c4670](https://github.com/event4u-app/agent-config/commit/08c46702aebf441129a920abc047bc732d313823))

### Build

* **install:** regenerate the install bundle for the shared git buffer ([1227a85](https://github.com/event4u-app/agent-config/commit/1227a8595b4f9b1128223da40e454691058ef04b))

### CI

* **nested-layout:** give each gate 600 s ([046e205](https://github.com/event4u-app/agent-config/commit/046e205c40730a01c7b615c083cf7ee54e2fc84e))
* gate every produced roadmap a change adds or extends on its estate section ([ad6596f](https://github.com/event4u-app/agent-config/commit/ad6596fa7d801bd836f4f8b428158aec106cdabe))

### Chores

* **evaluator:** refresh the nightly measurement record ([2afa152](https://github.com/event4u-app/agent-config/commit/2afa1522ebca8514275a0811b00ffeefbce3a6ae))
* **deps:** bump the site group in /site with 2 updates ([2e42dce](https://github.com/event4u-app/agent-config/commit/2e42dce350e0f04ce1b11cfd382ce73b2dfbada0))
* declare ajv, name today's installers, find agent-switch in the platform ([319f6f1](https://github.com/event4u-app/agent-config/commit/319f6f145331f526b6ef71d38d4f00eefe1466c3))
* **generated:** refresh the routed-rule count in governance-advantage ([6425d87](https://github.com/event4u-app/agent-config/commit/6425d8798f23c71e1b7205fb9642127224d65980))
* **generated:** regenerate agents/index.md and docs/catalog.md ([a4b2cb1](https://github.com/event4u-app/agent-config/commit/a4b2cb1dae53f8c82bc8789da40950db21126551))
* **roadmaps:** park the package-half plan as a stub under the active-roadmap cap ([e10feda](https://github.com/event4u-app/agent-config/commit/e10fedaff63dd55d8bce8cccb624421b881d619e))
* **roadmaps:** state the estate offset claim for the package-half roadmap ([215e152](https://github.com/event4u-app/agent-config/commit/215e1525bcbbd666abd2b94f98ae73af07f24603))
* **agents:** admission row, enforcement table and package-half roadmap for agent-artifact hygiene ([9a25ac1](https://github.com/event4u-app/agent-config/commit/9a25ac1126238a18473ff29ee8894d58ca1adf0e))
* **generated:** regenerate projections and counts for dependency-license-gate ([7f6aa98](https://github.com/event4u-app/agent-config/commit/7f6aa986dd2c9e133b26921bcb6e9ced9b13600f))
* **rules:** drop the retired rule from the consequence-class exclusions ([1d3cd78](https://github.com/event4u-app/agent-config/commit/1d3cd785295d87b6a90f9db02953acdaedfc4476))
* **rules:** retire no-attribution-footers to type manual instead of deleting ([5673586](https://github.com/event4u-app/agent-config/commit/5673586966cf414519c372371fc778a7f186ad22))
* **rules:** mark the no-attribution-footers removal as non-breaking ([84ad1fc](https://github.com/event4u-app/agent-config/commit/84ad1fcc764da65635cc1983c987e65105b39fdc))
* **gates:** owner-reaffirm the self-test non-adopter baseline ([00a5939](https://github.com/event4u-app/agent-config/commit/00a5939530361f43a022b13cd17013049dd47504))
* **rules:** keep consequence-class ledger untouched ([76207f8](https://github.com/event4u-app/agent-config/commit/76207f8e5998653c90a51aa98116026939de5258))
* **rules:** drop no-attribution-footers ([bbdd133](https://github.com/event4u-app/agent-config/commit/bbdd133b97c841699e0545a61100b722cb517cb0))

Tests: 41417 (+193 since 20.11.0)

# Era: pre-4.0.0 — archived

> All entries from `3.2.0` and `3.3.0` live in
> [`docs/archive/CHANGELOG-pre-4.0.0.md`](docs/archive/CHANGELOG-pre-4.0.0.md).
> The archive is read-only; git tags `3.2.0` and `3.3.0` remain the
> canonical source for what shipped. Splitting them out of the main
> file keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-3.2.0 — archived

> All entries from `3.1.0` and `3.1.1` live in
> [`docs/archive/CHANGELOG-pre-3.2.0.md`](docs/archive/CHANGELOG-pre-3.2.0.md).
> The archive is read-only; git tags `3.1.0` and `3.1.1` remain the
> canonical source for what shipped. Splitting them out of the main
> file keeps the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-3.1.0 — archived

> All entries from `3.0.0` live in
> [`docs/archive/CHANGELOG-pre-3.1.0.md`](docs/archive/CHANGELOG-pre-3.1.0.md).
> The archive is read-only; git tag `3.0.0` remains the canonical
> source for what shipped. Splitting it out of the main file keeps
> the active era under the 250-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-3.0.0 — archived

> All entries from `2.26.0` and `2.25.0` live in
> [`docs/archive/CHANGELOG-pre-3.0.0.md`](docs/archive/CHANGELOG-pre-3.0.0.md).
> The archive is read-only; git tags `2.26.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.25.0 — archived

> All entries from `2.24.0` through `2.20.0` live in
> [`docs/archive/CHANGELOG-pre-2.25.0.md`](docs/archive/CHANGELOG-pre-2.25.0.md).
> The archive is read-only; git tags `2.24.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.20.0 — archived

> All entries from `2.19.0` through `2.17.0` live in
> [`docs/archive/CHANGELOG-pre-2.20.0.md`](docs/archive/CHANGELOG-pre-2.20.0.md).
> The archive is read-only; git tags `2.19.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.17.0 — archived

> All `2.16.0` entries live in
> [`docs/archive/CHANGELOG-pre-2.17.0.md`](docs/archive/CHANGELOG-pre-2.17.0.md).
> The archive is read-only; git tag `2.16.0` remains the canonical
> source for what shipped. Splitting these out of the main file keeps
> the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.16.0 — archived

> All `2.15.0` entries live in
> [`docs/archive/CHANGELOG-pre-2.16.0.md`](docs/archive/CHANGELOG-pre-2.16.0.md).
> The archive is read-only; git tag `2.15.0` remains the canonical
> source for what shipped. Splitting these out of the main file keeps
> the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.15.0 — archived

> All entries from `2.14.0` through `2.11.0` live in
> [`docs/archive/CHANGELOG-pre-2.15.0.md`](docs/archive/CHANGELOG-pre-2.15.0.md).
> The archive is read-only; git tags `2.14.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.11.0 — archived

> All entries from `2.10.0` through `2.7.0` live in
> [`docs/archive/CHANGELOG-pre-2.11.0.md`](docs/archive/CHANGELOG-pre-2.11.0.md).
> The archive is read-only; git tags `2.10.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.


# Era: pre-2.7.0 — archived

> All entries from `2.6.1` through `2.2.0` live in
> [`docs/archive/CHANGELOG-pre-2.7.0.md`](docs/archive/CHANGELOG-pre-2.7.0.md).
> The archive is read-only; git tags `2.6.1` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.

# Era: pre-2.2.0 — archived

> All entries from `2.1.0` and earlier live in
> [`docs/archive/CHANGELOG-pre-2.2.0.md`](docs/archive/CHANGELOG-pre-2.2.0.md).
> The archive is read-only; git tags `2.1.0` and prior remain the
> canonical source for what shipped. Splitting these out of the main
> file keeps the active era under the 200-line drift cap enforced by
> `tests/lib/changelog_eras.test.ts`.
