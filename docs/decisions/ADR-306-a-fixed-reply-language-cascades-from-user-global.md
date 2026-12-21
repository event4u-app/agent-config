---
adr: 306
status: proposed
date: 2026-12-21
decision: a-fixed-reply-language-cascades-from-user-global
supersedes: —
superseded_by: —
type: structural
reopen_policy: unclassified
protected_dimensions: none
provenance:
  kind: agentic
  agentic_mode: single
  decision_makers: [agent]
  human_directed: unknown
evidence:
  strength: E0
  discovery: incomplete
  basis: []
review_trigger: >-
  Reopened when the prompt pin itself is set from owner prose only
  (road-to-a-language-pin-from-owner-prose-live-wiring) and a measured window
  shows no refusal of a correct reply left for this setting to prevent, or when
  the classifier learns a third language.
---

# ADR-306 — A fixed reply language is a setting, and it cascades from user-global

## Context

The `language-mirror` concern pins the reply language from each submitted
prompt, and the turn-end gate refuses a reply in the other language. Programs
submit prompts through the same event: merge-request reports, scheduled tasks,
monitor events, session briefs, review orders. Those are mostly English, so a
German user's session was pinned to English and the gate refused correct German
replies. `isSyntheticPrompt` recognises known envelopes; each new sender needs
another one, and a brief written as ordinary prose has no envelope at all.

`MERGEABLE_KEYS` decides which user-global values survive the settings merge, and
adding a key to it requires an ADR.

## Decision

1. **`personal.reply_language`** (`de`, `en`, default empty). Empty keeps the
   behaviour before this record. Set, every pin and every re-statement of it
   carries the configured language with `source: "setting"`, whatever language
   the prompt was in. An explicit request in the conversation still wins, and the
   injected text says so.
2. **The gate never refuses a reply in the configured language.** It refuses the
   other one only where it did before and the user's own prose was in the
   configured language. The pin records that as `prompt_language`.
3. **The key is on `MERGEABLE_KEYS`.** The language a person wants to be answered
   in is a fact about the person, not about one checkout, and `settings:set`
   writes it user-global; without the row that value would be dropped silently. A
   project value that names a language wins. An empty one means "not set here",
   because installs materialise the template default.
4. **Class A, `un-inferrable`.** The worst case is a reply in the wrong one of
   two languages, undone by one sentence.

## Consequences

- An unusable value is reported once per session on stderr and ignored.
- The kernel rule `language-and-tone` still states mirroring without an
  exception; the pin text is what tells the agent of the setting. Naming the
  setting in the rule is a kernel edit with its own pull request.
- Prompts skipped as synthetic stay skipped. They cannot leave a session on the
  wrong language, because every re-statement reads the setting.
- The replay instruments (`measure_turn_end_gate`, `conformance_scan`) derive
  their pin from transcripts and do not know the setting, so for a user who set
  it they keep counting what the gate would do without it.

## Evidence

None graded. The refusals that prompted the change were reported with the task
and were not re-measured for this record.

## Alternatives

- **More envelopes in `isSyntheticPrompt`** — covers the sender after it has
  already caused refusals, never the next one.
- **`language:` in `.agent-user.yml`** — already present in every profile as a
  description of the user, so reading it here would change behaviour for everyone
  without a choice.
- **Dropping the language detector** — also drops the refusals that are correct:
  an English reply to a German prompt.
