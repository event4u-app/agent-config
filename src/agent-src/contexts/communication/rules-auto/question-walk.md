# Question walk — mechanics

Lookup material for the "Several open questions" section of the
[`user-interaction`](../../../rules/user-interaction.md) rule. Split out of
[`user-interaction-mechanics`](user-interaction-mechanics.md) to stay under the
per-file depth budget.

**Why.** A reply that lists several open questions at once — owner decisions
on a roadmap, findings to accept or drop, open points after a council run —
hands the user a wall to answer in one go. Asked one per turn, each with its
context, its options and a recommendation, the same questions were answered
one number at a time (owner feedback, 2026-12-03: seven roadmap findings,
seven answers, six of them a single digit, no counter-question). The batch the user cannot answer
in one go comes back as "ask me about each one, one at a time".

## When it fires

Two or more questions are left for the user to decide, and the reply that
first reports or lists them is being written. Questions the council can
settle go there first ([`decision-revisit-gate`](../../../rules/decision-revisit-gate.md));
the walk covers only what is left for the user. One question left → ask it,
no offer.

## The offer — in the listing reply

The reply that lists the open questions keeps the list short (one line per
question) and ends with one numbered-options block whose first option is the
walk:

```
1. Go through them one at a time — each with its context, options and a recommendation.
2. Answer them here in one reply.
3. Leave them open for now.
```

The recommendation line names 1 unless the questions are so small that one
reply settles them all. The user may also start a walk unprompted ("ask me one by
one", in any language) — that is the same choice, made without the
offer.

## The walk — one question per turn

Each turn of the walk carries exactly one question, and every question:

1. **Names its place:** `Question 3 of 7` (in the user's language) and a
   one-line title.
2. **Carries its own context** (Iron Law 4): what is decided, where it comes
   from (file and line, finding, council member), why it is open, glossed in
   plain words. The user saw none of the reading behind it.
3. **Offers numbered options, the recommended one first**, each saying what it
   changes, including a "leave it as it is" option where that is a real
   choice.
4. **Ends with the recommendation line** and the reason in one clause
   (Iron Law 1).

Between questions:

- **Apply the answer before asking the next**, and open the next turn with one
  line on what landed (file, step, what changed). An answer that only gets
  recorded at the end is lost when the walk stops halfway.
- **A free-text answer narrows or replaces the options** — apply what the
  user wrote, say how it was read, and carry the narrowing into later
  questions it touches.
- **An answer that settles or changes a later question** removes or rewrites
  that question; the count updates (`Question 4 of 6`).
- **The user may stop at any time.** The questions still open are listed once,
  one line each, and stay open; they are not re-asked unprompted (Iron Law 3).

After the last answer: one end-summary of what changed per question, and the
questions that remain with someone else (owner-only, external).

## What does not change

One question per turn ([`ask-when-uncertain`](../../../rules/ask-when-uncertain.md)),
one recommendation line, no commit offer inside the walk
([`commit-policy`](../../../rules/commit-policy.md)). The walk is the format for
questions the user owns; it never routes an owner-only decision past the user,
and it never turns a question the context already answers into one
([`no-cheap-questions`](../../../rules/no-cheap-questions.md)).
