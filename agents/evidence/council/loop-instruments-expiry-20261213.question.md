<!-- evidence-type: analysis -->

# Decision — three experimental loop instruments whose exemption lapsed on 2026-12-12

You are an independent reviewer for the `event4u/agent-config` repository. `check_gate_reachability` reds because three instruments declared `status: experimental` in `src/config/loop-surfaces.yaml` passed `expires: 2026-12-12`. The gate offers two moves: decide (wire the instrument, or delete it with its tests and inventory entry), or move the date with a reason in `note:`. Decide each instrument separately.

Question, per instrument (`rejectedTacticRepeat`, `compareTriggers`, `earlierArm`): DELETE (function, its tests, its inventory entry, and the prose that points at it) or EXTEND (to which date, with which reason, and what must be true by then)? Wiring today is not on the table for `compareTriggers`/`earlierArm` — their input does not exist. Weigh the owning roadmaps' own stated conditions below. Give one verdict per instrument with the evidence for it.

## Facts (read on 2026-12-13, origin/main 714b226cb)

- Each symbol appears in `src/` exactly once (its declaration); callers are tests only: `tests/contracts/rejected_tactic_repeat.test.ts`, `tests/scripts/_lib_capsule_trigger.test.ts`.
- `capsule_trigger.ts` is 124 lines; `loop_guards.ts` is 187 lines and also exports live instruments (`StallSignal`, `stallSignal`).
- `docs/CLAIMS.md:800` and `docs/proof.md:516` carry a PRE-REGISTERED, `unbacked` claim `worker-capsule-trigger-arm` (2026-08-09) that compares the two capsule-trigger arms; deleting `compareTriggers` leaves that claim with no instrument.
- Nothing has been run on these since 2026-09-13. The stub below was due for review on 2026-12-01 and its step 1 is still open; no replay report exists in the tree.

## The inventory entries

~~~yaml
# instruments: an exported helper a surface is meant to CALL.
#
# The reach question applies only here. A surface is reached by being bound;
# an instrument is reached by being called, and only the second is answerable
# by counting occurrences of a symbol.
#
# An instrument is DEAD when its symbol appears in `src/` exactly once — its
# own declaration. `tests/` is outside `src/` and therefore outside the count
# by construction: a test-only caller is precisely the state this detects.
#
#   status: experimental   exempts it from the reach requirement
#   expires: YYYY-MM-DD    REQUIRED under that status; a past date reds the
#                          gate. An exemption without a deadline is the same
#                          dead code wearing a label.
# ---------------------------------------------------------------------------
instruments:
  # --- The two open instances this inventory was built to make findable. ---
  rejectedTacticRepeat:
    file: src/scripts/_lib/loop_guards.ts
    role: >-
      Identity-keyed repeat suppression, built for the withdrawn
      run_continuation_hook. Catches what a numeric stall detector cannot see:
      the same rejected tactic retried while the surrounding prose changes every
      time.
    status: experimental
    expires: '2026-12-12'
    note: >-
      Deliberately not wired, and its prospective consumer is now GONE. It was
      the continuation hook, withdrawn on its own pre-registered kill date by
      road-to-what-was-built-and-never-ran Phase 4 — so the original reason for
      not wiring it (do not give that hook a new refusal rung before it has
      demonstrably engaged more than once) has been overtaken rather than
      satisfied. The expiry stands unchanged at the date the question comes
      back; what comes back with it is now whether this instrument has any
      consumer at all, which no roadmap owns and which this entry does not
      decide.

  compareTriggers:
    file: src/scripts/_lib/capsule_trigger.ts
    role: >-
      Shadow comparison of two capsule-emission arms — token watermark against
      novelty saturation — reporting where each WOULD have fired.
    status: experimental
    expires: '2026-12-12'
    note: >-
      It cannot be wired today and faking it is forbidden by the tree's own
      recorded position. It needs StepObservation[] — per-step token counts AND
      per-step surfaced terms — and no payload this tree has observed carries
      either. subagent_ledger_hook.ts says so in as many words, citing this very
      module: "inventing a proxy is the move capsule_trigger.ts refuses".

  earlierArm:
    file: src/scripts/_lib/capsule_trigger.ts
    role: Which of the two compareTriggers arms fired first, for the paired comparison.
    status: experimental
    expires: '2026-12-12'
    note: Same input gap as compareTriggers — it consumes that function's output.

~~~

## Owner of rejectedTacticRepeat — agents/roadmaps/stubs/road-to-a-stall-the-replay-measures.md (step 1)

~~~markdown
---
complexity: lightweight
review_by: 2026-12-01
---

# Stub: a stall the replay measures

> **Stub — not active work.** Trigger: **2026-12-01** at the latest, because the
> `rejectedTacticRepeat` entry in `src/config/loop-surfaces.yaml` expires on
> 2026-12-12 and states that no roadmap owns the question after it. This stub
> is that owner. Source: `agents/tmp.old/inbox-2026-11-m/` T2 (0.1, 0.2, 2.1-2.3, 4.1-4.3).

## 1. Wire or delete `rejectedTacticRepeat` before 2026-12-12

- Offline replay first: a `--loops` reading over the local transcript store,
  fingerprint = tool + canonical input + result digest, waits and polls
  (`sleep`, `ci_settle`, `gh pr checks`, `gh run watch`) excluded; report
  sessions, calls, 2/3/4-repeat streaks, the store window, at most 10 digests.
- At least one hand-confirmed real loop → wire it into `context_hygiene_hook`
  as a shadow verdict (nothing to the model). Otherwise delete the function,
  its contract test and its `loop-surfaces.yaml` entry, and say in
  `context-hygiene` that tool-loop detection is model-carried.
- Fail: the expiry is extended without the replay report.

## 2. Pipe-masked exit codes
~~~

## Owner of compareTriggers / earlierArm — agents/roadmaps/later/road-to-worker-generation-recycling.md step 1.3

~~~markdown
      <!-- orchestration_record: capsule_emitted, capsule_entries — counts and
           enums only, a capsule's content never reaches telemetry.
           The three trigger-comparison fields this comment used to list were
           removed on 2026-09-13; see the correction under 1.3. -->
- [ ] 1.3 Second trigger arm, same instrument: novelty-per-step saturation
      (term-frequency, no embeddings). Log the step at which each trigger WOULD
      have fired. The hypothesis is that a worker near budget should have
      stopped earlier, not summarised harder.
      <!-- verify: npx vitest run tests/scripts/_lib_capsule_trigger.test.ts -->
      <!-- CORRECTED 2026-09-13 from [x] to [ ], by road-to-reachable-loop-instruments 2.3.
           The arm is BUILT and TESTED; it is not LOGGING, and this step asks for the log.
           Found on 2026-09-11 and reproduced on 2026-09-13:
             grep -rho '\bcompareTriggers\b' src/ | wc -l  →  1
             grep -rho '\bearlierArm\b'      src/ | wc -l  →  1
           Each appears in `src/` exactly once — its own declaration in
           `_lib/capsule_trigger.ts` — with callers only in
           tests/scripts/_lib_capsule_trigger.test.ts. There is no production importer, and
           the only other mention anywhere in `src/` is a prose comment at
           subagent_ledger_hook.ts:519.
           It is not wireable today, and that is the substantive finding rather than an
           oversight: `compareTriggers` needs `StepObservation[]` — per-step token counts AND
           per-step surfaced terms — and no payload this tree has observed carries either.
           The ledger hook says so in as many words, citing this very module: "inventing a
           proxy is the move capsule_trigger.ts refuses".
           The instrument is now declared `status: experimental` with `expires: 2026-12-12`
           in src/config/loop-surfaces.yaml, so it is a dated deferral rather than dead code
           wearing a label, and `check_gate_reachability --gate` reds on it once that date
           passes. Step 1.2's three telemetry fields were removed in the same change: a flag
           nothing can compute is not a measurement. -->
- [x] 1.4 Pre-register in `docs/CLAIMS.md` BEFORE any capsule is read: capsule
      quality is scored on a fixed rubric; the 80 %-trigger and the saturation
      trigger are compared on paired samples; a trigger that does not beat the
      other by a stated margin is not adopted, and both losing is a publishable
~~~

## src/scripts/_lib/capsule_trigger.ts

~~~ts
/**
 * Capsule-emission triggers — the two arms Phase 1 compares in shadow
 * (road-to-worker-generation-recycling).
 *
 * Pure, no-I/O. Two candidate answers to "when should a worker hand off?":
 *
 *   - **watermark** — cumulative tokens reach `CAPSULE_WATERMARK_FRACTION` of
 *     the stop-loss budget (`worker_budget.ts`). Cheap, already instrumented,
 *     and indifferent to whether the worker is still learning anything.
 *   - **saturation** — novelty per step, by term frequency, falls below a
 *     threshold. The hypothesis it encodes: a worker near its budget should
 *     have stopped EARLIER, not summarised harder — a worker that has stopped
 *     surfacing new terms is done discovering regardless of its token count.
 *
 * Deliberately term-frequency only. Embeddings would add a model dependency,
 * a similarity threshold nobody can defend, and a second thing to explain when
 * the arm loses — and the arm has to be able to lose cheaply for the shadow
 * comparison to mean anything.
 *
 * NOTHING ACTS ON THESE. Phase 1 logs the step at which each trigger WOULD have
 * fired and the worker runs to stop-loss exactly as before, so the measurement
 * is not confounded by the mechanism it is measuring.
 */

import { CAPSULE_WATERMARK_FRACTION } from './worker_budget.js';

/** Trailing steps averaged before saturation can fire. */
export const SATURATION_WINDOW = 3;
/** Mean novelty below this over the window = saturated. */
export const SATURATION_THRESHOLD = 0.2;

/** One observed worker step. `terms` is whatever the step surfaced — paths, symbols, words. */
export interface StepObservation {
    /** Tokens this step consumed (per-step, not cumulative). */
    tokens: number;
    /** Terms surfaced by this step. Normalised and deduped internally. */
    terms: string[];
}

export interface TriggerComparison {
    /** Steps observed. */
    steps: number;
    /** 1-based step at which the token watermark was crossed; null = never. */
    watermark_step: number | null;
    /** 1-based step at which novelty saturated; null = never. */
    saturation_step: number | null;
    /** Per-step novelty ratio (new terms / distinct terms in that step). */
    novelty: number[];
    /** Cumulative tokens after each step. */
    cumulative_tokens: number[];
}

/** Lowercase, strip surrounding punctuation. No stemming — a stemmer is a second thing to defend. */
function normalise(term: string): string {
    return term.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

function distinctTerms(terms: string[]): Set<string> {
    const out = new Set<string>();
    for (const raw of terms) {
        if (typeof raw !== 'string') continue;
        const t = normalise(raw);
        if (t.length > 0) out.add(t);
    }
    return out;
}

/**
 * Run both arms over an observed step sequence and report where each WOULD
 * have fired. Both may be null (neither fired) — which is a publishable result,
 * not a failure of the instrument.
 */
export function compareTriggers(steps: StepObservation[], budget: number): TriggerComparison {
    const watermark = Math.floor(budget * CAPSULE_WATERMARK_FRACTION);
    const seen = new Set<string>();
    const novelty: number[] = [];
    const cumulative_tokens: number[] = [];
    let cumulative = 0;
    let watermark_step: number | null = null;
    let saturation_step: number | null = null;

    for (const [i, step] of steps.entries()) {
        cumulative += Number.isFinite(step.tokens) ? step.tokens : 0;
        cumulative_tokens.push(cumulative);
        if (watermark_step === null && budget > 0 && cumulative >= watermark) {
            watermark_step = i + 1;
        }

        const terms = distinctTerms(step.terms ?? []);
        let fresh = 0;
        for (const t of terms) {
            if (!seen.has(t)) {
                fresh += 1;
                seen.add(t);
            }
        }
        // A step that surfaced nothing is fully saturated by definition: it
        // learned nothing. Scoring it as 1.0 ("all new") would let an idle
        // worker look maximally productive.
        novelty.push(terms.size === 0 ? 0 : fresh / terms.size);

        if (saturation_step === null && novelty.length >= SATURATION_WINDOW) {
            const window = novelty.slice(-SATURATION_WINDOW);
            const mean = window.reduce((a, b) => a + b, 0) / window.length;
            if (mean < SATURATION_THRESHOLD) saturation_step = i + 1;
        }
    }

    return { steps: steps.length, watermark_step, saturation_step, novelty, cumulative_tokens };
}

/**
 * Which arm fired first, for the paired comparison in `docs/CLAIMS.md`
 * (`worker-capsule-trigger-arm`). `null` = neither fired; `'tie'` = same step.
 */
export function earlierArm(c: TriggerComparison): 'watermark' | 'saturation' | 'tie' | null {
    const w = c.watermark_step;
    const s = c.saturation_step;
    if (w === null && s === null) return null;
    if (w === null) return 'saturation';
    if (s === null) return 'watermark';
    if (w === s) return 'tie';
    return w < s ? 'watermark' : 'saturation';
}
~~~

## rejectedTacticRepeat in src/scripts/_lib/loop_guards.ts

~~~ts
162:export function rejectedTacticRepeat(
163-    history: readonly TacticAttempt[],
164-    window: number = SUPPRESSION_WINDOW,
165-    threshold: number = SUPPRESSION_REPEATS,
166-): RepetitionSignal {
167-    const recent = history.slice(-window);
168-    const counts = new Map<string, number>();
169-    for (const a of recent) {
170-        if (!a.rejected) continue;
171-        counts.set(a.tactic_id, (counts.get(a.tactic_id) ?? 0) + 1);
172-    }
173-
174-    let worst: string | null = null;
175-    let worstCount = 0;
176-    for (const [id, n] of counts) {
177-        if (n > worstCount) {
178-            worst = id;
179-            worstCount = n;
180-        }
181-    }
182-
183-    if (worst !== null && worstCount >= threshold) {
184-        return { suppress: true, tactic_id: worst, repeats: worstCount };
185-    }
186-    return { suppress: false, tactic_id: null, repeats: worstCount };
187-}
~~~
