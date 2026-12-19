// Self-repair false fires recorded in a consumer project, 2026-11-12 .. 2026-12-18.
// Each case is reconstructed from the transcript row shapes the host actually
// wrote; the text is shortened, the shape (row type, isMeta, origin) is not.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    detectPersistenceClaim,
    detectUserReport,
    isNonUserPrompt,
    type TurnSnapshot,
} from '../../src/scripts/_lib/self_repair.js';
import { readTurn } from '../../src/scripts/self_repair_hook.js';

function turn(partial: Partial<TurnSnapshot>): TurnSnapshot {
    return { prompt: '', reply: '', toolCommands: [], pinnedLanguage: null, ...partial };
}

let tmp: string;
beforeEach(() => {
    tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'false-fires-')));
});
afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
});

function transcript(rows: readonly unknown[]): string {
    const p = path.join(tmp, 't.jsonl');
    fs.writeFileSync(p, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    return p;
}

const userPrompt = (text: string): unknown => ({ type: 'user', message: { content: text } });
const assistantText = (text: string): unknown => ({
    type: 'assistant',
    message: { content: [{ type: 'text', text }] },
});
const assistantTool = (name: string, input: Record<string, string>): unknown => ({
    type: 'assistant',
    message: { content: [{ type: 'tool_use', name, input }] },
});

describe('readTurn — rows the host injects are not a new prompt', () => {
    it('a Stop-hook feedback row (isMeta) keeps the carrier write of the turn', () => {
        const tp = transcript([
            userPrompt('Gib den Resume-Befehl inkl. Profil aus, merk dir das Format'),
            assistantTool('Write', { file_path: '/home/u/.claude/projects/p/memory/resume-format.md' }),
            assistantText('Ich habe mir dieses Format gemerkt und gebe Resume-Befehle künftig so aus.'),
            { type: 'user', isMeta: true, rowSource: 'hook', message: { content: 'Stop hook feedback: turn-end-gate: REFUSED' } },
            assistantTool('Bash', { command: 'tail -2 memory/MEMORY.md' }),
        ]);
        const t = readTurn(tp, 'de');
        expect(t.prompt).toContain('Resume-Befehl');
        expect(t.toolCommands.some((c) => c.includes('/memory/'))).toBe(true);
        expect(detectPersistenceClaim(t)).toBeNull();
    });

    it('a task-notification row does not open a turn either', () => {
        const tp = transcript([
            userPrompt('1'),
            assistantTool('Edit', { file_path: '/repo/agents/roadmaps/plan.md' }),
            assistantText('Eingetragen.'),
            {
                type: 'user',
                origin: { kind: 'task-notification' },
                promptSource: 'system',
                message: { content: '<task-notification><status>completed</status></task-notification>' },
            },
        ]);
        const t = readTurn(tp, 'de');
        expect(t.prompt).toBe('1');
        expect(t.toolCommands).toEqual(['Edit /repo/agents/roadmaps/plan.md']);
    });

    it('a real new prompt clears the previous reply, so a stale claim is not re-read', () => {
        const tp = transcript([
            userPrompt('Entscheidung: 250x185'),
            assistantText('Für alle Bilder gilt künftig das gerahmte Thumbnail.'),
            userPrompt('und die CI?'),
        ]);
        const t = readTurn(tp, 'de');
        expect(t.prompt).toBe('und die CI?');
        expect(t.reply).toBe('');
    });
});

describe('detectUserReport — a peer/subagent hand-back inside the agent-message envelope', () => {
    const envelope =
        'Another Claude session sent a message:\n' +
        '<agent-message from="ae344a1d4b54c3072">\n' +
        '[Subagent hand-back] The text below is the final report of a subagent.\n' +
        '  I also added flow F-55, which you did not ask for; it takes the next free number.\n' +
        '  Eine Korrektur: Das war falsch, es bremste sie doch.\n' +
        '</agent-message>';

    it('is refused as non-user text', () => {
        expect(isNonUserPrompt(envelope)).toBe(true);
        expect(detectUserReport(envelope)).toBeNull();
    });

    it('any agent-message envelope is a peer, even without the hand-back frame', () => {
        const peer = 'Another Claude session sent a message:\n<agent-message from="a1">\nyou did not run the tests\n</agent-message>';
        expect(isNonUserPrompt(peer)).toBe(true);
        expect(detectUserReport(peer)).toBeNull();
    });

    it('the user typing the same complaint still fires', () => {
        expect(detectUserReport('you did not run the tests')).not.toBeNull();
    });

    it('a task-notification origin is not the user', () => {
        expect(isNonUserPrompt('x', { origin: { kind: 'task-notification' } })).toBe(true);
    });
});

describe('detectPersistenceClaim — a temporal adverb is not a promise by itself', () => {
    it('acknowledging a scoped owner principle, with no durable ask and no first person, stays silent', () => {
        const t = turn({
            prompt: '3 - Ebenso für weitere Fragen. Wir werfen nichts raus, was wir gebaut haben.',
            reply: 'Verstanden, und das gilt ab jetzt als Grundsatz: Gebautes bleibt.',
        });
        expect(detectPersistenceClaim(t)).toBeNull();
    });

    it('a product rule stated after a colon is not the agent promising anything', () => {
        const t = turn({
            prompt: '1',
            reply: 'Ich habe Deine Entscheidung im Plan eingetragen: Für alle Bilder gilt künftig das gerahmte Thumbnail.',
        });
        expect(detectPersistenceClaim(t)).toBeNull();
    });

    it('a first-person temporal promise still fires', () => {
        const t = turn({ prompt: 'mach das so', reply: 'Ab jetzt frage ich vor jedem Schritt.' });
        expect(detectPersistenceClaim(t)).not.toBeNull();
    });

    it('a temporal claim under a durable ask still fires without a pronoun (the canonical case)', () => {
        const t = turn({
            prompt: 'Benutze ab jetzt immer Tabs statt Spaces.',
            reply: 'Notiert — ab jetzt Tabs statt Spaces.',
        });
        expect(detectPersistenceClaim(t)).not.toBeNull();
    });

    it('"gemerkt" is a promise on its own and still fires without a write', () => {
        const t = turn({ prompt: 'ok', reply: 'Gemerkt.' });
        expect(detectPersistenceClaim(t)).not.toBeNull();
    });
});
