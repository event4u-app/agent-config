---
adr: 306
status: accepted
date: 2026-12-21
decision: a-fixed-reply-language-cascades-from-user-global
supersedes: —
superseded_by: —
phase: owner directive 2026-12-21
type: structural
reopen_policy: unclassified
protected_dimensions: none
provenance:
  kind: agentic
  agentic_mode: single
  decision_makers: [agent]
  human_directed: true
evidence:
  strength: E1
  basis:
    - agents/evidence/owner-directives/2026-12-21-fixed-reply-language.md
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
   the prompt was in. The injected text tells the agent to follow an explicit
   request for another language.
2. **The gate never refuses a reply in the configured language.** It refuses the
   other one only where it did before and the user's own prose was in the
   configured language. The pin records that as `owner_language`, decided without
   regard to the configured value, and keeps the whole-prompt reading apart from
   it as `prompt_language`, which is what the pin returns to without the setting.
3. **The key is on `MERGEABLE_KEYS`.** The language a person wants to be answered
   in is a fact about the person, not about one checkout, and `settings:set`
   writes it user-global; without the row that value would be dropped silently. A
   project value that names a language wins. An empty one means "not set here",
   because installs materialise the template default.
4. **Class A, `un-inferrable`.** The worst case is a reply in the wrong one of
   two languages, undone by changing one value.

The owner directed the setting and its behaviour (1 and 2). The key name, the
two pin fields, the `MERGEABLE_KEYS` row (3) and the class (4) are the
agent's technical choices.

## Consequences

- The gate does not recognise a request for another language. While the user's own
  latest prose is in the configured language, as when the request itself was, it
  may still refuse the requested reply, once per turn. Without the setting the same request is refused the
  same way; recognising requests is not part of this record.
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

One local measurement, hence `E1`. Over the transcripts touched in the 14 days
before 2026-12-21 on the owner's machine (956 files) there were 519 stop-hook
refusals of the shape `pinned reply language is "en" but the reply classifies as
"de"`. The last user-role prompt before them came from scheduled tasks at least
81 times, from merge-request reports at least 78, from CI monitor events at least
63 and from English review orders at least 62.

Its limits: one machine and one user; prompts were grouped by their first 45
characters and read off the top of the list, so the per-sender numbers are lower
bounds; it does not say how many refusals were wrong for another reason; and the
transcripts are not in this repository, so a clone cannot repeat it. The
directive and the count are recorded in basis 1.

## Alternatives

- **Exempting only the reports that had just caused it** — the smaller change the
  owner was offered beside the setting, and did not take.
- **More envelopes in `isSyntheticPrompt`** — covers the sender after it has
  already caused refusals, never the next one.
- **`language:` in `.agent-user.yml`** — already present in every profile as a
  description of the user, so reading it here would change behaviour for everyone
  without a choice.
- **Dropping the language detector** — also drops the refusals that are correct:
  an English reply to a German prompt.
