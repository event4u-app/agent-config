<!-- evidence-type: analysis -->

# Owner directive — a setting for a fixed reply language

| Field | Value |
|---|---|
| Ordered by | the repository owner, in chat |
| Date | 2026-12-21 |
| Scope | a setting that fixes the reply language, and the behaviour of the language notice and the turn-end gate under it |
| Grants by itself | the feature. It lowers no test, CI gate or Hard-Floor obligation |

**Context.** The owner reported that the refusal of a correct German reply after
an English program-written message kept coming back. Two ways out were offered in
chat: a setting that fixes the reply language whoever sends the message, with an
explicit request for another language still applying, or the smaller change of
exempting only the one kind of message that had just caused it.

Owner, verbatim:

> Ja, bauen <!-- md-language-check: ignore -->

**What it does not cover.** The key name `personal.reply_language`, the
`prompt_language` field on the pin, the `MERGEABLE_KEYS` row and class A are the
agent's technical choices. The owner was not asked about them.

**How this was recorded.** The exchange took place in the session that ordered
the work. That session passed the offer and the answer on to the agent that
wrote this file.

## The count behind it

Taken by the ordering session over the transcripts touched in the 14 days before
2026-12-21 on the owner's machine (956 files): **519** stop-hook refusals of the
shape `pinned reply language is "en" but the reply classifies as "de"`. The last
user-role prompt before the refusal was

| Sender | Refusals, at least |
|---|---|
| scheduled tasks | 81 |
| merge-request reports from an orchestration tool | 78 |
| CI monitor events | 63 |
| English review orders | 62 |

Limits: one machine and one user. Prompts were grouped by their first 45
characters and read off the top of the list, so the per-sender numbers are lower
bounds and the other 235 refusals are not attributed. The count does not say how
many refusals were wrong for another reason, or right. The transcripts are not in
this repository, so a clone cannot repeat it.
