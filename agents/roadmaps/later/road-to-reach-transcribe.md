---
complexity: lightweight
status: ready
parent_roadmap: road-to-gated-reach
---

# Roadmap: Reach — audio transcription when no caption track exists

> The fallback below YouTube captions. Parked behind a blocker that has not been
> reached, because the layer above it has not even been exercised yet.

> **Arrivals:** 3 — latest `inbox-2026-12-h` (2026-12-06, platform repository round): 37 German videos through `media:bundle`; the local rung exists (`runAsr`, `src/scripts/media_bundle.ts:803-820`) but stayed silent without `AGENT_CONFIG_ASR_MODEL`, and once a model was set by hand it would have decoded German as English — `whisper-cli` defaults to `-l en` and the call passes no `-l` (l. 814). Rescued by a manual `whisper-cli -l de` pass. The "parked because the primary never ran" premise below is overtaken: rung 2 ships; its defects are open work, not this file's blocker. Escalated to the owner at this third arrival; answered 2026-12-06 (AC-T = 2): the file stays in `later/`, the defect step below is open outside the blocker.
> Earlier: `inbox-2026-11-q` (2026-11-03): the same failure a second time — the speech model download was refused by a proxy, no caption track, rescued by burned-in captions; the rung-2 probe still looks for `whisper-cli`/`whisper` only (`src/scripts/media_bundle.ts:512`), so an installed `faster-whisper` with a local model stays invisible. Earlier: `inbox-2026-10-ao` (2026-10-25): a video task failed at speech recognition (model download refused by a proxy) and was rescued only by burned-in subtitles. That is the resume trigger in its pure form — no caption track, not an install. `road-to-a-post-the-analysis-can-watch` 2.4 builds the ladder this file is rung 2 of.

## Open now, outside the blocker (round `inbox-2026-12-h`)

- [ ] **Speech in the speaker's language.** `runAsr` passes `-l auto` to `whisper-cli`
      (and `--language` to `whisper` only when a language is known), a `--lang <code>`
      flag on `media:bundle` wins, and `context.md` names the language used. The
      missing-model message in `unavailable.md` and `analyze:post` names
      `AGENT_CONFIG_ASR_MODEL` and one download line for a model file.
      verify: red first — a fake runner records the argv and fails while `-l` is absent;
      then a German fixture clip yields German words and `context.md` says `language: de`
      (or `auto`), and `--lang en` is passed through unchanged.

## Why this is parked, not open

`youtube-transcripts` is itself **parked, unexercised** — `yt-dlp` is absent and
the package never auto-installs. So the caption path has not failed; it has not
run. Building a transcription fallback for a path whose primary has never been
tried would be building for an imagined failure.

Transcription also changes the cost shape entirely: captions are a text download,
transcription is compute or a paid API per minute of audio. That is a different
decision, not a deeper version of the same one.

## Resume trigger

A video task that fails **specifically** because no caption track exists — not
because `yt-dlp` is missing (that is an install), not because the JS runtime is
unconfigured (the doctor reports that as `not-ready` with a fix command), and not
because extraction broke (that is a pin bump). The distinction matters: three of
those four look identical to a caller and only one of them justifies this file.

## What it would have to solve

- A transcription backend, pinned and human-installed, or a paid API with an
  explicit spend gate.
- Honest output labelling: a machine transcript is not a caption track, and a
  summary built on one must say which it used.
- The dedup rule already documented for auto-captions does **not** apply here —
  transcripts have different failure modes (speaker confusion, terminology), and
  those need naming before the channel ships.

## See also

- `docs/guides/gated-platform-reads.md` § YouTube — the primary path and its states.
- `internal/bench/gated-reach/VERDICT.md` § youtube-transcripts — why it is parked, not scored.
