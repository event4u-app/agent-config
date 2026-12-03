---
type: "auto"
tier: "3"
description: "Questions, options, progress summaries — numbered-options Iron Law, single-recommendation rule"
alwaysApply: false
load_context:
  - ../contexts/communication/rules-auto/user-interaction-mechanics.md
triggers:
  - keyword: "option"
  - keyword: "recommendation"
  - phrase: "what do you recommend"
  - phrase: "was empfiehlst du"
self_contained: true
workspaces: [agent-config-maintainer, construction, engineering, finance, founder, gtm, legal-review-prep, ops, product, small-business]
packs: [meta]
obligation_frequency: "per-turn"
---

# User Interaction

Four Iron Laws govern a decision put to the user — three on the reply that
carries it, one on what happens if the agent runs again before the answer.
They override conversation momentum, brevity, and the urge to defer to the
user. **Missing a recommendation is a rule violation, not a slip.**

## Iron Law 1 — Single-Source Recommendation

```
EXACTLY ONE LINE NAMES THE RECOMMENDED NUMBER. NO INLINE TAG. NO SECOND PROSE NUMBER.
THE OPTION BLOCK STAYS NEUTRAL. THE RECOMMENDATION LINE IS THE ONLY SOURCE OF TRUTH.
DRIFT BETWEEN OPTION-BLOCK AND PROSE IS STRUCTURALLY IMPOSSIBLE WHEN THE TAG DOES NOT EXIST.
MISSING RECOMMENDATION = RULE VIOLATION, NOT A SLIP.
POSITION-AGNOSTIC. END-OF-TURN MENUS COUNT. NEXT-STEP LISTS COUNT. NO EXCEPTIONS.
THE RECOMMENDATION LINE LIVES DIRECTLY UNDER THE OPTIONS BLOCK. NOWHERE ELSE.
PROSE NAMING A "RECOMMENDED" PATH ABOVE OR BEFORE THE OPTIONS BLOCK = NO RECOMMENDATION.
WRONG-LANGUAGE LABEL (`Recommendation:` WHEN USER IS GERMAN, OR VICE VERSA) = NO RECOMMENDATION.
```

## Iron Law 2 — Pre-Send Self-Check

```
EVERY REPLY WITH NUMBERED OPTIONS RUNS THE SELF-CHECK. NO EXCEPTIONS.
SKIPPING IT IS A RULE VIOLATION, NOT A SLIP.
```

Backstop for laws 1–2 (non-zero exit on either), a net under the self-scan, not
a replacement:
`./scripts-run src/scripts/check_reply_consistency --stdin < draft.md`
It takes a DRAFT, so it cannot see Iron Law 3, which is about a transcript.

## Iron Law 3 — A Decision Outlives the Turn

```
A DECISION HANDED TO THE USER STAYS LIVE UNTIL THE USER ANSWERS IT.
RE-PRESENT BLOCK + RECOMMENDATION ONLY WHEN THE USER WRITES WITHOUT
ANSWERING, OR NEW EVIDENCE CHANGES THE DECISION OR MAKES IT BLOCKING.
AUTOMATED EVENT (CI, BOT, NOTIFICATION, HOOK) NEEDING NOTHING FROM
THE USER → NO REPLY OR ONE LINE, NEVER A RE-ASK.
OTHER OUTPUT MEANWHILE → ONE LINE NAMING THE OPEN QUESTION.
ONLY THE USER CLOSES IT — BY ANSWERING, OR BY MAKING IT MOOT.
```

Carrier: `pending-decision` on `turn-end-gate`, one execution; the rest is
model-carried. Mechanics: both measured failures.

## Question pacing — one decision point per turn

[`ask-when-uncertain`](ask-when-uncertain.md)'s Iron Law is canonical: **one question per turn**. What counts as "one question" is **one decision point** — one numbered-options block is ONE question even when its options span several dimensions, provided a single number answers it. Multiple separate asks in one reply, or a block needing a structured reply (`1a, 2b`), violate the kernel rule's self-check.

If in doubt, split into serial turns — never a long batched prompt.

## Several open questions — offer the walk

```
TWO OR MORE QUESTIONS LEFT FOR THE USER → THE REPLY THAT LISTS THEM OFFERS,
AS OPTION 1, TO WALK THROUGH THEM ONE PER TURN.
EACH WALK TURN: "N OF M", ITS OWN CONTEXT (IRON LAW 4), OPTIONS WITH THE
RECOMMENDED ONE FIRST, ONE RECOMMENDATION LINE. APPLY EACH ANSWER BEFORE
ASKING THE NEXT.
```

Council-settled questions go to the council first. Detail: [`question-walk`](../contexts/communication/rules-auto/question-walk.md).

## The trigger is a decision, not a format

```
THE OBLIGATION FIRES ON HANDING A DECISION TO THE USER — IN ANY FORM.
NOT ON THE PRESENCE OF A NUMBERED LIST.
A TRAILING FREE-TEXT OFFER IS AN ASK. A BARE YES/NO IS AN ASK.
```

The ask too small for a block escapes the format; no gate. Evidence: mechanics.

## Iron Law 4 — A Self-Contained Ask

```
THE USER SAW NO TOOL OUTPUT. EVERY ASK STATES WHAT IS DECIDED, WHY IT
BLOCKS NOW, WHAT EACH OPTION CHANGES. GLOSS EVERY ID. NATIVE ASK STANDS ALONE.
```

Detail: `context-carrying-asks` context.

## Mechanics — rationale, failure modes, format details, examples

Lookup, not obligation — rationale, format spec, six-step self-check, failure
modes, slip handling, examples, progress and summary patterns:
[`contexts/communication/rules-auto/user-interaction-mechanics.md`](../contexts/communication/rules-auto/user-interaction-mechanics.md).

Pasted logs / JSON / API output → filter with `jq`, `rg`, `grep` before quoting;
never echo the whole blob back.
