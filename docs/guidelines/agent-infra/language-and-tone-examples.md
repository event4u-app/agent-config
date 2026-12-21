# language-and-tone — examples and failure modes

> Reference companion to [`dist/agent-src/rules/language-and-tone.md`](../../../src/rules/language-and-tone.md).
> Pulled out so the always-active rule stays under its character budget.
> Linked from the rule via the **Examples** section; agents do not load this file
> automatically, only when they want concrete demonstrations or are debugging a
> language-mirroring drift.

## Failure modes to watch for

- Drafting reply in English first, then "translating the intro" → English
  phrasing with German words. Draft in target language from the first token.
- Copy-pasting English option labels from `.md` sources without translating.
- Mixing languages inside a table or bullet list because "the technical term
  is English" — surrounding prose must still mirror. Keep proper nouns and
  code identifiers as-is; translate everything else.
- Assuming English because "the codebase is English" — codebase language ≠
  conversation language.
- Mirroring the **open file** the IDE reports — open files are background
  context, not chat messages.
- Mirroring the **roadmap or ticket** being executed — artefacts are English
  by `.md` rule; chat language is whatever the user wrote.

## A fixed reply language — `personal.reply_language`

Mirroring assumes the user typed the prompt. Sessions that also receive prompts
from programs — a report, a scheduled task, a brief from another session, mostly
in English — break that assumption, and the language pin would follow the
program. A user who wants one language regardless sets it once:

```yaml
# ~/.event4u/agent-config/settings/.agent-settings.yml
personal:
  reply_language: de   # de | en; empty = mirror each prompt
```

- Every language notice then names that language and says the setting fixed it,
  including the re-statements after a compaction and after a long tool block.
- The turn-end gate never refuses a reply in the fixed language. It refuses the
  other one only when the user's own prose was in the fixed language.
- The agent is told to follow an explicit request for another language. The gate
  does not recognise such a request: while the user's own latest prose is in the
  fixed language, as when the request itself was, it may still refuse the
  requested reply, once per turn.
- A project value wins over the user-global one; an empty project value does not.
- Any other value is reported once per session and ignored.

## `.md` example labels — wrong vs correct

The agent translates option labels to the user's language **at runtime**.
The `.md` source files are the English blueprint — they define WHAT to say,
not in which language.

**Wrong** (German in `.md`):

```
> 1. Interaktiv — bei jedem Kommentar nachfragen
> 2. Automatisch — alle selbstständig abarbeiten
```

**Correct** (English in `.md`):

```
> 1. Interactive — ask before each comment
> 2. Automatic — handle all independently
```

Same rule applies to: example prompts and questions, template placeholders,
ASCII art labels in formatted output blocks, table headers and content.

## Quoted user-input examples — same rule, with one labeled exception

Common drift pattern: a rule documents trigger phrases the agent should
recognize and writes them as quoted German examples inside English prose.
**Not allowed**, even when demonstrative.

**Wrong** (DE quote embedded in EN prose):

```md
Single-decision delegation ("für diesen Schritt entscheide du") →
handle that step autonomously.

A standing "arbeite selbstständig" never lifts the floor.
```

**Correct** — two ways:

1. **Translate to English.** Trigger recognition is semantic; the agent
   matches intent across languages regardless of the example.
   `("you decide for this step")` works as well as the German.
2. **Use a labeled `DE: … · EN: …` anchor list** when the multilingual
   nature of recognition is the point:

   ```md
   - DE: "arbeite selbstständig" · "frag nicht jedes Mal" · "tue es einfach"
   - EN: "work autonomously" · "don't ask" · "just do it"
   ```

The labeled-anchor block is the **only** allowed location for German prose
in an English `.md` file. Body text, example sentences, prompt templates,
agent-rendered strings, and failure modes must be English. Reference
established phrases abstractly later (e.g. "a standing autonomy directive")
and link back to the anchor block.

## Pre-send gate — filler-phrase blocklist

The pre-send confirm step (Step 4 of the rule's gate) checks for
language-of-target-mismatched opening phrases. The blocklist:

- **English filler that must NOT open a German reply:** `Let me`,
  `Now`, `Found`, `Confirmed`, `OK`, `Alright`, `Here's`, `So`.
- **German filler that must NOT open an English reply:** `Lass mich`,
  `Jetzt`, `Gefunden`, `Bestätigt`.

If the first sentence starts with one of these in the wrong language,
rewrite the whole reply.

## CLI / icon spacing rules

- Two spaces after `❌`, `✅`, `⚠️` in CLI output.
- One space for other icons.
- One blank line max; no double / triple blanks.
- File ends with exactly one newline.

## `.md` files — pre-save detection heuristic

Before saving any `.md` under `.augment/`, `dist/agent-src/`,
`.agent-src.uncondensed/`, or `agents/`, scan the body for:

- Umlauts (`ä`, `ö`, `ü`, `Ä`, `Ö`, `Ü`, `ß`) **outside** fenced code,
  paths, or `DE: … · EN: …` anchor blocks.
- German function words: `für`, `nicht`, `dass`, `wenn`, `sollte`,
  `werden`, `arbeite`, `selbstständig`, `jetzt`, `einfach`, `weiter`,
  `lösche`, `frag`, `schreib`, `mach`.
- Non-English quoted phrases in body text.

Any hit → translate to English, OR move to a `DE: … · EN: …` anchor
block (the only allowed German location).

## Generated `.md` — fix the generator, never the page

When a `.md` page is produced by a generator (e.g. `docs/value.md` from
`scripts/render_value_md.ts`, the catalogs from the index/catalog
generators), German lives in the **generator's source strings** or the
data it reads — fix it there so the page regenerates English. Hand-edits
to a generated page are overwritten on the next regen. If a generated
page legitimately carries German (e.g. catalogs echoing skill-description
**trigger-phrase examples**), the page belongs **outside** the docs
language gate — scanning a derived artefact is the wrong layer; the source
artefact is what the relevant linter checks.

## Sanctioned escapes for genuinely-required German

Two — and only two — escapes are allowed when a line must carry German:

1. **Labeled `DE: … · EN: …` anchor** — the only location for German
   *prose* (a translated passage shown alongside its English).
2. **Per-line `<!-- md-language-check: ignore -->` marker** — for a single
   line that quotes a German **trigger-phrase example** (illustrating
   German-input handling) or a **verbatim provenance quote** (an
   immutable historical citation, e.g. the original user ask in an ADR).

The marker is line-scoped and auditable. Never scatter it through a
generated file to silence the linter — fix the generator instead. Both
escapes are recognized by `scripts/check_md_language.ts`.
