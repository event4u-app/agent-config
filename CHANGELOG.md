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

# Era: 20.8.x — current

> Started at `20.8.0`. Full entries live inline below.
> The drift test caps this era at 250 lines of entry body; growth past
> that forces a new era split (`# Era: 20.9.x`, etc.) — see
> [`docs/contracts/CHANGELOG-conventions.md § Era splits`](docs/contracts/CHANGELOG-conventions.md).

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

## [20.11.0](https://github.com/event4u-app/agent-config/compare/20.10.0...20.11.0) (2026-11-30)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** check_no_roadmap_refs adopts --self-test; non-adopter baseline 24 -> 23 (4221e1c).
- **Honest nulls:** _none_
- **Known limitations:** _none_

> **Governance mix:** governance-only 3 vs consumer-only 2 (mixed 4, maintenance 1; taxonomy 1.1.0; range b2ac38bac941..12c2e8304624).

### Features

* **skills:** design-canvas-roundtrip — one procedure for Claude Design canvases ([4e6d4e1](https://github.com/event4u-app/agent-config/commit/4e6d4e106cad9889b8566e6632beb884fbb4bfd1))
* **scripts:** design_canvas status, provenance and lease for canvas round-trips ([3d5a275](https://github.com/event4u-app/agent-config/commit/3d5a27505f79d1f1b7f10d71bb29769206048334))

### Bug Fixes

* **gates:** check_no_roadmap_refs adopts --self-test; non-adopter baseline 24 -> 23 ([4221e1c](https://github.com/event4u-app/agent-config/commit/4221e1c7fb5ffbf01236593af382e5d3950039d4))
* **skills:** admit design-canvas-roundtrip with its trigger evals and paid-back payload ([5d17d52](https://github.com/event4u-app/agent-config/commit/5d17d52646d77cffda9efdf635d36f1bc6006240))
* **skills:** keep the canvas pointer example stack-neutral ([ac74ed8](https://github.com/event4u-app/agent-config/commit/ac74ed8e49d7597044815f7c9190865063f68758))

### Documentation

* **design:** point canvas work from /design-system:sync to the round-trip skill ([f0e2c53](https://github.com/event4u-app/agent-config/commit/f0e2c531b74bfb5a8c8cf124886d416be027041c))

### Chores

* **measurements:** re-take the pinned measurements for 304 skills ([bf6077d](https://github.com/event4u-app/agent-config/commit/bf6077dbb4afa5006f21f657428aa1e4069cd048))
* **roadmaps:** declare the design_canvas CLI as the production entry; refresh doc path inventory ([3b6acd8](https://github.com/event4u-app/agent-config/commit/3b6acd8be9ea94d71255e160ba31fe3118019340))
* **roadmaps:** step receipts for road-to-a-design-canvas-that-round-trips ([02641dd](https://github.com/event4u-app/agent-config/commit/02641dd37089cf2be7aaa95dcbb416dfa00b53bf))
* **roadmaps:** road-to-a-design-canvas-that-round-trips, completed and archived ([b15bf70](https://github.com/event4u-app/agent-config/commit/b15bf7037179f42be28e14347db174d2b8ad1c15))

Tests: 41224 (+16 since 20.10.0)

## [20.10.0](https://github.com/event4u-app/agent-config/compare/20.9.0...20.10.0) (2026-11-26)

### Release highlights

- **Behaviour changes:** a major's own BREAKING_CHANGES row reaches its changelog head (9e1f48a).
- **Default changes + migration:** deliberation.mode, off by default (f1b0df4); regenerate the doc-path inventory for the release head's MIGRATION pointer (6777cb4).
- **Security and correctness:** sessions.auto_title in the server settings schema (4d91dae); switching sessions.auto_title off hides refined titles (9de36ec); freeze on the first prompt after a /rename, not the next milestone (4aaf9d7); bound session:title after the round-1 council review (dc59c68); council cluster, step receipts, plain hook comment (c6ea2b1); precompile every plain src/scripts route, no npx tsx (104828f); +9 more.
- **Honest nulls:** _none_
- **Known limitations:** an escaped pipe does not split a by-major row's What-broke cell (src/scripts/_lib/release_highlights.ts declares a residual) (837740d); a major's by-major row replaces the Pending rows it carries in the head (src/scripts/_lib/release_highlights.ts declares a residual) (dd1aaa7); a major's own BREAKING_CHANGES row reaches its changelog head (src/scripts/_lib/release_highlights.ts declares a residual) (9e1f48a).

> **Governance mix:** governance-only 16 vs consumer-only 8 (mixed 15, maintenance 15; taxonomy 1.1.0; range 2f837e1ceb31..4056206ddac9).

### Features

* **hooks:** session-title asks the agent to sharpen the session title ([695105f](https://github.com/event4u-app/agent-config/commit/695105fb56405b13ddbae58015bf3f375994b693))
* **sessions:** session:title publishes a refined title beside the transcript ([ce0d8f6](https://github.com/event4u-app/agent-config/commit/ce0d8f66a1917d4237b4ad62d5b132b9d6f630d4))
* **settings:** sessions.auto_title, a global switch for sharpening titles (ADR-305) ([dcdc9bd](https://github.com/event4u-app/agent-config/commit/dcdc9bd0e7f5fd43047b464040f8f85ff47624df))
* **arena:** bracket name — a run's name and the decision it reached ([a35e803](https://github.com/event4u-app/agent-config/commit/a35e803ad41a8d4ff2ad515519d4aa7829a6c4f7))
* **commands:** /deliberation and the ai-council deliberation-mode reference ([6416730](https://github.com/event4u-app/agent-config/commit/64167302ef0d49c7bb159bab2604adff78116992))
* **hooks:** deliberation-mode concern carries the session's mode on every prompt ([007c3c7](https://github.com/event4u-app/agent-config/commit/007c3c7a5e7a09deb840f8ba38b99ad06995e9b2))
* **cli:** deliberation:get and deliberation:set, globally or for one session ([bfee728](https://github.com/event4u-app/agent-config/commit/bfee728a40aa6020d3b392c01ad57a6f242d1a4e))
* **settings:** deliberation.mode, off by default ([f1b0df4](https://github.com/event4u-app/agent-config/commit/f1b0df4414e118e4b8bd053f8f1f81307a6923cd))

### Bug Fixes

* **settings:** sessions.auto_title in the server settings schema ([4d91dae](https://github.com/event4u-app/agent-config/commit/4d91daeae1a96d7ec6f61e3268f43821dbf5422b))
* **sessions:** switching sessions.auto_title off hides refined titles ([9de36ec](https://github.com/event4u-app/agent-config/commit/9de36ec5cffb397e546dd9cb1f3619b28d2447c9))
* **sessions:** freeze on the first prompt after a /rename, not the next milestone ([4aaf9d7](https://github.com/event4u-app/agent-config/commit/4aaf9d7b0921f7f31b31c8d192f554b3c79b365d))
* **sessions:** bound session:title after the round-1 council review ([dc59c68](https://github.com/event4u-app/agent-config/commit/dc59c68e7459e8cefe89aea24edf3b3f24551d26))
* **deliberation:** council cluster, step receipts, plain hook comment ([c6ea2b1](https://github.com/event4u-app/agent-config/commit/c6ea2b11cb9cc1a27feeb11c539e890350148094))
* **dispatch:** precompile every plain src/scripts route, no npx tsx ([104828f](https://github.com/event4u-app/agent-config/commit/104828fb57fd33e8a1b8e3f63e9e1b74fdb1d00b))
* **scripts:** resolve the package root by marker, not hop count ([1be1e36](https://github.com/event4u-app/agent-config/commit/1be1e361c100206abda83d61e9df4e99d35c3448))
* **projection-gates:** host-tree parity refuses to pass without a form record ([e02fc5b](https://github.com/event4u-app/agent-config/commit/e02fc5b7d9c8ced3da9dfca5c3f025f6f24c1e58))
* **release:** an escaped pipe does not split a by-major row's What-broke cell ([837740d](https://github.com/event4u-app/agent-config/commit/837740de8be5e0c2b4a208b9c16a065b7fc40088))
* **release:** a major's by-major row replaces the Pending rows it carries in the head ([dd1aaa7](https://github.com/event4u-app/agent-config/commit/dd1aaa7abbf159108c3fce887911d6f7de53fd80))
* **projection-gates:** refuse an unknown flag in check_rule_projection_integrity ([3a6c5eb](https://github.com/event4u-app/agent-config/commit/3a6c5ebd829a018a159aa879de7d3f16caaa2c42))
* **evidence-temperature:** class merge clearances hot; the gate reads them by constructed path ([271ec01](https://github.com/event4u-app/agent-config/commit/271ec0131649f27f11f323ce5ba9c533b041c48a))
* **projection-gates:** stop reading the removed lean_projection key (ADR-293) ([db770ad](https://github.com/event4u-app/agent-config/commit/db770ad85de1dff03bb8fdf91e3ac78f2d84a56a))
* **update-invite:** keep child_process out of the concern's runtime import graph ([353aacd](https://github.com/event4u-app/agent-config/commit/353aacd123b2b8dd6b767f9a86e830bdf98afd2b))
* **release:** a major's own BREAKING_CHANGES row reaches its changelog head ([9e1f48a](https://github.com/event4u-app/agent-config/commit/9e1f48a1dfc5a3e3d88c661a80e8bc79b6885b6e))

### Documentation

* **evidence:** bypass record for the #3049 merge over the ratification split ([0945b03](https://github.com/event4u-app/agent-config/commit/0945b030ebca8c512137f504f07749696a802e4e))
* **evidence:** record the owner decision on the session-title split ([9ef69ad](https://github.com/event4u-app/agent-config/commit/9ef69adfc793509425f8a0ea802521c16a22dca9))
* **settings:** regenerate the settings reference for sessions.auto_title ([4db72d8](https://github.com/event4u-app/agent-config/commit/4db72d89da69ca9cbfbc594addc8ea3b86330fc6))
* **adr:** ADR-305 discloses its evidence ([d217718](https://github.com/event4u-app/agent-config/commit/d217718c95fada2632bbe8a131ab55c5f5dcad71))
* **evidence:** session-title ratification record, round 3 (split) ([71002a6](https://github.com/event4u-app/agent-config/commit/71002a6e6159af1b245a0b35a944a4326f7421c3))
* **evidence:** session-title ratification prompt, round 3 ([18bf2a6](https://github.com/event4u-app/agent-config/commit/18bf2a611d5562286fb5a056469ab0a84444b593))
* **evidence:** session-title ratification prompt, round 2 ([a5a5398](https://github.com/event4u-app/agent-config/commit/a5a5398dfc5332dc009c2d2b9eb877fe239c5833))
* **evidence:** narrow the round-1 prompt to the council bundle ceiling ([a0b52c9](https://github.com/event4u-app/agent-config/commit/a0b52c96491fcdf2732338f36099a116b5ad3b26))
* **evidence:** session-title ratification prompt, round 1 ([223303e](https://github.com/event4u-app/agent-config/commit/223303e3bf713d88e0b9d5f36c13f7f16980778d))
* **evidence:** deliberation-mode ratification prompts ([c2330db](https://github.com/event4u-app/agent-config/commit/c2330db987955774231e8dbbf3a327b17fc96b21))
* **turn-end-gate:** point the readTurnRunState comment at _lib/turn_run_state.ts ([4e09ed5](https://github.com/event4u-app/agent-config/commit/4e09ed558f122614e75889407f99de941fe55b57))
* **breaking:** say the cut also reads a major's own by-major row ([b950604](https://github.com/event4u-app/agent-config/commit/b950604048a9c695d790c4158e9ffbc3271d713f))
* **maintainers:** regenerate the doc-path inventory for the release head's MIGRATION pointer ([6777cb4](https://github.com/event4u-app/agent-config/commit/6777cb4fb0d83a152022f9e9580d2945114f7d10))
* **breaking:** name the three renamed commands and the removed --apply in 17.0.0 ([f10581e](https://github.com/event4u-app/agent-config/commit/f10581e1ceb76f23bdf4904c0cf99c9bcf27c93d))
* **roadmap:** mirror the depends relation ([1907ae8](https://github.com/event4u-app/agent-config/commit/1907ae8860ea11e27d9f50dbce13dd97ef76c392))
* **roadmap:** fix relation keyword and give 1.1 a failing verify ([b0415c0](https://github.com/event4u-app/agent-config/commit/b0415c033b58164a7be96e472d328402c7efddc3))
* **roadmap:** owner overrides that do not block releases ([bbf57ff](https://github.com/event4u-app/agent-config/commit/bbf57ffbc377d6e3fa182558bc3ed4ea3db2328c))

### Tests

* **update-invite:** read the import graph from the TypeScript AST ([260748b](https://github.com/event4u-app/agent-config/commit/260748b00392526e903c3eb3f7f41b0071e126fc))
* **release:** replace the vacuous head-cap assertions with a line-break check ([35aef38](https://github.com/event4u-app/agent-config/commit/35aef383208246e5e90148a057e12f5d71e471d4))

### CI

* stop claiming the 22.6.0 engines floor is measured ([5d9080f](https://github.com/event4u-app/agent-config/commit/5d9080ff7350ba298dc9c4d8ecbc1f4a91ebabae))
* refresh Node-version comments that still describe the Node 20 floor ([9c7fa82](https://github.com/event4u-app/agent-config/commit/9c7fa8276c24d7aa41a9b226ddc23e1ccd186902))

### Chores

* **hooks:** admit session-title in the concern ledger ([3644d9b](https://github.com/event4u-app/agent-config/commit/3644d9b413cce7309c1cf949f129b4f8756cbe14))
* **evaluator:** refresh the nightly measurement record ([9277432](https://github.com/event4u-app/agent-config/commit/92774320ad8a1f044c10f746239f96a4ad588448))
* regenerate artefact index and catalog ([ba52278](https://github.com/event4u-app/agent-config/commit/ba52278883a0f101f410cd3f68454e7a85eda557))
* **evidence:** host cost census ([594a7a1](https://github.com/event4u-app/agent-config/commit/594a7a1df3e280b1f74f489cf92b5d62b7565e6c))
* regenerate derived docs ([875c68d](https://github.com/event4u-app/agent-config/commit/875c68d47293099f273f497326f7484a1d4c4d17))
* **budget:** lower the source-size baseline to 16607 ([b69298e](https://github.com/event4u-app/agent-config/commit/b69298ef71012a28a027e98a43a2b63ae37d9db2))
* **budget:** re-anchor the built pack surface for the delegate bundle ([2b3c2e6](https://github.com/event4u-app/agent-config/commit/2b3c2e6075def88f8fc3e0198540440a382b42fc))
* **deps:** bump the site group in /site with 3 updates ([fe1e19c](https://github.com/event4u-app/agent-config/commit/fe1e19cf8348c077994d0f1c14ba74b71b31b90a))
* **deps-dev:** bump @cloudflare/workers-types ([9009d9a](https://github.com/event4u-app/agent-config/commit/9009d9a08d91f0d973aa8d7a57b7006199b83961))

Tests: 41208 (+90 since 20.9.0)

## [20.9.0](https://github.com/event4u-app/agent-config/compare/20.8.0...20.9.0) (2026-11-25)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** seed the decision ledger with the two arena harvest rows (fcdd064).
- **Honest nulls:** _none_
- **Known limitations:** _none_

> **Governance mix:** governance-only 3 vs consumer-only 1 (mixed 3, maintenance 1; taxonomy 1.1.0; range 8bcc444530ce..367f9b92270a).

### Features

* **hooks:** arena-route — an arena is the bracket engine, not a hand-rolled Workflow (#3037) ([2404338](https://github.com/event4u-app/agent-config/commit/2404338fffd35f392f656b4976a900bc6d5e8f6c))
* **bracket:** deal distinct approach angles and render blind match briefs ([28f25bc](https://github.com/event4u-app/agent-config/commit/28f25bc9f4d04d75be57df1829befdc5d9a90147))

### Bug Fixes

* **provenance:** seed the decision ledger with the two arena harvest rows ([fcdd064](https://github.com/event4u-app/agent-config/commit/fcdd0644ea27e812009b401f3375c4600a835647))
* **host-docs:** re-establish the drifted copilot and codex hooks rows ([c224721](https://github.com/event4u-app/agent-config/commit/c22472160ff8552f39c05c23e69eaefe19fb6d9f))

### Documentation

* **bypass:** record the owner override of #3037 and the follow-up roadmap order ([2691629](https://github.com/event4u-app/agent-config/commit/2691629c0f686dd75b7053a63c3628967b5f1dee))
* **judge-bracket:** standalone task file, dealt angles, driver briefs ([4e281ca](https://github.com/event4u-app/agent-config/commit/4e281ca576eaf46de55b18d53cd0b25c099b22ef))
* **evidence:** ratify the copilot and codex row re-establishment (#3028) ([da0d088](https://github.com/event4u-app/agent-config/commit/da0d0882062c38eb8cefe8c89946bf87daf7931a))

### Chores

* **evaluator:** refresh the nightly measurement record ([f6827cb](https://github.com/event4u-app/agent-config/commit/f6827cb88667e8999671c632c1d62020f6c15b6c))

Tests: 41118 (+41 since 20.8.0)

## [20.8.0](https://github.com/event4u-app/agent-config/compare/20.7.0...20.8.0) (2026-11-25)

### Release highlights

- **Behaviour changes:** _none_
- **Default changes + migration:** _none_
- **Security and correctness:** make the two macOS timing flakes deterministic (e13d1b7); an unset target tier is not a tier mismatch (b8a698a); carry the prose-hold parser to its own roadmap (9f57ccf); a negation never releases a phrase carrying its own 'only' (7e0f32b); release a cited blocker only directly after the hold phrase (2761767); a resolution never releases a hold with several objects (42eff09); +11 more.
- **Honest nulls:** R2 completion review — honest-null on the final scope (e831727).
- **Known limitations:** _none_

> **Governance mix:** governance-only 8 vs consumer-only 3 (mixed 23, maintenance 2; taxonomy 1.1.0; range b10d45539ac3..fc5e3a4c2fd8).

### Features

* **council:** live table with declared seats and a human inbox ([1ce5fd8](https://github.com/event4u-app/agent-config/commit/1ce5fd8131e687fdd2bafc4176f495979cba74ed))

### Bug Fixes

* **tests:** make the two macOS timing flakes deterministic ([e13d1b7](https://github.com/event4u-app/agent-config/commit/e13d1b70b6dec269221a29aace9d3762acf0dbae))
* **lint_handoffs:** an unset target tier is not a tier mismatch ([b8a698a](https://github.com/event4u-app/agent-config/commit/b8a698a57c304e96ae1f2b35b4e7636bd906ac42))
* **roadmaps:** blocker Routed line in the decider roadmap matches rule 20 ([fb51642](https://github.com/event4u-app/agent-config/commit/fb51642a30cf4d55dd10284bedcd900ff607cd4f))
* **roadmaps:** receipts, carry annotations, and the depth budget ([8712556](https://github.com/event4u-app/agent-config/commit/8712556d5c264af4ca59805c3e560a7cd8a19a93))
* **drain-queue:** a negation never releases a phrase carrying its own 'only' ([7e0f32b](https://github.com/event4u-app/agent-config/commit/7e0f32b2f304b85411f8bf03f298ac930ce8d0be))
* **drain-queue:** release a cited blocker only directly after the hold phrase ([2761767](https://github.com/event4u-app/agent-config/commit/276176770b8c7c648b9bd3b8995df439d561a1c4))
* **drain-queue:** a resolution never releases a hold with several objects ([42eff09](https://github.com/event4u-app/agent-config/commit/42eff09d95c5a01f6cba120aed09239fd398a88f))
* **drain-queue:** parked and on-hold release again; a citation is the whole object ([ffa7dd2](https://github.com/event4u-app/agent-config/commit/ffa7dd256252c422c5106aca9ff7f90246894006))
* **drain-queue:** a resolution may carry only a date after its verb ([c9aa912](https://github.com/event4u-app/agent-config/commit/c9aa912e711c0d7e2ada86d863c8628b8dac902e))
* **drain-queue:** a resolved blocker releases only the hold that cites it ([13e9c80](https://github.com/event4u-app/agent-config/commit/13e9c80f4a34da8f29dad029a7d5f0dd7a6ae60e))
* **drain-queue:** tie a resolution to its own hold and sentence end ([7a66b95](https://github.com/event4u-app/agent-config/commit/7a66b95e91b084da7e12252eaec76a8009f28556))
* **drain-queue:** release a prose hold only on its own resolution ([5730206](https://github.com/event4u-app/agent-config/commit/573020696229f6e7ff10451b12ef8097e8cf16d3))
* **drain-queue:** judge each prose hold in its own clause ([78ba5e4](https://github.com/event4u-app/agent-config/commit/78ba5e4da07a2abb8f3b008e9fcce57f33554a54))
* **drain-queue:** the emergency halt refuses every entry, re-dispatch included ([2179808](https://github.com/event4u-app/agent-config/commit/2179808f5d014620e364f57c3a0d9859d7745293))
* **council:** read one inline-findings predicate for prompt and harvest ([9d01a13](https://github.com/event4u-app/agent-config/commit/9d01a133b8611cd6a612c3e05b7144b27c4eefae))
* **council:** close a ratification round on one stance contract ([19c06ba](https://github.com/event4u-app/agent-config/commit/19c06ba0d20cf21788ad72b6ccbffe43fe2a6c4c))
* **council:** ratification prompts bypass the necessity gate ([84a12cd](https://github.com/event4u-app/agent-config/commit/84a12cd808be4bded0d7bc0692d22d6b748a8537))
* **release:** resume an in-flight release without the flag ([4778319](https://github.com/event4u-app/agent-config/commit/477831953032aca484aca72d09d9476409bc637a))

### Reverts

* **drain-queue:** carry the prose-hold parser to its own roadmap ([9f57ccf](https://github.com/event4u-app/agent-config/commit/9f57ccf65bbccd94f6e1a3272fb325681d2fae15))

### Documentation

* **ci:** record why Linux is no longer selected ([f7d6bca](https://github.com/event4u-app/agent-config/commit/f7d6bca41fd67957edb13974c30169ad37a56401))
* **contracts:** council live table and the seats key ([e72619d](https://github.com/event4u-app/agent-config/commit/e72619d3fab60d74f23ae8be6d89b30000cd9de4))
* **roadmaps:** record standing-criteria ranking as PD19 ([0f2db03](https://github.com/event4u-app/agent-config/commit/0f2db03f5fc526481610767450a404fb5362d8b0))
* **roadmaps:** three later/ roadmaps from inbox round inbox-2026-11-xa ([1a7edd7](https://github.com/event4u-app/agent-config/commit/1a7edd78253233833daeaf09583f01c5e03040b8))
* **process-full-all:** one precise halt sentence where dispatch_hold is explained ([f7adf6a](https://github.com/event4u-app/agent-config/commit/f7adf6aac64077be6df49732d558825ec194a5aa))
* **roadmaps:** carry Phase 2 with its criterion intact and a tracked council record ([b8b7b4c](https://github.com/event4u-app/agent-config/commit/b8b7b4cd602eb12cd243a129b74b3c39deaf8f7d))

### Refactoring

* keep the fixes out of files over the source-size ratchet ([205ced1](https://github.com/event4u-app/agent-config/commit/205ced133562ce47b2db68e02eef69027e647eb9))

### Tests

* **release:** skip the single-writer history half on a grafted history ([5d17697](https://github.com/event4u-app/agent-config/commit/5d176971ddf59c7b523a217cacc8914667894d65))

### CI

* **tests:** run the whole suite on Linux for every pull request ([67b7bc0](https://github.com/event4u-app/agent-config/commit/67b7bc042f095ba69aa0debd5680627d1b8be8a1))

### Chores

* **gates:** lower the source-size baseline to the measured total ([61e0c14](https://github.com/event4u-app/agent-config/commit/61e0c149b0262f549fa9f2b592222b0d25020390))
* **gates:** reaffirm the lint_handoffs baseline by owner decision ([db3d2c5](https://github.com/event4u-app/agent-config/commit/db3d2c54c223c316e06439415254f3634fd0702a))
* **reviews:** R2 completion review — final round, findings dispositioned ([26222ae](https://github.com/event4u-app/agent-config/commit/26222aede62c6bd9f7ffdb3d4dbba197ba80b54c))
* **reviews:** R2 completion review — honest-null on the final scope ([e831727](https://github.com/event4u-app/agent-config/commit/e8317279cba1418e6a4fab4541b9ae12cd4eea24))
* **roadmaps:** carry the two open prose-hold findings into a follow-up ([316d3bd](https://github.com/event4u-app/agent-config/commit/316d3bd432e8a70a9ff2b2c28f73596596ce7a3e))
* **roadmaps:** archive road-to-a-halt-that-holds-every-lane ([55b27d0](https://github.com/event4u-app/agent-config/commit/55b27d08ccee9469dcecb909cdc1809d196cd915))

Tests: 41077 (-42 since 20.7.0)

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
