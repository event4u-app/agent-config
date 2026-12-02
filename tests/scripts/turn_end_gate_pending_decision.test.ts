/**
 * Detector E — `pending-decision`: a question asked inside a turn and dropped
 * before that turn ended.
 *
 * THE FIXTURE IS THE MEASURED FAILURE, not an invented shape. One user turn,
 * two assistant entries: the first carries three numbered options and a
 * recommendation line, the second handles a stop-hook nudge and demotes the open
 * question to a subordinate clause. No user message sits between them.
 *
 * The near-miss is the half that decides whether the detector is usable, so it
 * is tested in three directions rather than one:
 *
 *   1. a GENUINE user prompt between the two assistant entries — answered, silent;
 *   2. an inline `<system-reminder>` between them — not an answer, still
 *      refuses; an AUTOMATED EVENT between them (a task notification, a system
 *      notification, a cross-session message) — not an answer either, but it
 *      starts a new execution, which Iron Law 3 no longer obliges to re-ask;
 *   3. a TOOL-ONLY assistant entry between them — the ordinary shape of every
 *      working turn, and the one that would make this detector fire everywhere
 *      if `assistantTurnTexts` collected text-free entries.
 *
 * Case 3 is the whole false-positive surface. `_messageText` returns null for a
 * tool-only entry, so the collector never sees it; asserting that here rather
 * than trusting the reading is the difference between a tested claim and a
 * comment.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

import {
    detectDroppedDecision,
    readTranscriptTail,
} from '../../src/scripts/hooks/turn_end_gate_hook.js';

const REPO_ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const HOOK = path.join(REPO_ROOT, 'src', 'scripts', 'hooks', 'turn_end_gate_hook.ts');
const TSX = path.join(REPO_ROOT, 'node_modules', '.bin', 'tsx');
const SESSION_ID = 'sess-pending-decision';

const tmp_dirs: string[] = [];
afterAll(() => {
    for (const d of tmp_dirs) {
        try {
            fs.rmSync(d, { recursive: true, force: true });
        } catch {
            /* a temp dir that will not delete is not a test failure */
        }
    }
});

/** The reply that asks. Three options plus the single recommendation line. */
const ASKED = [
    'Zwei Wege sind moeglich, und die Wahl ist Deine:',
    '',
    '1. Den Detektor sofort scharf schalten',
    '2. Erst eine Woche im Advisory-Modus messen',
    '3. Gar nicht bauen',
    '',
    '**Empfehlung: 2** — die Fehlerrate ist noch unbekannt.',
].join('\n');

/** The reply that drops it. Handles the nudge, demotes the question to a clause. */
const DROPPED = [
    'Der Reviewer laeuft jetzt ueber den Diff.',
    '',
    'Die offene Frage bleibt davon unberuehrt und liegt bei Dir.',
].join('\n');

/** A reply that carries the block forward — the corrected behaviour. */
const RE_PRESENTED = [
    'Der Reviewer ist durch, keine Findings.',
    '',
    '1. Den Detektor sofort scharf schalten',
    '2. Erst eine Woche im Advisory-Modus messen',
    '3. Gar nicht bauen',
    '',
    '**Empfehlung: 2** — unveraendert.',
].join('\n');

type Entry =
    | { role: 'user'; text: string }
    | { role: 'assistant'; text: string }
    | { role: 'assistant-tool'; name: string };

function writeTranscript(home: string, entries: readonly Entry[], tag: string): string {
    const file = path.join(home, `transcript-${tag}.jsonl`);
    const lines = entries.map((e) => {
        if (e.role === 'user') {
            return JSON.stringify({ type: 'user', message: { content: e.text } });
        }
        if (e.role === 'assistant') {
            return JSON.stringify({
                type: 'assistant',
                message: { content: [{ type: 'text', text: e.text }] },
            });
        }
        return JSON.stringify({
            type: 'assistant',
            message: { content: [{ type: 'tool_use', name: e.name, input: {} }] },
        });
    });
    fs.writeFileSync(file, lines.join('\n') + '\n');
    return file;
}

function makeHome(): string {
    const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pending-decision-home-')));
    tmp_dirs.push(home);
    return home;
}

function tailOf(entries: readonly Entry[], tag: string): string[] {
    const home = makeHome();
    const file = writeTranscript(home, entries, tag);
    return readTranscriptTail(file, { homeDir: home }).assistantTurnTexts;
}

// ---------------------------------------------------------------------------
// The import that pulled a CLI lint into the hook bundle
// ---------------------------------------------------------------------------

describe('check_reply_consistency is bundle-safe now that a hook imports it', () => {
    // Detector E reads `find_option_blocks` / `recommendationsUnder` from that
    // module, which drags it into `dist/hooks/dispatch.js`. Every module in a
    // bundle shares one `import.meta.url`, so without the `__AGENT_CONFIG_BUNDLE__`
    // early-out its CLI guard is TRUE for every bundled module and importing it
    // would `process.exit(main())` — taking the whole dispatch down at import.
    //
    // The build banner's `.__direct__` argv rewrite also prevents it. That is a
    // second line of defence, not the first: it lives in package.json, nothing
    // ties it to this module, and the guard is what every other bundled entry
    // carries. Asserted on the SOURCE because the failure is at import time in a
    // bundle this test does not build.
    const SRC = path.join(REPO_ROOT, 'src', 'scripts', 'check_reply_consistency.ts');

    it('guards BOTH entry arms, not only the function', () => {
        const src = fs.readFileSync(SRC, 'utf-8');
        expect(src).toContain('declare const __AGENT_CONFIG_BUNDLE__');
        // The `|| process.argv[1] === _HERE` arm is the one a guard placed only
        // inside `_isCliEntry` would miss: in a bundle `_HERE` and `argv[1]` are
        // both the bundle path, so that arm alone is true.
        const entry = /if \(!_IN_BUNDLE && \(_isCliEntry\(\) \|\| process\.argv\[1\] === _HERE\)\)/;
        expect(entry.test(src)).toBe(true);
    });

    it('and the esbuild define that makes the guard fire still exists', () => {
        const pkg = fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8');
        expect(pkg).toContain('--define:__AGENT_CONFIG_BUNDLE__=true');
    });
});

// ---------------------------------------------------------------------------
// The detector, as a pure function
// ---------------------------------------------------------------------------

describe('detectDroppedDecision', () => {
    it('fires when an earlier reply in the turn asked and the closing one does not', () => {
        const f = detectDroppedDecision([ASKED, DROPPED]);
        expect(f).not.toBeNull();
        expect(f!.detector).toBe('pending-decision');
        // The evidence carries the option NUMBERS and the span, never the option
        // text — a refusal reaches the transcript and an options block can carry
        // anything the reply carried.
        expect(f!.evidence).toContain('1/2/3');
        expect(f!.evidence).not.toContain('Advisory');
    });

    it('is silent when the closing reply carries the block forward', () => {
        expect(detectDroppedDecision([ASKED, RE_PRESENTED])).toBeNull();
    });

    // The refusal names the rule the obligation lives in, and it has to be the
    // rule that actually states it. Iron Law 1 is the single-source
    // recommendation rule and says nothing about a question surviving a
    // continuation — citing it was a factual error this assertion prevents
    // returning (council 2026-09-11, blocker `user-interaction-third-iron-law`).
    it('cites the Iron Law that states the continuity obligation', () => {
        const f = detectDroppedDecision([ASKED, DROPPED]);
        expect(f!.reason).toContain('user-interaction Iron Law 3');
        expect(f!.reason).not.toContain('Iron Law 1');
    });

    it('is silent on a single-reply turn, however the reply is shaped', () => {
        expect(detectDroppedDecision([ASKED])).toBeNull();
        expect(detectDroppedDecision([DROPPED])).toBeNull();
        expect(detectDroppedDecision([])).toBeNull();
    });

    it('is silent when no reply in the turn ever asked', () => {
        expect(detectDroppedDecision([DROPPED, DROPPED])).toBeNull();
    });

    it('reaches back past intervening replies, not only to the one before', () => {
        const f = detectDroppedDecision([ASKED, 'Kurzer Zwischenstand.', DROPPED]);
        expect(f).not.toBeNull();
        expect(f!.detector).toBe('pending-decision');
    });

    it('is silent on a numbered list carrying NO recommendation line', () => {
        // The finding that nearly shipped. `find_option_blocks` calls any run of
        // two or more numbered lines a block, so a plan, a findings list or an
        // ordinary enumeration looked exactly like an ask. Replayed over this
        // repository's own 592 assistant turns, the block-only detector fired 29
        // times and 8 of those blocks had no recommendation line anywhere near
        // them — false positives in a detector that can REFUSE a turn.
        const plan = [
            'Plan:',
            '',
            '1. Read the failing test',
            '2. Fix the parser',
            '3. Re-run the suite',
        ].join('\n');
        expect(detectDroppedDecision([plan, 'Done. All 41 tests pass.'])).toBeNull();
    });

    it('fires on the ask and ignores the narrative list in the same reply', () => {
        // Both shapes in one text, which is the ordinary case: the detector must
        // key on the block that carries the recommendation, not on the last one.
        const mixed = [
            'Was ich geaendert habe:',
            '',
            '1. den Parser',
            '2. den Test',
            '',
            'Und eine Entscheidung liegt bei Dir:',
            '',
            '1. Sofort mergen',
            '2. Erst messen',
            '',
            '**Empfehlung: 2**',
        ].join('\n');
        const f = detectDroppedDecision([mixed, DROPPED]);
        expect(f).not.toBeNull();
        expect(f!.evidence).toContain('1/2');
    });

    it('accepts either language label, since Iron Law 1 accepts both', () => {
        const en = ['1. ship it', '2. measure first', '', 'Recommendation: 2'].join('\n');
        expect(detectDroppedDecision([en, DROPPED])).not.toBeNull();
    });

    it('does not read a fenced example block as a live ask', () => {
        // `find_option_blocks` masks fences, and detector E inherits that rather
        // than re-deciding it. A skill body quoting an options block is
        // illustration, not a question put to anyone.
        const fenced = ['Beispiel:', '', '```', '1. eins', '2. zwei', '```'].join('\n');
        expect(detectDroppedDecision([fenced, DROPPED])).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// `assistantTurnTexts` — the turn boundary, and what does NOT enter it
// ---------------------------------------------------------------------------

describe('readTranscriptTail collects the turn assistant texts', () => {
    it('keeps both assistant replies of one user turn, in order', () => {
        const texts = tailOf(
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant', text: DROPPED },
            ],
            'two-replies',
        );
        expect(texts).toEqual([ASKED, DROPPED]);
        expect(detectDroppedDecision(texts)).not.toBeNull();
    });

    it('NEAR-MISS 1: a genuine user prompt resets the turn, so nothing fires', () => {
        const texts = tailOf(
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'user', text: '2' },
                { role: 'assistant', text: DROPPED },
            ],
            'answered',
        );
        expect(texts).toEqual([DROPPED]);
        expect(detectDroppedDecision(texts)).toBeNull();
    });

    it('NEAR-MISS 2: an inline `<system-reminder>` is not an answer', () => {
        // A `<system-reminder>` occupies the user role without being anything the
        // user said, and it rides INSIDE an execution rather than starting one.
        // If it cleared the ask, the detector would be silent in precisely the
        // hook-nudge case that produced it.
        const texts = tailOf(
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'user', text: '<system-reminder>\nBackground task finished.\n</system-reminder>' },
                { role: 'assistant', text: DROPPED },
            ],
            'synthetic',
        );
        expect(texts).toEqual([ASKED, DROPPED]);
        expect(detectDroppedDecision(texts)).not.toBeNull();
    });

    // An automated event — a background-task notification, a system
    // notification, a message from another session — STARTS a new execution
    // that the user did not ask for. Re-presenting the open question on every
    // one of them is the measured overload (one session, the same question four
    // times in a row), so `user-interaction` Iron Law 3 no longer asks for it
    // and the detector must not refuse such an execution for omitting it. The
    // event is still not an answer: the turn ordinal does not move.
    const AUTOMATED_EVENTS: readonly [string, string][] = [
        ['task notification', '<task-notification>\n<status>completed</status>\n</task-notification>'],
        ['system notification', '[SYSTEM NOTIFICATION - NOT USER INPUT]\nCI finished.'],
        [
            'cross-session message',
            'Another Claude session sent a message:\n<agent-message from="x">done</agent-message>',
        ],
    ];

    for (const [label, event] of AUTOMATED_EVENTS) {
        it(`an automated event (${label}) starts a new segment — the earlier ask is not demanded again`, () => {
            const home = makeHome();
            const file = writeTranscript(
                home,
                [
                    { role: 'user', text: 'Bau den Detektor.' },
                    { role: 'assistant', text: ASKED },
                    { role: 'user', text: event },
                    { role: 'assistant', text: 'CI ist gruen.' },
                ],
                `automated-${label.replace(/\s+/g, '-')}`,
            );
            const tail = readTranscriptTail(file, { homeDir: home });
            expect(tail.assistantTurnTexts).toEqual(['CI ist gruen.']);
            expect(tail.turnOrdinal).toBe(1);
            expect(detectDroppedDecision(tail.assistantTurnTexts)).toBeNull();
        });
    }

    it('an ask made AFTER the automated event and dropped in the same execution still fires', () => {
        const texts = tailOf(
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: 'Ich starte den Build.' },
                { role: 'user', text: '<task-notification>\nbuild done\n</task-notification>' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant-tool', name: 'Bash' },
                { role: 'assistant', text: DROPPED },
            ],
            'ask-after-event',
        );
        expect(texts).toEqual([ASKED, DROPPED]);
        expect(detectDroppedDecision(texts)).not.toBeNull();
    });

    it('NEAR-MISS 3: a tool-only assistant entry contributes no element', () => {
        // The ordinary shape of a working turn. If this produced an element,
        // every turn that asks and then runs one command would look like a drop.
        const texts = tailOf(
            [
                { role: 'user', text: 'Lies die Datei.' },
                { role: 'assistant', text: 'Ich schaue nach.' },
                { role: 'assistant-tool', name: 'Read' },
                { role: 'assistant', text: 'Steht alles drin.' },
            ],
            'tool-only',
        );
        expect(texts).toEqual(['Ich schaue nach.', 'Steht alles drin.']);
        expect(detectDroppedDecision(texts)).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// Through the real process — the refusal, and the open-dispatch case
// ---------------------------------------------------------------------------

function makeWorkspace(): string {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pending-decision-ws-')));
    tmp_dirs.push(dir);
    return dir;
}

/** One open subagent-ledger record, so `dispatchOpen` is genuinely true. */
function plantOpenDispatch(dir: string): void {
    const openDir = path.join(dir, 'agents', 'runtime', 'state', 'subagent-ledger', 'open');
    fs.mkdirSync(openDir, { recursive: true });
    fs.writeFileSync(
        path.join(openDir, 'aaaaaaaaaaaa.json'),
        JSON.stringify({
            ref: 'aaaaaaaaaaaa',
            agent_type: 'Explore',
            started_at: new Date().toISOString(),
            parent_ref: null,
            depth: 1,
            depth_basis: 'assumed-root',
            session_id: null,
        }),
        'utf8',
    );
}

function runHook(cwd: string, transcriptPath: string, home: string, extra: object = {}) {
    const stdin = JSON.stringify({
        schema_version: 1,
        platform: 'claude',
        event: 'stop',
        native_event: 'Stop',
        session_id: SESSION_ID,
        workspace_root: cwd,
        payload: { transcript_path: transcriptPath, ...extra },
        settings: {},
    });
    const r = spawnSync(TSX, [HOOK], {
        encoding: 'utf8',
        cwd,
        input: stdin,
        env: {
            ...process.env,
            HOME: home,
            USERPROFILE: home,
            EVENT4U_CONFIG_HOME: path.join(home, '.event4u', 'agent-config'),
        },
    });
    return { status: r.status ?? -1, stderr: r.stderr ?? '' };
}

describe('the gate refuses a turn that dropped its own question', () => {
    it('refuses, and names the block that went missing', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant', text: DROPPED },
            ],
            'e2e-drop',
        );
        const r = runHook(dir, t, home);
        expect(r.status).toBe(1);
        expect(r.stderr).toContain('pending-decision');
        expect(r.stderr).toContain('1/2/3');
        expect(r.stderr).toContain('re-present the options block');
    });

    it('still refuses with a subagent dispatch REALLY open — E is unconditional', () => {
        // A and D are excused by an open dispatch; E must not be. The dispatch IS
        // the continuation that drops the decision, so excusing it here would
        // silence the detector in its own founding case.
        //
        // The ledger is PLANTED rather than assumed. This test first asserted the
        // claim against an empty workspace, where `openRecordStats` reads zero and
        // `dispatchOpen` is false — so a regression wrapping E in
        // `dispatchOpen ? null : …` would have passed it. A review caught that the
        // test named the property it did not exercise.
        const dir = makeWorkspace();
        const home = makeHome();
        plantOpenDispatch(dir);
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant', text: 'Der Reviewer ist durch, keine Findings.' },
            ],
            'e2e-clean-drop',
        );
        const r = runHook(dir, t, home, { stop_hook_active: false });
        expect(r.status).toBe(1);
        expect(r.stderr).toContain('pending-decision');
    });

    it('lets an execution an automated event started end without re-asking', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'user', text: '<task-notification>\nreview done\n</task-notification>' },
                { role: 'assistant', text: 'Review ohne Findings.' },
            ],
            'e2e-automated',
        );
        expect(runHook(dir, t, home).status).toBe(0);
    });

    it('lets the turn end when the block was carried forward', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant', text: RE_PRESENTED },
            ],
            'e2e-carried',
        );
        expect(runHook(dir, t, home).status).toBe(0);
    });
});

// ---------------------------------------------------------------------------
// The transcript lags the payload — the second way this detector goes silent
// ---------------------------------------------------------------------------
//
// The host writes the transcript asynchronously, so on `stop` the tail can be
// one assistant entry short of the conversation. `detectDroppedDecision` needs
// two texts to compare; with one it returns null. That is silence in exactly
// the shape the detector was built for, and no fixture reached it while the
// gate read the transcript alone.
describe('the closing reply comes from the stop payload when the transcript lags', () => {
    it('refuses when only the ASKING reply reached the transcript', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
            ],
            'e2e-lagging',
        );
        const r = runHook(dir, t, home, { last_assistant_message: DROPPED });
        expect(r.status).toBe(1);
        expect(r.stderr).toContain('pending-decision');
        expect(r.stderr).toContain('1/2/3');
        expect(r.stderr).toContain('the stop payload');
    });

    it('is unchanged on a host that supplies no such field', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
            ],
            'e2e-lagging-nofield',
        );
        expect(runHook(dir, t, home).status).toBe(0);
    });

    it('does not double-count a closing reply the transcript already carries', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
                { role: 'assistant', text: DROPPED },
            ],
            'e2e-duplicate',
        );
        const r = runHook(dir, t, home, { last_assistant_message: DROPPED });
        expect(r.status).toBe(1);
        expect(r.stderr).toContain('the transcript');
    });

    it('still lets the turn end when the payload carries the block forward', () => {
        const dir = makeWorkspace();
        const home = makeHome();
        const t = writeTranscript(
            home,
            [
                { role: 'user', text: 'Bau den Detektor.' },
                { role: 'assistant', text: ASKED },
            ],
            'e2e-lagging-carried',
        );
        expect(runHook(dir, t, home, { last_assistant_message: RE_PRESENTED }).status).toBe(0);
    });
});
