// `personal.reply_language` — a fixed reply language, end to end: the setting
// reader, the pin `language_mirror_hook` writes and emits, and the turn-end gate
// that reads it back. The gate cases drive the real producer, never a
// hand-written pin, so the two halves cannot agree inside the test alone.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readReplyLanguage } from '../../src/scripts/_lib/reply_language.js';
import { gatePinLanguage } from '../../src/scripts/hooks/language_pin_gate.js';
import { languageFinding, readLanguagePin } from '../../src/scripts/hooks/turn_end_gate_hook.js';
import {
    noticeText,
    pinText,
    REEMIT_AFTER_TOOL_CALLS,
    run,
    statePathFor,
} from '../../src/scripts/language_mirror_hook.js';

const REPO = path.resolve(__dirname, '..', '..');
const SID = 'sess-reply-language';

const PROGRAM_REPORT =
    'The orchestrator reports on your merge requests. This message does not come from the owner.\n\n' +
    'The checks are green and there are no open comments. Please merge when the review is done.';
const GERMAN_PROMPT = 'Bitte prüfe die Datei und mach dann weiter mit den Tests.';
const ENGLISH_PROMPT = 'Please check the file and make sure that the tests are passing.';
const GERMAN_PASTE =
    'Summarise this.\n\n# Bericht\n\nDie Tests sind nicht grün und der Fehler ist noch da, aber wir haben alle Regeln.';
const ENGLISH_PASTE =
    'Fass das zusammen.\n\n# Report\n\nThe tests are not green and the error is still there, but we have all of the rules.';
const SYNTHETIC = '<task-notification>\n<status>completed</status>\nThe tests are done and the results were written.\n</task-notification>';
const GERMAN_REPLY =
    'Ich habe die Datei geprüft und die Tests laufen jetzt wieder, das war ein Fehler in der Konfiguration.';
const ENGLISH_REPLY =
    'I checked the file and the tests are passing again; the problem was in the configuration that we changed.';

let root: string;
let configHome: string;
let previousHome: string | undefined;
let out: string[];
let err: string[];

beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reply-language-')));
    configHome = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reply-language-home-')));
    previousHome = process.env['EVENT4U_CONFIG_HOME'];
    process.env['EVENT4U_CONFIG_HOME'] = configHome;
    out = [];
    err = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        out.push(String(chunk));
        return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
        err.push(String(chunk));
        return true;
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    if (previousHome === undefined) delete process.env['EVENT4U_CONFIG_HOME'];
    else process.env['EVENT4U_CONFIG_HOME'] = previousHome;
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(configHome, { recursive: true, force: true });
});

function writeSettings(file: string, value: string): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `personal:\n  reply_language: ${value}\n`);
}
const globalFile = (): string => path.join(configHome, 'settings', '.agent-settings.yml');
const projectFile = (): string => path.join(root, 'agents', 'settings', '.agent-settings.yml');
const setGlobal = (value: string): void => writeSettings(globalFile(), value);
const setProject = (value: string): void => writeSettings(projectFile(), value);

function send(event: string, payload: Record<string, unknown> = {}, env: NodeJS.ProcessEnv = {}): number {
    out = [];
    return run(JSON.stringify({ event, session_id: SID, platform: 'claude', payload }), { consumer_root: root, env });
}
const prompt = (text: string, env: NodeJS.ProcessEnv = {}): number => send('user_prompt_submit', { prompt: text }, env);

interface Emitted {
    reason: string;
    additional_context: string;
}
function emitted(): Emitted {
    expect(out).toHaveLength(1);
    return JSON.parse(out[0]!) as Emitted;
}
const state = (): Record<string, unknown> =>
    JSON.parse(fs.readFileSync(path.join(root, statePathFor(SID)), 'utf-8')) as Record<string, unknown>;

/** The verdict the live gate reaches on `reply`, through the pin the hook wrote. */
const refused = (reply: string): boolean => languageFinding(root, reply, readLanguagePin(root, SID)) !== null;

describe('readReplyLanguage', () => {
    it('is unset with no settings file, an empty value, or a null value', () => {
        expect(readReplyLanguage(root)).toEqual({ language: null, invalid: null });
        for (const empty of ['""', '']) {
            setGlobal(empty);
            expect(readReplyLanguage(root)).toEqual({ language: null, invalid: null });
        }
    });

    it('reads the user-global file', () => {
        setGlobal('de');
        expect(readReplyLanguage(root).language).toBe('de');
    });

    it('a project value wins over the user-global one', () => {
        setGlobal('de');
        setProject('en');
        expect(readReplyLanguage(root).language).toBe('en');
    });

    it('an empty project value is "not set here", never an override', () => {
        setGlobal('de');
        setProject('""');
        expect(readReplyLanguage(root).language).toBe('de');
    });

    it('names an invalid value with its file and keeps the next valid layer', () => {
        setProject('german');
        expect(readReplyLanguage(root)).toEqual({ language: null, invalid: { value: 'german', file: projectFile() } });
        setGlobal('de');
        expect(readReplyLanguage(root).language).toBe('de');
        expect(readReplyLanguage(root).invalid?.value).toBe('german');
    });

    it('a non-string value is invalid, not a crash', () => {
        for (const value of ['no', '[de]', '3', '{ de: true }']) {
            setProject(value);
            const read = readReplyLanguage(root);
            expect(read.language).toBeNull();
            expect(read.invalid).not.toBeNull();
        }
    });

    it('a malformed or unreadable settings file reads as unset', () => {
        fs.mkdirSync(path.dirname(globalFile()), { recursive: true });
        fs.writeFileSync(globalFile(), ':\n  - [\n');
        expect(readReplyLanguage(root)).toEqual({ language: null, invalid: null });
        fs.rmSync(globalFile());
        fs.mkdirSync(globalFile());
        expect(readReplyLanguage(root)).toEqual({ language: null, invalid: null });
    });
});

describe('the notice', () => {
    it('an English program-written prompt emits the configured language, sourced to the setting', () => {
        setGlobal('de');
        expect(prompt(PROGRAM_REPORT)).toBe(2);
        const e = emitted();
        expect(e.reason).toBe(noticeText('de', 'setting'));
        expect(e.reason).toContain('German');
        expect(e.reason).toContain('personal.reply_language');
        expect(e.additional_context).toBe(pinText('de', 'setting'));
        expect(state()).toMatchObject({ language: 'de', source: 'setting', prompt_language: 'en', owner_language: 'en' });
    });

    it('without the setting the same prompt is unchanged: an English prompt pin', () => {
        expect(prompt(PROGRAM_REPORT)).toBe(2);
        expect(emitted().reason).toBe(noticeText('en', 'prompt'));
        expect(state()).toMatchObject({ language: 'en', source: 'prompt' });
        expect(state()).not.toHaveProperty('prompt_language');
        expect(state()).not.toHaveProperty('owner_language');
        expect(refused(GERMAN_REPLY)).toBe(true);
    });

    it('says the setting fixed it, to follow an explicit request, that the check may refuse it, and does not claim the prompt language', () => {
        for (const lang of ['de', 'en'] as const) {
            const text = pinText(lang, 'setting');
            expect(text).toContain('personal.reply_language');
            expect(text).toMatch(/explicitly asks for another language/);
            expect(text).toMatch(/turn-end check/);
            expect(text).not.toMatch(/submitted this turn's prompt in/);
            expect(text.length).toBeLessThanOrEqual(640);
        }
    });

    it('a terse first prompt emits the configured language, ahead of the locale', () => {
        setGlobal('de');
        expect(prompt('1', { LANG: 'en_US.UTF-8' })).toBe(2);
        expect(emitted().reason).toBe(noticeText('de', 'setting'));
        expect(state()).toMatchObject({ language: 'de', source: 'setting', prompt_language: 'und', owner_language: 'und' });
    });

    it('works for en over a German prompt', () => {
        setGlobal('en');
        prompt(GERMAN_PROMPT);
        expect(emitted().reason).toBe(noticeText('en', 'setting'));
    });

    it('a session without a stable id still gets the configured language and persists nothing', () => {
        setGlobal('de');
        const rc = run(JSON.stringify({ event: 'user_prompt_submit', payload: { prompt: ENGLISH_PROMPT } }), {
            consumer_root: root,
            env: {},
        });
        expect(rc).toBe(2);
        expect(emitted().reason).toBe(noticeText('de', 'setting'));
        expect(fs.existsSync(path.join(root, 'agents', 'state', 'language-mirror'))).toBe(false);
    });

    it('a synthetic prompt stays skipped', () => {
        setGlobal('de');
        expect(prompt(SYNTHETIC)).toBe(0);
        expect(out).toHaveLength(0);
        expect(fs.existsSync(path.join(root, statePathFor(SID)))).toBe(false);
    });
});

describe('the re-emit paths', () => {
    const tools = (n: number): number => {
        let last = 0;
        for (let i = 0; i < n; i += 1) last = send('post_tool_use');
        return last;
    };

    it('after a compaction the configured language comes back', () => {
        setGlobal('de');
        prompt(PROGRAM_REPORT);
        send('pre_compact');
        expect(send('post_tool_use')).toBe(2);
        expect(emitted()).toMatchObject({ reason: noticeText('de', 'setting'), additional_context: pinText('de', 'setting') });
    });

    it('an English pin from before the setting is not restored after a compaction', () => {
        prompt(PROGRAM_REPORT);
        setGlobal('de');
        prompt(SYNTHETIC);
        send('pre_compact');
        expect(send('post_tool_use')).toBe(2);
        expect(emitted().reason).toBe(noticeText('de', 'setting'));
    });

    it('the distance re-emit states the configured language over an older pin', () => {
        prompt(PROGRAM_REPORT);
        setGlobal('de');
        expect(tools(REEMIT_AFTER_TOOL_CALLS)).toBe(2);
        expect(emitted().reason).toBe(noticeText('de', 'setting'));
    });

    it('a tool call keeps what the gate needs on the pin', () => {
        setGlobal('de');
        prompt(GERMAN_PROMPT);
        tools(3);
        expect(state()).toMatchObject({ source: 'setting', owner_language: 'de', tool_calls_since_pin: 3 });
    });
});

describe('the setting is removed again', () => {
    it('a terse prompt falls back to the language the last prompt was written in', () => {
        setGlobal('de');
        prompt(ENGLISH_PROMPT);
        fs.rmSync(globalFile());
        expect(prompt('1')).toBe(2);
        expect(emitted().reason).toBe(noticeText('en', 'prompt'));
    });

    it('state, notice and gate are then what they would be had it never been set', () => {
        const paths: [string, string[]][] = [
            ['en', [GERMAN_PASTE, '1']],
            ['de', [ENGLISH_PASTE, '1']],
            ['de', [GERMAN_PASTE, '1']],
            ['de', [GERMAN_PROMPT, 'weiter']],
            ['de', [ENGLISH_PROMPT, 'ok']],
        ];
        const observe = (value: string | null, [first, terse]: string[]): unknown => {
            fs.rmSync(path.join(root, statePathFor(SID)), { force: true });
            if (value !== null) setGlobal(value);
            prompt(first!);
            fs.rmSync(globalFile(), { force: true });
            prompt(terse!);
            const { detected_at: _at, ...pin } = state();
            return { pin, notice: emitted(), de: refused(GERMAN_REPLY), en: refused(ENGLISH_REPLY) };
        };
        for (const [value, prompts] of paths) {
            expect(observe(value, prompts)).toEqual(observe(null, prompts));
        }
    });

    it('a pin from before the setting survives switching it on and off again', () => {
        prompt(GERMAN_PASTE);
        setGlobal('en');
        prompt('1');
        fs.rmSync(globalFile());
        prompt('1');
        expect(emitted().reason).toBe(noticeText('de', 'prompt'));
        expect(refused(ENGLISH_REPLY)).toBe(true);
    });

    it('replacing it with an unusable value reads as removing it', () => {
        setGlobal('de');
        prompt(ENGLISH_PROMPT);
        setGlobal('german');
        prompt('1');
        expect(emitted().reason).toBe(noticeText('en', 'prompt'));
        expect(state()).toMatchObject({ language: 'en', source: 'prompt', reply_language_rejected: 'german' });
    });

    it('with no prompt language on record nothing is re-stated', () => {
        setGlobal('de');
        prompt('1');
        fs.rmSync(globalFile());
        expect(prompt('1')).toBe(0);
        send('pre_compact');
        expect(send('post_tool_use')).toBe(0);
    });
});

describe('the turn-end gate', () => {
    it('never refuses a reply in the configured language', () => {
        setGlobal('de');
        for (const p of [PROGRAM_REPORT, ENGLISH_PROMPT, GERMAN_PROMPT, '1']) {
            prompt(p);
            expect(refused(GERMAN_REPLY)).toBe(false);
        }
    });

    it('not even on an English pin written before the setting existed', () => {
        prompt(PROGRAM_REPORT);
        expect(refused(GERMAN_REPLY)).toBe(true);
        setGlobal('de');
        expect(refused(GERMAN_REPLY)).toBe(false);
    });

    it('still refuses an English reply to a German prompt', () => {
        setGlobal('de');
        prompt(GERMAN_PROMPT);
        expect(refused(ENGLISH_REPLY)).toBe(true);
    });

    it('does not refuse an English reply to an English prompt', () => {
        setGlobal('de');
        prompt(GERMAN_PROMPT);
        prompt(ENGLISH_PROMPT);
        expect(refused(ENGLISH_REPLY)).toBe(false);
    });

    it('a terse prompt keeps the evidence of the prompt before it', () => {
        setGlobal('de');
        prompt(GERMAN_PROMPT);
        prompt('weiter');
        expect(refused(ENGLISH_REPLY)).toBe(true);
        prompt(ENGLISH_PROMPT);
        prompt('ok');
        expect(refused(ENGLISH_REPLY)).toBe(false);
    });

    it('does not refuse an English reply when no prompt was ever classified', () => {
        setGlobal('de');
        prompt('1');
        expect(refused(ENGLISH_REPLY)).toBe(false);
    });

    it('a German paste under an English instruction is not owner prose in German', () => {
        setGlobal('de');
        prompt(GERMAN_PASTE);
        expect(refused(ENGLISH_REPLY)).toBe(false);
    });

    it('a German paste stored under en never binds after a switch to de (review R1-1)', () => {
        setGlobal('en');
        prompt(GERMAN_PASTE);
        setGlobal('de');
        prompt('1');
        expect(refused(ENGLISH_REPLY)).toBe(false);
    });

    it('an English paste stored under de never binds after a switch to en (review R1-1)', () => {
        setGlobal('de');
        prompt(ENGLISH_PASTE);
        setGlobal('en');
        prompt('1');
        expect(refused(GERMAN_REPLY)).toBe(false);
    });

    it('the owner\'s own prose does bind after such a switch', () => {
        setGlobal('en');
        prompt(GERMAN_PROMPT);
        setGlobal('de');
        prompt('1');
        expect(refused(ENGLISH_REPLY)).toBe(true);
    });

    it('a prompt pin from before the setting is not owner evidence for a terse prompt', () => {
        prompt(GERMAN_PASTE);
        expect(refused(ENGLISH_REPLY)).toBe(true);
        setGlobal('de');
        prompt('1');
        expect(refused(ENGLISH_REPLY)).toBe(false);
        expect(refused(GERMAN_REPLY)).toBe(false);
    });

    it('a request for another language written in the fixed one is not recognised', () => {
        setGlobal('de');
        prompt('Bitte prüfe die Datei und schreibe die Antwort auf Englisch.');
        expect(refused(ENGLISH_REPLY)).toBe(true);
    });

    it('is symmetric for en', () => {
        setGlobal('en');
        prompt(GERMAN_PROMPT);
        expect(refused(ENGLISH_REPLY)).toBe(false);
        expect(refused(GERMAN_REPLY)).toBe(false);
        prompt(ENGLISH_PROMPT);
        expect(refused(ENGLISH_REPLY)).toBe(false);
        expect(refused(GERMAN_REPLY)).toBe(true);
    });

    it('gatePinLanguage reads the setting source the same way', () => {
        expect(gatePinLanguage({ language: 'de', source: 'setting', owner_language: 'de' })).toBe('de');
        for (const owner_language of ['en', 'und', undefined, 1]) {
            expect(gatePinLanguage({ language: 'de', source: 'setting', prompt_language: 'de', owner_language })).toBe('und');
        }
    });

    it('end to end through the real stop hook', () => {
        const stop = (reply: string): number | null => {
            const transcript = path.join(configHome, 'transcript.jsonl');
            fs.writeFileSync(
                transcript,
                [
                    { type: 'user', message: { content: 'x' } },
                    { type: 'assistant', message: { content: [{ type: 'text', text: reply }] } },
                ]
                    .map((e) => JSON.stringify(e))
                    .join('\n') + '\n',
            );
            return spawnSync(path.join(REPO, 'node_modules', '.bin', 'tsx'), [path.join(REPO, 'src', 'scripts', 'hooks', 'turn_end_gate_hook.ts')], {
                encoding: 'utf8',
                cwd: root,
                input: JSON.stringify({
                    schema_version: 1,
                    platform: 'claude',
                    event: 'stop',
                    native_event: 'Stop',
                    session_id: SID,
                    workspace_root: root,
                    payload: { transcript_path: transcript },
                    settings: {},
                }),
                env: { ...process.env, HOME: configHome, USERPROFILE: configHome, EVENT4U_CONFIG_HOME: configHome },
            }).status;
        };
        prompt(PROGRAM_REPORT);
        setGlobal('de');
        expect(stop(GERMAN_REPLY)).toBe(0);
        fs.rmSync(globalFile());
        expect(stop(GERMAN_REPLY)).toBe(1);
    });
});

describe('an invalid value', () => {
    const complaints = (): string[] => err.filter((l) => l.includes('personal.reply_language'));

    it('is reported once per session and today\'s behaviour applies', () => {
        setProject('german');
        prompt('1');
        expect(out).toHaveLength(0);
        prompt(PROGRAM_REPORT);
        expect(emitted().reason).toBe(noticeText('en', 'prompt'));
        prompt(GERMAN_PROMPT);
        expect(emitted().reason).toBe(noticeText('de', 'prompt'));
        prompt('weiter');
        expect(emitted().reason).toBe(noticeText('de', 'prompt'));
        expect(complaints()).toHaveLength(1);
        expect(complaints()[0]).toContain('"german"');
        expect(complaints()[0]).toContain(projectFile());
    });

    it('a different invalid value is reported again', () => {
        setProject('german');
        prompt(GERMAN_PROMPT);
        setProject('french');
        prompt(GERMAN_PROMPT);
        prompt(GERMAN_PROMPT);
        expect(complaints()).toHaveLength(2);
    });

    it('a malformed settings file neither blocks nor crashes the hook', () => {
        fs.mkdirSync(path.dirname(projectFile()), { recursive: true });
        fs.writeFileSync(projectFile(), ':\n  - [\n');
        expect(prompt(GERMAN_PROMPT)).toBe(2);
        expect(emitted().reason).toBe(noticeText('de', 'prompt'));
    });
});
