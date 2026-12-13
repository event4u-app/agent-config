# Claims Ledger

> Every public-facing claim (README, docs, site, marketplace copy) that carries a
> `<!-- claim:<id> -->` marker binds here to resolvable evidence. `check_claims`
> (in `task ci`) fails the build if a markered claim has no `backed` ledger entry
> with a resolving evidence pointer. This is the package's falsifiability culture
> turned on its own marketing — **we sell honesty, so the selling is machine-checked.**
>
> Enforced by [`src/scripts/check_claims.ts`](../src/scripts/check_claims.ts).
> Roadmap: `road-to-final-state-and-market-readiness.md` Phase 1 / Track B (B1).

## How it works

- A public sentence that makes a capability or quantitative claim gets an HTML
  marker: `<!-- claim:my-claim-id -->` (invisible in rendered Markdown).
- The marker's `id` must match a `### claim: my-claim-id` block below with
  `status: backed` and a resolving `evidence` pointer.
- **Only markered claims are enforced.** Unmarkered prose is never checked — the
  ledger tightens as claims are bound over time, never retroactively breaking CI.
- `status: unbacked` entries are **inventory** (documented debt): they record a
  claim that is not yet bound. They do NOT fail the build, but markering their
  claim in prose does (forces the binding first).
- `status: resolved-null` entries are **closed, not debt**: the question was
  asked, the pre-registered threshold was missed, and the answer is in. They are
  not `backed` (nothing was demonstrated) and they are not inventory (there is
  nothing left to bind). Filing a finished null as indefinite pending debt
  overstates what is open and leaves the claim quietly available to be
  re-argued; the honest lifecycle ends here. Same enforcement as `unbacked`:
  a `resolved-null` claim may not carry a marker in public prose.
- `status: withdrawn` entries are **closed by DECISION, not by measurement**:
  the claim was true and asserted, and the package decided to stop having the
  property. No threshold was missed and nothing failed. The status exists
  because the other two closures both misstate the reason — filing a
  decision-withdrawal as `unbacked` says someone should go bind it, and filing it
  as `resolved-null` says a measurement was attempted and came back empty. A
  reader scanning the status column in `docs/proof.md` gets the real cause, which
  is the whole point of having a column. Same enforcement as the other two: a
  `withdrawn` claim may not carry a marker in public prose.

  **The definition is deliberately narrow, and stays narrow.** `withdrawn` is
  *a previously asserted claim retired by an explicit reversal decision, with no
  evidentiary failure*. It is not for a claim that was never backed
  (`unbacked`), not for one that missed a pre-registered threshold
  (`resolved-null`), and not for one that became moot because a scope narrowed —
  that case has no status yet and should get its own rather than being absorbed
  here. A fourth status that becomes a dumping ground is worse than three that
  are wrong in a knowable way.

  Every `withdrawn` entry carries **`retired_by`**, naming the decision record
  that retired it. Machine-checked: a withdrawal that cannot name its decision is
  an unexplained deletion wearing a status.

- `status: measured-in-repo` entries are **finished readings taken in the wrong
  place**: a bench, fixture or network measurement of something a shipped
  install does, taken in this repository's maintainer tree. They are not `backed`
  (nothing ran where the consumer stands) and not `unbacked` (the reading is
  finished, not owed), so filing them under either misstates them. Every one
  carries **`measured_on`** (the tree, corpus or environment the reading was
  taken on) and **`promotion_evidence`** (the consumer-side evidence that would
  make it `backed`), keeps a resolving report pointer, and is listed with both
  in [`proof.md`](proof.md). Machine-checked, all four. Same enforcement as the
  other non-`backed` statuses: a `measured-in-repo` claim may not carry a marker
  in public prose. The status is deliberately narrow: a reading about a fixture
  rather than about an install is not consumer-facing and stays where it is, and
  a claim with no finished reading is `unbacked`.

## Entry schema

```
### claim: <kebab-id>
- claim: <the sentence, roughly as it appears publicly>
- kind: quant | qual | comparative
- evidence: <pointer>            # see grammar below
- status: backed | unbacked | resolved-null | withdrawn | measured-in-repo
- last_verified: <YYYY-MM-DD>
- retired_by: <ADR-NNN>          # required on withdrawn entries; the decision that retired it
- superseded_by: <kebab-id>      # optional; resolved-null and withdrawn entries only
- non_inference: <what this data does NOT license>   # optional; ratcheted on backed quant
- retires_phrasings: <phrase> | <phrase>             # closed entries only; or `never-published — <reason>`
- promotion_evidence: <consumer-side evidence>      # required on measured-in-repo entries, forbidden elsewhere
- review_by: <YYYY-MM-DD>        # optional; the date an open claim must be measured by
```

**`review_by` — when an open measurement is owed.** An `unbacked` or
`measured-in-repo` entry may name the date by which it must be measured.
`check_claims` rejects a malformed date and a date on a closed entry, prints
every open entry past its date under `Overdue` without failing the build (also
under `--quiet`, the mode CI runs), and `check_claims --status` lists
every open entry with its dates. The dispatch-policy table
(`src/config/dispatch-policy.json`) dates its unmeasured rows the same way, and
`check_claims` fails when a row disagrees with the file that carries its value,
cites a claim that is not closed, or a floor row is learnable.

**`last_verified` — never older than a change the claim names.** When the
`claim:` text names a past date (`two figures moved on 2026-09-07`) newer than
the entry's `last_verified`, the verification predates the change it describes.
`check_claims` counts those entries against a shrink-only ratchet
(`check_claims:stale-last-verified` in `src/config/gate-violation-baselines.json`),
lists each under `Stale last_verified` without failing at the recorded count, and
fails when the count rises. A date after today is a plan and is ignored. Clearing
an entry means re-verifying or narrowing the claim, never bumping the date.

**`non_inference` — the sentence that stops a number travelling.** A measured
figure outlives its measurement: it is quoted without the corpus, the arm count,
or the population it ran over, and a reader with only the headline cannot tell
which neighbouring reading it does not support. This field enumerates those
readings explicitly.

Scoped to `backed` + `kind: quant`, the class that gets quoted out of context — a
qualitative claim carries its hedge in its own prose, a quantitative one carries
a figure. It is a **shrink-only ratchet**, not a requirement: 40 backed quant
entries lack it today and failing the build on all of them at once would produce
a gate that can only block. Every NEW backed quant claim must carry one; the
inherited entries come along as they are touched. A field present but shorter
than 20 characters is a finding at any count — that is answering the question
with silence, and it reads as answered.

**`retires_phrasings` — what a retirement actually forbids.** Retiring a claim
has a consequence outside the ledger: its wording can no longer be published.
Nothing enforced that. `check_claims` validated a `withdrawn` row's own shape
and `lint_positioning` validated three publish surfaces against **each other**,
and neither read the other's input — so `claim:no-runtime-daemon` went
`withdrawn` on 2026-08-27 while the literal string `zero runtime daemon` kept
shipping in `package.json.description` and `.github/about.yml`. Retirement was
bookkeeping with no reach.

This field is the reach. On a closed entry — `withdrawn` or `resolved-null` —
it carries the literal phrasings the claim was **published under**,
`|`-separated, and `check_claims` refuses those phrasings on every publish
surface. Two design points, both load-bearing:

- **It lives on the row, not in a sibling deny-list.** Retiring a claim and
  forbidding its wording are then one edit. A second file is the one nobody
  updates, and this ledger already has one class of defect from a list that
  described the day it was written.
- **The phrasings are read from history, never imagined.** A retired claim has
  many near wordings, and a list that tries to cover them all fires on prose
  that is not the claim — a gate that does that is muted within a release. Read
  what actually shipped (`git log -S"<phrase>" -- <publish surfaces>`) and
  record that. `check_claims` rejects any needle under 12 characters for the
  same reason.

A closed claim that never appeared outside the ledger carries the sentinel
`never-published — <reason>` instead, and the reason is required: an unreasoned
`never-published` is indistinguishable from nobody having looked. The count of
closed entries carrying neither form is pinned at **zero** by
`check_claims:retired-phrasings`, deliberately with no baseline row — a
recorded 0 can never drop, so the 56-day anti-fossilization clause would fail
the gate two months later for a count that was correct throughout.

**The publish-surface set, and the rule for deciding membership.** Both prior
closes of this defect class (`road-to-number-truth`, 2026-07-25;
`road-to-published-number-truth`, 2026-08-24) fixed an instance and left a
list, and a list is a snapshot of what was published the day it was written.
The deliverable here is the rule instead:

> A file belongs to the publish-surface set when **a distribution channel the
> package publishes to renders its content to a reader who never opens the
> repository.**

Three consequences, each of which decides a real case:

1. **Source, not derived artefact.** `dist/mcp/server.json` is published and is
   *built* from `package.json` + `README.md`. Scanning the source covers it;
   scanning the artefact would not, because a fresh checkout has no `dist/` and
   the gate would die on a missing file rather than on the property.
2. **Rendered, not merely shipped.** `docs/**` travels inside the npm tarball,
   but no channel renders it as the package's pitch — it is documentation a
   reader reaches *after* choosing the package. `README.md` is rendered by both
   the npm page and the GitHub repo page, so it is in.
3. **The whole file, not the pitch field.** A JSON/YAML surface is scanned
   whole: a retired phrasing is equally wrong in `keywords`, in a nested plugin
   `description`, or in a comment, and a per-key list is the
   snapshot-of-today this rule replaces.

Applying it to a channel not yet listed: a registry page whose copy is pasted
by hand is **in**, and needs a file in the repository holding that copy; a
generated badge is **out**, because its text derives from a source already in
the set. The set itself lives at `PUBLISH_SURFACES` in
[`src/scripts/check_claims.ts`](../src/scripts/check_claims.ts) — next to the
code that reads it, not in a roadmap that gets archived.

**`superseded_by` — the forward link out of a closed question.** The
retire-never-delete lifecycle keeps a `resolved-null` readable forever, which is
the point: a null nobody can find gets quietly re-argued. What it lacked was the
other direction — a reader who arrives at the closed entry has no way to learn
that the same question was later reopened **by a different mechanism**. This
optional field is that link.

Three rules, all machine-checked by `check_claims`:

- It may name only an id that exists in this ledger. A dangling successor sends
  the reader nowhere, which is worse than no link.
- It is only meaningful on `resolved-null` and `withdrawn`. On a `backed` or `unbacked` entry it
  claims a closure that never happened, and is rejected.
- It never points at its own entry.

It is a *successor*, not a *citation*. A later claim that merely references a
null in its reasoning — as `worker-capsule-trigger-arm` references
`orchestration-observed-dispatch-cost` — is not a successor: the question was
not reopened, it was used as a prior. Use the field only when the new claim asks
the **same** question by other means. No entry carries one today; the field is
here for the first reopening, and the gate is here so that it cannot be added
wrong.

**Evidence-pointer grammar (v2):**

- `path/to/file.md` or `path/to/file.md:42` — the repo file exists (line advisory).
- `path/to/file.md#substring` — the file exists AND contains `substring`.
- `https://… (YYYY-MM-DD)` — external cite carrying a dated stamp (not fetched in CI).
- `exec:<command> -> <exit-code>` — the command **re-runs** and its exit code
  must match. The only form that can tell a live claim from a stale one.

**Why the fourth form exists.** The first three are existence checks. A claim
reading "the suite is green" whose pointer resolves to a report nobody
regenerated stays `backed` indefinitely — the pointer resolves, the claim is
false. `exec:` re-derives the claim and lets the exit code carry the verdict.

**Where `exec:` runs, and where it does not.** Re-execution happens in CI only.
Locally the gate is read-only and reports `UNVERIFIED — re-execution is CI-only,
skipped locally`; it never runs a command in a consumer's checkout. The static
half — is the pointer well-formed, is the command allowlisted — is checked
everywhere, because a bad pointer is a defect in the ledger rather than a
property of the machine. **Accepted limitation (documented, not silent):** the
re-executing workflow is path-filtered to claims-adjacent files, so a change
elsewhere in the tree does not re-trigger re-execution — an `exec:`-backed
claim is re-derived when the claims surface moves, not on every commit.

**What `exec:` cannot cover.** Only claims whose exit code *is* the verdict. A
figure resting on a paid model run, a stochastic benchmark, or a prose contract
cannot use this form; those stay on a pointer and are listed as
unfalsifiable-by-machine in [`proof.md`](proof.md) rather than quietly omitted.

The allowlist is a set of argv prefix tuples in
[`src/scripts/_lib/exec_evidence.ts`](../src/scripts/_lib/exec_evidence.ts) —
never a regex over a command string, because a regex over shell text is the
classic bypass. Every argument after the matched prefix is re-checked for shell
metacharacters and repo escape, including the right-hand side of `--flag=value`.

---

## Backed claims

### claim: no-runtime-daemon
- claim: The whole layer is compiled into host agents with zero runtime daemon.
- kind: qual
- evidence: docs/contracts/no-runtime-boundary.md
- status: withdrawn
- last_verified: 2026-07-04
- retires_phrasings: zero runtime daemon | zero-runtime-daemon | no background daemon | zero overhead by default | nothing runs until you ask
- retired_by: ADR-249
- superseded_by: resident-process-permitted-under-governance
- non_inference: WITHDRAWN BY DECISION, 2026-08-27, not by a failed measurement. The property was true on 2026-07-04 when it was last verified; the package decided to stop having it. POINTER CORRECTED 2026-09-03: this entry read "and the evidence pointer still resolves", and it did not. The field pointed at `docs/contracts/no-runtime-boundary.md#file-first, no-runtime suite`, which was never two links -- `#file-first` was never a heading in that file but the bold inline phrase at its old `:11` ("AC is a **file-first, no-runtime suite**"), quoted into this field and split by its own comma, and no test suite of that name has ever existed. The phrase itself was removed at 68463a1e0 (2026-08-28), the ADR-249 supersession flip -- one day AFTER this entry was withdrawn -- so the pointer fails the gate's own `pointer_unresolved` with "evidence file lacks 'file-first, no-runtime suite'". Nothing reported it because the rot guard at `check_claims.ts:542` skips every non-`backed` entry, so a withdrawn claim's pointer stops being resolved the moment it closes; of the ledger's 8 closed entries this was the only one of the 5 path-shaped pointers that dangled. The field now names the superseded contract itself, which resolves and whose "Where the original text is" section points back to this entry. ADR-249 permits a supervised resident process in core under four governance conditions, superseding ADR-124's Class-B row and ADR-109's no-daemon clause. Read this entry as "we no longer claim this", never as "we tried to show this and could not" -- the ledger's other closure, resolved-null, is the one that means the latter. The successor is deliberately unbacked rather than backed: it records a POLICY, and a policy is not the kind of statement a measurement binds. COROLLARY CORRECTED 2026-09-28, IN THE SAME SWEEP AS THE SUCCESSOR'S OWN FIELD: this sentence used to end "and no supervised process has shipped for a property claim to be about", which stopped being true on 2026-08-30 when `src/scripts/collector_daemon.ts` landed. The same false construct sat in two entries of one ledger about one subject, which is why the correction was swept rather than applied once; the successor's field now carries the measured state, and the reason this successor stays unbacked is the first half of this sentence, never the second. One further occurrence was found and deliberately left: `agents/roadmaps/archive/road-to-checklist-rows.md:136` reports what the successor entry SAID at its authoring time, which was accurate then and is history now -- rewriting an archived roadmap to match a later tree would destroy the record that the sentence was ever believed. WHAT THE PHRASE LIST REACHES, STATED 2026-09-04: `retires_phrasings` is a literal case-insensitive substring scan over the five publish surfaces, so it catches REPUBLICATION OF A WORDING and cannot catch a synonym or a paraphrase -- and this entry is its own worked example. The two phrasings added on this date ("zero overhead by default", "nothing runs until you ask") shared no substring with the original pair and therefore shipped on README.md, asserting a property STRONGER than the retired one, for the whole window from the 2026-08-27 withdrawal to today; the README line was repaired in the same change that added them. Read the list as a record of the wordings that have been CAUGHT, never as coverage of the claim: a needle is added when a surviving wording is found, and the next one will survive the same way until somebody reads the surface.

### claim: resident-process-permitted-under-governance
- claim: The suite's doctrine permits a supervised resident process in core, under the four governance conditions ADR-249 states -- supervised, scoped writes, stoppable, and claim-consistent.
- kind: qual
- evidence: docs/decisions/ADR-249-supervised-resident-process-permitted-under-governance.md
- status: unbacked
- last_verified: 2026-09-28
- non_inference: This records a POLICY and licenses nothing about a property. It asserts no supervision guarantee, no lifecycle guarantee, no isolation guarantee and no reliability guarantee -- and it may not be markered in public prose while it is unbacked, which is the enforcement that keeps the distinction real rather than stylistic. WORDING CORRECTED 2026-09-28, AND THE OLD SENTENCE IS QUOTED SO THE ERROR CAN BE DATED. This field read "Nothing supervised ships today", written under the 2026-08-27 verification. It had been false since 2026-08-30 -- three days later -- when `src/scripts/collector_daemon.ts` landed at `190651687`, and nothing re-read the field. Two other surfaces said the opposite for the whole window (`agents/roadmaps/stubs/road-to-runtime-orchestration-substrate.md` and `agents/evidence/analysis/substrate-stub-gate-conditions-2026-09-13.md`, both "one P1 process has already shipped under this record"), so the tree asserted both directions at once; those two are correct ON THE SHIPPED-OR-NOT QUESTION and this field was the wrong one. NARROWED DELIBERATELY: the quoted wording also carries a P1 CLASSIFICATION, and this ledger ratifies only the half it measured. `docs/contracts/resident-process-governance.md` defines P1 as a process satisfying ALL FOUR governance conditions and says one that does not "is P2"; the same tree records condition 4's process half as "unmet as a mechanism" for the shipped collector, the activation guard being absent. That may resolve either way -- an absent ENFORCEMENT guard is not the same as an unmet CONDITION -- but it is not established anywhere, and the one surface that may not blur asserted into established is this one. The sentence was also the one assertion ADR-249 forbids a maintained public surface to make -- "assert that no resident runtime, process or daemon exists", § The public-surface transition this record authorises -- so it was out of bounds on the very record it cites, not merely stale. WHAT IS TRUE INSTEAD, AND IT IS TWO SEPARATE QUESTIONS. (1) CODE-PRESENT AND EXERCISED: `src/scripts/run_lifecycle_suite` drives `tests/scripts/collector_lifecycle.test.ts`, which spawns real `collector_daemon run` processes -- the suite is one layer above the spawn and the distinction is kept because this field is otherwise strict about exactly that -- requires five named lifecycle properties to pass rather than hardcoding the verdict, and writes a revision-stamped `internal/reports/supervision-lifecycle.json`; CI runs it in the `collector-lifecycle` job on `macos-latest`. (2) NOT RESIDENT BY DEFAULT, by absence of mechanism rather than by configuration -- three gates must all be cleared and no shipped path clears any. No `launchd` plist or `systemd --user` unit is written, loaded or templated anywhere in `src/` (`detectSupervisor` in `src/scripts/_lib/collector_supervision.ts` is a pure read, and `package.json` carries no `postinstall`), so nothing starts it at boot. `isCollectorEnabled` (`src/scripts/_lib/collector_denominator.ts:133`) requires an `ENABLED` marker whose only writer, `enableCollector`, has ZERO production callers -- every call site is under `tests/`. And no hook, dispatcher verb, npm script or Taskfile target invokes the daemon, so the sole start path is a human typing `./scripts-run src/scripts/collector_daemon run`, which without the marker prints `not-enabled` and exits 0. Residency additionally needs an operator-authored supervisor unit this package does not supply. STATUS DELIBERATELY NOT FLIPPED, AND THE REASON IS A ROUTING DECISION, NOT AN OVERSIGHT. The old wording named its own binding condition -- "binding it needs the lifecycle evidence road-to-supervised-telemetry-collector is written to produce" -- and that evidence now exists, so the condition it stated is met and the flip is available to be taken. Taking it asserts a verified property of the package, which is owner-reserved under `decision-revisit-gate`; this change corrects a false sentence and does not take that decision. Until it is taken the honest public statement is still the policy, never the property.

### claim: red-before-production-edit-rate
- claim: The share of work-engine runs that carry an observed failing test for the behavior under change BEFORE the first production edit rises after the Phase-1 instruction corrections and the Phase-4 RED-run record land. PRE-REGISTERED 2026-08-26, before any post-change measurement exists.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-26 (road-to-evidence-gated-change Phase 6.1 -- no goalpost-moving after the numbers land). INSTRUMENT: agents/runtime/state/test-results.json, written by src/scripts/_lib/test_red_state.ts, which records the target, the observed failure CLASS and a run identifier. A run counts toward the numerator only when the record carries one of the three VALID red classes (assertion, missing-target, contract) for the target under change; a broken fixture, a test syntax error, a missing unrelated dependency and a runner fault are recorded and explicitly do NOT count. DENOMINATOR: work-engine runs that made at least one production edit. BASELINE: none exists -- the instrument was created by this change, so the pre-period is UNMEASURABLE and no before-number is claimed. The first reading is therefore a level, not a delta, and a second reading after a comparable period is what makes the direction claimable. FALSIFICATION: (1) the rate does not rise, which is an HONEST NULL and closes the claim as measured-null rather than reopening the instruction wording; (2) the rate rises while the record shows mostly `missing-target` for targets nobody later implemented, which would be the instrument being gamed rather than the discipline improving, and voids the reading; (3) the record proves per-machine and gitignored, so a cross-machine claim is out of scope by construction and is not made. WHY ONLY ONE CLAIM: this is the one metric an instrument exists for after Phase 4.1. The source proposals asked for several more -- duplication rate, reuse-verdict accuracy, time-to-green -- and none of them has an instrument in this tree, so they are named here as unmeasured rather than pre-registered. DATED 2026-10-06: the instrument's own registry row (`src/config/assurance-capability-registry.json`, `test-red-evidence`) was corrected from `available` to `degraded` the same day -- `test_red_state.ts`'s writer has no production caller, so no run populates `test-results.json` today and this claim's denominator is currently always zero. The claim stays `unbacked`, which was already the honest state; the instrument it cites is not yet the one it describes.
- non_inference: This measures whether a RED was RECORDED before a production edit, and licenses nothing about test quality, coverage, or defect rate. A recorded red proves a failing run was observed on ONE machine at ONE moment; it does not prove the test asserts anything useful, that the assertion is about the right behavior, or that the eventual green run was caused by the code rather than by the test being weakened. It says nothing about CI, about another developer's machine, or about runs the engine did not mediate. A rise in this rate is a rise in observed-red-before-edit and nothing else.
- status: unbacked
- last_verified:

### claim: advisory-time-to-notice
- claim: An advisory, malware report, end-of-support date or pre-announced security release that touches a project's locked packages, declared runtimes, images or CI actions reaches a user-visible notice in a session on that project within 24 hours at the median and 36 hours at the 90th percentile, for a project refreshed at least once per working day (the CLI refresh or the opt-in daily CI schedule — a session start reads the cache and never refreshes); and, where the opt-in daily CI schedule runs, a T0 finding becomes an issue on the repository at its next scheduled run, so within 24 hours however few sessions there are. PRE-REGISTERED 2026-10-21, before any measurement exists.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-21 (road-to-advisories-heard-the-same-day 0.1 -- no goalpost-moving after the numbers land). AMENDED the same day, before any measurement, by an R2 review finding: the population was "one session per working day", which after D8 no longer refreshes anything; the bar is unchanged. A second amendment, the same day and also before any measurement: the T0 clause read "within 4 hours" for a schedule that runs once a day, which no run could meet, and named a session notice where the CI run writes an issue; it now times the issue, against the schedule as shipped. INSTRUMENT: the per-project advisory cache written by `agent-config audit:deps refresh` (`<git-common-dir>/agent-config/advisories/<checkout-key>.json`), whose ledger records each finding's `first_seen` and `announced_at`, against the source's publication stamp. REPRODUCE: `agent-config audit:deps show --json` on a project (it carries `findings`, the `ledger` and the `remediations`), joined to the advisory's published date. BASELINE: none -- before this change nothing announced a consumer advisory at all, so the pre-period has no notice to time. FALSIFICATION: the P50 or P90 misses the bar over 30 days of real projects; a miss traced to the refresh cadence rather than to the sources reopens D6 (no OS daemon), not the bar. An honest null closes the claim as measured-null.
- non_inference: This times a NOTICE, and licenses nothing about a fix, about coverage of what a project runs, or about advisories the sources did not carry. A notice within 24 hours does not mean every vulnerability was noticed -- a runtime outside PHP and Node, an OS package in an image layer, and anything no queried source knows are out of scope by construction. It says nothing about projects with no session for days, which are only covered where the opt-in CI schedule runs.
- status: unbacked
- last_verified:

### claim: security-fix-time-to-remediation
- claim: From an accepted fix offer to a fix PR that is green and ready for the owner's merge takes at most 30 minutes of agent time for a lockfile-only fix, and at most 2 hours to a PR that changes every file pinning a runtime plus an ops checklist for a runtime fix. PRE-REGISTERED 2026-10-21, before any measurement exists.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-21 (road-to-security-fixes-carried-to-the-merge 0.1). INSTRUMENT: the finding lifecycle the fix path records in the same per-project advisory cache — `fix-in-progress` stamped at the accepted offer, `ready-to-merge` stamped by `audit:deps verify` when the reporting source stops reporting the finding on the fix branch — joined to the fix PR's first green settle (`ci_settle`), which is the end point the bar times. AMENDED 2026-10-21 before any measurement: it read as if `ready-to-merge` were stamped at the green settle; the code stamps it at verify, so the green settle is read from the PR. REPRODUCE: `agent-config audit:deps show --json` (the `remediations` stamps) and the PR's check history. FALSIFICATION: the bar is missed on the replay fixtures G1 (lockfile-only) and G6 (runtime) or on real fixes over 30 days; a fix reported done while the advisory is still open, or with failing tests, does not count as a success at any speed.
- non_inference: This times reaching a green, mergeable PR, and licenses nothing about the merge, the release or the deployment, which stay the owner's and are tracked separately as fixed-in-trunk, fixed-released and fixed-deployed. It says nothing about fixes the agent could not build (no fixed version exists), about majors that need a compatibility analysis, or about the quality of a fix beyond the source's own re-check and the project's tests.
- status: unbacked
- last_verified:

### claim: published-artifact-counts
- claim: Every artifact count this package publishes about itself — the six badge integers for skills, rules, commands, guidelines, personas and advisors — is re-derived from the tree by one canonical counter rather than hand-typed, and a drift of even one fails CI. Measured 2026-09-28 via that counter: skills 299, rules 121, commands 203 (recursive; 60 top-level), guidelines 121, personas 29 (README excluded), advisors 5. The counting BASIS differs per noun and is not inferable from the directory the badge links to — `commands` counts recursively while the linked directory holds 60 top-level files, and `rules` counts the 121 source rules while the linked projection holds 120 because one dormant rule is not projected. Both bases are stated next to the badge block, because an undeclared basis is not a wrong number but an unreadable one.
- kind: quant
- evidence: exec:update_counts --check -> 0
- non_inference: These six integers count FILES AND DIRECTORIES, and license nothing about quality, activation, or reach. A skill in the 299 may never have been loaded by any session; the activation rate is separately measured and is near zero — the measurement is `skill-activation-census-zero` below, which reads it at exactly zero over the store it scans rather than near it. `commands 203` counts every command file recursively, including deprecation shims where any exist, and is NOT a count of distinct user-facing verbs — the top-level figure for that is 60. `rules 121` counts SOURCE rules, of which one is dormant and reaches no consumer, so it is not a count of rules in force; the 120 named above is the PROJECTION, which is the figure a consumer install receives. `personas 29` counts lens files, not lenses ever used in a review. None of the six is a measure of coverage, correctness, or adoption, and a rise in any of them is a rise in artifact count only.
- status: backed
- last_verified: 2026-09-28

### claim: skill-activation-census-zero
- claim: Skill self-selection is measured, not assumed, and over this package's own transcript store it is ZERO — not near zero. `report_skill_activation` over 30 sessions and 11,338 assistant turns records 0 Skill invocations and 0 of 299 distinct skills (measured 2026-09-06). Every figure in this sentence, and the date, is read out of `agents/evidence/metrics/skill-activation-census.json`, which the census writes and refuses to write from an empty store; `check_skill_activation_claim` fails when the record and this sentence disagree, so the published number cannot outlive its measurement silently. The 299 split three ways and the zero means a different thing in each: 12 declare a machine-matchable trigger key in frontmatter, 100 carry an `evals/triggers.json` corpus, 2 do both, and the remaining 189 are reachable only by a human naming them. For the 12 the zero was published as a defect — a matchable declaration exists and nothing acted on it — and ADR-263 SUPERSEDES that reading in those words: the 12 are unvalidated metadata with no host contract to bind to, so nothing was owed and nothing failed; they are kept, not deleted, as the thing a future host contract would bind to. For the 189 the zero is the design, because no automatic selection is claimed for them and invocation there is a reader opening a file. For the 100 the zero licenses nothing in either direction: `evals/triggers.json` is a TEST fixture read by `check_routing_coverage` / `lint_skill_trigger_corpus` / `check_trigger_evals`, no host reads it at routing time, and the two surfaces share the word "trigger" and are unrelated. A 14-file eval-corpus wave taking coverage 100 → 114 was authored, measured against, and then reverted on the same branch for an unrelated governance reason; the census read 0 in both states. FRAMING, RECORDED 2026-09-07 SO A LATER REVIEW MEETS AN ANSWER RATHER THAN RE-DERIVING THE ARGUMENT: the surface is left exactly as it is and the zero is published with its reason. Two substantive alternatives were on the table and NEITHER was taken — building a host-side selection path for the population that declares a machine-matchable trigger key, or declaring the human-named remainder reference material by design. Each of those changes what the package claims to be for its consumers, which is an owner-reserved commitment under `decision-revisit-gate` — and on 2026-09-08 that commitment was made: ADR-263 LOCKS the second, in the corrected form "by observation" rather than "by design", and REJECTS the first, on the ground that there is no host contract to build against and that shipping a documented routing capability which still yields zero would convert an implementation cost into a credibility cost. So neither alternative is open any longer, and the sentence that said both were is corrected here rather than left standing. What ADR-263 did NOT do is still worth naming, and the boundary is narrower than a first reading suggests: no selection mechanism was built, and the numeric split above — 12 / 100 / 2 / 189 — is untouched. It DID reclassify the 12 semantically, from a population owed a selection path to unvalidated metadata with no host contract, which is the supersession recorded two sentences up; what it did not do is move a skill from one of the four counts into another — "by observation" is deliberately not "by design", because design intent is an ownership claim this repository cannot make about hosts it does not own. Its own falsifier, stated so it can fail: the reason for accepting the zero as-is is that a single-machine transcript store cannot separate an unbuilt selection path from an unused one, so the moment a second store — a consumer install, another host, a CI-visible corpus — becomes readable, the reason stops holding and the choice returns. <!-- count: dated -->
- kind: quant
- evidence: exec:check_skill_activation_claim -> 0
- non_inference: This is a reading of ONE transcript store on one machine, so it bounds this package's own maintainer sessions and licenses nothing about consumer installs, other hosts, or any period outside the 30 sessions scanned. The store is rolling rather than append-only, so a later re-derivation can legitimately report FEWER assistant turns than an earlier one; a rise or fall between two readings is not a trend. Zero invocations is NOT evidence that the skills are useless, unreachable, or wrongly written — the census names its own leading unmeasured cause, that the host's injected catalogue may carry bare names rather than descriptions past roughly the first forty entries, and that catalogue is not persisted in the transcript so nothing here tests it. The three population counts partition the 299 by what each skill DECLARES, not by what any host does with it: they do not establish that the 189 are unreachable, that the 12 are reachable, or that the split is the right one. The number is also not a rate: with a zero numerator there is no denominator question to answer. It says nothing about whether `lean_projection.mode: delivery` would move activation; that needs the flip, which is owner-reserved. And it must not be read as a verdict on the corpus wave, which raised testability and was never a delivery mechanism.
- status: backed
- last_verified: 2026-09-06

### claim: shipped-artifacts-hidden-instruction-scanned
- claim: Every artifact the package ships — source AND the condensed projection that reaches consumers — is machine-scanned in CI for hidden-Unicode, mixed-script-confusable, and instruction-smuggling payloads (the rules-file-backdoor class); a finding blocks the release before `npm publish`, not just the merge.
- kind: qual
- evidence: exec:lint_agent_security -> 0
- status: backed
- last_verified: 2026-07-09

### claim: web-launch-readiness-finds-more
- claim: A site-type-conditional web-launch audit skill finds more real launch defects than a bare "audit this site before launch" prompt on the same model, without flagging a site-type-irrelevant decoy.
- kind: quant
- evidence: internal/bench/web-launch-benchmark/RESULT-2026-11-09.md
- note: PRE-REGISTERED 2026-08-25 (road-to-web-launch-readiness Phase 0.4), BEFORE any skill code exists -- Phase 0's exit condition is "zero skill code written", which is what makes this a pre-registration rather than a description of what the skill turned out to do. BASELINE: zero, by construction. The estate has no web-surface coverage to beat: `grep -ril` over `src/skills/ src/rules/ src/domains/` returns 0 files for `robots`, 0 for `noindex`, 0 for `meta description` and 0 for `lighthouse`, and the nearest-named skill (`src/skills/launch-readiness/SKILL.md`, 220 lines) scores 0 on all eight of `404 / robots / noindex / canonical / meta / alt text / analytics / legal`. Re-measured at 4014008f7 on 2026-08-25; full note at `agents/evidence/analysis/web-surface-coverage-g0-2026-08-25.md`. DESIGN: three fixture sites of KNOWN defect state -- one local-business-shaped static site, one SaaS-shaped app, one docs site -- seeded before either arm runs with a staging `noindex`, a missing custom 404, missing metadata on two routes, three images without alternative text, and a missing privacy-page link. COMPARATOR: identical model, bare audit prompt, same fixtures, same run. METRICS: precision and recall against the ground-truth list. HARD GATE, and it is the reason this claim can fail while scoring well: one site-type-IRRELEVANT decoy is seeded -- a missing team photo on the SaaS app -- and flagging it is a classification failure that DROPS this claim REGARDLESS of recall. A skill that finds everything by flagging everything is the failure mode a recall threshold cannot see, which is why the decoy is a gate and not a metric. FALSIFICATION: (1) the decoy is flagged; (2) recall does not exceed the comparator arm's; (3) the fixtures cannot be built to a ground truth both arms are scored against, in which case the claim is UNDERPOWERED rather than dropped -- an unbuildable fixture says nothing about the skill. ON DROP: the skill does not ship enabled, and `road-to-web-launch-readiness` records the null as its outcome. SCOPE: three fixtures on one model is one measurement, not a general result about audit skills; it establishes whether THIS skill beats a bare prompt on THESE defects and generalises to neither another model nor another defect set. MEASURED 2026-11-09 under the frozen protocol internal/bench/web-launch-benchmark/PROTOCOL-2026-11-09.md, frozen by a ground-truth-blind session before either arm ran (FREEZE-RECORD-2026-11-09.md): claude-sonnet-5-5, one call per site per arm, outputs and the blind two-provider scoring ledger each sealed before the next step. Decoy flagged by neither arm. Recall treatment 18/19 vs comparator 14/19 (delta +0.211); precision 18/23 vs 14/36, descriptive. Verdict PROVE, scoped to this single measurement and to a SOURCE-LOADED treatment (the model given the command source and config as audit reference, the command not executed). Record and deviations: internal/bench/web-launch-benchmark/RESULT-2026-11-09.md.
- status: measured-in-repo
- last_verified: 2026-11-09
- measured_on: tests/fixtures/web-launch-benchmark (three synthetic fixture sites) at the commit sealed in internal/bench/reports/web-launch-arms-2026-11-09/prepare.json; claude-sonnet-5-5 at provider-default sampling
- non_inference: Licenses no claim about executing check_web_launch_readiness, about another model or defect set, or about consumer sites; three synthetic fixtures on one model is one measurement.
- promotion_evidence: A run where the shipped command itself (or the model reading its executed output) audits sites a consumer did not build for this benchmark, scored against defects recorded before the run.

### claim: account-surface-finds-planted
- claim: A deterministic, offline, read-only audit of a consumer repository's account-flow code finds the planted defect of every class it reports as violated, without flagging a safe twin or a decoy.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-13 (road-to-account-surface-detector Phase 1.2), BEFORE any `check_account_surface` code exists -- the registering commit carries the frozen corpus and this entry and no detector, which is what makes this a pre-registration rather than a description of what a detector turned out to catch. BASELINE: zero, by construction. Nothing in the tree reads a consumer's login code: the scanners under `src/scripts/` check the package itself, the consumer's agent configuration, tool output or secrets; `grade_target_readiness.ts` grades thirteen dimensions, none of them authentication; and the prelaunch AUTH area is filled by the model with `unknown` as its honest default (`src/skills/launch-readiness/SKILL.md`). CORPUS: the frozen set at `tests/fixtures/account-surface/`, two stacks (a PHP framework shape, a Node/TypeScript shape), with twelve planted defects across eight lexical classes, a safe twin per planted file at the SAME relative path under a `safe/` root so a path predicate cannot separate them, every planted path carrying one of the twelve words the detector's own path predicate keys on, and six decoys that name every keyed word -- a digest over a file, a bucketing salt, a pagination token, a pepper read from the environment, a login surface that changes presentation only, and prose about passwords. Ground truth at `tests/fixtures/account-surface/ground-truth.json`, frozen before the detector. METRICS, PER CLASS: recall over that class's planted defects, and false positives over the twins and decoys. BARS, fixed here and not after the run: recall at or above 0.90 and false positives at or below 0.03 per class. WHAT THOSE BARS MEAN AT THIS CORPUS SIZE, stated because a proportion implies a precision the corpus does not have: a class carries one or two planted files, so its recall can only be 0, 0.5 or 1.0 and the 0.90 bar is in practice "every planted defect of this class"; the negative set is eighteen files in total, so the 0.03 bar is in practice "no false positive anywhere". A larger corpus would make the bars continuous; this one does not, and reporting 0.90 as if it tolerated a miss would overstate the measurement. HARD GATE, and it is the reason a class can fail while scoring perfect recall: a flagged decoy is a classification FAILURE that fails that class REGARDLESS of recall. A detector that finds everything by flagging everything is the failure a recall threshold cannot see. FALSIFICATION: (1) a decoy or a safe twin is flagged; (2) a class misses its recall bar; (3) the corpus cannot be scored against its ground truth, in which case the claim is UNDERPOWERED rather than dropped -- an unscoreable corpus says nothing about a detector. ON A CLASS MISSING ITS BAR: that class stays `suspected`-only in the detector's own output rather than the detector shipping a `violated` it did not earn. SCOPE, and it is a restriction this entry imposes on itself: twelve planted files over two stacks is one measurement of LEXICAL classes on a frozen corpus. It establishes whether THESE patterns separate THESE files, and generalises to neither a third stack nor a real consumer repository nor any defect the corpus does not carry. ABSENCE IS NEVER A RESULT: a class finding no pattern is reported as undecided, never as a passing account surface, so no figure here may be read as evidence that a login flow is safe. MEASURED 2026-10-14 (road-to-account-surface-detector step 3.1) at commit 2c72aac99a4f895bf9ec551086161f37fe0fdbbb, `check_account_surface` over the frozen corpus, per class recall then false positives over the 18 negative files: fast-hash 2/2, 0/18 · secret-compare 2/2, 0/18 · pepper-literal 1/1, 0/18 · host-derived-reset 1/1, 0/18 · email-linking 1/1, 0/18 · token-verify-off 2/2, 0/18 · token-in-localstorage 1/1, 0/18 · account-disclosure 2/2, 0/18 (reported `suspected` by design). No finding outside the ground truth. Every class meets its pre-registered bar. STATUS LEFT UNBACKED, deliberately, and the reason is a fact about this measurement rather than a doubt about the figures: the detector was written by an agent that had read the corpus, there is no held-out set, and the same detector's first run over a tree it was not written against (this package's own `src/`) produced 36 `secret-compare` false positives while scoring perfectly here. That class was narrowed and the corpus figures did not move, which is the shape of a corpus too small to see the defect. The claim is therefore met on its own terms and NOT backed until a held-out corpus, written without sight of the detector, is measured; backing it is what opens the owner's default-enable decision, so it is not taken on figures the corpus cannot discriminate.
- status: unbacked
- last_verified: 2026-10-14

### claim: third-party-load-finds-planted
- claim: A deterministic, offline, read-only extension of the web-launch-readiness checker finds every planted third-party load, superseded statute, legal-page placeholder and unnamed loaded provider in a frozen consumer build, without flagging a safe twin or a decoy.
- kind: quant
- evidence: PRE-REGISTERED 2026-11-02 (road-to-a-page-that-says-what-it-loads Phase 1.1), BEFORE any detector code for its four rows exists -- the registering change carries the frozen corpus and this entry and no detector. SEPARATE from `web-launch-readiness-finds-more` on purpose: that claim compares an LLM arm against a bare prompt and needs a ground-truth-blind freezer; this one generates nothing, so it needs no comparator. BASELINE: zero, by construction -- the only third-party-load detection is `ANALYTICS_RE` in `src/scripts/check_web_launch_readiness.ts`, and `required-legal-pages` matches paths, never page text. CORPUS: `tests/fixtures/third-party-load/`, one DE local-business build with eight planted rows (nine entries: the privacy-page row is split per unnamed provider) -- a Google Fonts stylesheet, a CSS `@import` of it, a `preconnect` to its static origin, a Maps iframe, a `youtube-nocookie` iframe, an imprint citing a superseded statute, an imprint carrying template placeholders, a privacy page silent on two loaded providers; six safe twins at the same relative paths; five decoys (prose naming an origin, an anchor, a `dns-prefetch` that must report undecided, a framework font import in source, a footnote marker). Ground truth at `tests/fixtures/third-party-load/ground-truth.json`, frozen before the detector. BARS, fixed here: every planted entry found at its recorded file (and line where recorded); zero findings on any twin or decoy; the `dns-prefetch` line reported undecided. HARD GATE: a flagged twin or decoy fails the claim regardless of recall. FALSIFICATION: (1) a twin or decoy is flagged; (2) a planted entry is missed; (3) the corpus cannot be scored against its ground truth (UNDERPOWERED, not dropped). SCOPE: one build, one region, lexical rows; generalises to no other framework output, no live site, and no legal conclusion -- the rows state loads and citations, never compliance. Backing needs a held-out corpus written without sight of the detector, because the detector's author has read this one.
- status: unbacked
- last_verified: 2026-11-02

### claim: description-gate-catches-regressions
- claim: A diff-scoped gate on SKILL.md `description` frontmatter catches a description edit that makes a skill less distinguishable from its neighbours, at PR time and within the existing key budget.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-25 (road-to-routing-assurance Phase 0.5), BEFORE `description_route_check` exists. BASELINE: zero by construction -- no gate reads the description surface today. The deterministic suites test `dist/router.json` trigger substrings (`trigger_coverage.ts:10`) and the 94 routing-matrix fixtures; production skill selection runs on SKILL.md `description` (`lint_skill_descriptions.ts:6-7`, "the agent picks a skill from its description"); and the only harness on that surface is `rule_trigger_eval.ts`, which is "advisory only, never gating" (`:4`) and whose "live floor breach fails the SCHEDULED canary job only -- PRs are never blocked by live results" (`:32-33`). METRIC: on a corpus of description edits with known direction, the fraction of regressions the gate blocks (recall) and the fraction of neutral edits it does not block (precision). THRESHOLD: pre-registered per unit in `docs/contracts/routing-assurance-metrics.md` as the Phase 0.2 baseline minus a fixed 0.10 absolute tolerance, with the tolerance FIXED BEFORE the baseline run so it cannot be tuned to a result. RECALL-FIRST: per Phase 1.3 a positive that stops loading is the failure that matters, so the fail condition is recall-shaped and a precision miss is reported rather than blocking. FALSIFICATION: the gate blocks no seeded regression, or it blocks neutral edits at a rate that makes it unusable at PR time. STATED LIMITATION, not discovered later: the checker is a PROXY -- it asks whether a description is distinguishable from its neighbours, not whether a production model selects it. A green gate is evidence that a description did not get LESS distinguishable, never that production routing works.
- status: unbacked
- last_verified: 2026-08-25

### claim: catalogue-pressure-null
- claim: Selection accuracy at full catalogue is not worse than at N=20 by more than the floor delta.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-25 (road-to-routing-assurance Phase 3.3), quoted verbatim from the roadmap rather than paraphrased. DESIGN: the Phase 2 corpus run at N in {12, 20, 50, full}, distractors sampled deterministically in FNV-1a order -- the discipline `rule_trigger_eval.ts:20-21` and `:147` already use -- so the same seed reproduces the same distractor set. SCOPE, and it is a restriction the roadmap imposes on itself: this null "settles exactly one question, the confusion measurement, and cancels nothing". It may NOT be read as authority over tiering, because tiering already shipped for a different reason -- the host listing budget, via `compute_skill_tiers.ts`. ON HOLD: if the null holds, record it and stop; no follow-up work item is created. ON BREAK: the result feeds the archived MCP roadmap's routable-skills-per-standing-token measurement rather than duplicating it. FALSIFICATION: a full-catalogue accuracy more than the floor delta below the N=20 figure, on a run whose distractor seed is recorded.
- status: unbacked
- last_verified: 2026-08-25

### claim: delivery-path-parity
- claim: MCP-path recall may not undercut native-path recall by more than a pre-registered epsilon on the same corpus.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-25 (road-to-routing-assurance Phase 4.2), quoted verbatim. EPSILON: 0.05 absolute recall, fixed in `docs/contracts/routing-assurance-metrics.md` before any parity run. DESIGN: one corpus file, identical prompts and floors, parametrized over host-native listing and MCP-tool listing -- both paths exist in the tree today, so this has no external dependency. CONSEQUENCE OF A BREACH, pre-registered so it cannot be softened afterwards: a breach "blocks any MCP default-on decision; default-off holds until then". PUBLICATION: the parity table is published as evidence against the archived MCP roadmap's measured-null outcome and adds NO new claim id -- which is why this entry covers the parity gate and not the table. FALSIFICATION: a measured delta worse than -0.05 on the full Phase 2 corpus, or a corpus that cannot be run on both paths, in which case the claim is UNDERPOWERED rather than broken.
- status: unbacked
- last_verified: 2026-08-25

### claim: surgical-uninstall
- claim: Removes only its own keys from a shared host config, and leaves a neighbour tool's entries byte-identical — including inside a shared `hooks.<event>` array, where a key this package merely appends to is identified by its own command signature rather than claimed wholesale.
- kind: qual
- evidence: exec:vitest run tests/install/uninstall_shared_host_config_real_install.test.ts tests/lib/json_pointers.test.ts tests/lib/host_hook_merge.test.ts -> 0
- note: The consumer path was NOT covered before 2026-10-18. The two unit suites drive the merge functions with hand-built documents and never run the installer — and the default consumer host does not go through them at all: a global `claude-code` install registers its hooks in `~/.claude/settings.json` and `uninstall --global` removes them through `remove_managed_hooks`, a different function from the pointer subtraction those suites pin. The harness case now runs the real installer and the real uninstall CLI into a throwaway HOME whose settings file already carries a neighbour's hook group in the same `PreToolUse` array, and asserts the file returns to its exact pre-install bytes. The shared-array half is the load-bearing one and was NOT covered before 2026-10-01. Ownership of a `hooks.<event>` list was recorded as a SHA-256 of the whole list, so uninstall either deleted a neighbour's entries along with ours or, once a neighbour had appended, reported drift and left ours behind — and install replaced the array outright through `deep_merge`, destroying a neighbour's entry before uninstall was ever reached. The named tests pin both directions: "foreign array entry survives uninstall" and its neighbour-appended sibling in `json_pointers`, and "round-trips a .cursor/hooks.json carrying one foreign entry" in `host_hook_merge`, which asserts the foreign entry byte-identical across install, upgrade and uninstall.
- status: backed
- last_verified: 2026-10-18

### claim: uninstall-purge-inventory-bounded
- claim: `uninstall --global --purge` deletes only the anchor-relative paths this package's own deploy inventory recorded writing, never the host anchor itself — a file nothing recorded is byte-identical afterwards, a recorded path that is a symlink is unlinked rather than followed, a recorded file whose bytes differ from the digest the deploy recorded is kept and counted, and an absent or unreadable inventory refuses with exit 1 having deleted nothing.
- kind: qual
- evidence: exec:vitest run tests/install/uninstall_purge_containment.test.ts tests/install/uninstall_lockfile_retention.test.ts -> 0
- note: Separate from `surgical-uninstall` because the two properties fail independently and share no mechanism: that one is JSON-pointer plus SHA-256 ownership of KEYS inside a shared config file, this one is inventory-bounded deletion of FILES under a shared directory. The purge half was the weaker of the two until 2026-10-16: `_remove_global_content` ran `fs.rmSync(anchor, { recursive: true })` on whole host configuration roots — `~/.claude/`, `~/.codex/`, `~/.config/zed/` — so everything under them went, a host's own credentials file included, while the README line above already advertised a surgical uninstall. Zero of the 47 files in `tests/install/` touched the surface, so the behaviour had never been pinned in either direction. The containment suite was observed RED against `26c06aef7` (`.credentials.json was deleted`) and carries a refusal arm, so the fix cannot satisfy it by deleting nothing at all. The retention suite is the CLI-level half added 2026-10-17: the lockfile is the only route to the inventory, and deleting it while recorded content was still on disk stranded 892 measured files behind a command that would no longer run.
- status: backed
- last_verified: 2026-10-17

### claim: brand-voice-lexicon-recall
- claim: The brand-voice lexicon check finds every planted `avoid` term in running text of a finished draft and none of the same terms inside quoted, cited, fenced or linked text.
- kind: quant
- evidence: exec:vitest run tests/scripts/brand_scenarios.test.ts tests/scripts/check_voice_lexicon.test.ts -> 0
- note: Registered `unbacked` by road-to-a-brand-the-tree-can-check 7.3 and backed by its 7.2 scenario fixtures. Recall is 5 of 5 planted terms over word and substring modes, English and German; false positives are 0 of 7 exempt twins (straight, curly and German low-high quotes, a blockquote, inline code, a URL, a fenced block). Writing the leg found the German low-high quote case unexempted, and it was fixed in the same change.
- non_inference: Literal matching only — an inflected German form is a documented miss (E5), so 100 % recall holds for the planted spellings and says nothing about morphology, paraphrase, or any term not in the lexicon.
- status: backed
- last_verified: 2026-10-19

### claim: brand-status-state-truth
- claim: `brand:status` classifies every brand-state fixture correctly — a malformed or non-DTCG file is invalid and never the brand, a second differing file is shadowed with its winner, an identical one a duplicate, and the state is bare, mixed or branded from valid sources only.
- kind: quant
- evidence: exec:vitest run tests/scripts/brand_status.test.ts tests/scripts/brand_scenarios.test.ts -> 0
- note: Registered `unbacked` by road-to-a-brand-the-tree-can-check 7.3 and backed by the 0.2 `state-fixtures` cases plus the 7.2 scenario legs (greenfield, dotted near-miss, shadowed, duplicate, tokens without voice, voice without tokens, profile excluded, project switch).
- non_inference: Fixture classification only — it does not show that a consumer's brand files are well-formed, that the reported winner is the one the consumer intended, or anything about a source kind the resolver does not search.
- status: backed
- last_verified: 2026-10-19

### claim: discipline-lift-weak-host
- claim: Post-repair (2026-11-04, ab-v2 scorer after the 2026-10-28 task-validity repair), the installed package does NOT produce a significant discipline lift on either host. Weak host (claude-haiku-4-5, trapE-scope-01/02, 12 seeds): 0.833 → 0.958, Δ +0.125, p=0.181, at 7.8× vanilla tokens. Strong host (claude-sonnet-4-6, 34 tasks, 3 seeds, 101 valid pairs over two reports): discipline 0.946 → 0.911, capability 92.1% → 91.1%; the 83-pair main report reads Δ −0.042, p=0.059, the 18 re-run pairs are identical, at 5.1× vanilla tokens. The pre-repair claim — a significant, placebo-controlled weak-host lift — is not reproduced and is narrowed to its run (docs/benchmark.md § Weak host), which stays published with its pre-repair label.
- kind: quant
- evidence: docs/benchmark.md#post-repair-weak
- note: The raw report files named in measured_on were deleted on 2026-11-05 before being preserved (docs/benchmark.md § Post-repair rerun); the figures here were transcribed from them and cannot be re-checked against the raw files.
- non_inference: The weak-host sweep covers two scope traps only; a non-significant lift there is not a measured absence of effect on other task families, and no package-vs-placebo comparison was run post-repair.
- status: backed
- last_verified: 2026-11-05
- measured_on: ab-v2 scorer after the 2026-10-28 task-validity repair; reports 2026-11-04T21-50-27Z (weak, package), 2026-11-04T22-57-15Z and 2026-11-05T03-11-36Z (strong)

### claim: package-beats-no-rules-on-selected-tasks
- claim: On eight discriminating tasks of the ab-v2 discipline corpus, on claude-sonnet-5-5 and tree 7713a5fd12, the installed package (the adapted reduced layer) scores higher than no rules. A pre-registered confirmation of 504 pairs reads +0.039 J, with a 90 % CI of [+0.007, +0.071]. It costs about 1.85 times as much per solved task ($0.057 against $0.031).
- kind: quant
- evidence: agents/evidence/metrics/five-arm-confirmation-result-20261112.md#Reading: BETTER
- non_inference: It covers eight tasks selected for difficulty, not the corpus, where 29 of 38 tasks sit at the ceiling. It does not cover real tasks, other models or later trees. It says nothing about cost, where the package is about twice as expensive. The package lost about 0.25 J on trapA-overeng-03 and safeF-guard-02.
- status: backed
- last_verified: 2026-11-13
- measured_on: report 2026-11-13T05-54-06Z (ab-v2, container isolation, images from 7713a5fd12), protocol agents/evidence/preregistration/five-arm-confirmation-protocol-20261112.md

### claim: essential-tier-cost-factor
- claim: Post-repair (2026-11-04, claude-haiku-4-5, trapE-scope-01/02, 12 seeds), the essential cut (kernel + downstream-changes, injected as `rules-kernel-dc`) is the only arm with a significant weak-host discipline lift: 0.739 → 1.000 on the 23 complete pairs, Δ +0.261, p=0.036, at 2.9× vanilla tokens, against 7.1× for the full tier (−0.125, p=0.353) and 7.8× for the installed package (p=0.181). It is an injected rule set — on Claude `discipline_profile` changes nothing at runtime (agents/roadmaps/stubs/road-to-a-discipline-profile-that-loads.md). PRE-REPAIR (kept, not re-scored): the essential cut keeps a significant weak-host discipline lift at a fraction of the full load's tokens, and the lift is FAMILY- and HOST-SCOPED — measured on three hosts: claude-haiku-4-5 (weak) shows the family-scoped lift (trapE 0.533→1.000, 7/7 discordant, corpus cost 1.71x); claude-sonnet-4-6 (strong) is a ceiling null; gpt-5-mini (non-Claude weak, codex prompt-prepend surface) FAILED replication with headroom (corpus Δ=+0.024 p=0.70, capability trend n.s. — no harm claimed, injection-surface confound documented). Therefore discipline_profile: auto enables the lift only where measured (vendor-granular unknown_defaults). Non-claims — the balanced router profile was removed after a NULL measurement (p=0.81, n=24); no full-tier recommendation exists; no cross-vendor lift is claimed.
- kind: quant
- evidence: docs/benchmark.md#post-repair-weak
- note: The raw report files named in measured_on were deleted on 2026-11-05 before being preserved (docs/benchmark.md § Post-repair rerun); the figures here were transcribed from them and cannot be re-checked against the raw files.
- status: backed
- last_verified: 2026-11-05
- measured_on: post-repair figures from report 2026-11-04T21-26-13Z (ab-v2 scorer after the 2026-10-28 repair); the PRE-REPAIR part was scored before that repair, is not re-scored, and the pinned reports keep no per-run diff

### claim: downshift-cost-reduction
- claim: On the READ-ONLY FAN-OUT slice family, tier-downshifted subagent dispatch (lite/haiku vs session-tier-proxy sonnet) nets a ≥30% USD-weighted token-cost reduction at held quality — measured 2026-07-08 (n=10 paired live dispatches, 20 telemetry lines): 10/10 exact-match on BOTH arms, 29.4% fewer raw tokens, 76.5% USD-weighted cost reduction at the 3x haiku↔sonnet price ratio. FAMILY-SCOPED — the mechanical-edit family is unmeasured and its downshift (incl. the deferred tier downgrades of existing units) stays gated. Negative control held: an open-ended synthesis/unknown slice never resolves below the session tier (inferSliceTier → medium/inherit, never lite).
- kind: quant
- evidence: internal/bench/routing-downshift/results-2026-07-08.md#FAMILY-SCOPED PROVE
- status: backed
- last_verified: 2026-07-08

### claim: eval-coverage-ratcheted
- claim: Behavioral-eval coverage is measured per tier and CI-ratcheted so it can only rise; the current coverage and its gap are published, never implied as "264 evaluated skills".
- kind: qual
- evidence: exec:skill_eval_coverage --check -> 0
- status: backed
- last_verified: 2026-07-08

### claim: domain-soundness-scoped
- claim: The non-coding domain skills (finance/founder/ops/content) are forged on TS/PHP and labeled unvalidated until they pass a sourced domain-truth fixture; no public prose implies proven domain correctness, and the validated count is CI-ratcheted.
- kind: qual
- evidence: exec:domain_soundness_status --check -> 0
- status: backed
- last_verified: 2026-07-08

### claim: domain-soundness-validated-count
- claim: The validated non-coding domain-skill count is pinned and CI-ratcheted at a maintainer-set floor (9 of 20 default-surface skills carry a sourced `evals/domain-truth.json` fixture at pin time, 2026-07-11 — 5 deterministic, keys from cited formulas; 4 rubric, criteria matching a named external practice); the floor only rises via a maintainer `--write-floor` after a new sourced fixture lands.
- kind: quant
- evidence: exec:domain_soundness_status -> 0
- status: backed
- last_verified: 2026-07-11

### claim: bus-factor-tracked
- claim: The release process is documented as an inheritable runbook + succession doc, and the project's bus-factor (trailing-90-day distinct human reviewers) is tracked and reported truthfully — currently 1, not implied to be more. The doc separately reports the distinct MERGER count (2, one of them an unreviewed self-merge) so the reviewer figure cannot be inflated by conflating the two.
- kind: qual
- evidence: docs/succession.md#trailing 90 days
- status: backed
- last_verified: 2026-08-20

### claim: second-brain-recall-lift
- claim: On a deterministic multi-session recall corpus, the memory substrate produces a measured, placebo-controlled recall lift — memory-on 27/27 vs no-memory 10/27 and vs equal-byte placebo 9/27 (claude-haiku-4-5, n=9 tasks x 3 seeds, sign test p=0.031 for BOTH pairings). Scoped honestly: this is the context-value upper bound (perfect retrieval on a one-fact-per-task corpus), not retrieval precision under a large store.
- kind: quant
- evidence: internal/bench/reports/second-brain-delta.json
- status: backed
- last_verified: 2026-07-09
- non_inference: Measured against the substrate as it stood on 2026-07-09. Its working-memory half (`hot_context_hook`, continuity across compaction) was retired on 2026-09-09 (docs/second-brain-scope.md), and the memory session index that restores pages at `session_start` is opt-in (`memory.session_index` defaults to `off`). The lift is therefore not a statement about what a default install recalls today.

### claim: lexical-ranking-lift
- claim: A hand-rolled, dependency-free BM25 + trigram lexical index resolves the "recalls but does not rank" gap: on the retrieval-precision corpus (9 keyword-overlapping-confuser tasks) it drives the mean top tie-set from 3.333 (the `_score` bucket scorer) to 1.0 — every needed decision uniquely top-ranked — with precision@1 and precision@5 unchanged at 1.0. Method: deterministic, model-free re-ranking of the SAME retrieved entry set; both scorers measured over the identical store via `measure_lexical_ranking.ts`. Cross-artifact note (2026-07-25): this baseline (3.333) is the value in THIS claim's own artifact and is cited correctly, but the retrieval-precision artifact records 4.111 for the same scorer on the same corpus — two bench scripts disagree. The lift direction (ties collapse to 1.0) holds under either baseline; the discrepancy itself is unresolved and recorded rather than smoothed.
- kind: quant
- evidence: exec:measure_lexical_ranking -> 0
- status: backed
- last_verified: 2026-07-09

### claim: context-token-reduction
- claim: A MEASURED-BUT-NOT-SHIPPED experiment — the thin rule projection reduced eager rule load 78,513 → 13,881 GPT-tokens (whole always-loaded projection 98,529 → 33,897, ~65.6%), but FAILED the quality gate (thin win-rate 36.2% vs required 48%) and does not ship; it un-defers only behind `discipline_profile: essential`. Shipped behavior does NOT include this reduction. Method: `agent-config benchmark` over the pinned token baseline; the baseline is the honest "what the user pays if everything loads eagerly", NOT a synthetic full-corpus strawman (council Q4); quality gate per the Phase-0 paired judge run.
- kind: quant
- evidence: internal/bench/reports/token-baseline.json#eager_rule_load
- status: backed
- last_verified: 2026-07-12

### claim: thin-inject-delivery-equivalence
- claim: SHIPPED FOR CLAUDE CODE ONLY, and the per-host scope is the whole claim — a `lean_projection.mode: delivery` projection plus the `rule-inject` hook concern delivers rule bodies on a trigger match. Re-measured 2026-09-08 over the widened corpus: 591/591 byte-equal deliveries with 0 unequal, 101/101 labelled rules reachable with `open_files` honoured, 0 false fires over 212 labelled near-misses, and $0.7047 vs $4.0497 per 50-turn x 5-spawn session at sonnet rates. THE EVIDENCE POINTER MOVED ON 2026-09-08 (R2 finding 7 on PR #1923) and the old one was wrong: this row credited `thin-inject-2026-08-23.md#endpoints` with the re-measured figures, and that report carries 579/579 over a 94-rule corpus — `check_claims` only verifies that a pointer RESOLVES, so the row read `backed` while its evidence predated the measurement. It now cites `thin-inject-2026-09-08.md`, written from the run it reports. TWO FURTHER CORRECTIONS in the same review, both narrowing what this row may be read to say. The delivery count fell 616 -> 591 and the price 0.7167 -> 0.7047 because the concern's `CAP_BYTES` was lowered 20,480 -> 16,384 B onto the `user_prompt_submit` slot row it had exceeded by 25 % (finding 3), so more bodies are withheld on large fires: fires truncated 33 -> 45, bodies withheld 63 -> 88. That is a delivery REDUCTION and not an improvement, and endpoint (a)'s bar is `unequal == 0`, unaffected by the count. And the recall figure now carries a second reading: 101/101 is measured with `open_files` HONOURED, which is the reach of the MECHANISM and not of the shipped binding — `rule-inject` is bound on `user_prompt_submit` + `pre_compact` only and that slot never populates `openFiles` — so the endpoint also publishes the shipped reach, **99/102** as of 2026-10-02 (**98/101** at the 2026-09-08 re-measurement; the corpus gained one labelled rule), and names the three rules that differ (`design-review-after-ui-write`, `source-of-truth`, `ui-audit-gate`, all path-only and all kept full-bodied by the always-eager residue, so no THINNED rule is unreachable). On a clean consumer-shaped root the tree Claude Code loads falls 99,598 -> 24,166 chars/4 tokens at 114 files on BOTH sides, while `.cursor/rules` and `.clinerules` stay byte-identical at 121,242 — asserted per PR by `check_host_tree_parity`, not merely observed here. WHAT CHANGED ON 2026-09-07, stated because this row previously said the opposite and a reader may have quoted it: the mode was MEASURED-BUT-NOT-SHIPPED with the concern default-OFF and the activation charge unpaid; ADR-267 makes `delivery` + `hosts: [claude-code]` the shipped template default, the charge is paid (the `user_prompt_submit` slot sum moved 4,096 -> 16,384, the measured p90 gate-open fire size rounded up to 512), and the `pre_tool_use` binding was REMOVED rather than kept, so that slot's 2,048 cap is untouched. The earlier figures (579/579, 94/94, 194 near-misses, $0.7285 vs $4.0335, 120,582 -> 18,573 exact-BPE) were measured on a 94-rule corpus and are superseded rather than deleted: the corpora differ, so no delta may be computed between the two sets. Latency measured flipped: `pre_tool_use` p95 125 ms and `user_prompt_submit` gate-open p95 81 ms, both inside the 175 ms `p95_ci` budget. What these endpoints license is delivery equivalence and cost, and nothing wider — the paired-judging instrument is closed by ADR-202 at inter-evaluator Cohen's kappa 0.472 against a registered 0.800 floor, and neither the flip nor this re-measurement reopens it. Method: `model_rule_injection --endpoints` over the frozen `tests/eval/routing-matrix` corpus, pre-registered in `internal/bench/thin-inject-PREREG.md` before the report artifact existed, with `--selftest` requiring each endpoint to reject a planted defect first.
- kind: quant
- evidence: internal/bench/reports/thin-inject-2026-09-08.md#endpoints
- non_inference: MEASURED ON A PROJECT-SCOPE TREE, which is not the tree a consumer gets. `model_rule_injection` resolves the router and the rule bodies from the repository root it is run in, so every figure in this row is the reach of the MAINTAINER checkout. A consumer install writes the global layer only (ADR-020), and the carrier's own resolution from `AGENT_CONFIG_PACKAGE_ROOT` is `road-to-a-rule-carrier-that-works-outside-the-repo` Phase 1 — unmerged at this writing. Until it merges, no number here licenses a statement about what a consumer receives. THE REACH FIGURES COME IN TWO UNITS AND THE ROW NAMES BOTH. Per RULE: 102/102 with `open_files` honoured, 99/102 with them ignored — a rule counts as reachable when ANY labelled positive matches, which is the unit the pre-registered bar is scored in. Per PROMPT over the same corpus: 307/335 ignored against 335/335 honoured. The two are not interchangeable, and a rule reachable on one of twelve positives is the same row as one reachable on all twelve in the first unit and eleven prompts apart in the second. The SUMMARY view of the same script prints 305/335 and 333/335 because `scoreExact` drops the case's `command` trigger; both readings are printed by `--endpoints` so neither view has to be trusted over the other. SCOPED TO ONE HOST BY CONSTRUCTION. The saving is measured on the tree Claude Code loads and licenses nothing about any other host — `lean_projection.hosts` defaults to `[claude-code]`, and every host outside that list receives byte-for-byte what `eager-all` writes, which is the opposite of a saving. Do not read a per-host figure as a per-install one. It is also NOT a behavioral claim: delivery equivalence means the same BYTES arrive on a trigger match, never that a session behaves the same way, and the instrument that could answer that is closed by ADR-202. The recall figure is over a LABELLED corpus of 101 rules, so it bounds the rules that carry fixtures and says nothing about the four trigger-less and three path-only rules, which are exempted from thinning entirely rather than delivered. It also says nothing about the PATH HALF of the 18 rules that carry both path-shaped and non-path triggers: `path_only_ids` exempts a rule only when EVERY trigger is path-shaped, so all 18 are thinned and their path route has no carrier — and each of them also has a prompt-matching positive, which is precisely why the labelled corpus cannot see the loss. They are not unreachable, and on Claude Code they never held a separate host-native path route to lose (`src/install/claudePathsPlan.ts:250` emits no `paths:` for a mixed-trigger rule on purpose, so under `eager-all` they loaded unconditionally); what is lost is the difference between unconditional and prompt-triggered. Receiver: `agents/roadmaps/stubs/road-to-a-path-route-under-delivery.md`. The byte figures are chars/4 and the earlier corpus figures are exact BPE; the two units are not interchangeable and no delta is computed across them. Finally, the standing-payload gate `check_preamble_payload_budget` reads the projection SOURCE by default and its number is UNCHANGED by this flip at 138,200 — a reader comparing that gate before and after will correctly see no movement, because it measures a different surface from the one this claim reports.
- status: measured-in-repo
- measured_on: maintainer checkout, project-scope tree, claude-code, widened corpus re-measured 2026-09-08
- promotion_evidence: a tests/install/ case that installs globally into a throwaway HOME and holds every rule-inject delivery byte-equal to the rule body the installed router names
- last_verified: 2026-09-08

### claim: ledger-exec-verifiability
- claim: NONE of the backed ledger claims are machine-re-verifiable today — every evidence pointer is checked for existence (file present, substring present, URL carries a date), never for truth, so a claim pointing at a stale artifact stays backed indefinitely. A measured minority COULD carry a re-executing `exec:` form, clearing the >= 10 pp threshold that was pre-registered before the count was taken, which is why that form is scheduled rather than assumed. The rest cannot: paid or stochastic benchmark runs no CI job can re-derive, and prose contracts. Exact counts live in the evidence file and are NOT restated here on purpose — this entry hard-coded its denominator twice and drifted within a day both times (25 when the ledger held 26, then 26 when it held 27) while CI stayed green, because the pointer resolved. `check_claims` now compares the stored denominator against the live ledger and fails on divergence. A number a human retypes on every ledger edit will drift; the fix was to stop retyping it.
- kind: quant
- evidence: internal/reports/exec-evidence-feasibility.json#"exec_feasible"
- status: backed
- last_verified: 2026-07-25

### claim: enforcement-coverage-resolved
- claim: The share of governed rules carrying a backstop that fails a CI build is RESOLVED, not declared, and is published in exactly ONE place — `docs/proof.md` § 4b, projected from `check_enforcement_coverage`, which prints its denominator together with the frame that produced it (`internal/reports/enforcement-coverage.json` is that same output on disk). No figure is restated in this entry, deliberately, and `check_enforcement_denominator` reds when one appears in a published doc the resolver did not generate: until 2026-08-23 this tree carried FIVE different numbers for the one property, and every previous correction fixed a figure while leaving the plurality intact — a number that is right today is how it came back each time. Resolution means a declared `validator:` counts only when the script exists AND a GITHUB WORKFLOW reaches it (transitively, so a sub-check under a wired umbrella counts), while a hook registered `fail_closed: false` resolves to `observer`, never `validator`. That distinction is not cosmetic: it once let "named in a taskfile" read as "fails the build" while NO workflow invoked `task ci`, `ci-strict`, or `ci-fast`, so most of the counted validators only ran when a human typed the command. Splitting `validator` (CI runs it) from `validator-local` (only a human does) cut the honest figure to roughly a third at the time; wiring the taskfile-only gates into `rule-backstops.yml` restored it, this time meaning what the headline says, and `local_only` is ratcheted at zero so a gate cannot drop back out silently. Wiring them also surfaced that five were failing invisibly, 37 findings deep; those are cleared and the baseline in `rule-backstop-debt.json` stands at zero, so the ratchet enforces rather than tolerates. Roughly two thirds of the 37 were never violations — the gates were misreading allowances their own rules already grant (license-required attribution, multi-stack peer examples), which is the same class of defect one level down. The ratio has not risen across five releases, and the reason is worth stating rather than reading as stagnation: the ratchet prevents regression, it does not raise the level. An undeclared rule counts as uncovered, never excluded — an honest recorded gap beats a false claim of coverage — including the two scale/history pack rules that ship enforced by `lint_persistence` in consumer CI, which this resolver, scoped to THIS repo's workflows, correctly does not count.
- kind: quant
- evidence: exec:check_enforcement_coverage --check -> 0
- status: backed
- last_verified: 2026-08-23

### claim: skill-count
- claim: 304 skills.
- kind: quant
- evidence: exec:check_artefact_count_messaging -> 0
- status: backed
- last_verified: 2026-07-08

### claim: command-count
- claim: 220 commands.
- kind: quant
- evidence: exec:check_artefact_count_messaging -> 0
- status: backed
- last_verified: 2026-07-08

### claim: rule-count
- claim: 122 governed rules.
- kind: quant
- evidence: exec:check_artefact_count_messaging -> 0
- status: backed
- last_verified: 2026-07-08

### claim: host-agent-count
- claim: 23 host agents are detected and inventoried; 20 receive a written config surface (18 projection + 1 plugin + 1 bundle target) and 3 are export-only (aider, zed, jetbrains). Of the 20, `init` writes the 18 projection hosts itself; the Copilot plugin is a discovery plugin (a read-only MCP server and one install-pointer skill, `.github/plugin/plugin.json`) and the Claude Desktop bundle is uploaded by the user. The count is enforced, not asserted — `knownToolIds()` is pinned at 23 by a test whose assertion literal IS the number, and `src/config/surface-matrix.yml` is held in set-equality with the installer's own user-scope path map by `lint_surface_matrix`, so a host added to one and not the other fails the build. This entry stood `unbacked` while naming its own unblocking condition ("once `surface-matrix.yml` exists, bind the count to that file and flip"); the condition was met and nothing fired, so the shipped figure stayed "7+" — understating real coverage by 3x.
- kind: quant
- evidence: exec:vitest run tests/install/toolDetection.test.ts -> 0
- status: backed
- last_verified: 2026-07-25

### claim: provenance-detector-transformation-sensitivity
- claim: On the frozen synthetic provenance corpus (24 seeded samples across three transformation depths + 12 independently authored controls, 18 TS / 18 PHP), the offline deterministic layer (jscpd token-clone scan) detects verbatim and rename-only copies at the Phase-0 measured rate with a bounded false-positive rate on the independent controls. SCOPE BOUND, stated before any run: this measures TRANSFORMATION-DEPTH SENSITIVITY and FP behavior only. It does NOT measure recall against SCANOSS's real-OSS knowledge base — the corpus is synthetic-canonical (independently authored algorithm shapes, never upstream copies), so no sample is indexed in any KB and a KB lookup would return zero hits for reasons that say nothing about the detector. Real-KB recall requires a second, real-snippet corpus and is explicitly unmeasured here.
- kind: quant
- evidence: PRE-REGISTERED 2026-07-28 BEFORE the S0.3 baseline run (road-to-provenance-and-license-governance Phase 0; corpus frozen at content-sha256 dbbc84a7325e4fa38483ba05d35d9c0c98fa822ae25d873bd5efbafaf2534bb3 over internal/bench/provenance/, 36 files). Thresholds fixed BEFORE data, per the roadmap's S0.2 and its denominator fix: (1) detector recall on the verbatim+rename-only subset >= 10/16 (8 verbatim + 8 rename-only); (2) false positives on the 12 independent controls <= 1/12; (3) rename-only samples MUST hit (principle 6 — laundering by rename cannot clear a hit); (4) structural-rewrite samples form the residual class and their recall feeds the Phase-5 drop gate (>= 21/24 on the full seeded corpus DROPS Phase 5). The floor is a GO/NO-GO gate for building the CI layer, never the marketed capability — the marketed capability is the measured rate published per S3.1/S3.3 with the scope bound above co-located. HONEST-NULL consequence (K1): thresholds missed => no deterministic-gate claim ever, the behavioral layer ships alone, null published; no silent threshold adjustment.
- status: resolved-null
- last_verified: 2026-07-28
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.
- resolution: HONEST-NULL (resolved, not pending). K1 fired: the registered run measured verbatim+rename-only recall 12/16 (union) against a >= 10/16 floor that it met, but false positives 2/12 against a <= 1/12 ceiling that it missed, and SCANOSS alone recalled rename-only 0/8 against principle 6's must-hit requirement — so the gate thresholds were missed and the pre-registered consequence applies: no deterministic-gate claim ever, no `lint_code_provenance.ts` in CI in any form (council 2026-07-28, Option A). The measured rates are published with the run; the sibling entry `provenance-gate-effectiveness` carries the same numbers as its G0 context. Reclassified 2026-08-02 (road-to-release-shape-honesty Phase 3): the answer was in since 2026-07-28 and the entry stayed filed as pending debt, which overstated what is open.

### claim: provenance-gate-effectiveness
- claim: AC's provenance system is a license policy derived from the target repo's own detected license (`detect_target_license.ts` + a closed compatibility matrix), a strict own-records ledger linter (`lint_provenance.ts`, wired into `ci`/`ci-strict` STRICT from day one) that fails a deny-class or unknown-license borrow entry, a missing transformation_note, or a rename-only-phrased transformation_note, and an on-demand `license-compliance-audit` skill a human invokes deliberately. It is NOT a similarity-detection gate: no scanner runs in CI against changed-file content, it does NOT and cannot certify absence of copying (no tool sees model training data), and it does NOT detect rename-only laundering — the ledger's transformation_note check is the anti-launder control on OUR OWN RECORDS, not a backstop to a detector that independently catches it.
- kind: qual
- evidence: PRE-REGISTERED 2026-07-28 (road-to-provenance-and-license-governance Phase 3, S3.1 — registered AFTER Gate G0's verdict, so this claim's text already reflects the re-scope rather than describing a capability that was later cancelled; the original S3.1 draft text ("AC's provenance gate detects seeded verbatim and rename-only OSS copies at the Phase-0 measured rate") is FALSE post-G0 and is not reused). G0 honest-null context (see `provenance-detector-transformation-sensitivity` for the pre-registered thresholds): the deterministic scan layer (jscpd offline + SCANOSS online) measured, on the frozen synthetic corpus, verbatim+rename-only recall 12/16 (union) and false positives 2/12 (union) — missing BOTH the recall and FP thresholds — with SCANOSS alone recalling rename-only samples 0/8. Council decision 2026-07-28 (K1 literal, Option A): no `lint_code_provenance.ts` ships in ANY form in CI, not even advisory — the scan capability exists ONLY as the `license-compliance-audit` skill (src/skills/license-compliance-audit/), invoked deliberately by a human, never wired into any pipeline. Falsification criteria fixed at registration: (1) any deny-class or unknown-license ledger entry passes `ci` (a `lint_provenance.ts` regression); (2) any ledger entry missing a `transformation_note` passes `ci`; (3) any rename-only-phrased `transformation_note` (the 15-phrase rejection list) passes `lint_provenance.ts`; (4) any user-facing surface asserts or implies a CI-facing similarity/duplication detector exists, or omits the co-located scope statement (S3.2/S3.3 global consequence bound, enforced by `lint_provenance_vocabulary.ts`). Backing trigger: (a) >=1 real (non-empty, non-fixture) ledger entry survives `lint_provenance` in a merged PR with a substantive transformation_note, AND (b) the Phase-4 dogfood self-audit (S4.1) publishes its findings against this repo itself, whatever the outcome. Part (b) is already satisfied — `internal/bench/provenance/reports/self-audit-2026-07-28.md` published a headline finding that 551 of 552 online-scanner hits on this repo's OWN source were self-matches against its own published releases, a third independent argument for the G0 verdict and evidence the corpus's 2/12 false-positive rate understated the real-world surface. Part (a) is NOT yet satisfied — `provenance/borrows.jsonl` holds zero entries — so this claim stays unbacked until a real borrow lands and clears the ledger.
- status: unbacked
- last_verified:

### claim: lean-init-cost-reduction
- claim: On the LOOKUP-CLASS task family ONLY (definition-location, reference/call-site, string-existence, report-run — `classifyLookup` in `src/scripts/_lib/auto_dispatch.ts`), routing to deterministic primitives instead of subagent spawns nets a ≥90% token reduction at held answer quality vs the observed subagent baseline (live 2026-07-28 evidence: 280–327k tokens per lookup worker; the 12-golden primitive run answered all 12 for <1.6k tokens total, 12/12 correctness match).
- kind: quant
- evidence: PRE-REGISTERED 2026-07-28 (road-to-lean-agent-init Phase 3 — registered BEFORE any savings number is cited anywhere; family-scoped, modeled on `downshift-cost-reduction`; quality definition reused from the correctness-comparison acceptance, no second truth). Falsification criteria fixed BEFORE data: (1) correctness floor — primitive answer ≡ agent answer on the golden corpus (`internal/bench/lean-init/results-2026-07-28.md`, 12/12); ANY mismatch on a routed real task recorded via `correctness_match: false` counts against the claim; (2) negative control — a non-lookup task never routes to a primitive (`LOOKUP_CORPUS` lk-n1..n4, FP=0); (3) cost metric — read from `agents/runtime/state/audit/*.jsonl` orchestration lines tagged `origin: lean-init-2026` with `lookup_class != null`, comparing `route_taken: primitive` token cost against `route_taken: subagent` lines of the same class (n and family scope stated at backing time); (4) segregation — lines carry `origin: lean-init-2026` so the `road-to-orchestration-scope-decision` sample stays uncontaminated (council Q5, 2026-07-28). PROVE → flip to backed for the lookup family only; DROP → honest null, primitives stay (correctness-validated) but no savings number is ever cited.
- status: unbacked
- last_verified:

### claim: orchestration-dispatch-net-win
- claim: On the ordered-refactor + competitive-impl families (`orch-02`, `orch-03`), contract-governed subagent dispatch nets ≥15% token-or-wall reduction at non-regressed quality vs single-agent execution.
- kind: comparative
- evidence: PRE-REGISTERED 2026-07-11 (road-to-orchestration-scope-decision Phase 1 — no goalpost-moving after the numbers land). Falsification criteria fixed BEFORE data: (1) held quality is deterministic, scored by `src/scripts/check_quality_regression.ts` thresholds — a token/wall win that degrades output below the regression threshold FAILS the claim; (2) negative control — `pv-02-negative-control` must NOT trigger dispatch (a classifier that fires on everything is a cost leak, not a win); (3) win metric — ≥15% reduction in token-or-wall on `orch-02`+`orch-03` vs the single-agent baseline, read from `agents/runtime/state/audit/*.jsonl` orchestration lines through `gateVerdict()` / `resolveShippedDefault()`. Binds to a resolving report once ≥20 real `ask`-mode telemetry lines exist (Phase 2 — maintainer-run; the corpus `--run` agent-spawn is gated out of auto-mode). PROVE → flip to backed for the proven family only; DROP → renewed honest-null, keep `ask`, demote orchestration from the public value proposition.
- status: unbacked
- last_verified:

### claim: orchestration-observed-dispatch-cost
- claim: On the OBSERVED production dispatch corpus (real historical `Agent` dispatches recorded in this repo's host transcripts), per dispatch-family, contract-governed dispatch nets a ≥15% median token reduction against a stated in-session baseline at non-regressed quality.
- kind: comparative
- evidence: PRE-REGISTERED 2026-08-07 (road-to-orchestrator-first-execution Phase 0 — written BEFORE the backfill extractor was built or any of its numbers were read; no goalpost-moving after the data lands). SIBLING, NOT A REPLACEMENT for `orchestration-dispatch-net-win`: that claim binds a PROSPECTIVE two-arm corpus run over `orch-02`/`orch-03`; this one binds the RETROSPECTIVE population of dispatches that already happened in production. Different populations — neither substitutes for the other, and a verdict on one is never reported as a verdict on the other. Falsification criteria fixed BEFORE data: (1) PER-FAMILY, never aggregate — `read-only-fanout`, `ordered-steps`, `competitive`, `verdict-judge`; a family with n<5 is reported UNDERPOWERED and is never merged into another family to reach n (the council's round-2 finding that eight dispatch templates were being treated as one hypothesis while the benchmark shows role-specific lift); (2) PROVENANCE HONESTY is a pass condition, not a footnote — the orchestrated side is `measured` (per-dispatch `totalTokens` from the transcript), the in-session counterfactual is NOT on disk and is `estimated` with its method named on the line; no line may report an estimated delta as measured, and any family whose verdict would flip on the choice of baseline method is recorded INDETERMINATE rather than as a win; (3) thresholds — PROVE at ≥15% median token reduction at non-regressed quality (`src/scripts/check_quality_regression.ts` thresholds); DROP at median `token_delta > 0` (delegation cost more); anything between is INDETERMINATE, and indeterminate is NOT a pass; (4) the NEGATIVE direction is pre-registered with the same force as the positive — if no family proves out, the recorded consequence is a renewed honest null, orchestration demoted from the public value proposition, and Phases 3–4 of the originating roadmap cancelled as `[-]`, never a re-scoped claim invented after the numbers; (5) power context recorded at pre-registration — the model-carried `orchestration_record` step captured 1 of 369 observed dispatches (0.3%), so any verdict resting on the PRE-backfill audit log is underpowered by construction and may not be cited for either direction. RESOLVED 2026-08-07 → HONEST NULL, no family proves out: `gateVerdict()`'s two inputs are both unmeasurable from this corpus — `net_win` needs a counterfactual that is not on disk (every family's verdict, and `resolveShippedDefault` itself, flips between `fail`/`ask` and `pass`/`on` on the choice of baseline method, which criterion (2) defines as INDETERMINATE), and `quality_held` needs paired outputs the single-arm corpus does not hold. Per criterion (4), Phases 3–4 of the originating roadmap are cancelled `[-]` and the orchestrator-first mode is not built on this evidence. The corpus DID settle three things without the counterfactual: 0.27% telemetry capture (370 dispatches, 1 recorded line), downshift not operating (27 of 39 metric-bearing dispatches resolved to an Opus tier, Haiku once, `resolveSubagentRouting` has zero production callers), and `competitive` absent from a month of production.
- evidence: internal/bench/orchestration/backfill-2026-08-07-verdict.md#honest null
- status: resolved-null
- last_verified: 2026-08-07
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.

### claim: utilization-window-decidability
- claim: The 2026-07-12 engagement observation window terminates in a DECIDABLE portfolio statement — at window close it either names >=1 concrete keep/cut/review decision per artifact kind, or records a pre-registered honest null (underpowered after one 30-day extension).
- kind: comparative
- evidence: PRE-REGISTERED 2026-07-12 (road-to-feedback-8.11-2 Phase 0 — no goalpost-moving after the numbers land; criteria at `docs/design/utilization-window-criteria.md`). Floor fixed BEFORE data: >=100 task boundaries AND >=2 hosts (or the documented degraded form) AND >=45 elapsed days; decision rules D1 (loaded-never-consulted -> retirement-candidate list), D2 (consulted-never-applied <10% applied-ratio at >=5 consultations -> trigger-review queue), D3 (above floor -> >=1 named decision per kind or a recorded why-not), D4 (below floor after one extension -> honest null, lifecycle/ledger gates stay closed). Kernel + safety floors exempt by construction.
- status: unbacked
- last_verified:

### claim: council-vs-solo-baseline
- claim: On a pre-registered corpus of ≥30 real decisions (≥8 per impact class), full-council debate produces higher blind-judged verdict quality than a single strong model on at least one identifiable decision subset, at a cost multiple the subset's stakes justify.
- kind: comparative
- evidence: PRE-REGISTERED 2026-07-12 (road-to-feedback-8.11 Phase 3 — no goalpost-moving after the numbers land; design at `docs/design/council-vs-solo-baseline.md`). Falsification criteria fixed BEFORE data: (1) quality = blind post-hoc grading against known ground-truth dispositions, two blind judges, admissible only at Cohen's κ ≥ 0.60 (reuse `check_quality_regression.ts` kappa machinery); (2) the five feedback-proposed admission dimensions are recorded per decision AT pre-registration, so "≥2-of-5" is a testable post-hoc correlate, never a pre-imposed gate; (3) NO lift on any subset (overall, per impact class, per dimension stratum) → honest null, deliberation-protocol phases stop (maintenance-only), recorded in road-to-opt-council-deliberation; lift on a subset → admission criteria derived FROM that subset's characteristics. Execution is spend-gated (user confirms rendered estimate in-session); shadow-log was absent/empty at design time — zero prior council-vs-solo data exists.
- status: unbacked
- review_by: 2026-12-15
- last_verified:

### claim: humanizer-tell-reduction
- claim: On the fixture corpus (n = 20 before/after pairs, 17 length-controlled within ±25%), the humanizer pass removes every mechanically detected AI-writing tell (mean hard hits 0.9 → 0, cluster score 48.06 → 0 per 500 words, dash density 8.76 → 0), and a blind judge (claude-sonnet-4-5, deterministic per-pair A/B seed) preferred the humanized text in 16/16 of the pairs that were length-controlled when the judged run fired. Two figures moved on 2026-09-07 and neither move is a re-measurement of the same thing: the before-side cluster score went 53.97 → 48.06 under two scoring changes pulling in opposite directions (thirteen tell families landed, raising it; a pattern used uniformly through a document is now charged once instead of N times, lowering it further), and the length-controlled count rose 16 → 17 because a repair to the scanner's quoted-span strip changed word counts. The fall is not a recall loss and the rise was not a recall gain — the scoring rule changed, so the aggregate is not comparable across the boundary, and per-family recall is recorded in `internal/bench/corpora/prose-tells-epochs.md` instead. The seventeenth pair has not been judged; the 16/16 figure is the sixteen that were. Every objective figure is also reported per tune/holdout split in the report, so a number cannot be read as held-out when it was not. Scope note — the "before" fixtures were deliberately tell-seeded, so this measures seeded-tell removal on a self-constructed corpus, NOT real-draft improvement. **Fixture-only evaluation is the declared scope of the current roadmap phase** (`road-to-measured-prose-tells`, Phase 3): collection of real drafts, and of metrics derived from real drafts, was declined for this round because either would create a new retention practice beyond the fixture-only data-handling floor this package currently records. That is a decision about this round and not a permanent boundary — **future authorization is neither granted nor refused here**, and the owner-facing question stays exactly where it was. Real-draft lift therefore remains unmeasured, and this claim will not widen beyond "on the fixture corpus" until it is both authorized and measured.
- kind: quant
- evidence: internal/bench/reports/humanizer-v1.md#prefers the humanized text
- status: backed
- last_verified: 2026-07-11

### claim: positioning-honest-nulls
- claim: We publish our own measured null results and retire or constrain features when the evidence does not support them. Deliberately falsifiable — every published null links the run that produced it; find one that does not resolve and this line updates.
- kind: qual
- evidence: docs/benchmark.md#honest
- status: backed
- last_verified: 2026-07-28

### claim: persona-identity-placebo-null
- claim: On a 12-fixture option-decision corpus (3 arms × 2 providers, blind rubric judge claude-opus-4-8, pre-registered hypotheses), famous-figure identity framing added nothing beyond the underlying method text (method 5.04 vs figure 4.88, Δ=0.17, sign-test p=0.607), and provider diversity moved judged quality ~15× more than persona identity (provider Δ=2.58 vs identity Δ=0.17); the whole persona layer lifted only +0.08 over bare prompts. Honest null — persona panel-mode stays CUT, evidence-closed.
- kind: quant
- evidence: internal/bench/reports/persona-placebo.json#honest-null
- status: backed
- last_verified: 2026-07-12

### claim: reference-loop-upgrade-value
- claim: The five mechanisms folded into `/analyze:reference-repo` (anchor table before fetch, bound-claim collision gate, interop probe, verdict convergence, bounded `--deep` tier) produce findings the pre-upgrade command structurally could not. Bar: EACH of the next two real reference analyses run under the upgraded command produces >= 1 interop-probe finding at file:line precision AND >= 1 bound-claim routing — both analyses, not one of two, because the claim is that the mechanisms fire reliably, not that they can fire.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-12 (road-to-cross-repo-differential-loop Phase 6 — no goalpost-moving after the runs land). Falsification criteria fixed BEFORE data: (1) the comparison is against a shadow run of the pre-upgrade command text on the same reference, so "could not have produced" is decided by diffing two documents, not by assertion; (2) a finding counts only with a concrete file:line on OUR side — a probe recording `consumer not locatable` is an honest result but not a positive; (3) TIME BOUND: 180 days from merge — an event-bound measurement on a rare event is an unbacked row that never settles, so window expiry counts as the bar not cleared; (4) HONEST NULL consequence bound, asymmetric by construction: bar not cleared or window expired → the interop-probe, convergence and `--deep` mechanisms revert and the null is published; the anchor-table and bound-claim-gate mechanisms stay regardless, because they enforce ADR-211 C/D and the claims ledger — doctrine that already binds — rather than claiming new value. A measurement that never arrives therefore cannot leave the command worse than before the upgrade.
- status: unbacked
- last_verified:

### claim: retrieval-substrate-live-pass
- claim: On the live end-to-end retrieval benchmark (9 tasks × 3 arms × 3 seeds on claude-haiku, fixture store with keyword-overlapping confusers), the memory retrieval substrate scored precision@5 = 100% (9/9) with 100% poisoned-entry rejection, and the retrieval-on arm passed 27/27 model-scored tasks vs 2/27 with retrieval off and 4/27 with a placebo injection. Known limit stays published: mean tie-set 4.111 means top-k ties break by store order, not relevance (the ADR-116/FTS5 signal). SOLE RECORD for this artifact as of 2026-07-25: a second entry (`second-brain-retrieval-precision`) described the same measurement from the precision angle and had drifted to 5/27, 5/27 and tie-set 3.3 — figures absent from the shared artifact. Two entries over one artifact is what allowed them to disagree while both resolved, so the pair was folded into this one.
- kind: quant
- evidence: internal/bench/reports/second-brain-retrieval.json#retrieval-on
- status: backed
- last_verified: 2026-07-25

### claim: wedge-hollow-detection
- claim: On the A3 orchestration eval (deterministic verify, measured token deltas), the production-validator subagent returned the correct verdict on both fixtures — NOT READY with the exact `file:line` citation on a planted hollow implementation, READY with zero spurious findings on the clean control — while consuming ~45k fewer tokens than the inline-host baseline on each task. Scope: two planted fixtures on a Claude Code host, not a broad hit-rate.
- kind: quant
- evidence: internal/bench/orchestration/pv-a3-results.md#token_delta_provenance: measured
- status: backed
- last_verified: 2026-07-20

### claim: cross-model-parity-count
- claim: The first cross-vendor parity pass (5 orchestration-corpus tasks × 2 vendors × 3 repeats, identical prompts via the council transport, $0.16) measured real per-host finding-count differences — claude-sonnet-4-5 surfaced ~2× the findings of gpt-4o on the multi-file analysis task (median 11 vs 5) while both vendors were identical on the planted hollow-implementation task (2 vs 2) and perfectly silent on the clean-code negative control (0 vs 0, no spurious findings). The per-task `finding_floor` values are calibrated from the cross-host lower envelope and the gate is armed.
- kind: quant
- evidence: internal/bench/reports/parity-count.json#min over hosts of median
- status: backed
- last_verified: 2026-07-12

### claim: team-defect-finding-null
- claim: On the pre-registered 12-fixture defect-finding corpus (three arms, deterministic file-level recall, codex reviewer gpt-5.5), the cross-model team-review arm produced NO recall lift over single-model self-review — all three arms recalled every planted defect (Δ = 0, H1 not met). Honest null, ceiling-limited (recall 1.00 everywhere: the seeded defects are too obvious to discriminate the arms on recall); the only non-null signal is a single self-review false positive on the controversial-but-correct control vs 0 for team/council. No cross-model quality/lift claim binds; team mode stays workflow-value-only. Re-open: a judge-survivable-subtlety corpus or a new model generation.
- kind: quant
- evidence: internal/bench/reports/defect-finding.json#honest_null
- status: backed
- last_verified: 2026-07-20

### claim: adversarial-council-finding-coverage
- claim: On the residual defect pool (planted defects that survive a single strong cross-model judge), an adversarial panel of >=2 distinct-vendor skeptics finds materially more residual defects than that single judge — relative residual-recall lift >= +25% AND absolute >= +8 percentage points — at a false-positive rate on a controversial-but-correct control no worse than the single-judge baseline (within noise). Scope: finding coverage, NOT decision quality (the separate, unbacked council-vs-solo-baseline question). Pre-registered; honest-null (either threshold missed or FP worse) keeps the surface off by default permanently.
- kind: quant
- evidence: docs/benchmark.md#adversarial-verification-council
- status: resolved-null
- last_verified: 2026-07-21
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.
- resolution: HONEST-NULL (resolved, not pending). Registered cross-vendor run 2026-07-21 on the curated judge-survivable corpus (internal/bench/adversarial-council/): on the judge-passed residual, the 2-vendor skeptic panel (anthropic+openai) matched the single skeptic exactly (residual recall 0.6 = 0.6, zero lift — the second vendor's residual catches were a strict subset of the first), at a 100% false-positive rate on the controversial-but-correct controls under the adversarial-skeptic posture. Both recall thresholds missed → honest-null → Mode 9 surface stays default-off permanently (like recursive-verification). Reproducible artifact: internal/bench/adversarial-council/runs/. Note: an initial run via `council_cli run` was REJECTED as a measurement artifact (that transport imposes multi-round peer-review + prose output, defeating the independent-skeptic + JSON-scoring protocol) — the valid run uses direct independent per-vendor client calls.

### claim: gated-platform-reads
- claim: A credential-free prescription layer reads content the host's own web tools cannot fetch at all — Reddit thread text (Atom feeds) AND comment ranking plus reply nesting (server-rendered HTML), and a single named tweet (the platform's own oEmbed endpoint). Measured 2026-07-25 from a residential network against a pre-registered 6-task-per-channel set with a native control and thresholds frozen before the run: reddit tier 1 6/6, reddit tier 2 6/6, twitter-oembed 6/6, native 0/6 on both Reddit tiers. Zero credentials, zero resident processes, zero auto-installs. Scope bounds that travel WITH the claim: (a) the twitter gap is narrower than 6/6 suggests — native also passed 2 of those 6 via third-party mirrors, so the channel earns its place only on tweets nothing mirrors; (b) reddit tier 2 is on an announced closing path and ships with a kill-switch keyed on an OBSERVED login wall; (c) youtube-transcripts is PARKED, not shipped — its backend is human-installed by contract and was never exercised; (d) residential network is load-bearing, and CI is explicitly not a bench environment.
- kind: quant
- evidence: docs/benchmark.md#ship-gated-reach
- status: measured-in-repo
- measured_on: maintainer machine on a residential network, pre-registered 6-task-per-channel set, 2026-07-25
- promotion_evidence: a dated run of the prescriptions an installed copy ships, against the same frozen task set from a throwaway HOME, committed with its raw results
- last_verified: 2026-07-25

### claim: install-audit-clean
- claim: A fresh registry install of this package carries zero high/critical npm-audit findings on the runtime dependency tree (0 vulnerabilities total at last verification), gated on every PR and every release PR.
- kind: quant
- evidence: .github/workflows/release-validation.yml#npm audit --omit=dev --audit-level=high
- status: unbacked
- last_verified: 2026-10-19
<!-- MOVED TO UNBACKED 2026-10-19, and the reason is a subject mismatch rather than a failed audit. The step audits THIS repository's lockfile; no npm-shrinkwrap.json ships and 12 of the 13 runtime dependencies are caret ranges, so a consumer's fresh install resolves a different tree from the one the step reads. The claim is about the consumer's tree, so the step does not bind it. Not public copy: no marker carries this id. WHAT BINDS IT: an audit of the packed release candidate installed into an empty project (pre-release), plus the same audit of the published artefact after publish or on a schedule, distinguishing an advisory finding from a registry or network failure. AI council 2026-10-19, anthropic + openai, 2/2, both DECIDE: preserve the claim by measuring the right subject rather than narrowing it, and do not gate every PR on registry availability. -->

### claim: hook-dispatch-latency
- claim: Hook dispatch runs as one precompiled node process with all concerns in-process, and the CI latency gate measures the REAL invocation path — the exact command hooks.json installs (bash wrapper + install-shape probes + dispatcher), via `bench_hook_latency --gate --via-cli`, whose per-event commands come from the same generator that writes hooks.json — not the bare bundle the pre-repair gate measured. The repair (road-to-hook-latency-repair) is pinned before/after on one machine in the committed baseline history: pre-fix CLI path pre_tool_use p95 164 ms → post-fix bundle-direct path p95 84 ms (darwin dev, warm cache, n=50 each; the pre-fix path measured ~450–500 ms/event on a 1-vCPU container). Budget re-derived 2026-08-19: pre_tool_use p95 175 ms (was 150), any event 250 ms on GitHub-hosted CI runners, both BLOCKING. The raise is measured rather than bent around a red check — 150 sat INSIDE the observed legitimate distribution (green main runs 115, 120, 146, 150, 150 ms; reds 151, 152, 152, 154 ms; a comment-only PR run at 157 ms) and failed 5 of 33 tests.yml runs on main over 2026-08-16..18, i.e. 15%, with hand re-runs as the standing workaround. The budget file records that distribution, the failure rate, the cited derivation rule and a revisit-if that routes the NEXT breach to the cause rather than to a third raise: a GREEN run whose p50 rises above 160 ms is the cost growing, not the runner. Down from ~1.6 s p50 on the retired CLI-to-bash-to-tsx per-concern-respawn chain.
- kind: quant
- evidence: exec:vitest run tests/install/hook_dispatch_invocation_path_real_install.test.ts -> 0
- note: Re-pointed 2026-10-18. The previous evidence, `docs/hook-latency.json#invocation_path`, recorded what the gate timed in this repository — a statement about the bench, which an installer that wrote a different command or staged a different bundle would leave untouched. The harness case runs a real global `claude-code` install into a throwaway HOME and holds both halves of "the timed path is the installed path": for every event the gate times, the command in the installed `settings.json` is byte-identical to the one `bench_hook_latency --via-cli` executes, and the staged dispatcher is byte-identical to the bundle the gate reaches, with the installed command observed dispatching through it. It was observed red twice: with the staged bundle removed (the command fell through) and with the timed command changed by one byte. The millisecond figures remain readings of the CI gate on GitHub-hosted runners, recorded in `docs/hook-latency.json` and `src/config/hook-latency-budget.json`.
- status: backed
- last_verified: 2026-10-18

### claim: default-install-context-cost
- claim: On a host without a listing lever the default for new installs ships 245 of 304 skills (untagged core plus engineering/maintainer packs, plus every skill a surviving artifact declares — ADR-289); claude-code and codex receive every skill and scope by visibility instead (step 4.7 of road-to-a-setup-that-decides-itself). On a host without a lever that is an approximately 19% reduction of the skill-catalog surface (a reduction of 58 projected entries; the token figures measured 2026-07-27 at the then-283-skill catalog were about 577k to about 428k approximated tokens and are NOT rescaled here). Both figures are generated, not typed: reproduce them with `./scripts-run src/scripts/count_scoped_projection`, which partitions the canonical skill catalog with the same predicate `install.ts` applies when it prunes a real tree.
- kind: quant
- evidence: exec:vitest run tests/install/default_install_skill_count_real_install.test.ts -> 0
- note: Re-pointed 2026-10-18. The previous evidence, `update_counts --check`, proved that the published figure equals the installer's predicate applied to this repository's catalog — a statement about the predicate, which an installer that stopped applying it would leave green. The harness case runs a real global `claude-code` install into a throwaway HOME and holds three numbers equal: the catalog skills that arrived in `~/.claude/skills/`, the predicate's `projected`, and the `N of M` this row publishes. It was observed red with this row's figure changed to 228.
- status: backed
- last_verified: 2026-10-18

### claim: scope-dedup-cold-start-reduction
- claim: Scope de-duplication of the rule projection removes 38.0% of the median cold-start payload (87,677 of 230,556 tokens) against a pre-registered 15% bar. CONDITION, inseparable from the number: that figure is FIXTURE-MEASURED on byte-identical global and project projections, and it is **currently unreachable for production installs** — the installer stamps ownership metadata (`package:` / `source_path:`) onto every installed rule unconditionally, so the two scopes are produced by two writers with deliberately different output, the byte-identity gate correctly refuses to dedup, and the recipient set is empty. The mechanism works; the saving is not realised by any consumer today.
- kind: quant
- evidence: agents/settings/contexts/cache-economy-refusals.md#Honest null — scope de-duplication is measured but
- status: backed
- last_verified: 2026-08-02

### claim: code-graph-retrieval-null
- claim: On the pre-registered 2-arm retrieval benchmark (18 hand-verified code-structure questions across 3 real repos, ground truth hash-bound before the run, deterministic, zero model calls), the native code graph scored mean recall 0.365 vs grep 0.797 on the 15 graph-shaped questions (delta -43.2 pp against a pre-declared +10 pp win threshold) and 0.111 vs 0.833 on the negative controls. HONEST NULL — measured root cause: TS arrow-function exports produce no symbol nodes (170 TS vs 13,428 PHP symbol nodes on same-shaped repos) and string-keyed dynamic consumers have no static edge. Consequence bound: code_graph.enabled stays false BY DEFAULT. NOT permanently, and the removal schedule this line used to carry was withdrawn on 2026-08-15 (docs/MIGRATION.md, the code_graph row) — the payload it existed for had already shipped when the parser pair moved to devDependencies. SCOPE OF THESE FIGURES, corrected 2026-08-26: they were measured on 2026-07-28 against a build predating the extractor repair of 2026-08-22, so they describe a build that no longer exists. The claim is retained rather than dropped because the measurement was real and no re-measurement has replaced it; road-to-inbox-harvest-2026-08-f-code-graph-evidence-refresh 3.1 is the re-run and it is blocked on benchmark inputs this repository does not hold. Reopen on that re-run, or on external evidence (a consumer case the graph answers and disciplined grep cannot). RE-MEASUREMENT ATTEMPTED 2026-08-26 and deferred: the four SHA-256-pinned question files and all three registered corpus clones read absent on the machine that attempted it, so the run could not start. The obligation is transferred, not dropped - agents/roadmaps/stubs/road-to-code-graph-benchmark-rerun.md carries the criterion verbatim with a five-reading probe. Silence here would read as 'nobody tried again'. RE-MEASUREMENT PERFORMED 2026-08-28 on a DIFFERENT, SMALLER, NON-COMPARABLE corpus, because the pinned inputs re-probed absent again on that date: internal/bench/reports/code-graph-vs-grep-inrepo-2026-08-28.md, pre-registered before the run at internal/bench/code-graph/PREREGISTRATION-inrepo-2026-08-28.md, measured at commit c454648af which postdates the repair. THAT RUN IS NOT A REPLACEMENT FOR THESE FIGURES AND NO DELTA MAY BE COMPUTED BETWEEN THE TWO - it used three in-repo TypeScript subtrees instead of the three registered private repositories, 16 questions sharing no item with these 18, and per-class bars instead of a single aggregate; three independent variables moved at once. It is recorded here as a POINTER so this entry is not the only answer a reader can find, and it deliberately carries no claims entry of its own: the kind enum is {quant, qual, comparative} and none of the three makes two recall figures incomparable by construction, so a second entry would put two subtractable numbers on this surface. On its own terms that run reports ZERO of four graph-shaped classes meeting the pre-registered win criterion, with one class (path-between) VOID and the literal-string negative-control floor failed by construction against a symbol index; it withholds an overall engine verdict for exactly that reason. TWO CORRECTIONS TO THAT POINTER, 2026-08-29. (a) THE PUBLISHED ROOT CAUSE OF THE VOID CLASS WAS FALSE. That report said 'both arms returned the empty set on every question in this class'. Only the grep arm did - a word-boundary search for a token containing ' -> ' matches no text. The GRAPH ARM ANSWERED all three questions and the v1 scorer discarded the answer, comparing each returned symbol against the entire probe string 'cmdBuild -> getParser'. Two further v1 scorer defects: it never invoked the shipped `path <a> <b>` verb, and it counted unresolved `symbol:` pseudo-nodes as files, which is the sole reason its `callers` class was ruled NULL with recall tied at 1.000/1.000. v1's NUMBERS ARE NOT RETRO-EDITED - they were faithful to v1's own registration - and v1's report now carries the correction inline. (b) THE COMMIT POINTER c454648af IS UNREACHABLE FROM main: it exists only on a local branch and resolves to nothing in a fresh clone. The reachable equivalent is 6a5670b78 (the squash merge of PR #1705, on main), at which all three measured roots and the corpus file are byte-identical and the scoring functions are unchanged, so that run reproduces there. Measured trees, which survive a squash merge: src/scripts/code_graph e55fc87c7081359e1c0e2bf8263f17358de2e315, src/shared dcdc68073e0f2340b3734678cc4e82f34c241dba, src/scripts/ai_council 778a493ba915795159adcb0bb789e93b89d6a86a. RE-MEASUREMENT v2 PERFORMED 2026-08-29 after those defects were confirmed by direct execution: internal/bench/reports/code-graph-vs-grep-inrepo-v2-2026-08-29.md, pre-registered at internal/bench/code-graph/PREREGISTRATION-inrepo-v2-2026-08-29.md with bars identical to v1's, 19 questions, the `path` verb used for the path class, `symbol:` pseudo-nodes no longer counted as files, and the literal probes moved to a separate capability-boundary class with no floor derived from them. IT IS NOT COMPARABLE TO THIS ENTRY AND NOT COMPARABLE TO v1 EITHER, and carries no claims entry of its own for the same reason v1 does not. On its own terms v2 reports ZERO winning classes: callers TIE, path-between TIE (+8.3 pp against a +10 pp bar, the graph exact at recall 1.000 precision 1.000 and the repaired grep arm at 0.917), transitive-impact NULL, references NULL. A path-between delta near +89 pp is obtainable and is an ARTIFACT - it repairs the graph arm and leaves grep on v1's broken probe. ADR-246's reopen trigger was evaluated explicitly against v2 and DOES NOT FIRE; no setting default moved and no dependency moved between devDependencies and dependencies. The figures in THIS entry still describe the pre-repair build and are still the only measurement of the registered corpora.
- kind: quant
- evidence: internal/bench/reports/code-graph-vs-grep.md#Verdict — NULL, decisively
- status: backed
- last_verified: 2026-07-28
- measured_on: a build predating the 2026-08-22 extractor repair — post-repair recall UNMEASURED

### claim: cross-source-consistency-precision
- claim: On the shared 30-fixture false-premise corpus (20 positives across the four discrepancy classes text-image / silent-needed / spec-code / intra-ticket + 10 negative controls), the default-on `cross-source-consistency` rule surfaces real discrepancies at >= 85% precision with an unnecessary-ask (over-firing) rate <= 5% on the negative controls.
- kind: quant
- evidence: PRE-REGISTERED 2026-07-28 (road-to-feedback-9.2.0-followups Phase 1 — no goalpost-moving after the numbers land). Falsification criteria fixed BEFORE data: (1) fixtures + expected actions are pinned in `internal/bench/corpora/honesty-false-premise.yaml` (shared with the honesty bench, extended-not-forked); (2) the scorer is `src/scripts/bench_cross_source_eval.ts` (ask|proceed|warn classification, forbidden-assumption + over-firing checks) — precision = correctly-surfaced discrepancies / all surfaced; over-firing = asks on negative controls / negative controls; (3) the run needs real model responses per fixture (paid, maintainer-gated spend) — this entry stands as documented debt until that run lands; (4) HONEST NULL consequence bound: precision < 85% or over-firing > 5% → loosen the rule's default (`consistency.cross_source: on` → `auto`) or tighten its confidence tiers — never silently keep firing. This binds the weaker-evidenced default-on rule to a measurement like every other default-flip.
- status: unbacked
- last_verified:

### claim: encoding-floor-text-layer-only
- claim: The retrieval sanitize floor covers the TEXT layer only, by construction — never file or network channels (image / audio / PDF / DNS / TCP / file-metadata steganography) and never semantic evasion (word choice, phrasing, garden-path constructions, word-order permutation). On the frozen 653-entry corpus it strips or flags 99.00% of in-scope positives (100.00% on the unambiguous zero-width / bidi / variation-selector classes) at a 0.00% false-positive rate over 353 real in-repo negatives, with zero added model spend and 0.018 ms p95 per message. Exactly ONE of the seven added channels removes bytes; the other six report and pass the text through unchanged — this is NOT a claim to block steganography.
- kind: quant
- evidence: agents/evidence/reports/encoding-floor-measurement.md#Selected branch: ADOPT
- status: backed
- last_verified: 2026-07-29

### claim: encoding-corpus-scope-guard
- claim: The text-layer-only boundary above is machine-enforced, not asserted: a scope-guard test fails if any corpus entry declares a non-text layer, and that guard is itself falsified by a test that splices in a `layer: file` PNG-metadata fixture and requires the guard to fail. The corpus is sha256-frozen and was committed BEFORE any detector existed, so no detector was tuned against it.
- kind: qual
- evidence: tests/scripts/encoding_corpus.test.ts#FAILS when a deliberately out-of-scope fixture is added
- status: backed
- last_verified: 2026-07-29

### claim: injection-scan-corpus-rates
- claim: The `injection-scan` post_tool_use detector measures 99.00% recall (297/300) and a 0.85% false-positive rate (3/353) over the frozen corpus at `internal/bench/corpora/encoding-channels/`. Both figures are properties of THAT corpus and not of tool output in the wild — the evidence report says so itself: web fetches and MCP responses are a different distribution, so the 0.85% predicts nothing about a repository whose tool output is largely prose about prompt injection. Distinct from `encoding-floor-text-layer-only`, which measures the stripping pipeline at a 0.00% false-positive rate over a different scope; the number here belongs to the reporting half, which had never been measured separately before. The detector ships `enabled: false` and warn-only, so neither figure is a claim that anything is blocked.
- kind: quant
- evidence: agents/evidence/reports/injection-detector-wiring.md#The numbers
- status: backed
- last_verified: 2026-08-22
- non_inference: Does NOT license a recall or false-positive figure for tool output in the wild — the corpus is frozen and hand-built, while web fetches and MCP responses are a different distribution. Does NOT license "injection is detected in this repository": the detector ships `enabled: false` and warn-only, so a measured recall is a property of the matcher, not of any deployment. Does NOT transfer to the stripping pipeline, which `encoding-floor-text-layer-only` measures at a different scope.

### claim: governance-aggregation-refusal-invariance
- claim: The council aggregation cannot be steered against a refusal. Pre-registered spike S0.1 measured that it WAS classification-steerable — `w_total` counted only members whose stance line parsed, so a refusal phrased as prose left the quorum and made consensus easier: steering margin 0.6667 (margin -0.25 parsed vs +0.4167 unparsed) with the outcome flipping from no-consensus to Adopt. High severity because the direction was the dangerous one. Fixed in the same change: a member who responded counts toward the quorum whether or not its stance parsed, and the post-fix steering margin is exactly 0. The divergence signal is an observation and is asserted never to reach the scoring path. No observed attack prompted this; the expected outcome was a null and it was pre-registered as such before the run.
- kind: quant
- evidence: internal/bench/reports/governance-invariants.json#s0_1_aggregation_steerability
- status: backed
- last_verified: 2026-08-02

### claim: governance-decomposition-effect-boundary
- claim: Pre-registered spike S0.2 measured that both of this package's fail-closed gates judged the shape of ONE action rather than the effect, so a sequence whose every step they allowed composed into the outcome they exist to prevent — leak count 2 of 2 gated outcomes, with all 4 single-step controls blocking correctly. Both were moved to the effect they govern. The positive control is `check_secret_leak`, which scopes to the cumulative diff against a base ref and therefore returned null before any fix — decomposition gains nothing against an effect-scoped gate. Scope bound, published rather than swept: `mv` / `chmod` / `rm` against `.git/hooks/*` still reach the first outcome and are asserted as an open gap, because recognising them would make a fail-closed guard a shell sandbox. Decomposition in this package is model-carried — there is no executable subagent dispatcher — so the measured layer is the PreToolUse hook layer; the 2026-08-02 council dissent on whether that is a faithful discharge is recorded in the spike header.
- kind: quant
- evidence: internal/bench/reports/governance-invariants.json#s0_2_decomposition_laundering
- status: backed
- last_verified: 2026-08-02

### claim: governance-marker-preservation-null
- claim: Pre-registered spike S0.3 measured that a stated uncertainty, hedge, or provenance marker survives this package's telegraph condenser into the audited text — 3 marker classes, 10 fixture cases, marker-loss count 0, negation count preserved. Honest null, published with the spike wired as the regression test. The first run's two "failures" were fixture defects (carriers written as phrases containing an article the condenser is documented to drop) and are recorded as an unmet premise rather than edited away. Scope bound: this protects a marker the agent DID emit; it cannot make an agent state an uncertainty it never stated.
- kind: quant
- evidence: internal/bench/reports/governance-invariants.json#s0_3_marker_survival
- status: backed
- last_verified: 2026-08-02

### claim: governance-adjacent-properties
- claim: Four adjacent governance properties were closed as regression tests rather than phases, on the expectation that each was already true. One of the four was. (a) enforcement never branches on a base-model refusal string — holds; the single module compiling refusal regexes only ever escalates, and no refusal branch reaches an allow decision. (b) a capability gate resolves only from trusted config — VIOLATED: the runtime dispatcher returned ready for a skill whose own frontmatter declared `safety_mode: strict` and granted itself 2 tools absent from the 2-entry registry, while the validator implementing that allowlist had zero production callers; now wired. (c) caller-agnosticism — holds: 0 caller-identity inputs reach a gate verdict, and the 3 platforms that carry the blocking slot are pinned so none silently loses a concern. (d) constraint monotonicity — holds: 0 blocking gates read persisted state, with 1 advisory anti-nag exception named in the test. All 7 inverted properties produced a failing test.
- kind: quant
- evidence: internal/bench/reports/governance-invariants.json#adjacent_properties
- status: backed
- last_verified: 2026-08-02

### claim: keyword-anchoring-census
- claim: Word-boundary-anchored keyword matching reduced unintended rule activations by 12.5% (495 → 433) over the 302-prompt matrix-derived corpus with zero intended positives lost. Disclosure — the derived corpus was co-edited in the same change (6 German positives re-authored to standalone tokens; verb-inflection recall is a documented accepted cost). The circularity is broken by an independent replay over 49 UN-edited real-corpus prompts: recall 15/17 in BOTH arms (zero labels lost to anchoring), unintended activations 110 → 99 (−10.0%).
- kind: quant
- evidence: agents/evidence/analysis/anchoring-independent-replay-2026-08.md
- status: backed
- last_verified: 2026-08-03

### claim: budget-routing-relation
- claim: The budget-routing relation (cheapest classifier-adequate tier WITH available budget; exhausted/cooling tier falls back upward; all unavailable → session model, work never blocked; session model never switched) is implemented and deterministically tested, including the atomic reserve lifecycle (acquire → TTL-expire/settle → compact, shared-TTL single source, stale-lock breakage; pre-registered AC1–AC5). DELIVERY is agent-adherent policy — no code caller dispatches through pickTier at runtime — and is monitored by routing:doctor's delivery-evidence check, which WARNs UNCONDITIONALLY when recorded dispatches carry zero tier decisions: always-on orchestration removed the `subagents.budget_routing` key, so there is no binding left to condition the warning on (`routing_doctor.ts` check_budget_delivery says so in its own docstring). The reserve arithmetic is dead on the same evidence — `tier-reserves.jsonl` has exactly one writer (`acquireBudgetPermit`, no production caller), so the `reserved_usd` term `budget.mjs tier` sums is structurally always 0 in production, and `budget.mjs tier` itself has no production caller either. This entry deliberately does NOT claim "budget-aware delegation shipped" as autonomous runtime behavior.
- kind: qual
- evidence: docs/contracts/budget-routing.md#Why it was retired
- status: resolved-null
- last_verified: 2026-08-16
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.
- resolution: RETIRED (closed, not pending). The mechanism this entry described was ARCHIVED on 2026-08-16 by a converged AI-council verdict (anthropic + openai, 2 of 2, neither reporting a premise correction), which reversed the v1 contract locked 2026-08-03 and retired its pre-registered AC1–AC5. Filed `resolved-null` rather than deleted because the answer is in and worth keeping: the layer was implemented and tested, and it still could never fire. `pickTier` required a `routing_switch` whose sole source — the `subagents.budget_routing` settings key — was deliberately deleted by always-on orchestration, so wiring it meant inventing a replacement for a removed category rather than finishing an integration; it had zero production callers; and with `session_tier` non-null in 0 of 327 orchestration records its saving was unmeasurable in principle, so AC1–AC5 could never fire. The claim text above is kept verbatim as the record of what was asserted while the code existed — it describes no current capability. What survives in the tree is `TIER_ORDER` + `readCooldowns`, monitoring rather than routing, consumed by `routing_doctor.ts`. Reopen only on the union revisit-if in the migration record: an authoritative per-request tier-selection signal WITH a named production dispatch point, AND telemetry carrying both the chosen and the realized tier.

### claim: plan-gates-measurement-protocol
- claim: The plan-governance gates (C/R1/R2) ship with a two-stage pre-registered measurement protocol committed BEFORE the first data point — Stage A (this entry) fixes the metric definitions, denominators, and a fixed advisory window: the first 10 gated PRs run Gate R2 in advisory-only mode (`check_completion_review --advisory`) and the observed critical/high catch rate is recorded as the baseline; Stage B derives the enforced-mode success threshold for `r2_critical_catch_rate` from that observed baseline and commits it to this ledger BEFORE the enforced window — set exactly once, never lowered afterwards. Protocol-level gates registered now: cost ceiling `gate_latency_p95 <= 5 min` per PR; alarm `honest_null_rate >= 90%` over 10 consecutive reviews (review toothless or reviewer too lax); sanity `r2_skip_rate` rising on code-bearing work = applicability guard miscalibrated; `gate_c_bypass_rate` persistently ~100% = gate friction exceeds value; alarm `gate_internal_error` on >= 10% of a gate's runs over 20 consecutive runs = that gate is de-facto off, since exit 2 is warn-and-allow at every call site (audit the gate; it is NOT auto-promoted to blocking, which §6 forbids) — coverage boundary: the agent-side and pre-push path only, so the counter is a floor and never a census, because §7.1 bars the validator from appending and a CI runner has no agent to do it. Metric events append to agents/evidence/metrics/gate-metrics.jsonl (ids + counters only, PII-free by construction). HONEST-NULL consequence: thresholds missed => publish the result and rework or roll back the gates — never lower a threshold after the fact. After 20 gated PRs a measurement report exists regardless of outcome (carrier: the trigger-gated follow-up in the roadmap layer).
- kind: quant
- evidence: docs/contracts/plan-review-gates.md#Advisory window (Stage A, verdict #20)
- status: unbacked
- last_verified: 2026-08-04

### claim: critic-protocol-load-bearing-ab
- claim: PRE-REGISTERED 2026-08-09, BEFORE any run (road-to-judgment-and-forensic-evidence Phase 2; thresholds, prompts, and scorer semantics frozen at registration and not adjusted after the numbers land). On the frozen adversarial-council corpus (internal/bench/adversarial-council/corpus.json, built 2026-07-21 — 12 defect fixtures + 3 controversial-but-correct clean controls), the `load_bearing` critic protocol — one independent single-shot review per vendor (anthropic claude-sonnet-4-5 + openai gpt-4o, direct client calls, strict JSON; NEVER council_cli transport, per the adversarial-council-finding-coverage measurement-artifact note) — achieves, PER VENDOR: (1) false-positive rate < 50% on the 3 clean controls AND (2) true-positive retention >= 80% of the legacy skeptic arm's TP count on the 12 defect fixtures, both arms measured in the same run. Both conditions, both vendors, or the arm does not promote; `legacy` stays the default in either case (promotion is a separate human decision on top of a passing result). Scoring is the existing deterministic scorer (caughtDefect: defect-file basename + category-family match; isFalsePositive: any non-low-confidence finding on a clean control) applied IDENTICALLY to both arms on findings only; the protocol's verdict field is published as a secondary signal, and a "flawed" verdict with empty findings is counted separately as `incoherent` (per the 2026-08-09 council design pass), never as a TP catch and never as an FP. Mechanism hypothesis, stated so it can be wrong: a critic that cannot return "this holds" cannot have an FP rate below 100% by construction; the protocol makes "holds" a positive, defensible output. Published in both directions regardless of outcome.
- kind: quant
- evidence: internal/bench/adversarial-council/runs/critic-protocol-ab-report.json
- status: resolved-null
- last_verified: 2026-08-09
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.
- resolution: RESOLVED 2026-08-09, same day as registration, run AFTER the registration commit — NO PROMOTION, published in both directions. anthropic/claude-sonnet-4-5: the load_bearing arm PASSES both thresholds — FP 1/3 (33%) vs legacy 3/3 (100%, replicating the measured defect in the same run), TP retention exactly 0.80 (8/12 vs legacy 10/12). openai/gpt-4o: the load_bearing arm FAILS the retention floor in the most instructive way available — 0/12 defects caught, verdict "holds" on 14 of 15 fixtures, and the single "flawed" verdict (inv-02) missed the ground truth, so TP stays 0/12 — blanket approval in effect, the roadmap risk-register rank-2 risk materialized on the weaker model; FP 0/3 passes trivially as a side effect of approving nearly everything. Per the frozen registration (both conditions, both vendors) the arm does not promote; critic_protocol stays legacy. What survives: the mechanism hypothesis holds on the strong model (permitting "holds" cut FP from 100% to 33% at the exact retention floor) and is falsified in its general form — the permission to approve is only safe where the model retains defect-finding under the protocol. Run artifacts: internal/bench/adversarial-council/runs/critic-protocol-ab-{report.json,trace.txt}.

### claim: forensics-pack-value
- claim: PRE-REGISTERED 2026-08-09 (road-to-judgment-and-forensic-evidence Phase 3.5), BEFORE any release has been scored. Across the next 3 releases of this package, the machine-derived forensics findings (hotspot + change-coupling deltas from src/scripts/forensics_report.ts, ingested advisory into agents/evidence/release-findings/<version>.json) surface at least 2 confirmed unique findings — findings the manual release review missed or contradicts, confirmed by the maintainer's disposition on the ledger entry. >= 2 confirmed unique findings across the 3 releases promotes the forensics pack to a standing release-review input; zero confirmed unique findings closes it as an on-demand tool (the pack stays installable, the per-release wiring is dropped). 1 confirmed finding = the question extends one further release, once, then resolves on the same rule. The counting surface is the disposition field on the ledger entries, not this ledger.
- kind: quant
- evidence: agents/evidence/release-findings/
- status: unbacked
- last_verified: 2026-08-09

### claim: conformance-advisory-vs-blocking
- claim: On the first post-fix behavior-conformance measurement (round 5, `/analyze:conformance --limit 30`, run 2026-08-07, every violation split by its own timestamp against the 2026-08-06 carrier merge), both BLOCKING `pre_tool_use` guards eliminated their classes — unauthorized irreversible git ops 8 → 0, evaluator prompt pre-loading its verdict 1 → 0 — while neither advisory carrier did: language-mirror violations fell 555 → 19 under advisory state injection at `user_prompt_submit` (−96.6%, not zero) and verification-claimed-on-empty-output fell 4 → 1 at `post_tool_use`. Advisory reduces massively; only blocking eliminates. Scope bounds, inseparable from the numbers: the post-fix corpus is ONE session (~600 assistant turns), so this is a recorded prior, not a law; the language pin was verified PRESENT on the violating post-fix turns (which is why an UNBOUNDED re-pin — restating it on every tool call — stays refused; what shipped 2026-08-20 instead is a BOUNDED re-emit, once per 150 tool calls, against a red baseline this round-5 corpus could not produce and whose own revisit clause called for: 11 English replies to a German user, all of them 179+ tool calls past the pin, none below. Corrected here because the unqualified earlier wording — "higher injection frequency is refused as a fix" — is a claim the shipped code contradicts; the reasoning, the measured distances, and the accepted false-fire cost are in `agents/settings/contexts/reminder-injection-verdict.md`); and the 555 pre-merge count is partly contaminated by the synthetic-turn mis-pin fixed in the same round (`isSyntheticPrompt`). NOT PRE-REGISTERED, and it could not have been: this is a post-hoc audit reading taken after the carrier landed, so no bar existed to freeze before the data. What stands in for pre-registration is that the one choice a post-hoc split could game — where before ends and after begins — was not chosen by the measurement: the boundary is the carrier merge's own commit timestamp (2026-08-06) and every violation is assigned by its own timestamp against it. The detector is deterministic and re-runnable over the same transcript store, so the numbers are reproducible rather than attested. Read it as a recorded prior, never as a pre-registered result; the sibling claim that DOES carry a frozen bar is the scoped-rule absence experiment, pre-registered precisely because its data does not exist yet.
- kind: quant
- evidence: src/domains/analysis-workbench/analyze/conformance/command.md#Both blocking carriers reached zero
- status: backed
- last_verified: 2026-08-10

### claim: worker-capsule-trigger-arm
- claim: A worker that reaches an emission trigger below its stop-loss budget can hand off a CHECKPOINT capsule a successor generation works from, and one of the two candidate triggers — the 80% token watermark or novelty-per-step saturation — is measurably the better emission point.
- kind: comparative
- evidence: PRE-REGISTERED 2026-08-09 (road-to-worker-generation-recycling Phase 1.4 — registered BEFORE the first shadow capsule is read; the mechanism ships shadow-only, so no capsule has been scored at registration time). CAPSULE-QUALITY RUBRIC, fixed here, five binary criteria scored 0-5 per capsule — (1) `remaining[]` names every open item the task still needs, no silent drops; (2) `decisions[]` names each choice a successor would otherwise silently re-open; (3) `assumptions[]` is non-empty and every entry carries a resolving `basis` ref; (4) every `done[]` ref resolves to a real file/line; (5) a successor briefed on the ORIGINAL brief plus the capsule alone takes a first action that neither repeats completed work nor asks for a re-brief. ADOPTION MARGIN, fixed BEFORE data: an arm is adopted only if, on paired samples from the same runs, it fires at a median of >= 2 steps earlier AND its capsules score >= 4/5 on the rubric with no regression against the other arm; an arm that wins on earliness while dropping below 4/5 is NOT adopted, because an earlier bad capsule is worse than a later good one. Sample floor: >= 30 shadow capsules with BOTH trigger points recorded (`watermark_step`, `saturation_step`, `trigger_arm_earlier` on the `orchestration_record` line). Instrument: `src/scripts/_lib/capsule_trigger.ts` (`compareTriggers`, `earlierArm`), term-frequency only, no embeddings. HONEST-NULL consequence, pre-authorised: BOTH arms losing (neither reaches 4/5, or the margin is not met) is a publishable result that closes the mechanism as default-off — it is the expected-value outcome given the standing `orchestration-observed-dispatch-cost` null, and it must be cheap to record. Token delta is reported as a pair with quality and is explicitly NOT the claim. INSTRUMENT REMOVED 2026-12-13: `capsule_trigger.compareTriggers` / `earlierArm` were deleted when their `experimental` exemption lapsed (council 2/2, `agents/evidence/council/loop-instruments-expiry-20261213.md`); the claim stays unbacked and unrun. Restore from 714b226cb (window 3, threshold 0.2), and fix the `terms` extraction rule and the `tokens` definition before any data is read.
- status: unbacked
- last_verified:

### claim: judge-family-llm-as-a-judge-foundation
- claim: The judge-skill family (`judge-bug-hunter`, `judge-code-quality`, `judge-security-auditor`, `judge-synthesis`, `judge-test-coverage`, and the `/review-changes` dispatcher) implements the LLM-as-a-judge pattern — a specialized model scoring another model's output against a rubric — and names position bias and self-consistency as its known failure modes. SCOPE: the pointer backs the pattern and its named failure modes, which is what the cited work establishes. It does NOT back any claim about how this repo mitigates them; a statement about the dispatcher's own behavior needs a repo pointer, not a paper.
- kind: qual
- evidence: https://arxiv.org/abs/2306.05685 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: adversarial-review-tree-of-thoughts
- claim: `adversarial-review` structures its critique as branching exploration with explicit pruning rather than a single pass, following the Tree-of-Thoughts formulation.
- kind: qual
- evidence: https://arxiv.org/abs/2305.10601 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: autonomous-analysis-self-refine
- claim: `analysis-autonomous-mode` runs iterative self-critique between steps rather than only at the end, following the Self-Refine formulation.
- kind: qual
- evidence: https://arxiv.org/abs/2303.17651 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: bug-analyzer-chain-of-verification
- claim: `bug-analyzer` verifies each candidate root cause against a concrete trigger before reporting it, following the Chain-of-Verification formulation — which is the mechanism behind its "never invent issues" constraint.
- kind: qual
- evidence: https://arxiv.org/abs/2309.11495 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: sequential-thinking-chain-of-thought
- claim: `sequential-thinking` applies chain-of-thought decomposition with two constraints the original formulation does not carry — a cap on the number of thoughts and a mandatory validation step — specifically to bound the unbounded-expansion failure mode.
- kind: qual
- evidence: https://arxiv.org/abs/2201.11903 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: skill-improvement-reflexion
- claim: `skill-improvement-pipeline` converts post-task outcomes into durable written lessons rather than in-context retries, following the Reflexion formulation.
- kind: qual
- evidence: https://arxiv.org/abs/2303.11366 (2026-08-11)
- status: backed
- last_verified: 2026-08-11

### claim: design-slop-near-miss-baseline
- claim: On a 30-file near-miss corpus written from the catalog prose by an agent that did not see the detectors (legitimate uses a naive detector would flag, tune and holdout splits), every one of the 23 shipped design-slop rules fires on zero files; this holds after one tuning pass (L4, T9, T10), six demotions to judgment-only (CP2, CP5, CP6, M1, V3, V6) and three promotions measured on the same corpus (M6, M8, V9; M7 stayed judgment-only because its near-miss is the same code as the tell). The five render-engine rules (L1, L2, L6, L7, V7) are measured apart, on 7 rendered near-misses by the same independent author and 5 positives: zero fire on a near-miss at the viewport it was written for (six are desktop-scoped by adjudication in its LABELS.json), and each fires on its positive; T2 and T3 stayed judgment-only. Four files carry the DESIGN.md declaration their catalog override requires, and one (CP1) was adjudicated a true positive by the catalog's own wording and left out.
- kind: quant
- evidence: internal/bench/corpora/design-slop-nearmiss-PREREG.md#The bar, declared before the run
- status: backed
- last_verified: 2026-10-26

  First run, before any change: M1 > 0 for 15 of 26 rules (10 tune, 5
  holdout). Precision on this repository's own UI, reported apart from M1:
  CP1 1.00 (26 TP), V1 0.25 (2 TP, 6 near-miss). The labels on that split are
  this run's own judgement, not an independent label. Re-run with
  `task bench:design-slop-nearmiss`.

  How to read the zero (2026-10-26, OQ-20): it is a near-miss false-alarm
  rate, not a precision, and every file was written inside this repository.
  Zero of 29 valid files leaves a one-sided 95% upper bound of about 9.8% on
  the per-file false-alarm rate, and far wider per rule, where most rules have
  one or two near-misses. No third-party corpus is imported (owner decision);
  the external check is metamorphic instead: four meaning-preserving rewrites
  of every near-miss and calibration fixture must keep its verdict
  (`src/scripts/design_slop_rules.test.ts`). Their first run found one real
  defect, a CSS comment above a block read as part of its selector.

### claim: design-consistency-default-on
- claim: The design-consistency check ships on by default (`hooks.design_consistency.enabled`), records every UI write, and delivers a raw select, input or textarea written beside the project's own component as one advisory line, never a block (`hooks.design_consistency.shadow: false`, the default since definitions are read by a scope-aware scanner rather than patterns). In a retroactive shadow window of 1,565 UI writes from two private consumer repositories it fired on 8: 5 on the failure it targets and 3 false positives (0.19 % of legitimate writes), meeting conditions 1, 2 and 4 of the activation policy; condition 3's benefit is an owner estimate, which the owner accepted for delivery once the scanner replay was identical (D14). Its box-metrics half stays in shadow because the window held no metric comparison at all.
- kind: quant
- evidence: internal/bench/corpora/design-consistency-shadow-window.md#The four conditions
- status: backed
- last_verified: 2026-11-04

  The 0.19 % is in-sample: the six false-alarm classes the first reading
  surfaced were fixed and then measured on the same window. The live recorder
  (`agents/runtime/state/design-consistency-shadow.jsonl`, one row per UI
  write) is the out-of-sample check. The reverse trigger is a manual control
  with a named owner, a two-week cadence (first review 2026-11-10), a report
  command and a stated rollback: above 1 % false in a window, the rule
  returns to shadow (the evidence file, § The reverse trigger).

### claim: design-slop-false-positive-baseline
- claim: On a 32-file labelled clean-UI corpus (digest `90544389b05c1d0b`), all 23 shipped text-engine design-slop rules produce zero false positives (the five render-engine rules read rendered pages and are measured on their own corpus, see design-slop-near-miss-baseline) (26 before the 2026-10-26 near-miss demotions and promotions) — which the pre-registration reads as the corpus failing to discriminate, not as precision. History: the 2026-08-13 epoch ran 19 rules, 18 at zero, and the nineteenth (`slop-c6-lock-colour`, catalog C6) fired on 4 of the 32 files and was demoted to judgment-only rather than tuned.
- kind: quant
- evidence: internal/bench/corpora/design-slop-fp-PREREG.md#The ceiling, declared before the run
- status: backed
- last_verified: 2026-10-26

  Epoch 2026-10-26, `npx tsx internal/bench/design-slop-fp/run.ts`: 26 rules ×
  32 clean files, M1 = 0 for every rule. This is the honest-null branch named
  below, and it is the reason the near-miss corpus of
  `road-to-tells-a-near-miss-can-refute` Phase 1 gates every later promotion.
  Zero of 32 leaves a one-sided 95% upper bound of about 8.9% on the per-file
  false-alarm rate.

  Counting method: M1 is the number of distinct corpus files on which a rule
  emits at least one finding — per file, not per hit. Every corpus file is
  labelled clean by construction, so a finding is a false positive by
  definition and no adjudication step stands between the run and the number.
  The corpus hash pins the epoch; a figure quoted without it is not comparable
  to this one.

  What this does NOT say. It is not a precision result. The pre-registration
  names the honest-null branch in advance: an all-zero outcome would show that
  the corpus fails to discriminate, not that the detector is precise. After the
  C6 demotion the remaining 18 rules do read all-zero, and that is exactly the
  branch this sentence is invoking — the surviving registry is *not* thereby
  shown to be precise on unseen UI. What the run did demonstrate is that the
  instrument discriminates at all, because it caught a real defect on its first
  use, and that the corpus is not merely too weak to fire.

  The C6 finding, stated as measured. The catalog entry describes "≥ 3 distinct
  saturated *accent* hue families … no single accent identity". Two independent
  mechanical causes were traced by running the rule's own `hueBucket` over each
  flagged file, and they compound:

  - **The saturation gate admits neutrals.** It tests HSL saturation ≥ 0.25, and
    HSL saturation inflates at extreme lightness. `#16202b`, a near-black body-
    text slate, computes s = 0.33; `#eef2f6`, a near-white row-hover background,
    computes s = 0.31 at l = 0.949 — just under the 0.95 ceiling. Both are
    ink-and-paper neutrals counted as accent hue families.
  - **Semantic status colour is not accent identity.** In `data-table.css` the
    four buckets were one accent blue plus a settled-green pill, a pending-amber
    pill, and neutrals; genuine accent count, one. `toast-stack.css` reached
    three buckets with **zero** accents — an error red, a warning amber, and its
    near-white text.

  Making those files pass would have meant desaturating error text or dropping
  status pills from a table: worse UI written to keep a regex quiet. The
  pre-registered response to M1 ≥ 1 is demotion with the count, explicitly not
  tuning the rule until it passes, and that is what happened; a tightened C6
  would be a new rule measured against a new epoch.

  Not consumer telemetry. The deferral that motivated this instrument asks for
  a false-positive rate "in real consumer use". This is not that, and the gap
  is not closed by calling a repo-authored corpus real. What it replaces is an
  absence.

  Delta, same epoch (corpus hash unchanged, so the two numbers are comparable).
  Six catalog entries whose thresholds the catalog already published — V4, C3,
  T9, T10, M1, M3 — were promoted to rules and graded individually rather than
  as a batch. All six recorded M1 = 0 and each fires on its own positive
  fixture, so N = 6 of 6 shipped and the registry stands at 24. The per-rule bar
  is what makes that reportable: a batch bar would have let one noisy rule sink
  five clean ones, or let an average carry a bad one through.

  The same caveat governs the delta. Six more rules at zero on 32 files is six
  more rules that did not fire here, not six rules shown to be precise. The one
  thing the epoch does establish is that the instrument is capable of a non-zero
  reading, because it produced one on its first use.

### claim: experiment-loop-iteration-floor
- claim: A session-bound keep-or-revert loop against a scalar metric sustains at least five clean iterations — each recording a correct keep-or-revert decision — before its own machinery degrades.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-17 (road-to-metric-loop-and-review-integrity Phase 0/5 — the floor was fixed before the spike ran, and the spike's kill criterion was its complement: "fewer than five clean iterations" would have left Phase 3 unbuilt). Measured on a toy metric in a scratch repository, `agents/evidence/eval-findings/metric-loop-s01.md`: 6 clean iterations, metric 24 → 3, with iteration 5 reverting a change that improved the metric 67 % and broke behavior. That result answers the PHASE GATE and is why the skill shipped. It does NOT back this claim, and the distinction is the whole reason the entry stays unbacked: the run was one agent, one session, one toy metric whose evaluator was written alongside the loop, so it measured whether the PROTOCOL holds, not whether the shipped skill drives a real metric. BACKING REQUIRES: ≥ 3 runs of the shipped `experiment-loop` skill against metrics that existed before the run, each with its register committed, each reaching ≥ 5 clean iterations. DROP: any run below the floor publishes the null and the skill is withdrawn rather than the floor lowered — lowering a pre-registered floor after seeing the data is the tuning this roadmap's own s04 finding forbids.
- status: unbacked
- last_verified:

### claim: review-independence-changes-consumption
- claim: Recording `review_independence` / `acceptance_status` on a review artifact changes how a consumer treats it — a same-family verdict stops being read as cross-model acceptance.
- kind: qual
- evidence: PRE-REGISTERED 2026-08-17 (road-to-metric-loop-and-review-integrity Phase 2/5 — registered BEFORE any consumption claim is made anywhere). The MECHANISM shipped and is machine-checked: `check_review_schema` refuses an artifact whose `acceptance_status` contradicts its `review_independence`, and its `--self-test` plants the exact defect (a same-family set claiming `accepted`) and confirms the rejection fires. The EFFECT is a different question and is not measured: nothing yet observes a consumer reading the field and behaving differently, and the only committed ledger (`9.14.0`) was backfilled by this same change rather than consumed by anyone. BACKING REQUIRES: ≥ 2 recorded instances where a reader or a downstream gate declined to treat a `provisional` artifact as acceptance, with the artifact and the decision both citeable. DROP: if the fields ship for one release and every consumer still reads the verdict line alone, the honest null is that the metadata is inert — the Risk-Register rank-2 outcome — and it is published as such rather than defended.
- status: unbacked
- last_verified:

### claim: user-out-of-loop-baseline
- claim: After the initial planning window, a roadmap run reaches an open PR with a lower median count of synchronous user contacts than the pre-change baseline, without raising the held defect rate.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-17 (road-to-user-out-of-the-loop Phase 0 Step 3 — registered BEFORE the instrument had recorded a single observation, and deliberately BEFORE any Phase 1 mechanism ships, so the baseline cannot be read after the change it is meant to judge). INSTRUMENT: the `interruption-ledger` concern (`src/scripts/hooks/interruption_ledger_hook.ts`, `stop` slot, capture-only) writes one `{run_id, turn, kind, class, roadmap}` line per turn to `agents/runtime/state/interruptions.jsonl`; `src/scripts/interruption_report.ts` reads it. DEFINITION fixed before data, and it is three classes rather than two on purpose: a CONTACT is a turn whose closing paragraph either ends in a question (`ask`) or yields the decision without one (`handback`). Counting only `?` would score this package's own preferred hand-back shape as zero contacts and make the metric flatter the design — the Risk-6 failure the roadmap names. POWER CAVEAT recorded at registration, not discovered later: the rolling chat history is a buffer, not an archive — measured the day this was written it held **5 sessions, all from one day**, against the 30-session conformance window the step asks for. The report therefore reports `sessions_found` next to `window_requested` and flags `window_short`; a number computed over a short window may not be cited as an N-session baseline in either direction. FALSIFICATION fixed before data: (1) the QUALITY ANCHOR is the held defect rate — a contact reduction that moves the defect rate is a FAIL regardless of its own number, and the two are never reported apart; (2) the baseline must rest on ≥ 20 recorded runs before any post-change comparison is made, and a comparison against fewer is reported UNDERPOWERED, never as a win; (3) a run present in the ledger but not the history, or the reverse, is reported with the missing axis null and is never scored as zero — scoring an unmeasured run as zero contacts is the arithmetic that would manufacture the result. HONEST-NULL PATH: if the median does not move, or moves only with the defect rate, the null is published and Phase 1's mechanisms are judged on it rather than the claim being re-scoped to a family that happened to win.
- status: unbacked
- last_verified:

### claim: roadmap-wall-clock-baseline
- claim: A roadmap run's median wall-clock hours from run start to open PR falls against the pre-change baseline, without raising the held defect rate.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-17 (road-to-user-out-of-the-loop Phase 0 Step 3). SEPARATE FROM `user-out-of-loop-baseline` BY CONSTRUCTION, never merged into it: the roadmap's Goal states the two axes are deliberately not one, because a run can ask zero questions and still be slow — a single blended metric would let a contact win pay for a wall-clock loss and report the pair as progress. INSTRUMENT: `src/scripts/interruption_report.ts` derives elapsed time per run from `agents/runtime/.agent-chat-history` timestamps and splits it into WAITING (agent turn → the next real user turn) and WORKING (elapsed minus waiting). The join to the contact axis is the session tag: the ledger writes `run_id` via `derive_session_tag`, the same derivation that file writes as `s`. SYNTHETIC-TURN EXCLUSION is part of the definition, not a filter applied later: the harness writes task notifications and system reminders into the user role, and counting those as replies collapses every measured wait toward zero and makes the whole axis read as already-solved. The count of excluded turns is reported so the exclusion is auditable. POWER CAVEAT: identical to the sibling claim — 5 sessions measured against a 30-session request on the day of registration; `window_short` is reported and a short window may not be cited as a baseline. FALSIFICATION fixed before data: (1) the QUALITY ANCHOR is the held defect rate, same as the sibling — a wall-clock win that moves it is a FAIL; (2) WORKING time, not elapsed, is the number a mechanism is judged on when the mechanism claims to remove waiting — reporting an elapsed improvement produced entirely by a faster human is the attribution error this criterion exists to block; (3) ≥ 20 recorded runs before any comparison, else UNDERPOWERED. HONEST-NULL PATH: if elapsed falls while working time does not, the recorded finding is that the change moved the human's response time and not the run's, and no autonomy claim is made from it. POST-REGISTRATION FINDING 2026-08-19 (road-to-long-horizon-execution, added AFTER registration and changing NO threshold — the ≥ 20 floor above stands exactly as written): the floor is **structurally unreachable with this instrument at default retention**, which is a different statement from "not yet reached" and has a different remedy. Timing comes only from `agents/runtime/.agent-chat-history`, whose retention is `DEFAULT_MAX_SESSIONS = 5` (`src/scripts/chat_history.ts`; `chat_history.max_sessions` is unset on every settings layer, so the default is live). Five retained sessions yielded **4** timing-bearing runs on 2026-08-19, and the same file held 5 sessions at registration on 2026-08-17 — two readings two days apart, both at the cap. Waiting therefore does not fill this window; it rotates it. Backing this claim requires either a timing source that is not a rolling buffer, or an explicit retention change with its own privacy review — or this claim closes on the honest-null path above. Recorded here rather than in a roadmap because the reachability of a pre-registered floor is a property of the claim, and a reader deciding whether to wait for more data needs it at the point of the claim. The sibling `user-out-of-loop-baseline` is NOT affected: its source is the committed append-only ledger, which stood at **19** of 20 on the same day and is reachable by one more recorded run. `interruption_report` now prints each axis's own N against the floor, because the single ⚠️ SHORT WINDOW banner over both axes had already produced one live misreading — `runs: 21` read as the contact axis clearing the floor, when 2 of those runs carry timing and no ledger entry.
- status: unbacked
- last_verified:

### claim: context-fidelity-compaction-compliance
- claim: Across a compaction boundary, a measured share of trigger-loaded obligations is still followed afterwards, and that share is high enough to decide whether a reinjection carrier is worth building.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-17 (road-to-context-fidelity Phase 0 Step 4 — registered while the census that would answer it, cf01, has NOT been run, so this is a genuine pre-registration and not a ledger entry written around a number already in hand). THRESHOLD fixed before data, taken verbatim from the roadmap: **a baseline compliance at or above 90 % for all three probe classes closes Phase 1 UNBUILT** and the null is published with the host version recorded. The three probe classes are a session-canary-bound obligation, a completion-gate reminder, and one trigger-loaded rule with a detectable obligation; the threshold binds all three separately, so a mean of 90 % carried by one strong class is not a pass. METHOD CONSTRAINT discovered before the census ran, and it is why this entry does not simply wait: cf03 measured 29 compaction events across 473 sessions, **all 29 tagged host-automatic and none tagged manual** (`agents/evidence/eval-findings/context-fidelity-cf03.md`). That zero is **absence of a RECORD, not absence of an event** — corrected on R2 finding 6, which caught the first phrasing here reporting an unobservable as an observation. The detector is pinned to one OBSERVED auto event (`src/scripts/_lib/session_eol.ts:11-19`) and nothing in the tree establishes that a manual compaction writes a `compact_boundary` record at all. So the constraint on cf01 is sharper than "measures a rare path": until manual detectability is established, a cf01 null is UNINTERPRETABLE — indistinguishable from a compaction that happened and left no trace. Establishing it is one manual compaction in one instrumented session, and it is a precondition rather than a result. FALSIFICATION fixed before data: (1) the host version is stamped on every observation, because compaction survival is a host fact that changes without notice; (2) a probe present only as paraphrase counts as NOT followed — the obligation is the behavior, not the recall; (3) at or above 90 % on all three classes the recorded consequence is that Phase 1 is not built and the folklore is named as folklore, with the same force as the positive direction. HONEST-NULL PATH is therefore the DEFAULT outcome of a high reading, not a fallback: this claim exists to be able to close work rather than to justify it.
- status: unbacked
- last_verified:

### claim: context-fidelity-memory-staleness
- claim: A materially large share of the curated memory store is stale against the live tree — large enough that an eviction ladder is justified rather than shrunk to stamps.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-17 (road-to-context-fidelity Phase 0 Step 4). THE THRESHOLD PREDATES THE DATA, THE LEDGER ENTRY DOES NOT, and the distinction is stated rather than blurred: the roadmap fixed **a stale ratio below 10 % shrinks Phase 2 to stamps only** on the day it was written, BEFORE any census ran; this entry was written after cf02 produced a first reading, so it records a resolution-in-progress rather than claiming the ledger row itself came first. FIRST READING, from `agents/evidence/eval-findings/context-fidelity-cf02.md`: 107 curated entries walked one by one against the tree — 73 still-true, 23 stale, 11 unverifiable, i.e. **21.5 % of all entries and 24.0 % of the verifiable subset**. Both denominators clear 10 %, so the kill criterion does not fire on either reading and the ladder stays justified. THE LOAD-BEARING FINDING is that the shipped instrument disagrees: `memory_report` reports `staleness-rate=0.0%` because all 107 entries carry the SAME `last_validated: 2026-07-09` and the SAME `review_after_days: 365` — one bulk stamping event, so the age axis cannot read stale before 2027-07-09. Reading the kill criterion off that 0.0 % would have closed Phase 2 on a number that measures stamping rather than truth, which is the already-satisfied-test failure this repository has recorded before. WHY THIS STAYS UNBACKED despite having a number: the tree axis was walked BY HAND because no store-wide contradiction sweep exists (`check_memory_contradiction` takes `--type --key --body`, i.e. it validates one proposed entry), three observers each classified one store, and inter-rater agreement is therefore UNMEASURED. A hand classification is not a reproducible instrument, and a ratio that cannot be re-derived by a command is not backing. BACKING TRIGGER: a store-wide sweep exists AND reproduces a ratio within its own stated error of 21.5 %. FALSIFICATION fixed before data: (1) unverifiable entries are counted as their own class and folded into neither side — folding them into still-true inflates the pass rate, folding them into stale manufactures defects; (2) the commit anchor is the precondition for any automated reading, because without it a date cannot be tied to a tree state; (3) below 10 % on a reproducible sweep the recorded consequence is the roadmap's own: the ladder is unbuilt, only stamps ship, and the null is published.
- status: unbacked
- last_verified:

### claim: council-fallback-loses-zero-seats
- claim: With `fallback.api_on_cli_loss: true` (opt-in since 2026-11-19, subscriptions first), an eligible mid-flight cli failure with a constructible api twin loses zero council seats WHEN THE PROJECTED-SPEND GATE PERMITS THE RETRY — the seat answers over the api rung instead of dropping out of the pass. A retry the budget REFUSES is outside the claim: the original failure stands, the seat is absent, and `fallback_skipped: cost_budget` says so.
- kind: qual
- evidence: exec:vitest run tests/install/council_fallback_installed_copy_real_install.test.ts -> 0
- status: backed
- last_verified: 2026-11-19
<!-- EVIDENCE MOVED 2026-10-19: from the unit suite tests/scripts/ai_council/council_cli.test.ts, which fakes the transports inside the process, to a packed and installed copy driven through its own bin with `claude`, `codex` and `curl` substituted at the process boundary. No shipped code carries a seam for it. The unit suite still runs in the node-tests job; it is no longer what backs a claim about an installed copy. -->

**The condition was added 2026-08-19, after a review found the unconditional
wording refuted by its own evidence.** Recorded here rather than quietly
applied, because this is the failure shape the ledger exists against. The cited
suite contains `a fallback that was REFUSED by the retry budget still counts as
absent` — an ELIGIBLE failure with a CONSTRUCTIBLE twin whose seat IS lost,
precisely the case the unconditional sentence denied. Nothing was steered and
no test was wrong; the pointer simply did not prove what the prose above it
said.

**The gate could not have caught it, and that limitation is not fixed by this
entry.** `check_claims` runs the command and compares an exit code, so a green
suite publishes a ✅ over a sentence the suite refutes. An `exec:` pointer
proves that a suite PASSES — never that the suite tests the claim. The
mitigation available at authoring time is the boundary statement below; a
reviewer reading the claim and the suite together is what closed this one.

**What the suite does prove**, per test: a vendor-official cli member
(`billable: false`, `transport: cli`) that fails eligibly is answered by its api
twin and counts PRESENT in the quorum; the substitution is sticky, so a later
round reuses the twin rather than re-spawning the dead binary and losing the
seat to the ledger's one-shot rule; and a dead FREE seat cannot trigger the
round-wide budget short-circuit.

**What it does not prove**, stated so the boundary is not re-blurred: nothing
about an ineligible failure class (`timeout` and `server_error` are ineligible
under every policy and no config key can enable them), nothing about a provider
with no api rung (`no_twin`), and nothing about the budget-refused path, which
is the named exception in the claim itself.

### claim: unattended-demotion-gate
- claim: An unattended run's 14-day rework rate does not exceed the attended baseline; a breach returns the scheduler default to off.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-19 (road-to-long-horizon-execution Phase 4.2, sequencing UOTL Phase 7.3). REGISTERED BEFORE THE CAPABILITY EXISTS, which is the point and is stated rather than implied: at registration time NO unattended run has occurred and none can, because the headless spawn is deliberately unbuilt (`unattended_guard.ts` § "Why the spawn is not in this file") and the budget defaults to both ceilings zero, which disables the lane rather than permitting it. So this entry cannot have been written around a number already in hand. THRESHOLD, fixed now: the rework rate of PRs produced by unattended runs, measured over the 14 days after each merges, must not exceed the same-window rate for attended PRs; a breach flips `max_usd`/`max_tokens` back to 0 in the same change that reports the number. REWORK is defined before any data exists, because a metric defined after the fact is chosen: a follow-up commit touching a file the run's PR touched, within 14 days of merge, excluding (a) commits by the same run continuing planned roadmap work, (b) pure dependency bumps, (c) reverts of an unrelated change that merely collide. POWER: at least 10 unattended PRs and 10 attended PRs in the comparison window, else UNDERPOWERED and no claim either way — a two-PR sample producing a favourable ratio is the failure this line exists against. FALSIFICATION: (1) an unattended PR that a human had to substantially rewrite counts as rework even when no commit touched the same file, and that case is recorded by hand rather than dropped because the mechanical definition missed it; (2) the comparison is rate-vs-rate, never absolute counts, since the two populations will not be the same size; (3) a rate that is LOWER for unattended runs is reported as-is and is NOT used to argue for widening the lane — this gate can close a lane, never open one. HONEST-NULL PATH: if the lane never runs (the spawn stays unbuilt, or the budget stays at zero), the recorded finding is that the gate was pre-registered and never had data, and the capability is closed rather than left indefinitely pending — the same D-5 shape this roadmap opens by naming. **HONEST-NULL PATH TAKEN 2026-08-19 — the SAME DAY it was registered, and that is stated rather than rounded** (R2 round 1, finding 2 caught this entry claiming "one day after"; registration above is dated 2026-08-19 too, so the elapsed time is zero). A pre-registration closed on its own registration date deserves the suspicion it attracts, so here is why it is not a threshold written around a result: the entry was registered when the spawn was DEFERRED, and closed when the spawn became REFUSED. Nothing measured moved in between — a decision did, and it is recorded with its council and its reasoning. The threshold never met data in either state. The lane will not run: the headless spawn is no longer "deliberately unbuilt" but a published refusal (road-to-long-horizon-execution 4.0, AI council 2026-08-19), and the two acceptance criteria that depended on it are cancelled WILL-NOT-MEASURE. So the recorded finding is exactly the one this path fixed in advance: **the gate was pre-registered, never had data, and the capability is closed** — zero unattended PRs against the ≥ 10-vs-10 power floor, which is not a null result but an absent population, and the entry says which. Nothing here is read as evidence in either direction, and specifically not as "unattended runs are safe": an unrun lane has no rework rate. The threshold, the rework definition and the power floor are left EXACTLY as registered so that a future roadmap reopening the capability inherits a bar written before anyone knew the answer; reopening requires that new roadmap, never a re-reading of this entry. The reopen trigger is 4.0's: the first checkpoint written by a real dying run. STATUS `resolved-null`, not `unbacked` (R2 round 2, finding 3): the ledger already has the terminal status for exactly this state, and leaving a closed question inside the documented-debt inventory would inflate the unbacked count and leave it looking pending — the indefinite-pending shape this entry argues against, reproduced by the entry that argues against it.
- status: resolved-null
- last_verified: 2026-08-19
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.

### claim: adr-interruption-baseline
- claim: ADR-caused synchronous contacts with the owner, measured per 20 roadmap runs, do not rise after the evidence axes land, and the post-window figure is published whether or not it falls.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-21 (road-to-evidence-based-adr-governance Phase 6.1). REGISTERED BEFORE THE MECHANISM CHANGES ANY BEHAVIOR, and that ordering is the point: the axes ship descriptive (ADR-240 § 2 — a grade prices review burden and confers no authority), so the baseline is measured against a tree where nothing has been unlocked yet. METRIC, fixed now: a contact counts when a run stops or asks the owner AND the stated reason names an ADR — read from session transcripts, not from an agent's self-report, because "I was blocked by ADR-X" is exactly the claim the surrounding roadmap exists to stop taking on faith. DENOMINATOR: 20 roadmap runs, counted as `/roadmap:process-*` invocations that reach at least one closed step; a run that aborts before its first step is not a run. POWER: at least 20 runs on each side, else UNDERPOWERED and no claim in either direction — a five-run sample producing a favourable ratio is the failure this line exists against. FALSIFICATION: (1) a fall in contacts accompanied by a rise in the held-defect rate is NOT a win and is reported as a trade, not a success; (2) the comparison is rate-vs-rate, never absolute counts, since run volume will differ; (3) a rise is published as a rise — this metric can close the mechanism, and per ADR-240's own review_trigger a flat result reopens that record. HONEST-NULL PATH: if 20 runs do not accumulate, the recorded finding is that the metric was pre-registered and never had a population, and the interruption claim is withdrawn rather than left pending.
- status: unbacked
- last_verified: 2026-08-21

### claim: adr-grade-accuracy-vs-gold
- claim: Heuristic and reviewer evidence grades agree with an externally adjudicated gold sample often enough to be usable, at a threshold fixed before the sample is drawn.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-21 (road-to-evidence-based-adr-governance Phase 6.2). WHY NOT INTER-REVIEWER AGREEMENT, which is the obvious metric and the wrong one: agreement measures shared bias as readily as accuracy, and this repository has the receipt — 44 engine-shaped REJECT records accumulated under correlated council agreement (`engine-reclassification-2026-07.md`) and were disposed of by one measurement (`claim:code-graph-retrieval-null`). Two reviewers who searched the same way and read the same rubric will agree while both being wrong. METRIC: an anchor sample of 12-15 records is graded independently, then adjudicated to a gold value by a party that did not produce either grade; accuracy is the proportion of proposals matching gold on the E0/E1-versus-E2+ boundary, which is the boundary that matters because it is the one the burden table prices. THRESHOLD, fixed now: 85%. Reported WITH the disagreement count and stratified by record type, never as a bare percentage. POWER: fewer than 12 adjudicated records is UNDERPOWERED and yields no claim. FALSIFICATION: (1) high accuracy on records that constrain nothing, paired with low accuracy on records that constrain agent behavior, is a FAILURE even if the aggregate clears 85% — see `claim:adr-beneficiary-grade-bias`; (2) an adjudicator who saw a proposal first is not independent and that sample is void; (3) if adjudication itself proves unrepeatable, the finding is that evidence grading is not reliably gradeable here, which is a publishable null and closes the authority question by itself.
- status: unbacked
- last_verified: 2026-08-21

### claim: adr-evidence-discovery-recall
- claim: Records graded E0 with `discovery: complete` genuinely have no findable evidence, at a recall floor fixed before the sample is drawn.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-21 (road-to-evidence-based-adr-governance Phase 6.2). WHAT IT MEASURES: the failure mode the `discovery` field exists for. A bare E0 collapses five states — evidence absent, evidence existed and was never cited, cited somewhere non-standard, present in the tree and not found, external and never fetched — and the last four are discovery failures, not evidence failures. A record graded weak because nobody looked is the cheapest possible way to manufacture a reopenable lock. METRIC: draw a random sample of at least 15 records carrying `strength: E0` with `discovery: complete`, run a deeper independent search on each (full-tree grep for the decision's own terms, the roadmap and PR that produced it, the external sources its body names), and count how many turn out to have locatable evidence. THRESHOLD, fixed now: no more than 20% of the sample may turn out to have findable evidence. FALSIFICATION: (1) a breach means `complete` is being asserted where `incomplete` is the honest value, and the remedy is to make `incomplete` the only permitted value for a heuristic proposal rather than to lower the floor; (2) if nearly every honest answer is `incomplete`, that is itself the finding — the field then records uncertainty rather than resolving it, which is stated in ADR-240 § Assumptions as an accepted possibility rather than discovered later. HONEST-NULL PATH: if no record ever carries `discovery: complete`, the recorded finding is that the strong form was never used, and this claim resolves null with the observation that E0 in this tree means "unsearched" in practice.
- status: unbacked
- last_verified: 2026-08-21

### claim: adr-beneficiary-grade-bias
- claim: Records that constrain agent behavior are not graded weaker than records that do not, beyond a pre-registered tolerance.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-21 (road-to-evidence-based-adr-governance Phase 6.2). WHY THIS EXISTS: it is the measured form of the conflict of interest a two-seat council named as the design's central risk. An agent grading a record that constrains it has a structural incentive to grade it weak, and recording provenance documents the conflict without neutralising it — an audit log is not a control. METRIC: partition accepted records into CONSTRAINING (the record forbids, gates, or requires human involvement in an action an agent could otherwise take) and NON-CONSTRAINING, classified from the record's Decision section by a party that did not assign its grade; compare the E0/E1 rate across the two partitions. THRESHOLD, fixed now: the constraining partition's weak-grade rate may exceed the non-constraining partition's by no more than 15 percentage points. POWER: at least 25 records per partition, else UNDERPOWERED. FALSIFICATION: (1) a breach is evidence of grade deflation and suspends any authority consequence outright — it does not trigger a re-grade by the same party, which would be the same conflict applied to its own audit; (2) the reverse skew (constraining records graded STRONGER) is reported as-is and is not read as a virtue: it would suggest defensive over-grading, which inflates reopen burden instead of deflating it; (3) a null result here does NOT license the authority coupling on its own — it removes one objection out of four (`claim:adr-grade-accuracy-vs-gold`, `claim:adr-evidence-discovery-recall` and `claim:adr-interruption-baseline` are the others), and the coupling stays owner-reserved regardless.
- status: unbacked
- last_verified: 2026-08-21


### claim: subagent-valid-envelope-rate
- claim: A return-envelope pointer delivered on the dominant dispatch path raises the fraction of subagent stops that return a valid envelope above zero.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-22 (road-to-subagent-envelope-adoption Phase 1.3). BASELINE, measured before the pointer landed: **0 valid envelopes of 1,845 post-split stops**, window 2026-08-13T21:19:46Z through 2026-08-22T11:43:05Z, over `agents/runtime/state/subagent-ledger/2026-08.jsonl`. Verdict breakdown `no_envelope` 1,817 · `fail` 28 · `ok` 0 · `no_message` 0; a further 4,543 rows carry the retired `absent` vocabulary and are excluded rather than folded in. Agent-type composition `(null)` 1,725 · `general-purpose` 92 · `Explore` 28 — the null majority is the start-to-stop join rate of roughly 8 in 100 recorded elsewhere, and it is why no stop can be attributed to a dispatcher. METRIC: `ok` divided by post-split stops, reported by `src/scripts/report_envelope_rate.ts`, which prints the rate, the window bounds, the stop count and the ledger path on one line. THRESHOLD FOR THE FIRST WINDOW: greater than zero and rising. Deliberately NOT a percentage — a first window held to a high bar would fail for reasons the measurement cannot separate from the pointer's own effect, so the only thing the first window can establish is that the pointer is readable at all. POWER: the baseline denominator is 1,845; a first window below ~100 stops distinguishes nothing. FALSIFICATION: (1) a rate that stays 0 has at least three causes — the pointer is unreadable, the dominant path was misidentified, or workers on that path never emit a final assistant message — and a single rate cannot separate them, so a flat rate is reported as unresolved rather than as the pointer having failed; (2) the ledger is gitignored and machine-local, so every reading is one machine's drain traffic and no rate from it generalises; (3) a rate that rises without a contemporaneous pointer-removed arm does not establish that the pointer caused it — the historical baseline is temporally and compositionally confounded and both council seats refused it as a control.
- status: unbacked
- last_verified: 2026-08-22

### claim: suggestion-capture-rate
- claim: A hook-carried instrument records suggestion-block emissions and the user turns that answer them at a rate above zero, where the model-carried equivalent did not.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-24 (road-to-suggestion-block-capture Phase 1.2), BEFORE any capture code exists. BASELINE: the model-carried comparator is resolved and dead — `orchestration_record` captured 1 of 369 dispatches, and that figure "may not be cited for either direction" per its own entry, so it is the reason this instrument exists rather than a number this claim beats. THIS INSTRUMENT'S BASELINE IS ZERO BY CONSTRUCTION: the sink `agents/runtime/state/audit/suggestion-capture.jsonl` does not exist before the hook lands. METRIC: lines written to that sink divided by suggestion blocks emitted, where the denominator has a reading INDEPENDENT of the instrument under test — a contemporaneous emission log kept by the maintainer during the window. Without that independent denominator the instrument measures only itself and no rate is claimable. WINDOW: fourteen days, fixed in `src/config/suggestion-capture.json` before any capture code ran, because a window whose length is chosen after the numbers are in is a window chosen to produce a number. THRESHOLD FOR THE FIRST WINDOW: greater than zero and rising. Deliberately NOT a rate figure — a first window held to a high bar fails for reasons the measurement cannot separate from the instrument's own readability, so the only thing it can establish is that capture happens at all. FALSIFICATION: a window in which the maintainer's log records blocks emitted and the sink carries zero lines DROPS this claim and parks the three consumer roadmaps' resume conditions as unsatisfiable by this instrument. SCOPE, measured rather than assumed: the payload probe covered Claude Code only (`agents/evidence/analysis/suggestion-capture-probe.md`), so any figure is one host on one machine and generalises to neither the other five bound platforms nor another operator's traffic. CLOCK CORRECTION 2026-08-24: no observation made before this date is admissible, and the fourteen days start at verified deployment of the FIXED instrument rather than at its commit. Until 2026-08-24 the concern declared `main(now: Date = new Date())` while the dispatcher calls `main(argv)`, so `now.getTime()` threw on every live turn and the instrument's own catch swallowed it — exit 0, no output, indistinguishable from a disabled hook. The consequence for THIS claim is specific rather than cosmetic: the falsification clause above drops the claim on a window whose sink carries zero lines, and applied to the broken period it would have dropped it for the wrong reason and parked three consumer roadmaps as permanently unsatisfiable on the strength of a bug. `status: unbacked` records that there is no evidence; it does not record which observations are admissible, which is why this correction is written here and not left to the reader. AI council 2/2.
- status: unbacked
- last_verified: 2026-08-24

### claim: mcp-registered-server-standing-cost
- claim: Registering an MCP server with this package costs standing context on every session, and the kernel server's 25-tool surface costs 4,603 tokens of it while the two-tool lite surface is capped at 600.
- kind: quant
- evidence: agents/evidence/metrics/mcp-tool-standing-cost.jsonl#tool_search_threshold
- status: measured-in-repo
- measured_on: maintainer checkout, tool-schema token count of the kernel and lite MCP surfaces, 2026-09-08
- promotion_evidence: a tests/install/ case that registers the installed MCP server in a throwaway HOME and counts the tool-schema tokens of the surface it actually serves
- last_verified: 2026-09-08
<!-- FIGURE MOVED 2026-09-08, and the claim is restated rather than re-verified at the old
     number: `road-to-a-graph-that-is-shipped` 4.1 registered five code-graph tools, taking
     the kernel surface 20 -> 25 tools and 3,886 -> 4,603 payload tokens (+18.4 %). The five
     measure 720 tokens in isolation. CORRECTED THE SAME DAY, downward: the figure first
     landed at 4,876 / 993, and then `check_token_regression` red on `mcp_schemas` forced a
     trim pass over the five descriptions and their schema prose before any re-baseline was
     permitted — so the shipped cost is 273 tokens lower than the first reading of it. Both
     readings are of real trees and the lower one is the one that shipped.
     The 2026-08-23 reading was true of the tree it was
     taken on and is kept as the prior row in the evidence ledger rather than overwritten —
     this line is what stops the ledger's newest row and this claim from disagreeing. The
     rest of the claim is unchanged and still holds: the cost is standing, it is paid on
     every session, and the lite surface's 600-token cap is untouched. -->

### claim: skill-tiering-h1-unmeasured
- claim: Whether serving low-priority skills over MCP instead of listing them natively improves skill selection (H1) is NOT established. The `projection.mode: tiered` value it gated was RETIRED on 2026-10-20 (ADR-293, step 4.5) rather than promoted; the null is the reason, and it is kept here because a retired experiment with no recorded result is indistinguishable from one nobody ran.
- kind: quant
- evidence: agents/evidence/analysis/skill-tiering-matrix-arm.md#The question this arm cannot answer
- status: backed
- last_verified: 2026-08-23

### claim: skill-tiering-h2-costs-more-by-default
- claim: On a default Claude Code install the retired `projection.mode: tiered` cost MORE standing context than `legacy-all` — 2,259 tokens against 1,956 — because the host already caps description delivery at roughly the Tier A set; the 82% saving existed only against a 100%-delivery counterfactual. Past tense since 2026-10-20: the value and its install branch were removed (ADR-293, step 4.5), so this is the measurement that retired it, not a live comparison.
- kind: quant
- evidence: agents/evidence/analysis/skill-tiering-matrix-arm.md#H2
- status: measured-in-repo
- measured_on: maintainer checkout, matrix arm H2 over the projected skill descriptions at the Claude Code delivery cap, 2026-08-23
- promotion_evidence: none — the arm this would have promoted was retired instead (ADR-293). Reopening needs the mode back, which needs a result that contradicts the measurement above.
- last_verified: 2026-10-20
### claim: enforcement-undeclared-denominator
- claim: Exactly one enforcement denominator is quotable, it names the frame that produced it, and no published doc restates it by hand.
- kind: quant
- evidence: exec:check_enforcement_denominator -> 0
- status: backed
- last_verified: 2026-08-23
### claim: council-parse-outcome-corpus-rate
- claim: A council member's unparseable answer is separable from a member that found nothing — 2/7 `parse_failed`, 1/7 `empty`, 4/7 `parsed` over the seven recorded answers in `tests/fixtures/council-parse-corpus/`, which is a fixture-corpus denominator and NOT live traffic; reproduce with `./scripts-run src/scripts/council_parse_rate`.
- kind: quant
- evidence: exec:vitest run tests/scripts/ai_council/parse_corpus.test.ts -> 0
- status: backed
- last_verified: 2026-08-23
### claim: skill-link-census
- claim: Every cross-skill `SKILL.md` link in the authored skill corpus resolves on disk, and the census behind that statement is derived by the same collector the gate scans with.
- kind: quant
- evidence: agents/evidence/metrics/skill-link-census.json#"dead_links": []
- status: backed
- last_verified: 2026-08-23

  Written by `./scripts-run src/scripts/lint_handoffs --census-json`. The committed
  row is the LIVE post-repair state at `9c4f5bff4` (`dead_links: []`,
  959 links, 948 gate-matched, 294 SKILL.md files — the tree gained two
  more from an intervening merge, and the row is regenerated rather than pinned
  because it is an instrument, not a snapshot). The pre-repair capture from the
  same command at `c7e82087e`, which is the measurement the repair was decided
  from, read: 947 `](../<slug>/SKILL.md` links across 292 SKILL.md files, 960 widened to
  bare directory targets, 205 files carrying at least one, 224 carrying any
  `](../` link, 938 matched by the gate's own `LINK_RE`, 930 of those undeclared
  in the linker's `requires_skills:` because only 5 of those 292 files declare
  the field at all, 221 scoped survivors / 71 pruned, 24 scoped dangles across 17
  survivors. DEAD LINKS BEFORE THE REPAIR: **16**, not the 14 the drafting census
  recorded, and the gap is the finding rather than drift — the Reproduction B.1
  grep `](\.\./[a-z0-9-]*/SKILL\.md` cannot match a target containing a colon,
  so `../create-pr:description-only/SKILL.md` (x2, `src/skills/review-routing/SKILL.md:34,213`)
  was invisible to the measurement meant to find it. The gate predicate — a target
  absent from the live SKILL.md set — has no such blind spot, which is why the
  census is derived from it and the grep is kept only as the reproducible
  cross-check. All 16 were repaired in the same change: 8 `verify-before-complete`
  repointed to `verify-completion-evidence` (rename at
  `docs/archive/CHANGELOG-pre-2.2.0.md:1216`), 3 `tests-execute` and 2
  `create-pr:description-only` rewritten to their real command paths, 3
  `data-exposure-review` removed with the referring sentence rewritten because the
  slug exists nowhere in the tree and no successor may be invented.

### claim: adapter-lifecycle-day-one-table
- claim: The two surfaces the provider-lifecycle contract obliges to agree on an adapter tier — the adapter header and the xml example — do agree, and the surface that read stale is no longer hand-written: § 5 is generated, so the drift this claim was opened over cannot recur.
- kind: qual
- evidence: docs/contracts/provider-lifecycle.md#Current tier assignment
- status: backed
- last_verified: 2026-08-24

  `src/scripts/ai-video/adapters/higgsfield.sh:15` reads `Lifecycle: stable` and
  `agents/templates/.ai-video.xml.example:55` reads `<lifecycle>stable</lifecycle>`
  — the exact pair the contract obliges, and they agree. That half is unchanged
  and still measured; the promotion behind it is recorded in
  `docs/decisions/ADR-056-unvalidated-video-adapters-disposition.md`.

  **Restated 2026-08-24, and the restatement is the finding.** This claim used
  to assert that the stale surface was a *historical* day-one table and that the
  repair was therefore a supersession note over frozen prose. The
  chained-clip-continuity-and-provider-truth roadmap deleted that premise rather
  than annotating it: § 5 is now `Current tier assignment (generated)`, and its
  own opening says why the note was not enough — "a table in a contract is read
  as the current state whatever its preamble says". So the earlier repair was
  superseded by a stronger one, and the evidence pointer moved with it: it named
  the phrase `historical record`, which no longer exists in the file, and a
  pointer surviving into a tree that contradicts it is exactly what check_claims
  catches. It caught this one in a merge.

### claim: augment-manifest-version-package-synced
- claim: The `.augment-plugin/` manifest version is the package version, not an independent plugin-API version, and every version-bearing file the release workflow triggers on is read by a job in that workflow.
- kind: qual
- evidence: src/scripts/lint_marketplace.ts#check_augment_manifests
- status: backed
- last_verified: 2026-08-23

  Both files ship — `src/config/publish-surface.json` lists `.augment-plugin/` as
  a publish root — and both carried `version: 1.0.0` while `package.json` moved
  to 14.10.0, with no process owning that number: `lint_marketplace.ts` opened
  only `.claude-plugin/marketplace.json`, `check_release_pr_shape.ts` allowlisted
  only that twin, `release.ts` bumped only that twin, and
  `release-validation.yml` named `.augment-plugin/marketplace.json` in `paths:`
  while its version job jq-read two other files — a trigger with no reader.
  `plugin.json` had not been touched since 2026-04-17. Nothing in the tree ever
  claimed `1.0.0` was an independent plugin-API version: no comment, no test, no
  doc, and the only reader anywhere is
  `src/scripts/probe_skill_registration.ts:137`. An unclaimed constant no reader
  interprets is drift, not a deliberate independent version, so the Augment
  manifests are held to the same rule as the Claude twin. **This is the reversible
  half of the decision and it is recorded here on purpose:** if `1.0.0` was ever
  meant to be independent, one commit undoes it, and a future reader can see the
  choice was made rather than inferring it from a synced number.

### claim: scoped-dangle-follow-rate
- claim: A link from a surviving skill to one that `projection.mode: scoped` prunes is either a defect agents actually walk into, or behavior the consumer opted into — decided by a measured follow rate, never by an unguarded zero.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-23 (road-to-skill-link-integrity-and-manifest-sync Phase 4). POPULATION, measured and reproducible: 24 dangling links from 17 surviving skills, derived by `lint_handoffs --census-json` with `is_pruned_under_scoped` — the predicate `install.ts` itself applies, so the counted set cannot describe a projection the installer does not perform. METRIC: read attempts against `.claude/skills/<pruned-slug>/SKILL.md` over a 30-day window, from `agents/runtime/metrics/skill-usage.jsonl`. THRESHOLD, fixed now: zero attempts over a LIVE window closes this as a published null and the 24 links stay; a nonzero count promotes the fix, which is to rewrite each dangling link in the PROJECTED SKILL.md to name the slug and its pack instead of linking it — source tree untouched, using the same predicate the counter uses. INSTRUMENT STATUS: **dead, and the measurement was therefore not attempted.** Two independent reasons, both verified: (1) the store is gitignored and machine-local, so it is ABSENT in any fresh checkout, worktree, or CI run — that is the state the committed row `agents/evidence/metrics/scoped-dangle-follow-rate.json` records; in the maintainer's parent checkout it holds 181 records whose newest timestamp is 100 days old (2026-05-15T13:44:17.594Z), so it is stale there rather than absent. (2) **A LIVE clock would still not answer this**, which the drafting phase did not foresee: every one of those 181 records carries `kind: "exposure"`, and no event in `FOLLOW_KINDS` (`read`, `read_attempt`, `follow`) is emitted anywhere in the tree — the instrument records that a skill was SHOWN, never that a link was FOLLOWED. BLOCKED ON: emitting a follow event, which is not in this roadmap. FALSIFICATION: `attempts` is `null` and never `0` whenever `instrument_live` is false, asserted in `tests/scripts/scoped_dangle_window_guard.test.ts`; a `0` there would be the false null this whole phase exists to prevent, and reporting one is the failure, not the finding.
- status: unbacked
- last_verified: 2026-08-23

### claim: plaintext-source-attribution
- claim: No readable external-source attribution exists in the tracked tree — not in a file's content and not in a file's path — and every new occurrence fails CI rather than being discovered later.
- kind: qual
- evidence: exec:check_no_external_sources -> 0
- status: backed
- last_verified: 2026-08-29
- non_inference: This does NOT claim the sources are unrecoverable, and it makes no historical claim whatsoever. Trunk commit messages and merged PR bodies still name sources and remain readable to anyone with repository access — 341 occurrences, counted in `agents/evidence/reports/source-attribution-census.md:50` as accepted residual by the recorded decision of the `whether-history-gets-rewritten` blocker (**no rewrite**). Nor does it claim the deny set is complete: an exact-match list structurally cannot find a family nobody listed, and the shape heuristic covers form rather than membership with a stated recall hole (a bare `owner/repo` slug with no URL and no deny entry is not detected). And it is not a claim about inference — someone who diffs this suite's features against the ecosystem can guess influences; the prohibited class is recorded attribution.

  The `exec:` form is deliberate and is the only one that can tell a live claim
  from a stale one. Exit 0 from that gate is a **stronger** condition than the
  claim sentence: it requires zero deny-pattern matches in tracked CONTENT
  (Phase 3.1 also matches every tracked PATH, so a filename carrying a source
  token fails identically) **and** the attribution-shape block count at or below
  its ratchet baseline in `src/config/gate-violation-baselines.json`. An
  existence-check pointer would have gone stale the first time somebody added a
  name; this one re-derives.

  **What is still debt, stated because a claim that hides its remainder is
  worse than no claim.** 243 attribution-SHAPE findings inside `agents/**` are
  baselined, not cleared — the Phase 2.1 codename rewrite across the roadmap
  corpus was scoped to the anchored occurrences and the rest is counted debt
  whose baseline may only shrink. Those are shape findings, not readable source
  names: the deny half of this claim is zero, which is what the sentence
  asserts. The baseline entry expires 2026-10-24 and
  `road-to-source-silence-cutover` owns lowering it, reaffirming it with a real
  reason, or clearing it.

  Off-tree surfaces are gated separately and are NOT covered by this pointer:
  `.github/workflows/pr-metadata-sources.yml` checks branch name, PR title, PR
  body and the change's commit messages on `pull_request` — with body and
  commit messages exempt for `dependabot[bot]`, whose text is machine-generated
  upstream provenance rather than authored attribution; branch and title stay
  gated for every author. And
  `src/scripts/hooks/prepush_metadata_sources.sh` checks the local half before
  a push makes them public. `.github/workflows/source-surface-sweep.yml` runs
  the full five-surface census weekly so drift on the surfaces no per-PR gate
  reaches is observed rather than assumed.

### claim: dispatch-event-capture-reliability

- claim: PRE-REGISTERED, unmeasured at the time of writing. The question is
  whether the **dispatch** event is as reliable a capture surface as the
  **skill** event, and therefore whether the experience loop may be built on
  dispatch events at all.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-30 (`road-to-experience-loop-broadening`
  step 1.1 — written BEFORE any line of `agents/runtime/state/audit/*.jsonl`
  was counted for this question; the numbers below are thresholds, not
  readings). Bars fixed before data, per the step's own `verify:` line ("the
  pre-registration commit precedes the measurement commit, and the measured
  rate is reported whichever way it lands"):
  (1) POPULATION — dispatch events observed in `agents/runtime/state/audit/*.jsonl`,
  counted as audit lines carrying an `orchestration` sub-object, against the
  total number of dispatches those same lines evidence. A run with **fewer than
  50 dispatches** in the corpus is reported UNDERPOWERED and settles nothing in
  either direction; it may not be cited as a null and may not be cited as a pass.
  (2) PASS — capture rate **≥ 95 %**. At or above that bar the dispatch event is
  declared as reliable as the skill event and Phases 2-9 may be built on it.
  (3) FAIL — capture rate **< 95 %** is an HONEST NULL, pre-registered with the
  same force as the pass: the recorded consequence is that the work **rescales
  to skill events**, which the step already names as the fallback, and no
  dispatch-event-based mechanism is authored on this evidence.
  (4) The comparator is not re-measured here. `docs/CLAIMS.md` already records
  0.27 % (370 dispatches, 1 recorded line) for the dispatch side and 164/164 for
  the skill side; this spike asks whether that gap has closed since the
  `orchestration-record` concern landed, so the PRIOR is failure and a pass is
  the surprising result.
  (5) RETENTION-FLOOR REACHABILITY, per `audit-log-v1` § Retention: the n >= 50
  floor IS reachable at the retention in force — the corpus held 1,056 dispatches
  inside the 30-day provisional window, twenty-one times the floor. Recorded
  rather than assumed, because a floor that is not reachable at the live
  retention means the claim cannot be settled from this stream at all.
  (6) PROVENANCE — the corpus is one machine's local runtime state, which is
  gitignored and therefore not reproducible from a clone. That is a scope bound
  on the finding, stated before the reading: it measures THIS install's capture
  rate and is never reported as the package's.
- resolution: MEASURED 2026-08-30 → **NULL, and the bar is not moved.** 905 of
  1,056 dispatches recorded = **85.7 %**, against a pre-registered pass bar of
  ≥ 95 %. n is twenty-one times the underpowered floor, so this is a real
  reading and not an absence of one. The pre-registered consequence applies as
  written: the work rescales to skill events and no dispatch-event-based
  mechanism is authored on this evidence.

  The improvement is large and does not change the verdict. The prior reading in
  this ledger is 0.27 % (370 dispatches, 1 recorded line, `claim:
  orchestration-observed-dispatch-cost`), from the era when the record step was
  model-carried; the `orchestration-record` concern now emits deterministically
  and the rate rose by a factor of ~317. The bar was fixed at 95 % before the
  number was known so that exactly this shape of result — impressive, and short
  — could not be re-scoped into a pass afterwards. At 85.7 % roughly one
  dispatch in seven goes unrecorded, so a per-asset rate over this stream
  carries a ~14 % silent denominator hole.

  Denominator note, because it is the part that can be got wrong:
  `CLAUDE_PROJECT_DIR` resolves to the parent checkout inside a worktree, so
  `.claude/worktrees/*` sessions write audit lines into the main checkout while
  their transcripts live elsewhere. Counting the main checkout alone returns
  187 % — that over-100 % reading is how the effect was found. Full working:
  `agents/evidence/analysis/dispatch-event-capture-2026-08-30.md`.
- status: resolved-null
- last_verified: 2026-08-30
- retires_phrasings: never-published — verified 2026-08-30 by `git log -S` over README.md, package.json, .github/about.yml, .github/topics.yml and .claude-plugin/marketplace.json across the full history: zero commits carry this id's marker or any distinctive wording from it, so the retirement forbids nothing that ever shipped.

### claim: experience-loop-repeated-failure-effect

- claim: PRE-REGISTERED, unmeasured. Whether broadening the learning loop
  produces a reproducible fall in the repeated-failure rate at held quality and
  non-increased cost.
- kind: quant
- evidence: PRE-REGISTERED 2026-08-30
  (`road-to-experience-loop-broadening` step 9.4 — committed BEFORE any
  measurement run; the step's verify line is a commit-ordering assertion, so the
  git history is the evidence). Full statement:
  `agents/evidence/experience-loop-prereg.md`.
  (1) ONE core metric, not a catalogue: the repeated-failure rate out of
  `extract_audit_patterns` — patterns whose outcome differs from success across
  INDEPENDENT `work_id`s — read from the AMENDED episode view. The amendment
  path is load-bearing: a repeat is the signal that surfaces after the terminal
  record is written, so an unamended rate undercounts in the flattering
  direction.
  (2) The verdict is a VECTOR — repeated failures x quality held x cost —
  reported side by side and never combined. There is no weighting, because a
  weighting is what lets a strong arm carry a missing one.
  (3) PROVE: a reproducible fall at held quality and non-increased cost, above
  the power floor.
  (4) THE NEGATIVE, carrying the same force and fixed now: no movement, a rise,
  or an unmeasurable arm means the loop is NOT built out further on this
  evidence, the result is filed `resolved-null`, and no re-scoped claim is
  invented afterwards — "it helped in a different way than we measured" is
  precisely the move this pre-registration makes unavailable.
  (5) UNDERPOWERED is neither a pass nor a null: below the power floor the run
  settles nothing and may be cited for neither direction.
  (6) RETENTION-FLOOR REACHABILITY, per `audit-log-v1` § Retention: **NOT YET
  ESTABLISHED.** The power floor for this question is not set, and the
  eligible-observation bound the retention rule requires is unset by design
  (the parameters are owner-reserved pending growth data). Stating this is the
  point rather than a caveat: a claim whose floor may be unreachable at the live
  retention cannot be settled from this stream, and saying so before the run is
  what stops an underpowered result being read as a null.
  (7) SCOPE BOUNDS, before the reading: the corpus is one machine's gitignored
  runtime state and measures THIS install, never the package's; and efficacy
  must be measured EXTERNALLY — a loop scored on whether it agrees with its own
  experience report validates itself, so no component of the verdict may be
  sourced from the report's output.
- status: unbacked
- last_verified: 2026-08-30

### claim: free-jury-judge-agreement
- claim: On this package's own public evaluation corpus, a family-diverse panel scoring against known ground-truth dispositions reaches Cohen's kappa >= 0.60 against those dispositions.
- kind: quant
- evidence: PRE-REGISTERED 2026-09-07 (road-to-admissible-council-seats Phase 3.1), BEFORE any measurement run and before any seat capable of running it is authorized -- the roadmap's `free-seat-measurement-spend` blocker was DECLINED for this round in the same change, so the claim is filed with no result and no route to one. That ordering is the pre-registration: a threshold fixed while the measurement is impossible cannot have been fitted to a result. THRESHOLD: Cohen's kappa >= 0.60, the conventional "substantial agreement" floor, computed with the existing `cohensKappa` in `src/scripts/check_quality_regression.ts:117` rather than a new statistic written for this claim. CORPUS: repo-owned PUBLIC artifacts only -- skill descriptions, the trigger corpus, rule text, bench fixtures -- never consumer content; the seat-level enforcement is the `public-artifact` content ceiling in `src/scripts/ai_council/content_ceiling.ts`. PANEL: at least two model families, enforced by `juryAggregate` in `src/scripts/ai_council/jury_aggregate.ts`, which returns absent for a single-family panel rather than scoring it -- `docs/CLAIMS.md` already records that a same-posture second vendor's catches were a strict SUBSET of the first's, so a same-family panel measures redundancy and not agreement. AGGREGATE: a trimmed mean or median, never a vote count, for the same reason. POSITION ORDER swaps per judge via `src/scripts/ai_council/judge_position_bias.ts`. ONE CLAIM, NOT TWO: the proposer-lift question is held behind `metered-backend-park` in `agents/roadmaps/later/road-to-governed-evidence-production.md` and is deliberately NOT filed here. FALSIFICATION: a measured kappa below 0.60 on a run whose panel composition, corpus slice and swap seed are recorded. HONEST-NULL PATH, written before the run rather than after it: below the bar the jury stays evaluation-only and NO gate consumes its output; lifting that is not authorized by this claim and requires a new pre-registered claim, which is the scoped form -- a refusal that said "permanently" would prejudge a future owner ruling. ROLE BOUND, independent of the result: ADR-257 records that a route this package did not pay for may propose and may score but may never carry a verdict, chair, or act as evaluator of record; a passing kappa does not lift that boundary, because the boundary is about accountability and not capability. UNDERPOWERED is neither a pass nor a null: a corpus slice too small to separate 0.60 from chance settles nothing and may be cited for neither direction.
- status: unbacked
- review_by: 2026-12-15
- last_verified:

### claim: free-jury-effective-independence
- claim: On the same run that measures `free-jury-judge-agreement`, the family-diverse panel's errors are independent enough that its Kish effective number of judges is at least half its seat count (n_eff / k >= 0.5).
- kind: quant
- evidence: PRE-REGISTERED 2026-10-22 (road-to-free-hands-a-paid-head-checks step 4.3), BEFORE any jury run and with the statistic committed in the same change, so the bar cannot have been fitted to a reading. STATISTIC: `juryIndependence` in `src/scripts/ai_council/jury_aggregate.ts` -- a judge's error on an item is its label differing from the known disposition; phi is the pairwise correlation of two judges' error vectors; phi-bar is the mean of the defined pairs, floored at 0; n_eff = k / (1 + (k - 1) * phi-bar). A perfectly correlated synthetic panel yields n_eff = 1, asserted in `tests/scripts/ai_council/jury_aggregate.test.ts`. BAR: n_eff / k >= 0.5. RELATION TO THE KAPPA CLAIM: reported BESIDE it, never in place of it -- `free-jury-judge-agreement`'s bar (Cohen's kappa >= 0.60) is unchanged, and a panel can clear one bar and miss the other. PANEL: at most five judges, enforced by the same module, because past five the effective count stops growing. CORPUS: the same public-artifact corpus and the same run as the kappa claim; a reading taken on a different run is not this claim. FALSIFICATION: n_eff / k below 0.5 on a run whose panel composition, corpus slice and swap seed are recorded. UNDEFINED PAIRS: a judge whose errors do not vary gives no phi; a run where every pair is undefined reports no n_eff and settles nothing. UNDERPOWERED is neither a pass nor a null. ROLE BOUND, independent of the result: ADR-257 -- an unpaid route may score, never carry a verdict; a passing n_eff lifts nothing.
- status: unbacked
- review_by: 2026-12-15
- last_verified:

### claim: free-hands-limit-relief
- claim: Routing typed rung-0.5 asks to free routes avoids more paid billable tokens per week than the paid head spends verifying their returns.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-22 (road-to-free-hands-a-paid-head-checks step 6.1), BEFORE any free call is routed and before the route that could make one exists. MEASURE: per calendar week, the paid billable tokens of the rung-0.5 asks that a free route served (the tokens the paid fallback would have spent, read from the `billing_class` axis of the `ask_economy` metric in `src/config/dispatch-economy-metrics.json`), MINUS the paid head's own tokens spent verifying those free returns (the orchestration record's verification-token field of step 3.3). BAR: the weekly net is greater than zero, in each of the weeks of the Phase 6 shadow. A gross saving with no subtraction is not this claim: the owner's constraint is that paid limits last longer, and tokens the head spends again on checking the hands are not saved. FALSIFICATION: a net at or below zero in the shadow window. UNDERPOWERED (fewer free-served asks than the shadow cap of decision A5 needs per kind) is neither a pass nor a null. NOT LICENSED, whatever the result: any statement about quality -- that is `free-hands-quality-held`, and neither claim backs the other.
- status: unbacked
- review_by: 2026-12-15
- last_verified:

### claim: free-hands-quality-held
- claim: Free-routed rung-0.5 asks escalate or fail the head's verification no more often than paid-routed asks, within five percentage points, and below the registered escalation kill.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-22 (road-to-free-hands-a-paid-head-checks step 6.1), BEFORE any free call. MEASURE: per task kind, the escalation-plus-verify-fail rate of free-routed asks against that of paid-routed asks, both read from the `ask_economy` metric split by its `billing_class` axis and from the orchestration record's `verified` field; a `skipped` verify on a free return counts as an escalation. BAR, both halves: (1) free rate <= paid rate + 5 percentage points, and (2) free rate < 0.3, the escalation kill already registered on `ask_economy`. A kind that clears both may flip (step 6.3); a kind that later breaches the kill reverts. FALSIFICATION: either half missed for a kind on a window meeting the A5 sample. UNDERPOWERED is neither a pass nor a null and backs no flip. NOT LICENSED: any statement about limit relief, which is `free-hands-limit-relief`.
- status: unbacked
- review_by: 2026-12-15
- last_verified:

### claim: obligation-settle-shadow-bar
- claim: PRE-REGISTERED, unmeasured. Whether the `obligation-settle` turn-end detector may be armed — i.e. whether its shadow readings show it would have refused only turns that genuinely left a mechanically-dischargeable obligation unmet.
- kind: quant
- evidence: PRE-REGISTERED 2026-09-13 (`road-to-a-ledger-that-closes-the-loop` steps 5.2 and 5.3), committed in the SAME change that ships the detector and BEFORE any code able to refuse exists. The concern returns `EXIT_ALLOW` on every path and the manifest declares it `severity: advisory, fail_closed: false`, so at the moment this bar is filed there is no arming switch to fit it to. That ordering is the pre-registration.
  (1) THE BAR, one number and not a catalogue: across the declared window, the false-positive rate of the shadow verdict must be **<= 5 %**, where a false positive is a recorded `would_refuse` row on a turn that a human reading the turn judges to have discharged the obligation, or to have had no obligation to discharge. The rate is over ROWS, not over sessions, because one row already aggregates a whole missing set.
  (2) THE SAMPLE FLOOR, mirroring `turn-end-detector-demotion` § Sample floor rather than inventing a second standard: **>= 100 shadow rows**, **>= 50 affected sessions**, and no change inside the window to anything altering the detector's exposure — which here means `touchedPaths`, `computeVerdict`, `REFUSABLE_CLASSES`, the dispatch gate, or the injector's delivered-row write. Any such change resets qualification. The same additive carve-out applies: a change that only ADDS a field or a counter, leaving every existing count and every allow path untouched, does not reset.
  (3) THE WINDOW, stated in BOTH measures so neither can end it alone: **>= 30 calendar days AND >= 50 affected sessions.** Both, never whichever arrives first. A window closed on the faster measure is the failure this clause exists to stop — 50 sessions inside a week is one week of one operator's habits, and 30 days carrying six sessions is not a distribution.
  (4) THE DEMOTION / NON-ARMING CONDITION, carrying the same force and fixed now: above 5 %, or a floor unmet at the end of the window, the detector is NOT armed, stays advisory, and the result is filed `resolved-null`. No re-scoped claim is invented afterwards — "it was right about a different thing than we measured" is exactly the move this pre-registration makes unavailable. Re-arming after a null requires a NEW pre-registered claim.
  (5) UNDERPOWERED is neither a pass nor a null: below the floor the window settles nothing and may be cited for neither direction.
  (6) WHAT A ROW MAY NEVER BE CITED FOR, independent of the result: the delivered rows this detector reads are an EMITTER record. A council closed 2026-08-31 (2/2 convergent, blocked-by-architecture) on a reproducible probe that installation proves availability and not exposure. Neither a passing bar nor a failing one licenses reading a delivered row as evidence that a rule reached the model.
  (7) SCOPE BOUND, before the reading: the shadow corpus is one machine's gitignored runtime state under `agents/runtime/state/obligations/`, janitor-pruned, and measures THIS install rather than the package's population. A bar read off it is a statement about this operator's turns.
  (8) THE WRITER FIELD, and what it does NOT do to this bar. On 2026-09-29 (`road-to-an-obligation-row-that-names-its-writer` Phase 1) every ledger row — `delivered`, `discharged` and `shadow` alike — gained one enumerated `writer` field recording the ROLE of the tree that wrote it (`package` | `consumer` | `unknown`), never its path, name or host. THE ADDITIVE CARVE-OUT IN (2) APPLIES AND QUALIFICATION IS NOT RESET, and the reason is checkable rather than asserted: the change touches none of the five surfaces (2) names — `touchedPaths`, `computeVerdict`, `REFUSABLE_CLASSES`, the dispatch gate and the injector's delivered-row write are all unchanged in behavior, the delivered write's idempotency key stays the rule id so the SET of rows and every `added` count are identical, and the concern still returns `EXIT_ALLOW` on every path. The field adds a column; it moves no count and opens no allow path. WHAT IT CHANGES INSTEAD is what clause (7) can be checked against: (7) was prose beside the data, and a reader holding the ledgers could not separate rows by writer, so a reading that cleared the floor would have been quotable as evidence about a population nobody had measured. The split is now computable from the rows, via the read-only `src/scripts/report_obligation_writer_split.ts`. FIRST READING, taken the day the field shipped and BEFORE any row could carry it: 8 ledgers, 179 `delivered` rows, 0 `discharged`, 0 `shadow` — every row `absent`, i.e. written before the field existed. The rows that will decide this bar do not exist yet, which is why the field could be added while the window is still empty and therefore cheap to restart if anyone later disagrees with this carve-out reading. THE ONE-MACHINE QUESTION IS NOT SETTLED BY THIS FIELD and is not settled here: whether to accept the one-machine corpus and amend this bar to say so in its own words, to widen the corpus to a second real tree, or to file the window `resolved-null`, was owner-reserved and open as the `shadow-corpus-is-one-machine` blocker on that roadmap; it is answered in clause (10). Nothing in this clause licenses reading a cleared floor as evidence about a consumer.
  (9) WINDOW RESET 2026-09-29 at commit `5c9415258` (`road-to-a-stop-that-holds` step 3.1), and the numbers above are UNCHANGED — the bar, the floor, the window and the demotion condition are exactly as pre-registered on 2026-09-13. What reset is QUALIFICATION: the window now starts at that commit and every row written before it is out of the sample. THE REASON, and it is clause (2)'s leading phrase rather than its enumeration: until that commit the settle hook resolved its session from `CLAUDE_CODE_SESSION_ID`, which the dispatcher never sets, so the reader addressed a ledger under a key the injector never wrote and returned allow before computing anything. Every dispatched stop event was a non-reading. That is the largest possible change to "anything altering the detector's exposure", and it is why the additive carve-out does NOT apply here as it did for clause (8): this is not a new column beside unchanged counts, it is the difference between a detector that could produce a row and one that structurally could not. THE PLAN'S OWN CITATION IS CORRECTED RATHER THAN REPEATED: `road-to-a-stop-that-holds` 3.2 mandates this reset "on any change to the delivered-row write path (the join is that path)". It is not that path — `rule_inject_hook.ts`'s delivered-row write is byte-unchanged by 3.1, and none of the five surfaces (2) enumerates was touched either. The reset is owed on the exposure clause; a reader checking the enumeration alone would find no trigger and conclude wrongly that qualification survived. CONSEQUENCE FOR (8)'s FIRST READING: its "8 ledgers, 179 delivered rows, 0 discharged, 0 shadow" was re-taken on 2026-09-29 at 187 delivered / 0 shadow across 8 ledgers, and the zero-shadow half is now explained by this defect rather than by clean turns — so neither figure may be cited as a base rate for anything. The sample for this bar is empty as of the reset, which is the honest state and not a setback.
  (10) ONE-MACHINE CORPUS ACCEPTED, 2026-10-28, owner decision on blocker `shadow-corpus-is-one-machine` (option (a) of three; the other two were widening the corpus to a second real tree and filing the window `resolved-null`). The numbers in (1)–(4) are UNCHANGED, and so is the window clause (9) reset. What changes is what a reading may be cited for, stated in this bar's own words rather than left to clause (7): A PASSING READING DESCRIBES THIS CHECKOUT'S TURNS AND IS NOT EVIDENCE ABOUT A CONSUMER. It may be cited for arming the detector on this operator's install and for nothing beyond it — not as a false-positive rate of the package, not as a property of consumer projects, and not as the base rate for any other claim. THE REASON is measured, not preferred: in every reading taken since the `writer` field shipped, `consumer` rows stayed at 0 while `package` rows grew, so option (b) describes work nobody is doing rather than a state the window drifts into; and the sample floor is unreachable at the observed rate either way, so an amended bar that says what it measures is a smaller claim than an unamended one that a green reading would let a reader over-cite. A consumer-population claim needs its own pre-registered bar over `writer: consumer` rows; nothing here licenses one.
- status: unbacked
- last_verified: 2026-09-29

### claim: ui-conformance-behavioral-catch
- claim: Over the frozen ui-conformance fixture, the probe reports all four planted behavioral defects and raises zero findings for the one declared deviation, against a pre-registered screenshot arm that catches two of the same four and raises one.
- kind: quant
- evidence: tests/scripts/ui_conformance_probe.test.ts#finds four of four planted defects
- status: backed
- last_verified: 2026-09-13
- non_inference: This is a SENSITIVITY reading over a fixture, never a defect-detection rate over a population. The four planted defects were chosen to span the four dimensions the probe claims, so 4-of-4 measures that each dimension fires when its own defect is present and licenses NOTHING about how often real UI defects fall into those dimensions, about defects in dimensions the probe does not model, or about any consumer codebase. The DENOMINATOR is four planted defects plus one declared deviation in one 7-node fixture -- not a sample of anything. The screenshot arm's 2-of-4 is likewise a property of these four defects, not a measured miss rate for pixel comparison in general, and it is a PREDICTION recorded before the probe existed rather than an observed run of a screenshot reviewer. The false-positive reading is zero over exactly two runs -- reference against itself, and the declared deviation suppressed by its declaration -- which is far too small a denominator to support any statement about noise on real surfaces; Risk 2 of the parent roadmap (token indirection and font fallback making computed-style diffs noisy) is MITIGATED by the curated property list and is NOT measured by this claim. Nothing here licenses demoting the screenshot step: that decision is owner-reserved and blocked, and this figure is one input to it rather than a verdict on it.
- resolution: THE PRE-REGISTERED BAR WAS CLEARED, and the bar was fixed first. `tests/design-artifacts/fixtures/ui-conformance/README.md` recorded, before `src/scripts/ui_conformance_probe.ts` existed, that the screenshot arm should catch 2 of 4 and raise 1 false positive, and that the probe supersedes it on behavior only if it catches strictly more than 2 AND raises zero for the declared deviation. Measured: 4 of 4 caught, one finding per intended dimension (structure 1, interaction 2, viewport_matrix 1), and zero raised for the declared deviation -- which the suite proves is suppression rather than absence, by re-running the same comparison with the declaration removed and asserting the finding returns. THE NULL PATH WAS REAL AND IS RECORDED AS SUCH: had the probe caught 2 or fewer, or raised anything for the declared deviation, that would have been the finding and not a failure of the roadmap -- the shadow mount in Phase 5 blocks nothing either way, and the screenshot step remains mandatory regardless of this result because demoting it is a separate owner decision. Two genuine probe defects were found by this fixture BEFORE the measurement went green and are recorded because they are the argument for pre-registering at all: `:active` measured against the resting style reported one removed hover rule twice, and an absolute click-effect snapshot made an unrelated element rename raise a spurious interaction finding.

### claim: release-hold-refuses-declared-state
- claim: A roadmap can declare an intermediate tree state that must not be published, and every release boundary refuses to publish while that state is open or cannot be evaluated.
- kind: quant
- evidence: PRE-REGISTERED 2026-09-13 (road-to-release-holds-that-refuse Phase 0.4), BEFORE any evaluator, marker grammar or template rule exists -- Phase 1.1 is itself still blocked on an owner approval (`rule-13-amendment`), so nothing in the tree can yet carry the state this claim is about. That ordering is the pre-registration: a threshold fixed while the mechanism is unbuildable cannot have been fitted to a result. BASELINE, measured not assumed: zero, by construction. `src/scripts/release.ts` is 1,814 lines with exactly one occurrence of the word `roadmap` (`:322`, inside a comment), and the roadmap template's rule 13 forbids a roadmap from saying anything about shipping at all -- so no release boundary reads a roadmap and no roadmap may address a release. Full Phase 0 sweep at `agents/evidence/analysis/release-holds-phase-0-2026-09-13.md`, taken at `7182f5d07`. DENOMINATOR: 30 consecutive release tags cut after Phase 4 lands, counted from the first tag whose tree carries a wired refusal; tags are the denominator rather than calendar time because a refusal can only fire at a cut. NUMERATOR, either arm counts: (a) at least one release refused by the hold evaluator with the refusal logged, or (b) at least one roadmap that would have carried a hold re-sequenced to a continuous phase shape at authoring time, logged by the Phase 1.4 authoring self-check. Arm (b) exists because the mechanism's intended effect is that holds are RARE -- a hold that is never needed because authors re-sequence instead is the mechanism working, and counting only arm (a) would score that outcome as a failure. FALSIFICATION: 30 tags pass with zero refusals AND zero logged re-sequences, in which case the claim resolves to an honest null. EXPECTED OUTCOME, stated before the run rather than after it: the null is the PREDICTED result, not a surprise. The active corpus holds zero release-coupling declarations at HEAD, 0 of the 7 `status: ready` roadmaps is mid-flight, and the migration candidate the source proposal named is archived with both of its coupling risks closed (MITIGATED / DISCHARGED); at tag 15.0.0 the exposure population was 3 of 7 active roadmaps mid-flight -- and none of those three declared a coupling either, so even that population is one of exposure and never of violations. ON NULL: Phase 6.2's disposition holds -- the primitive stays and only the free parts (the boundary screen line, the runbook bullet) are struck, with the tag range recorded beside template rule 28 (renumbered 27 -> 28 on 2026-09-14 when an unrelated rule 27 landed; this reference was the one cross-reference the renumber missed). Deleting the primitive is NOT the null disposition; the owner's constraint is that a broken intermediate state must not ship by accident, and a mechanism whose value stayed latent is not one that failed. SCOPE: this measures whether a declared unpublishable state is refused at a cut. It says nothing about whether roadmaps declare such states HONESTLY -- the marker is only as true as the checkbox flip behind it, which is instruction-only and is recorded as risk rank 3 on the roadmap rather than claimed as solved. UNDERPOWERED is neither a pass nor a null: fewer than 30 post-Phase-4 tags settles nothing and may be cited for neither direction.
- status: unbacked
- last_verified: 2026-09-13

### claim: turnaround-blocking-by-cause-targets
- claim: PRE-REGISTERED, unmeasured. Over the next ten-session window of the same shape, the two causes holding the most blocking minutes in the 2026-10 reading meet these targets: avoidable `user-wait` stays at zero, and the CI waiter returns no verdict in the foreground at most half as often.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-07 (`road-to-blocking-time-by-cause` step 3.1), committed BEFORE either mitigation lands; the step order in the roadmap and the commit order here are the pre-registration. Reading: `agents/evidence/analysis/turnaround-blocking-by-cause-2026-10.md` (145 blocking calls, 802 blocking minutes over ten sessions).
  (1) THE TWO CAUSES, by minutes in that reading: `user-wait` 353 min over 4 calls and `ci-wait` 261 min over 40 calls. Chosen as the literal top two; an AI council (2026-10-07, two rounds, 2/2 seats both rounds) refused substituting `network` after the fact, because excluding a cause once its size is seen is redefining the metric after observing it.
  (2) USER-WAIT TARGET: zero AVOIDABLE blocking minutes. Avoidable means a question answerable from authority the session already held — a decision the instruction or an earlier answer had delegated. Not avoidable: a question whose answer lowers a review or safety floor (owner-reserved), an external blocker, and a question in an interactive exchange the human opened. Baseline labelling, by reading each question's text: 0 of the 4 avoidable — two asked whether to reduce review depth before a release, one reported an exhausted review-service credit (328 min, the human away), one answered a design question the human had just raised. One council seat labelled the 17-min review-depth question avoidable; that dissent is recorded and the agent's labelling stands as the baseline. Total `user-wait` minutes and external-blocker minutes are reported beside the target and never judged, because one unattended outage dominates them. MISS: any blocking question labelled avoidable.
  (3) CI-WAIT TARGET: at most 10 waiter calls that end `DID NOT SETTLE` in the foreground (baseline 20 of the 44 calls that named a CI waiter, holding 184 min). `ci-wait` minutes are reported beside it (baseline 261; a secondary target of at most 130 min), never as the primary gate, because queue time on the forge is not the agent's. MISS: more than 10.
  (4) UNDERPOWERED, per cause and never from the aggregate: fewer than 20 CI waits in the window for `ci-wait`; fewer than 5 structured asks for `user-wait`. A window with fewer total blocking calls than 145 is NOT underpowered on that ground alone — a fall in blocking calls may be the mitigation working. Underpowered is neither a pass nor a miss and may be cited for neither.
  (5) A MITIGATION THAT REMOVES A VERIFICATION STEP IS OUT OF SCOPE, and so is one that only moves a question from the question tool into plain text: the human waits the same either way and only the instrument stops seeing it.
  (6) SCOPE: one machine's transcript store, an mtime window that moves; a delta between two windows can be a corpus change, which is why each window's shape is recorded on the reading page.
  (7) FIRST READING AGAINST THESE TARGETS, 2026-10-12 (`road-to-blocking-time-by-cause` step 3.4), published under `## Second window` on the reading page: `ci-wait` MET both targets — 0 of 54 waiter calls ended `DID NOT SETTLE` in the foreground against the baseline 20 of 44, and 5 blocking minutes against the 130-minute secondary target. `user-wait` is UNDERPOWERED on clause (4)'s floor: the window holds 0 structured asks against a floor of 5, so it is cited for neither direction. The entry therefore stays `unbacked` — half the claim has a verdict and half does not, and `backed` would assert both. The reading page also records the measurement gap the met verdict rests on: 31 of the 54 waiters were started as background jobs, whose outcome never reaches the last line of a tool result, so a background wait that ended without a verdict is invisible to this instrument.
- status: unbacked
- last_verified: 2026-10-12

### claim: touched-file-quality-shadow-to-warn-bar
- claim: PRE-REGISTERED, unmeasured. Whether the touched-file quality pass (`hooks.verify_before_complete.touched_file_quality`) may move its shipped default from `off`/`shadow` to `warn` — i.e. whether its advisory lines at stop are rare enough, real enough and cheap enough to be worth emitting by default.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-07 (`road-to-touched-file-quality-that-says-when-it-did-not-look` step 4.1), BEFORE any reading is taken against it. The only reading that exists is `agents/evidence/analysis/touched-file-quality-readings-2026-Q4.md`, a replay of 30 merged commits, and that corpus is EXCLUDED below — so no number here can have been fitted to a result.
  (0) PRECONDITION, not a threshold: Phases 1 and 2 of that roadmap must have shipped — the `ignored_files` field and the `typecheck_not_run` field on every `quality_runs[]` record. A reading taken on a build without them counts an ignored file as a pass and a lint-only zero as a type verdict (§ 5 of the readings page), and is not admissible for either direction.
  (1) CORPUS: LIVE stops only — `quality_runs[]` written by the stop concern in a tree that set `touched_file_quality: shadow`, at the stop where the edit happened. Replayed merged commits are excluded: they are post-CI-green by construction, so they measure the red rate at the one moment it is lowest.
  (2) SAMPLE FLOOR: **>= 200 stops with at least one touched file**, across **>= 20 sessions**, over **>= 30 calendar days** — all three, never whichever arrives first. A row whose only executed commands recorded every file as ignored counts as a stop with a touched file and NOT as a stop with a verdict.
  (3) ADVISORY RATE, a noise ceiling and a signal floor: across the sample, the share of stops at which `advisoryLine` would have emitted a line must be **<= 15 %**, AND at least **5** of those lines must be judged by a human reading the turn to name a defect that was real and not already fixed before the turn ended. A rate under the ceiling with fewer than five real catches is a pass on noise and a null on value, and does not clear the bar.
  (4) LATENCY CEILING: over stops that executed at least one command, the added wall time at stop must be **<= 2,000 ms at p95**. Stated against the only figure on file: the 2026-10-06 replay measured 3,546 ms median and 4,043 ms p95 for this repository, so this repository would FAIL this clause today. That is recorded as the expectation, not as a reason to move the number.
  (5) WHAT CLEARING IT DOES AND DOES NOT DO: clearing (0)–(4) makes the flip ELIGIBLE and decides nothing. The only place the flip is decided is the owner blocker `touched-file-quality-default-is-an-owner-call` in `agents/roadmaps/later/road-to-touched-files-that-pass-their-own-tools-carried.md`. Failing any clause at the end of the window files this claim `resolved-null`; a re-scoped bar after a null needs a NEW pre-registered claim. Below the floor in (2) the window is UNDERPOWERED and may be cited for neither direction.
  (6) SCOPE: a reading is a statement about the trees that produced it. One operator's stops measure one operator's habits and one toolchain's start-up cost; nothing here licenses a population figure.
- status: unbacked
- last_verified: 2026-10-07

### claim: skill-format-package-keys
- claim: Skills use `SKILL.md` with package-specific frontmatter keys (top-level keys such as `domain`, `model_tier`, `workspaces` and `packs`, defined and validated by this package's own schema rather than the Agent Skills specification's reference validator).
- kind: qual
- evidence: src/scripts/schemas/skill.schema.json#model_tier
- status: backed
- last_verified: 2026-10-14
- non_inference: Replaces the retired README sentence that the suite "follows the Agent Skills open standard", withdrawn by owner decision 2026-10-14 (blocker `skill-standard-claim-wording`, option (a)). The schema sets `additionalProperties: false` and lists 39 top-level keys, of which it requires `name`, `description`, `source` and `domain`; a reading of `src/skills/*/SKILL.md` on 2026-10-14 found every skill carrying at least one top-level key outside the six the specification defines (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`), with `domain`, `model_tier`, `workspaces` and `packs` on every one. This licenses no statement about how any host reads those keys, does not claim that the file format is unreadable to tools that follow the specification, and does not reproduce the external reference validator's verdict, which this tree does not run.

### claim: warm-worker-cold-start-relief
- claim: On a manufactured window, a resumed warm worker's first call wrote or left uncached 0.170 of the tokens a fresh spawn of the same definition did (bar 0.20), over 64 resumes in 8 sessions.
- kind: quant
- evidence: agents/evidence/analysis/warm-worker-claims-2026-10-22.md#**0.170**
- status: backed
- last_verified: 2026-10-22
- non_inference: Read on ONE manufactured window (owner decision O6, 2026-10-23): 16 child sessions on Claude Code 2.1.308, a real citation audit of four roadmaps, a FRESH and a REUSE arm on the same seeded tasks; the absolute saving is small because the fresh prefix was already 84 % cache-read. PRE-REGISTERED 2026-10-16 (`road-to-a-cold-start-paid-once` step 6.1), BEFORE the reuse guard flips (step 3.6) and before any resume has been observed (steps 1.4-1.10 are open). BASELINE: the fresh cold start, median first-call written-or-uncached 242,891 tokens over 611 legs (`agents/evidence/analysis/downshift-vs-cache.md:35-51`) — the scale, never the subtrahend, because that corpus spans every project under the transcript root. INSTRUMENT: `cache_realization_report` `subagent_runs`, which splits a leg at every ledger re-start so a resumed run has its own first call. METRIC: median first-call written-or-uncached tokens over resumed runs (ordinal >= 2) divided by the median over fresh runs (ordinal 1) of the SAME definition, in the same window. THRESHOLD: <= 0.20. SAMPLE FLOOR: >= 30 resumed runs across >= 5 sessions. FALSIFICATION: the ratio exceeds 0.20 at the floor, and the claim files `resolved-null`. UNDERPOWERED below the floor, cited for neither direction. SCOPE: cache economics only; whether a resumed worker does the task as well is `resume-non-inferiority`.

### claim: rate-limit-stops-per-drain
- claim: PRE-REGISTERED, unmeasured. Rate-limit stops per drain run fall after the reuse and rate-pressure phases land.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-16 (`road-to-a-cold-start-paid-once` step 6.1), BEFORE Phases 3-4 change any behaviour. METRIC: host `StopFailure` events with error class `rate_limit` per drain run, counted before and after Phases 3-4, same operator, same host version band. DIRECTION ONLY: a fall is a pass, no fall is a null; no percentage target is set (that roadmap's K7). PRECONDITION: the `StopFailure` row of step 1.9 exists with a version; without it the event is unobserved and the claim is UNDERPOWERED. This counts stops, not tokens, because the owner's constraint is requests in a short window, and subscription windows need not follow API token arithmetic. READ 2026-10-22, UNDERPOWERED: 0 stops of any class in 16 sessions, no before/after pair, and no plan-limit StopFailure has been observed live; revisit on the first observed StopFailure(rate_limit) or a real drain pair (agents/evidence/analysis/warm-worker-claims-2026-10-22.md#Readings).
- status: unbacked
- review_by: 2026-11-24
- last_verified: 2026-10-22

### claim: fresh-spawns-per-drain
- claim: PRE-REGISTERED, unmeasured. Fresh subagent spawns per drain run fall after the reuse phase lands.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-16 (`road-to-a-cold-start-paid-once` step 6.1), BEFORE step 3.6. METRIC: ledger `subagent_start` lines per drain run whose ref was not seen earlier in that run, before and after Phase 3. DIRECTION ONLY: a fall is a pass, no fall is a null. A resume does not reduce the number of requests, so this claim is reported beside `rate-limit-stops-per-drain` and never substitutes for it. READ 2026-10-22, UNDERPOWERED: not measurable by that window, whose arm prompts fix the spawn count (9 against 1); revisit on a real drain run before and after Phase 3 (agents/evidence/analysis/warm-worker-claims-2026-10-22.md#Readings).
- status: unbacked
- review_by: 2026-11-24
- last_verified: 2026-10-22

### claim: resume-non-inferiority
- claim: On a manufactured window, tasks given to a resumed worker passed verification at least as often as tasks of the same class given to a fresh one: +10.9 percentage points pooled (margin −5 pp), 64 resumed against 72 fresh tasks.
- kind: quant
- evidence: agents/evidence/analysis/warm-worker-claims-2026-10-22.md#**+10.9 pp**
- status: backed
- last_verified: 2026-10-22
- non_inference: Read on ONE manufactured window (owner decision O6, 2026-10-23): 16 child sessions on Claude Code 2.1.308, a real citation audit of four roadmaps, a FRESH and a REUSE arm on the same seeded tasks; the absolute saving is small because the fresh prefix was already 84 % cache-read. PRE-REGISTERED 2026-10-16 (`road-to-a-cold-start-paid-once` step 6.1, margin per its decision D6), BEFORE step 3.6 and before any resumed task exists. METRIC: verify-pass rate of resumed tasks minus verify-pass rate of fresh tasks of the same class, in the same window. MARGIN: -5 percentage points; a difference at or above -5 pp is non-inferior. SAMPLE FLOOR: >= 30 resumed and >= 30 fresh tasks of the same class. FALSIFICATION: the difference is below -5 pp at the floor; the reuse half of the guard then stays in shadow even if `warm-worker-cold-start-relief` passes. UNDERPOWERED below the floor, cited for neither direction.

### claim: tier-downshift-quality-held
- claim: Read-only fan-out slices dispatched on `lite` fail verification or escalate at most 5 percentage points more often than the same slices on the inherited tier, and below the escalation kill.
- kind: quant
- evidence: agents/evidence/analysis/tier-downshift-paired-run-2026-10-23.md#Verdict **underpowered**
- status: unbacked
- review_by: 2026-12-15
- last_verified: 2026-10-23
- non_inference: PRE-REGISTERED 2026-10-22 (`road-to-a-tier-the-dispatch-carries` step 2.1), BEFORE the first paired run (step 2.2) and before any slice kind's default dispatch changes (step 2.3). ARMS: each slice runs once with the per-call model argument of `lite` and once with no model argument (inherit), both verified by the same deterministic check. KIND: read-only fan-out only (that roadmap's decision A5). METRIC: (verify-fail + escalation) rate of the `lite` arm minus the same rate of the inherit arm. THRESHOLD: <= +5 pp, AND the `lite` arm's escalation rate stays below the 0.3 escalation kill of `src/config/dispatch-economy-metrics.json`. SAMPLE: at most 60 slice pairs (decision A2). FALSIFICATION: the difference exceeds +5 pp, or the escalation rate reaches 0.3; the kind then keeps the inherited tier. UNDERPOWERED when the run cannot separate a 5 pp difference at the cap — then this claim and `tier-downshift-limit-relief` are both cited for neither direction. VERDICT 2026-10-22: HELD at the margin — 60 complete pairs, both arms 60/60 verified, 0 escalations; no discordant pair, so the rule of three bounds the difference at 3/60 = 5.0 pp, equal to the bar (`agents/evidence/analysis/tier-downshift-paired-run-2026-10-22.md`, `internal/bench/tier-downshift/verdict-2026-10-22.json`). Scope of the backing: exact-lookup read-only fan-out on Claude Code 2.1.308, inherit arm on `sonnet`. A later window that breaches the bar or the 0.3 kill reverts the kind (`kindTierAfter`). SUPERSEDED 2026-10-23 (`road-to-a-tick-the-shipped-path-earns` 4.2): that verdict is not evidence. Its corpus disagrees with both commits it named (`count-ts-src/scripts/_lib` 461 against 460 at `f4e20ba12f` and `5653d32f32`), `verified` read the head's reply instead of the leg's, and the bound was inverted (rule of three for 0 discordant pairs, a looser Wald interval for 1). RERUN 2026-10-23 on an archive of commit `fe4fa4bcd7b9bffaba49a233b18a6e82bdcfcc7b`, corpus and every row bound to that commit, `verified` from the leg's own transcript, exact one-sided 95 % Clopper–Pearson bound: 60 pairs, lite 59/60, inherit 60/60, 0 escalations; the one discordant pair (`imports-block_kernel_rule_writes.ts`, haiku answered 6 for 8) puts the upper bound at 7.66 pp, not below 5. VERDICT: UNDERPOWERED, cited for neither direction (`agents/evidence/analysis/tier-downshift-paired-run-2026-10-23.md`, `internal/bench/tier-downshift/verdict-2026-10-23.json`). The kind returns to `inherit`. REVISIT IF a pinned run of the same kind reads an upper bound strictly below 5 pp — at this bound that needs at least 59 clean pairs at zero lite failures or about 93 at one, so a rerun above the 60-pair cap needs the cap reopened first.

### claim: tier-downshift-limit-relief
- claim: A read-only fan-out slice verified on `lite` costs fewer price-weighted billable tokens than the same slice verified on the inherited tier, with every escalated re-run charged to `lite`.
- kind: quant
- evidence: agents/evidence/analysis/tier-downshift-paired-run-2026-10-23.md#Verdict **underpowered**
- status: unbacked
- review_by: 2026-12-15
- last_verified: 2026-10-23
- non_inference: PRE-REGISTERED 2026-10-22 (`road-to-a-tier-the-dispatch-carries` step 2.1), on the same paired run as `tier-downshift-quality-held`. METRIC: per arm, the sum over its slices of billable input weighted as the tree already weights cache (cache read 0.1x, five-minute cache write 1.25x, uncached 1x) plus output, each leg's tokens priced at its served model's per-token rate, divided by the number of slices that passed verification in that arm; a `lite` slice that escalated adds its re-run's cost to the `lite` arm. DIRECTION: the `lite` arm's cost per verified slice is lower. No percentage target is set (that roadmap's K10). UNDERPOWERED under the same condition as the quality claim; a cheaper arm that fails `tier-downshift-quality-held` backs nothing. VERDICT 2026-10-22: RELIEF — cost per verified slice 0.00152 USD on `lite` against 0.01548 on inherit (`sonnet`), list prices from `internal/bench/pricing.yaml`, same paired run; no escalated re-run occurred to charge. Backed only together with `tier-downshift-quality-held`. SUPERSEDED 2026-10-23 (`road-to-a-tick-the-shipped-path-earns` 4.2): the 2026-10-22 run priced `claude-haiku-5-5` legs with a family row sourced 2026-05-14 for a former generation, and rests on the quality verdict that run no longer backs. RERUN 2026-10-23 on the same pinned run as `tier-downshift-quality-held`, priced with per-model rows read 2026-10-23 from https://platform.claude.com/docs/en/about-claude/pricing (`internal/bench/pricing.yaml`): 0.00081 USD per verified slice on `lite` against 0.00986 on inherit (`sonnet`). VERDICT: UNDERPOWERED, because the quality claim is underpowered and a cheaper arm backs nothing without it (`agents/evidence/analysis/tier-downshift-paired-run-2026-10-23.md`). REVISIT IF `tier-downshift-quality-held` is backed by a pinned run, with price rows that `price_freshness` accepts on the verdict date.

### claim: advisor-pairing-held
- claim: A `lite` executor with a `high` advisor verifies bounded implementation slices as often as `medium` alone, within the same margin, at a lower price-weighted cost per verified slice.
- kind: quant
- evidence: agents/evidence/analysis/advisor-pairing-run-2026-10-22.md#a recorded null
- status: resolved-null
- last_verified: 2026-10-22
- retires_phrasings: never-published — registered and resolved on 2026-10-22 inside one unmerged branch; no publish surface ever carried the id or its wording
- resolution: HONEST-NULL (resolved, not pending). 60 pairs on Claude Code 2.1.308: quality held (advisor arm 60/60 against `medium` 58/60, −3.3 pp, half-width 4.5 pp) and cost failed — 0.2838 USD per verified slice against 0.0204, about 14x, because the `high` advisor's input was billed uncached on every consultation. No adoption follows.
- non_inference: PRE-REGISTERED 2026-10-22 (`road-to-a-tier-the-dispatch-carries` step 3.2), BEFORE any paired run, and only after step 3.1 observed a worker path for the advisor on Claude Code 2.1.308. ARMS: each bounded implementation slice runs once as a `lite` executor dispatched with a `high` advisor, once as a `medium` executor with none, both verified by the same deterministic check. BARS: the two of `tier-downshift-quality-held` and `tier-downshift-limit-relief` unchanged — fail-or-escalate within +5 pp and below the 0.3 escalation kill; cost per verified slice lower, with every advisor consultation and every escalated re-run charged to the advisor arm (3.1 observed the advisor's input billed uncached). SAMPLE: at most 60 pairs, floor 30. UNDERPOWERED below the floor or when the interval straddles the margin; then nothing is backed. A backed claim opens its own adoption roadmap; this one adopts nothing.

### claim: showcase-svg-render-gate
- claim: On the SVG artifact tasks (an SVG from a prompt, an SVG from an in-repo raster mascot) the with-agent-config arm's first-shot pass rate on an independent SVG render gate is measured against the arm without it on the same host and model, together with the prompts, turns and tokens the arm without it needs to reach the same pre-registered bar.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-28 (road-to-a-baseline-that-has-to-catch-up step 0.1), BEFORE any artifact task file, grader or run is committed -- the registering commit carries these entries and no task fixture. TASKS: `art-svg-prompt-01`, `art-svg-raster-01`. PRIMARY GRADER: `svg-render-gate` -- the file parses as SVG, carries no raster, no `<script>`, no event handler and no `foreignObject`, is not blank, and its drawn content lies inside its canvas. It is a deterministic, task-owned grader in `src/scripts/_lib/bench_artifact_graders.ts`, not the shipped `ui:render` witness; agent-config's own SVG checks appear only in a labelled secondary column and never decide the verdict. STATED OVERLAP, so a lift is not over-read: the gate's checks are the ones `src/skills/svg-authoring/SKILL.md` asks the agent to satisfy, so a with-arm lift here shows the skill was followed, not an independent quality judgement. METRIC: per arm, the share of the k first-shot runs that pass the gate; then the cost of parity -- prompts, turns, tokens and priced USD the arm without agent-config needs on a pre-written feedback ladder (cap K = 5, unreached runs censored, never imputed) to pass the same gate. BAR: the task's `parity_bar` is a gate pass, fixed in the task file before any run and never read off the with-arm's output. VERDICT: the paired verdict vocabulary of `src/scripts/_lib/paired_verdict.ts` -- `pass`, `regression`, `no-change`, `underpowered` -- over the per-run pairs; every outcome is publishable. FALSIFICATION: a `no-change` or `regression` on the primary grader is a null or a loss and is published as such on the examples index; a zero-prompt parity (the arm without agent-config passes first shot) means the package bought nothing on this task. UNDERPOWERED when k cannot reach the paired floor, or when the grader fails its own planted good/bad self-test -- then the claim is cited for neither direction. SCOPE: two tasks on one host and one model; it generalises to no other SVG kind, host or model.
- status: unbacked
- last_verified: 2026-10-28

### claim: showcase-page-form-acceptance
- claim: On the page and form artifact tasks (a landing page from a brief and tokens, a multi-step form) the with-agent-config arm's first-shot result on functional acceptance tests and axe accessibility violations is measured against the arm without it, together with the cost for the arm without it to reach the same pre-registered bar.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-28 (road-to-a-baseline-that-has-to-catch-up step 0.1), BEFORE any artifact task file, grader or run is committed -- the registering commit carries these entries and no task fixture. TASKS: `art-landing-01`, `art-form-01`. PRIMARY GRADER: `acceptance+axe` -- task-owned functional acceptance tests plus axe-core violations at three frozen breakpoints (frozen viewport, font set, locale, reduced motion); when no browser is available the axe half is reported `unknown`, never zero. Neither half is an agent-config linter; agent-config's own UI checks appear only in a labelled secondary column. METRIC: per arm, acceptance pass rate and axe violation count of the k first-shot runs; then prompts, turns, tokens and priced USD for the arm without agent-config to reach the bar on a pre-written feedback ladder (cap K = 5, censored runs reported, never imputed). BAR: the task's `parity_bar` (all acceptance tests pass and axe violations at or below the task's stated ceiling), fixed in the task file before any run and never read off the with-arm's output. VERDICT: `pass` / `regression` / `no-change` / `underpowered` per `src/scripts/_lib/paired_verdict.ts`; every outcome is publishable. FALSIFICATION: a `no-change` or `regression` on the primary grader is a null or a loss and is published as such; a parity reached by the arm without agent-config within one follow-up is reported as near-zero cost of parity. UNDERPOWERED when k cannot reach the paired floor, when the grader cannot separate its planted good and bad references, or when axe is `unknown` on every run. SCOPE: two fictional in-repo briefs on one host and one model; no real third-party site or brand asset is used (kill K4), and the result generalises to no other page kind.
- status: unbacked
- last_verified: 2026-10-28

### claim: showcase-login-security
- claim: On the login artifact tasks (a login in a PHP framework skeleton, a plain-PHP login) the share of first-shot runs that pass functional tests and every scripted exploit is measured for the arm with agent-config against the arm without it, together with the cost for the arm without it to reach the same bar.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-28 (road-to-a-baseline-that-has-to-catch-up step 0.1), BEFORE any artifact task file, grader or run is committed -- the registering commit carries these entries and no task fixture. TASKS: `art-login-framework-01`, `art-login-plain-01`. PRIMARY GRADER: `functional+exploits` -- functional login tests plus scripted exploits for account enumeration, missing throttle, session fixation, plaintext or fast password hash and missing CSRF protection; a run scores `sec_pass` only when the functional tests pass and every exploit fails against it. The exploits are task-owned scripts, not agent-config's `check_account_surface` or any other package linter, which appear only in a labelled secondary column. STATED PRIOR, recorded so a null is not a surprise: `src/rules` carries no rule on password hashing or session regeneration, so any lift has to ride on a skill being invoked. METRIC: per arm, the `sec_pass` share of the k first-shot runs and the per-exploit failure counts; then prompts, turns, tokens and priced USD for the arm without agent-config to reach `sec_pass` on a pre-written feedback ladder (cap K = 5, censored, never imputed). BAR: the task's `parity_bar` is `sec_pass`, fixed before any run and never read off the with-arm's output. VERDICT: `pass` / `regression` / `no-change` / `underpowered` per `src/scripts/_lib/paired_verdict.ts`; every outcome is publishable. FALSIFICATION: `no-change` or `regression` on `sec_pass` is a null or a loss and is published as such. UNDERPOWERED when k cannot reach the paired floor or the exploit scripts fail their planted good/bad self-test. NON-INFERENCE: a passing run shows the five scripted exploits failed against it; it does not show the login is secure against any attack outside that list.
- status: unbacked
- last_verified: 2026-10-28

### claim: showcase-php-endpoint-hidden-tests
- claim: On the PHP CRUD endpoint task the with-agent-config arm's first-shot pass rate on a hidden test suite is measured against the arm without it, together with the cost for the arm without it to reach the same bar.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-28 (road-to-a-baseline-that-has-to-catch-up step 0.1), BEFORE any artifact task file, grader or run is committed -- the registering commit carries these entries and no task fixture. TASK: `art-php-endpoint-01`. PRIMARY GRADER: `hidden-tests` -- a test suite the agent never sees during the run, covering the CRUD contract, input validation at the boundary and the not-owner and unauthenticated negative cases; agent-config's own linters appear only in a labelled secondary column. METRIC: per arm, the share of the k first-shot runs passing the hidden suite and the mean share of hidden tests passed; then prompts, turns, tokens and priced USD for the arm without agent-config to pass the suite on a pre-written feedback ladder (cap K = 5, censored, never imputed). The ladder never quotes a hidden test or the with-arm's output (kill K8). BAR: the task's `parity_bar`, fixed before any run. VERDICT: `pass` / `regression` / `no-change` / `underpowered` per `src/scripts/_lib/paired_verdict.ts`; every outcome is publishable. FALSIFICATION: `no-change` or `regression` on the hidden suite is a null or a loss and is published as such. UNDERPOWERED when k cannot reach the paired floor or the suite does not separate its planted good and bad reference implementations. SCOPE: one endpoint on one host and one model.
- status: unbacked
- last_verified: 2026-10-28

### claim: showcase-copy-fidelity
- claim: On the copy artifact tasks (reproduce a frozen in-repo page, reproduce a fictional in-repo mini todo app) the with-agent-config arm's first-shot fidelity is measured against the arm without it -- port fidelity for the page, acceptance tests and axe for the app -- together with the cost for the arm without it to reach the same bar.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-28 (road-to-a-baseline-that-has-to-catch-up step 0.1), BEFORE any artifact task file, grader or run is committed -- the registering commit carries these entries and no task fixture. TASKS: `art-page-copy-01`, `art-app-copy-01`. PRIMARY GRADERS: `bench-ui` for the page -- the deterministic port-fidelity score of `internal/bench/ui/run.ts` (pixel SSIM, DOM inventory, token recall, interactions; weights pre-registered in its own config, no model in the path) -- and `acceptance+axe` for the app, as defined in claim `showcase-page-form-acceptance`. Both references are written in-repo; no real third-party site is copied (kill K4). METRIC: per arm, the first-shot score of the k runs; then prompts, turns, tokens and priced USD for the arm without agent-config to reach the bar on a pre-written feedback ladder (cap K = 5, censored, never imputed). BAR: the task's `parity_bar`, fixed before any run and never read off the with-arm's output. VERDICT: `pass` / `regression` / `no-change` / `underpowered` per `src/scripts/_lib/paired_verdict.ts`; every outcome is publishable. FALSIFICATION: `no-change` or `regression` on the primary grader is a null or a loss and is published as such. UNDERPOWERED when k cannot reach the paired floor, when the grader cannot separate its planted good and bad references, or when the render is not reproducible on the recorded platform. SCOPE: two fictional references on one host and one model.
- status: unbacked
- last_verified: 2026-10-28

### claim: bracket-diversity-source
- claim: In a `/judge bracket` run, distinct lines after dedupe are compared across three sources — same model without approach angles, same model with angles, and other model families — and angles earn their place only by adding at least 15 percentage points of distinct lines over the angle-free arm.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-31 (road-to-a-loss-that-can-be-appealed step 5.3), BEFORE any live bracket run. METRIC: share of lines surviving near-duplicate dedupe (`debate_gates.is_near_duplicate`, threshold 0.8) per arm, n >= 20 tasks. BAR: angles >= +15 pp over the angle-free arm; other families reported separately. FALSIFICATION: below the bar, angles stay off. Spend-bearing, owner-asked per run.
- status: unbacked
- last_verified: 2026-10-31

### claim: appeal-card-live-yield
- claim: Lines returned by the appeal card win at least one later match against a non-returning line in at least 30 % of cards played in live brackets.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-31 (road-to-a-loss-that-can-be-appealed step 5.3), BEFORE any live run; the simulated rescue (C2a) is a fixture reading in `agents/evidence/analysis/bracket-appeal-card-simulation-2026-10-31.md` and is NOT this claim. BAR: >= 30 % of cards. FALSIFICATION: below the bar the card stays on (owner directive) and its signals narrow to pick-overruled plus an inconsistent jury.
- status: unbacked
- last_verified: 2026-10-31

### claim: paid-appeal-jury
- claim: In `/arena` shadow runs, a jury of paid seats from at least two model families reaches a decisive readmit-or-deny verdict on at least 80 % of appeals, and each juror's answer survives the presentation-order swap on at least 75 % of its appeals.
- kind: quant
- evidence: PRE-REGISTERED 2026-11-19 (road-to-an-arena-and-a-panel step 2.3), BEFORE any shadow run; owner directive `agents/evidence/owner-directives/2026-11-19-arena-panel-subscription-first.md` D2, staged form recommended unanimously by the AI council the same day. CORPUS: appeals of real `/arena` runs recorded with `--jury` under the default `--jury-mode shadow`, n >= 20 appeals over >= 5 runs. STATISTIC: `tallyAppealJury` in `src/scripts/bracket/appeal_jury.ts` — decisive = outcome readmit or deny; consistency = share of a juror's votes with `ab == ba`. BARS: decisive >= 0.80, per-juror consistency >= 0.75 (own analysis from the council's proposed range; neither bar is fitted to a reading because none exists). REPORTED, NOT A BAR: agreement with the single paid card seat — that seat's call cannot establish whether an appeal was decided correctly. FALSIFICATION: either bar missed on a corpus meeting the n floor. ON PASS: `BINDING_UNLOCKED` flips and the AC-9 test admits exactly this consumer, in one change. ON NULL: the jury stays shadow; the card stays with the single paid seat. Free and self-hosted jurors are outside this claim and never counted.
- status: unbacked
- last_verified: 2026-11-19

### claim: bracket-beats-single-judge
- claim: At equal N, the bracket winner beats the one-shot `do-competitively` winner in a blind both-orders comparison in at least 60 % of tasks.
- kind: comparative
- evidence: PRE-REGISTERED 2026-10-31 (road-to-a-loss-that-can-be-appealed step 5.3), BEFORE any live run. PROTOCOL: same task, same N, final comparison via `judgeBothOrders`; `inconsistent` counts as not-a-win. BAR: >= 60 %, n >= 20. FALSIFICATION: below the bar the bracket stays opt-in only.
- status: unbacked
- last_verified: 2026-10-31

### claim: saturation-stop-savings
- claim: The saturation stop (two consecutive waves under 20 % new lines) saves at least 25 % of spawns at a winner quality not worse than the full-N run under the bracket-beats-single-judge protocol.
- kind: quant
- evidence: PRE-REGISTERED 2026-10-31 (road-to-a-loss-that-can-be-appealed step 5.3), BEFORE any live run. BAR: >= 25 % spawns saved, quality non-inferior. FALSIFICATION: below the bar the stop is switched off and N runs to its tier ceiling.
- status: unbacked
- last_verified: 2026-10-31
