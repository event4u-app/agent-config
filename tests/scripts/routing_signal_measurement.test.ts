/**
 * Step 5.1 of road-to-governed-harness-evolution — the body-signal measurement.
 *
 * Four things need a guard, and only one of them is the number.
 *
 * 1. THE SEAL. The holdout corpora frozen in
 *    `agents/evidence/analysis/trigger-corpus-holdout-2026-08-30.md` must not
 *    be read by an analyzer authored in Phase 5. The loader skips them from the
 *    directory NAME, before any read, and the first block asserts that no case
 *    from a holdout skill reaches the measurement.
 *
 * 2. THE VERDICT FUNCTION. It was pre-registered with an ORDER — power floor,
 *    then guard, then primary — and the order is load-bearing: on inputs where
 *    the primary is met AND the guard is breached, a verdict function that
 *    checked the primary first would return `signal`. That combination is
 *    pinned against CHOSEN inputs through `verdictOf`.
 *
 *    It used to be pinned against the live run, which happened to be such a
 *    case. That was a property of the CORPUS, not of the code, and the corpus
 *    grows whenever a skill gains a trigger file: on 2026-10-04 one such growth
 *    moved delta-recall 5.128 -> 4.608, the live run stopped discriminating,
 *    and the ordering was left guarded by nothing. The bars were NOT touched —
 *    re-tuning a bar to a result is the move this file exists to prevent. The
 *    witness moved off the corpus instead, where no future growth can remove
 *    it, and the live run is now asserted for what it actually shows.
 *
 * 3. THE PUBLISHED VERDICT REPRODUCES. Step 6.5 derives its input set from the
 *    committed verdict file. A verdict nobody recomputes is a verdict nobody
 *    has checked — the failure mode the holdout pin already had once.
 *
 * 4. NON-VACUITY. A measurement over an empty catalogue or an empty corpus
 *    exits green and means nothing, so the sizes are asserted first.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
    HOLDOUT_CEILING,
    corpusSkills,
    legacyShaped,
    loadCatalogue,
    loadTrainCases,
    partitionOf,
    termIndex,
    topK,
} from '../../src/scripts/_lib/routing_corpus.js';
import {
    FALSE_ACTIVATION_GUARD_PP,
    K,
    POWER_FLOOR_DISCORDANT,
    RECALL_GAIN_BAR_PP,
    mcnemarExactP,
    measure,
    verdictOf,
    verdictRecord,
} from '../../src/scripts/measure_routing_signal.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FREEZE = path.join(REPO, 'agents/evidence/analysis/trigger-corpus-holdout-2026-08-30.md');
const VERDICT = path.join(REPO, 'agents/evidence/analysis/routing-body-signal-verdict.json');

/** The skills the freeze artefact lists under its `## Holdout` heading. */
function sealedSkills(): string[] {
    const md = fs.readFileSync(FREEZE, 'utf8');
    // Anchored at line start, not bare indexOf: the artefact's prose now quotes
    // `## Train` inside backticks, and a future correction quoting `## Holdout`
    // the same way would move `start` above it and yield an empty slice — a
    // failure that would read as a corpus defect rather than a parser one.
    const start = md.indexOf('\n## Holdout');
    const end = md.indexOf('\n## Train', start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    return [...md.slice(start, end).matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map((m) => m[1] as string);
}

describe('5.1 — the seal is enforced by refusal, not by filtering', () => {
    const sealed = sealedSkills();

    it('the freeze artefact still lists a non-empty holdout (a check over nothing passes)', () => {
        // 18 -> 19 on 2026-10-01: `accessibility-auditor` gained an eval set
        // and hashed into the SEALED partition — the first growth on this
        // side. The freeze artefact records it and scopes AC-6's ordering
        // claim to the 18 rows sealed on 2026-08-30; the 19th row predates
        // nothing and carries no such claim.
        //
        // 19 -> 22 on 2026-10-01 (second growth of the day): three of the four
        // corpora road-to-a-trunk-whose-own-gates-are-green authored hash below
        // the ceiling — `review-routing` and `skill-improvement-pipeline` at
        // 0x29 = 41, `tailwind-engineer` at 0x2e = 46. The ordering claim stays
        // scoped to the original 18 for the reason the 19th row already
        // established: a row authored today predates nothing.
        //
        // 22 -> 24 on 2026-10-02: road-to-stacks-beyond-php edited four skill
        // bodies, check_routing_coverage requires a corpus on every touched
        // skill, and two of the four hashed below the ceiling —
        // `quality-tools` at 0x20 = 32 and `test-performance` at 0x10 = 16.
        //
        // 24 -> 25 on 2026-10-06: road-to-signals-that-mean-what-they-say
        // touched `testing-anti-patterns`, whose name hashes to 0x29 = 41,
        // below the ceiling, and therefore seals.
        //
        // 25 -> 27 on 2026-10-06 (third growth of the day): the git.*
        // convention-settings branch touched `conventional-commits-writing`
        // (0x2f = 47) and `merge-conflicts` (0x25 = 37); both seal.
        //
        // 27 -> 28 on 2026-10-14: road-to-skill-scripts-that-run-where-they-land
        // moved the taught runner line in seven skill bodies, and every touched
        // skill owes a corpus. Six of the seven train; `dashboard-design` is
        // 0x04 = 4, the LOWEST bucket any row in the freeze artefact has drawn,
        // and seals. This is the first sealed row since 2026-10-06 and the first
        // since the ordering claim was last restated, so the claim's scope is
        // now 18 of 28 rather than 18 of 27, which the freeze artefact's growth
        // entry for that date states in full.
        //
        // 28 -> 31 on 2026-10-14c: `road-to-sentences-the-tree-can-back` made
        // three dated or unsourced claims defer to their source, and every
        // touched skill owes a corpus. ALL THREE SEAL, which no earlier growth
        // records: `market-entry-analysis` is 0x00 = 0, `positioning-strategy`
        // 0x04 = 4 and `react-native-setup` 0x21 = 33, each below the ceiling
        // of 51. Three draws under the ceiling has probability (51/256)^3 ~
        // 0.79 %, so this is the unlikely arm of a fair rule rather than a
        // choice — the directory names predate the corpus. 0x00 is the floor
        // of the range: no row can draw lower. The claim's scope moves to
        // 18 of 31, and the train count does NOT move, which is why the
        // second line below holds at 109 while this one rises by three.
        //
        // 31 -> 32 on 2026-10-16: road-to-skills-that-arrive-when-called 1.1
        // touched six skills for the `context_window` rename and each owes a
        // corpus. `deep-reading-analyst` is 0x19 = 25 and seals; the other
        // five train. The claim's scope moves to 18 of 32.
        //
        // 32 -> 34 on 2026-10-16b: road-to-steps-the-skill-cannot-skip touched
        // `design-review` (0x1d = 29) and `roadmap-management` (0x07 = 7), both
        // below the ceiling, so both seal. The claim's scope moves to 18 of 34.
        //
        // 34 -> 35 on 2026-10-17: road-to-a-brand-the-tree-can-check 4.3/6.1/7.1
        // touched five skills that owed a corpus. `gtm-launch` is 0x28 = 40 and
        // seals; the other four train. The claim's scope moves to 18 of 35.
        //
        // 35 -> 36 on 2026-10-18b: road-to-steps-the-skill-cannot-skip AC-1
        // touched ten skills that owed a corpus. `condense-memory` is 0x01 = 1
        // and seals; the other nine train. The claim's scope moves to 18 of 36.
        //
        // 36 -> 37 on 2026-10-20: road-to-an-analysis-family-that-deepens-itself
        // step 6.2b renamed the source door, rewriting two routing-away links in
        // `competitive-positioning`, which owed a corpus. It is 0x21 = 33 and
        // seals. The claim's scope moves to 18 of 37.
        //
        // 37 -> 38 on 2026-10-25: road-to-closing-the-gaps-a-comparison-named
        // 2.1 added behavioural evals to three judges, which then owed a corpus.
        // `judge-test-coverage` is 0x1a = 26 and seals. The claim's scope moves
        // to 18 of 38.
        //
        // 38 -> 39 on 2026-10-26: road-to-tells-a-near-miss-can-refute 5.4
        // edited the two README skills, which then owed a corpus.
        // `readme-writing-package` is 0x02 = 2 and seals. The claim's scope
        // moves to 18 of 39.
        //
        // 39 -> 40 on 2026-10-27: road-to-database-relational-modeling 4.8
        // named both tenancy modes in `multi-tenancy`, which then owed a corpus.
        // `multi-tenancy` is 0x12 = 18 and seals. The claim's scope moves to
        // 18 of 40.
        //
        // 40 -> 42 on 2026-10-27: inbox round 2026-10-bf J.7a edited `mcp` and
        // `systematic-debugging`, which then owed corpora. `mcp` is 0x10 = 16
        // and `systematic-debugging` is 0x1e = 30; both seal. The claim's scope
        // moves to 18 of 42.
        //
        // 42 -> 43 on 2026-11-01: inbox round 2026-11-a edited `laravel-dto`,
        // which then owed a corpus. `laravel-dto` is 0x13 = 19 and seals. The
        // claim's scope moves to 18 of 43.
        //
        // 43 -> 44 on 2026-11-02: inbox round 2026-11-i edited
        // `technical-specification`, which then owed a corpus. It is 0x22 = 34
        // and seals. The claim's scope moves to 18 of 44.
        //
        // 44 -> 45 on 2026-11-03: the rename of road-to-a-name-no-host-already-owns.
        // `mcp` (0x10, sealed) became `mcp-tool-use` (0x3f, train);
        // `code-review` (0x71, train) became `code-review-lens` (0x26, seals);
        // the new `github-ci` corpus (0x11) seals. The claim's scope moves to 18 of 45.
        // 45 -> 46 on 2026-11-03: the new `performance-analysis` corpus (0x1a) seals,
        // authored today, so it predates nothing. The claim's scope moves to 18 of 46.
        expect(sealed.length).toBe(46);
    });

    it('the loader`s partition agrees with every published holdout row', () => {
        expect(sealed.filter((s) => partitionOf(s) !== 'holdout')).toEqual([]);
        expect(HOLDOUT_CEILING).toBe(51);
    });

    it('no train case belongs to a sealed skill', () => {
        const used = new Set(loadTrainCases(REPO).map((c) => c.skill));
        expect(sealed.filter((s) => used.has(s))).toEqual([]);
    });

    it('and the partition is not vacuously all-train', () => {
        // 100 -> 101 on 2026-09-19: `roadmap-writing` gained an eval set
        // (road-to-release-holds-that-refuse step 1.4). The corpus grows
        // whenever a skill does, and these two numbers move with it.
        //
        // THE SEAL IS UNAFFECTED, which is the half worth checking rather than
        // assuming: `partitionOf` is a hash of the skill NAME, and
        // `roadmap-writing` lands in `train`, so the holdout is still the same
        // 18 skills the freeze artefact lists. A new skill that hashed into
        // `holdout` would fail the line below rather than silently joining a
        // sealed partition.
        // 101 -> 102: `ui-component-architect`'s eval set, authored under
        // road-to-a-component-taxonomy-we-follow-but-never-force because
        // check_routing_coverage requires a corpus for every skill a diff
        // touches. `sha256('ui-component-architect')[0:2]` is 222, far above
        // the ceiling of 51, so it lands in `train` and the holdout is STILL
        // the same 18 skills. The second line is what checks that rather than
        // assuming it, and it is why a growth is safe to record here at all.
        //
        // 102 -> 103 on 2026-10-01: `accessibility-auditor`'s eval set,
        // authored under road-to-corpus-refresh-cadence-shape 1.2a for the
        // same touched-skill reason. THIS ONE IS DIFFERENT, and the second
        // line below is what caught it rather than a reviewer:
        // `sha256('accessibility-auditor')[0:2]` is 0x2f = 47, BELOW the
        // ceiling, so it lands in `holdout` and the sealed set moves 18 -> 19
        // for the first time. The comment above predicted exactly this
        // ("A new skill that hashed into `holdout` would fail the line below
        // rather than silently joining a sealed partition") and the
        // prediction held. The freeze artefact's 2026-10-01 growth section
        // scopes AC-6's ordering claim to the original 18 rather than letting
        // a 19-row holdout inherit a claim only 18 rows support. The train
        // count is unchanged at 84.
        //
        // 103 -> 107 on 2026-10-01 (second growth of the day): four corpora
        // authored under road-to-a-trunk-whose-own-gates-are-green, again for
        // the touched-skill reason. The partition split them without anyone
        // choosing — `review-routing` 41, `skill-improvement-pipeline` 41 and
        // `tailwind-engineer` 46 fall below the ceiling and seal;
        // `design-system-capture` at 0x90 = 144 does not. So the holdout moves
        // 19 -> 22 and the train count moves 84 -> 85, and BOTH train-side
        // published measurements are re-taken in the same change, which a
        // holdout-only growth does not owe.
        //
        // 107 -> 111 on 2026-10-02: road-to-stacks-beyond-php added an
        // ecosystem-keyed paragraph to three skills and two reference bodies to
        // a fourth, and every touched skill owes a corpus. The split was not
        // chosen — `quality-tools` (0x20) and `test-performance` (0x10) seal,
        // `test-driven-development` (0x47) and `api-testing` (0x67) train. So
        // the holdout moves 22 -> 24, the train count 85 -> 87, and BOTH
        // train-side published measurements are re-taken in the same change.
        //
        // 111 -> 112 on 2026-10-04: road-to-corpus-refresh-cadence-shape step
        // 1.2b re-checked `api-design` against RFC 9110/9457/7396/8288, which
        // edited that skill's `data/`, and every touched skill owes a corpus.
        // `sha256('api-design')[0:2]` is 0xbb = 187, far above the ceiling of
        // 51, so it lands in `train`: the holdout stays at the same 24 and the
        // train count moves 87 -> 88. The second line is what checks that
        // rather than assuming it.
        //
        // 112 -> 114 on 2026-10-06: road-to-signals-that-mean-what-they-say
        // authored corpora for two touched skills, `git-workflow` and
        // `testing-anti-patterns`, for the touched-skill reason the two
        // entries above already give. The split was not chosen — the names
        // hash to 0x37 = 55 and 0x29 = 41 — so `git-workflow` trains and
        // `testing-anti-patterns` seals, moving the holdout 24 -> 25 and the
        // train count 88 -> 89.
        //
        // 114 -> 115 on 2026-10-06 (second growth of the day): `ai-council`
        // gained a corpus for the touched-skill reason — a CI-fix pass on
        // road-to-a-spend-bound-only-where-one-was-set edited that skill's
        // `SKILL.md` and reference bodies, and `check_routing_coverage`
        // requires every touched skill to carry one. `sha256('ai-council')
        // [0:2]` is 0x53 = 83, above the ceiling of 51, so it lands in
        // `train`: the holdout is unchanged at 25 and the train count moves
        // 89 -> 90.
        //
        // 115 -> 118 on 2026-10-06 (third growth of the day): the git.*
        // convention-settings branch touched three corpus-less skills, so
        // `check_routing_coverage` required a corpus for each.
        // `conventional-commits-writing` (0x2f = 47) and `merge-conflicts`
        // (0x25 = 37) seal, moving the holdout 25 -> 27; `jira-integration`
        // (0x93 = 147) trains, moving the train count 90 -> 91.
        //
        // 118 -> 119 on 2026-10-07: the same branch's fourth corpus,
        // `using-git-worktrees` (0xba = 186), trains, moving the train count
        // 91 -> 92; the holdout is unchanged.
        //
        // 119 -> 123 on 2026-10-09: the settings-key retirement touched four
        // corpus-less skills. `command-routing` (0xb5 = 181), `feature-planning`
        // (0x46 = 70), `po-discovery` (0x60 = 96) and `source-discovery`
        // (0xe4 = 228) all train, moving the train count 92 -> 96; the holdout
        // is unchanged.
        //
        // 123 -> 124 on 2026-10-10: `road-to-corpus-refresh-cadence-shape` 1.2c
        // stamped the `database` corpus, pulling that skill into
        // `check_routing_coverage`'s touched-skill scope and so requiring its
        // trigger corpus. `database` (0x35 = 53) is above the ceiling and
        // trains, moving the train count 96 -> 97; the holdout is unchanged.
        //
        // 124 -> 125 on 2026-10-11: `svg-authoring` landed as a new skill and
        // shipped its own trigger corpus. `svg-authoring` (0x77 = 119) is above
        // the ceiling and trains, moving the train count 97 -> 98; the holdout
        // is unchanged, so the seal is untouched by this growth. The same branch
        // EDITED `image-provider-routing`'s corpus (also train) without changing
        // the file count — that moves the holdout pin's per-file row and the set
        // hash, and nothing here.
        //
        // 125 -> 127 on 2026-10-12: `road-to-account-lifecycle-threat-rows`
        // Phase 1 edited six skill bodies, and `check_routing_coverage`
        // requires a corpus from every touched skill. `form-handler` (0x5d =
        // 93) and `judge-security-auditor` (0xc8 = 200) had none and gained
        // one each. Both are above the ceiling and train, moving the train
        // count 98 -> 100; the holdout is unchanged at 27, so the seal is
        // untouched by this growth too.
        //
        // 127 -> 134 on 2026-10-14: `road-to-skill-scripts-that-run-where-they-land`
        // moved the taught invocation line to `node <skills-root>/…/<tool>.mjs`
        // in seven skill bodies, and every touched skill owes a corpus. THE
        // SECOND LINE BELOW IS THE ONE THAT MATTERS HERE, and for the first
        // time since 2026-10-06 it moves: `api-endpoint` (0x3b = 59),
        // `blade-ui` (0x78 = 120), `flux` (0xa2 = 162), `livewire` (0xd9 =
        // 217), `react-shadcn-ui` (0x47 = 71) and `sql-writing` (0xf0 = 240)
        // train, moving the train count 100 -> 106; `dashboard-design` is
        // 0x04 = 4 and SEALS, moving the holdout 27 -> 28. Every comment above
        // could say the seal was untouched; this one cannot, which is exactly
        // the case the second line exists to catch rather than assume.
        //
        // 134 -> 137 on 2026-10-14: `road-to-one-upstream-that-checks-what-leaves`
        // steps 1.1 and 1.2 rewrote `upstream-contribute` into a front on the
        // release ladder and repaired a dangling path in
        // `learning-to-rule-or-skill` and `context-authoring`, so all three owed
        // a corpus. `context-authoring` (0xe0 = 224),
        // `learning-to-rule-or-skill` (0xf8 = 248) and `upstream-contribute`
        // (0xa7 = 167) are all above the ceiling and train, moving the train
        // count 106 -> 109; the holdout is unchanged at 28, so the seal is
        // untouched by this growth.
        //
        // 137 -> 140 on 2026-10-14c: `road-to-sentences-the-tree-can-back`
        // touched `market-entry-analysis`, `positioning-strategy` and
        // `react-native-setup`, none of which carried a corpus. THE SECOND
        // LINE BELOW IS THE ONE THAT MOVES HERE, and for the first time it
        // takes the whole growth: 0x00 = 0, 0x04 = 4 and 0x21 = 33 are all
        // below the ceiling of 51, so the holdout goes 28 -> 31 and the train
        // count stays at 109. Every comment above could point at a train
        // number that rose; this one cannot, so the first line rises only
        // because the corpus did.
        //
        // 140 -> 141 on 2026-10-14d: `road-to-account-lifecycle-threat-rows`
        // Phase 3 gave `security` the triggers block and the trigger corpus it
        // had never had — the step exists because "add login with Google" was a
        // should-trigger for no skill in the tree. `security` (0x5d = 93) is
        // above the ceiling and trains, moving the train count 109 -> 110; the
        // holdout is unchanged at 31, so the seal is untouched by this growth.
        //
        // 141 -> 142 on 2026-10-14e: `road-to-account-surface-detector` 3.2
        // wired the account-surface detector into `launch-readiness`, which
        // carried no corpus. 0x71 = 113 is above the ceiling, so it trains
        // (110 -> 111) and the holdout stays at 31.
        //
        // 142 -> 148 on 2026-10-16: the six `context_window` skills gained a
        // corpus; one seals (31 -> 32) and five train (111 -> 116).
        //
        // 148 -> 151 on 2026-10-16b: `design-review` and `roadmap-management`
        // seal (32 -> 34), `skill-reviewer` trains (116 -> 117).
        //
        // 151 -> 156 on 2026-10-17: the five brand-roadmap skills gain a corpus;
        // `gtm-launch` seals (34 -> 35) and four train (117 -> 121).
        //
        // 156 -> 157 on 2026-10-18: `type-design` (0x43 = 67) trains (121 -> 122).
        //
        // 157 -> 167 on 2026-10-18b: ten skills whose links
        // `road-to-steps-the-skill-cannot-skip` AC-1 repaired gained a corpus;
        // `condense-memory` (0x01 = 1) seals (35 -> 36), nine train (122 -> 131).
        //
        // 167 -> 168 on 2026-10-19: `playwright-testing` (0x61 = 97) trains (131 -> 132).
        //
        // 168 -> 169 on 2026-10-20: `competitive-positioning` (0x21 = 33) SEALS
        // (36 -> 37); the train set stays at 132, so no train-side measurement moves.
        const all = corpusSkills(REPO);
        // 169 -> 172 on 2026-10-21: `composer-packages`, `dependency-upgrade` and
        // `docker` gained corpora for the touched-skill reason; all three train
        // (0x53, 0x5a, 0xd5), so the seal stays at 37 and the train set moves
        // 132 -> 135, and both train-side measurements are re-taken.
        // 172 -> 173 on 2026-10-24: `mcp-builder` gained a corpus for the
        // touched-skill reason and trains, so the seal stays at 37 and the train
        // set moves 135 -> 136; both train-side measurements are re-taken.
        // 173 -> 176 on 2026-10-25: three judges gained corpora for the
        // touched-skill reason; `judge-test-coverage` (0x1a) seals (37 -> 38),
        // `judge-bug-hunter` (0x77) and `judge-code-quality` (0xd6) train
        // (136 -> 138); both train-side measurements are re-taken.
        // 176 -> 178 on 2026-10-26: the two README skills gained corpora for the
        // touched-skill reason; `readme-writing-package` (0x02) seals (38 -> 39),
        // `readme-writing` (0x78) trains (138 -> 139); both train-side
        // measurements are re-taken.
        // 178 -> 179 on 2026-10-26: `laravel-migration` (0x94) trains (139 -> 140).
        // 179 -> 181 on 2026-10-27: `migration-architect` trains (140 -> 141),
        // `multi-tenancy` (0x12 = 18) seals (39 -> 40).
        // 181 -> 183 on 2026-10-27: `prompt-optimizer` and `verify-completion-evidence`
        // train (141 -> 143); inbox round 2026-10-be.
        // 183 -> 187 on 2026-10-27: inbox round 2026-10-bf. `context-document`
        // (0x56) and `sentry-integration` (0xee) train (143 -> 145); `mcp`
        // (0x10) and `systematic-debugging` (0x1e) seal (40 -> 42).
        // 187 -> 188 on 2026-10-29: `refine-prompt` (0xd7) trains (145 -> 146).
        // 188 -> 189 on 2026-10-29: `standards-from-config` (0x33) trains (146 -> 147).
        // 189 -> 192 on 2026-11-01: inbox round 2026-11-a. `dcf-modeling` (0xbf)
        // and `runway-cognition` (0x9c) train (147 -> 149); `laravel-dto` (0x13) seals (42 -> 43).
        // 192 -> 193 on 2026-11-02: `code-film` (0xe8) trains (149 -> 150).
        // 193 -> 195 on 2026-11-02: inbox round 2026-11-i. `emit-tickets` (0xcd)
        // trains (150 -> 151); `technical-specification` (0x22) seals (43 -> 44).
        // 195 -> 196 on 2026-11-02: `founder-idea-interview` (0xb1) trains (151 -> 152).
        // 196 -> 197 on 2026-11-03: inbox round 2026-11-p. `character-consistency` (0xf7) trains (152 -> 153).
        // 197 -> 198 on 2026-11-03: inbox round 2026-11-r. `song-to-script` (0x89) trains (153 -> 154).
        // 198 -> 200 on 2026-11-03: the mcp/code-review rename moves one row each way
        // across the seal, `copilot-config` (0x33) trains (154 -> 155) and
        // `github-ci` (0x11) seals (44 -> 45).
        // 200 -> 202 on 2026-11-03: two corpora for skills the same round touched;
        // `performance-analysis` (0x1a) seals (45 -> 46), `data-handling-judgment` (0x5f)
        // trains (155 -> 156).
        // 202 -> 203 on 2026-11-03: inbox round 2026-11-u. `hiring-loop-design` (0xcf) trains (156 -> 157).
        // 203 -> 204 on 2026-11-30: `design-canvas-roundtrip` (0xd3) trains (157 -> 158).
        expect(all.length).toBe(204);
        expect(all.filter((r) => r.partition === 'holdout').length).toBe(46);
    });
});

describe('5.1 — the measurement is non-vacuous', () => {
    it('the catalogue and the corpus are both large', () => {
        expect(loadCatalogue(REPO).length).toBeGreaterThan(200);
        const cases = loadTrainCases(REPO);
        expect(cases.length).toBeGreaterThan(500);
        // 82 -> 83 -> 84: `roadmap-writing`, then `ui-component-architect`,
        // both on the train partition (see above). 84 -> 85 on 2026-10-01:
        // `design-system-capture`, the one of that day's four corpora whose
        // name hashes above the ceiling. The other three sealed and are
        // deliberately NOT counted here — that they are absent from this number
        // is the seal working. 85 -> 87 on 2026-10-02: `test-driven-development`
        // and `api-testing`, the two of road-to-stacks-beyond-php's four corpora
        // whose names hash above the ceiling; `quality-tools` and
        // `test-performance` sealed and are absent here for the same reason.
        // 87 -> 88 on 2026-10-04: `api-design`, whose name hashes above the
        // ceiling and therefore trains. See the partition note above.
        // 88 -> 89 on 2026-10-06: `git-workflow`, the one of that day's two
        // touched-skill corpora whose name hashes above the ceiling;
        // `testing-anti-patterns` sealed and is absent here for the same
        // reason. See the partition note above.
        // 89 -> 90 on 2026-10-06 (second growth of the day): `ai-council`,
        // whose name hashes above the ceiling and therefore trains. See the
        // partition note above.
        // 90 -> 91 on 2026-10-06 (third growth of the day): `jira-integration`
        // trains; `conventional-commits-writing` and `merge-conflicts` sealed
        // and are absent here. See the partition note above.
        // 91 -> 92 on 2026-10-07: `using-git-worktrees` trains.
        // 92 -> 96 on 2026-10-09: `command-routing`, `feature-planning`,
        // `po-discovery` and `source-discovery` train.
        // 96 -> 97 on 2026-10-10: `database` trains. See the partition note above.
        // 97 -> 98 on 2026-10-11: `svg-authoring` trains. See the partition note
        // above.
        // 98 -> 100 on 2026-10-12: `form-handler` (0x5d = 93) and
        // `judge-security-auditor` (0xc8 = 200) both train. See the partition
        // note above.
        // 100 -> 106 on 2026-10-14: six of the seven corpora the runner-line
        // roadmap added hash above the ceiling and train — `api-endpoint`,
        // `blade-ui`, `flux`, `livewire`, `react-shadcn-ui`, `sql-writing`.
        // The seventh, `dashboard-design` (0x04 = 4), sealed and is deliberately
        // NOT counted here; that it is absent from this number is the seal
        // working, which is the same sentence the 2026-10-01 and 2026-10-02
        // growths needed and the five entries between them did not.
        // 106 -> 109 on 2026-10-14: all three corpora the upstream-ladder
        // roadmap added hash above the ceiling and train — `context-authoring`,
        // `learning-to-rule-or-skill`, `upstream-contribute`. Nothing sealed,
        // so this entry needs no absent-row sentence.
        // 109 -> 110 on 2026-10-14d: `security` (0x5d = 93) trains. See the
        // partition note above.
        // 110 -> 111 on 2026-10-14e: `launch-readiness` (0x71 = 113) trains.
        // 111 -> 116 on 2026-10-16: five of the six `context_window` skills
        // train; `deep-reading-analyst` seals and is absent here.
        // 116 -> 117 on 2026-10-16b: `skill-reviewer` trains; `design-review`
        // and `roadmap-management` seal and are absent here.
        // 117 -> 121 on 2026-10-17: `content-funnel-design`, `messaging-architecture`,
        // `release-comms` and `voice-and-tone-design` train; `gtm-launch` seals
        // and is absent here.
        // 121 -> 122 on 2026-10-18: `type-design` (0x43 = 67) trains.
        // 122 -> 131 on 2026-10-18b: nine AC-1 link-repair skills train;
        // `condense-memory` seals and is absent here.
        // 131 -> 132 on 2026-10-19: `playwright-testing` (0x61 = 97) trains.
        // 132 -> 135 on 2026-10-21: three train corpora (see the 172 line).
        // 135 -> 136 on 2026-10-24: `mcp-builder` (see the 173 line).
        // 136 -> 138 on 2026-10-25: two judges train (see the 176 line).
        // 138 -> 139 on 2026-10-26: `readme-writing` trains (see the 178 line).
        // 139 -> 140 on 2026-10-26: `laravel-migration` trains (see the 179 line).
        // 140 -> 141 on 2026-10-27: `migration-architect` trains (see the 180 line).
        // 141 -> 143 on 2026-10-27: two train corpora from inbox round 2026-10-be.
        // 143 -> 145 on 2026-10-27: two train corpora from inbox round 2026-10-bf
        // (see the 187 line).
        // 145 -> 146 on 2026-10-29: `refine-prompt` trains (see the 188 line).
        // 146 -> 147 on 2026-10-29: `standards-from-config` trains (see the 189 line).
        // 147 -> 149 on 2026-11-01: two train corpora from inbox round 2026-11-a (see the 192 line).
        // 149 -> 150 on 2026-11-02: `code-film` trains (see the 193 line).
        // 150 -> 151 on 2026-11-02: `emit-tickets` trains (see the 195 line).
        // 151 -> 152 on 2026-11-02: `founder-idea-interview` trains (see the 196 line).
        // 152 -> 153 on 2026-11-03: `character-consistency` trains (see the 197 line).
        // 153 -> 154 on 2026-11-03: `song-to-script` trains (see the 198 line).
        // 154 -> 155 on 2026-11-03: `code-review` leaves train, `mcp-tool-use` and
        // `copilot-config` join it (see the 200 line).
        // 155 -> 156 on 2026-11-03: `data-handling-judgment` trains (see the 202 line).
        // 156 -> 157 on 2026-11-03: `hiring-loop-design` trains (see the 203 line).
        // 157 -> 158 on 2026-11-30: `design-canvas-roundtrip` trains (see the 204 line).
        expect(new Set(cases.map((c) => c.skill)).size).toBe(158);
    });

    it('both legacy-shaped train corpora are read, not silently dropped', () => {
        // The first implementation understood only `queries[]` and reported 80
        // train corpora where the partition says 82, with nothing naming the
        // two it lost. Both are asserted present as CASES, not merely listed.
        expect(legacyShaped(REPO)).toEqual(['brand-asset-generation', 'estimate-ticket']);
        const used = new Set(loadTrainCases(REPO).map((c) => c.skill));
        expect(used.has('brand-asset-generation')).toBe(true);
        expect(used.has('estimate-ticket')).toBe(true);
    });

    it('the ranker returns a bounded, ordered set', () => {
        const catalogue = loadCatalogue(REPO);
        const index = termIndex(catalogue, 'description');
        const ranked = topK('review the authorization on this endpoint', catalogue, index, K);
        expect(ranked.length).toBeGreaterThan(0);
        expect(ranked.length).toBeLessThanOrEqual(K);
        for (let i = 1; i < ranked.length; i++) {
            expect((ranked[i - 1] as { score: number }).score).toBeGreaterThanOrEqual(
                (ranked[i] as { score: number }).score,
            );
        }
    });
});

describe('5.1 — McNemar exact, against values computable by hand', () => {
    it('no discordant pairs is p = 1', () => {
        expect(mcnemarExactP(0, 0)).toBe(1);
    });

    it('a perfectly split 5/5 is p = 1', () => {
        expect(mcnemarExactP(5, 5)).toBeCloseTo(1, 10);
    });

    it('10 gained and 0 lost is 2 / 2^10', () => {
        expect(mcnemarExactP(10, 0)).toBeCloseTo(2 / 1024, 12);
    });

    it('it is symmetric — direction is the verdict function`s job, not the test`s', () => {
        expect(mcnemarExactP(12, 3)).toBeCloseTo(mcnemarExactP(3, 12), 12);
    });
});

describe('5.1 — the verdict function is the pre-registered one, in its order', () => {
    const m = measure(REPO);

    it('guard beats primary — the load-bearing polarity, on chosen inputs', () => {
        // THE discriminating case, and it is now constructed rather than
        // borrowed from whatever the corpus currently measures: primary met
        // (recall at the bar, p under alpha) AND guard breached. A verdict
        // function that tested the primary first returns `signal` here; the
        // pre-registered order returns `harmful`.
        const disc = verdictOf({
            deltaRecall: RECALL_GAIN_BAR_PP + 0.5,
            deltaFalse: FALSE_ACTIVATION_GUARD_PP + 0.5,
            p: 0.01,
            gained: 60,
            lost: 40,
        });
        expect(disc.verdict).toBe('harmful');

        // And the same inputs with the guard cleared DO reach `signal`, which
        // is what makes the line above a test of the order rather than of a
        // function that always says `harmful`.
        expect(
            verdictOf({
                deltaRecall: RECALL_GAIN_BAR_PP + 0.5,
                deltaFalse: FALSE_ACTIVATION_GUARD_PP - 0.5,
                p: 0.01,
                gained: 60,
                lost: 40,
            }).verdict,
        ).toBe('signal');
    });

    it('power beats guard — the other ordering edge', () => {
        // The power floor is checked before the guard, so an underpowered run
        // that would otherwise trip the guard reports `underpowered`.
        expect(
            verdictOf({
                deltaRecall: RECALL_GAIN_BAR_PP + 0.5,
                deltaFalse: FALSE_ACTIVATION_GUARD_PP + 0.5,
                p: 0.01,
                gained: 1,
                lost: 1,
            }).verdict,
        ).toBe('underpowered');
    });

    it('the run that happened is `harmful`, on the guard and not on the primary', () => {
        // What the LIVE run shows, asserted for itself rather than as a stand-in
        // for the ordering property above. As of 2026-10-04 the primary is no
        // longer met (delta recall 4.608 against the 5.0 bar, p = 0.077), and
        // the verdict is still `harmful` because the guard is breached — now
        // the only reason, where it used to be one of two. Both directions are
        // pinned so a future corpus growth that restores the primary is a
        // reported change rather than a silent one.
        expect(m.deltaFalseActivationPp).toBeGreaterThan(FALSE_ACTIVATION_GUARD_PP);
        expect(m.verdict).toBe('harmful');
        expect(m.deltaRecallPp).toBeLessThan(RECALL_GAIN_BAR_PP);
        expect(m.pValue).toBeGreaterThan(0.05);
    });

    it('power is checked before the guard', () => {
        expect(m.positiveDiscordance.gained + m.positiveDiscordance.lost).toBeGreaterThanOrEqual(
            POWER_FLOOR_DISCORDANT,
        );
    });

    it('the body arm is monotone non-decreasing, as the pre-registration predicted', () => {
        // `overlap` divides by the TASK`s term count, so adding body tokens can
        // only raise a score. Recall and false activation must both be up.
        expect(m.recallPp['description+body']).toBeGreaterThanOrEqual(m.recallPp['description']);
        expect(m.falseActivationPp['description+body']).toBeGreaterThanOrEqual(
            m.falseActivationPp['description'],
        );
        // Monotone SCORES do not imply monotone RANKS: a positive already in
        // the top-5 can be pushed out when its competitors gain more. `lost`
        // being non-zero is that effect, and it is why the guard is not
        // redundant with the primary.
        expect(m.positiveDiscordance.lost).toBeGreaterThan(0);
    });
});

describe('5.1 — the published verdict reproduces from the tree', () => {
    const published = JSON.parse(fs.readFileSync(VERDICT, 'utf8')) as Record<string, never>;
    const fresh = verdictRecord(measure(REPO), '') as Record<string, never>;

    it('the verdict, the deltas and the corpus counts all reproduce', () => {
        expect(published['body_signal']).toEqual(fresh['body_signal']);
        expect(published['corpus']).toEqual(fresh['corpus']);
    });

    it('gap A is carried as its own field, null, with the reason', () => {
        const gap = published['proxy_to_real_fidelity'] as unknown as Record<string, unknown>;
        expect(gap['value']).toBeNull();
        expect(gap['status']).toBe('unmeasured-by-construction');
        expect(String(gap['reason'])).toContain('5.2');
    });

    it('it names the pre-registration it was measured under', () => {
        expect(published['preregistration']).toContain('routing-signal-preregistration');
    });
});
