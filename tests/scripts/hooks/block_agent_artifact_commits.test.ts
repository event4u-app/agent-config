/**
 * `block_agent_artifact_commits` — owner directive 2026-11-30.
 *
 * Every refusal is exercised against a real temporary repository carrying the
 * consumer allowlist, and every allow-branch the guard declares has a case: a
 * blocking concern whose allow paths are untested is one bad envelope away
 * from wedging every commit.
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    denyMessage,
    isAgentPath,
    main,
    parseGitCall,
    verdictFor,
} from '../../../src/scripts/hooks/block_agent_artifact_commits.js';
import { clearHookStdinOverride, setHookStdinOverride } from '../../../src/scripts/hooks/hook_stdin.js';

const BLOCK = fs.readFileSync(path.join(__dirname, '../../../src/config/gitignore-block.txt'), 'utf-8');

let repo: string;

function sh(args: string[], cwd = repo): string {
    return execFileSync('git', args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function write(rel: string, body = 'x\n'): void {
    const abs = path.join(repo, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
}

function envelope(command: string, cwd = repo): Record<string, unknown> {
    return { payload: { tool_name: 'Bash', tool_input: { command }, cwd } };
}

function verdict(command: string, cwd = repo): string[] | null {
    return verdictFor(envelope(command, cwd) as never);
}

beforeEach(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-artifact-'));
    sh(['init', '-q', '-b', 'main']);
    sh(['config', 'user.email', 'test@example.com']);
    sh(['config', 'user.name', 'Test']);
    sh(['config', 'commit.gpgsign', 'false']);
    // A legacy artefact committed BEFORE the allowlist existed.
    write('agents/evidence/old.md');
    write('agents/roadmaps/road-to-x.md');
    write('src/app.ts');
    sh(['add', '-A']);
    sh(['commit', '-q', '-m', 'init']);
    write('.gitignore', BLOCK);
    sh(['add', '.gitignore']);
    sh(['commit', '-q', '-m', 'ignore']);
});

afterEach(() => {
    clearHookStdinOverride();
    fs.rmSync(repo, { recursive: true, force: true });
});

describe('parseGitCall', () => {
    it('reads force, all and pathspecs past global options and valued flags', () => {
        expect(parseGitCall('git -C sub -c a=b add -f agents/x')).toMatchObject({ dirs: ['sub'], sub: 'add', force: true, pathspecs: ['agents/x'] });
        expect(parseGitCall('git add -fA')).toMatchObject({ force: true, all: true, pathspecs: [] });
        expect(parseGitCall('git commit -am "msg with agents/x"')).toMatchObject({ sub: 'commit', all: true, pathspecs: [] });
        expect(parseGitCall('git commit -m x -- agents/a.md')).toMatchObject({ pathspecs: ['agents/a.md'] });
        expect(parseGitCall('git commit --author "A <a@example.com>" -m x')).toMatchObject({ all: false, pathspecs: [] });
    });

    it('ignores other subcommands and non-git words', () => {
        expect(parseGitCall('git status')).toBeNull();
        expect(parseGitCall('echo git add -f agents/x')).toBeNull();
        expect(parseGitCall('git rm -r --cached agents/evidence')).toBeNull();
    });
});

describe('isAgentPath', () => {
    it('needs an agents directory segment, not a file named agents', () => {
        expect(isAgentPath('agents/evidence/a.md')).toBe(true);
        expect(isAgentPath('app/Modules/X/agents/scripts/a.php')).toBe(true);
        expect(isAgentPath('docs/agents')).toBe(false);
        expect(isAgentPath('src/agents.ts')).toBe(false);
    });
});

describe('refusals', () => {
    it('refuses a force-add of an ignored artefact', () => {
        write('agents/evidence/council/run.md');
        expect(verdict('git add -f agents/evidence/council/run.md')).toEqual(['agents/evidence/council/run.md']);
        expect(verdict('git add --force -A')).toEqual(['agents/evidence/council/run.md']);
    });

    it('refuses staging a change to a legacy-tracked artefact', () => {
        write('agents/evidence/old.md', 'changed\n');
        expect(verdict('git add -A')).toEqual(['agents/evidence/old.md']);
        expect(verdict('git commit -am wip')).toEqual(['agents/evidence/old.md']);
        expect(verdict('git commit -m wip agents/evidence/old.md')).toEqual(['agents/evidence/old.md']);
    });

    it('refuses a commit whose index already holds an artefact, from a subdirectory too', () => {
        write('agents/map/MAP.md');
        sh(['add', '-f', 'agents/map/MAP.md']);
        expect(verdict('git commit -m x')).toEqual(['agents/map/MAP.md']);
        fs.mkdirSync(path.join(repo, 'src/sub'), { recursive: true });
        expect(verdict('git commit -m x', path.join(repo, 'src/sub'))).toEqual(['agents/map/MAP.md']);
        expect(verdict(`git -C ${repo} commit -m x`, os.tmpdir())).toEqual(['agents/map/MAP.md']);
    });

    it('reads --pathspec-from-file (both spellings, NUL form) and over-approximates stdin', () => {
        write('agents/evidence/council/run.md');
        write('list.txt', 'agents/evidence/council/run.md\n');
        write('list.nul', 'agents/evidence/council/run.md\0');
        expect(verdict('git add -f --pathspec-from-file=list.txt')).toEqual(['agents/evidence/council/run.md']);
        expect(verdict('git add -f --pathspec-from-file list.txt')).toEqual(['agents/evidence/council/run.md']);
        expect(verdict('git add -f --pathspec-from-file=list.nul --pathspec-file-nul')).toEqual(['agents/evidence/council/run.md']);
        expect(verdict('printf x | git add -f --pathspec-from-file=-')).toEqual(['agents/evidence/council/run.md']);
        write('agents/evidence/old.md', 'changed\n');
        write('old.txt', 'agents/evidence/old.md\n');
        expect(verdict('git commit -m x --pathspec-from-file=old.txt')).toEqual(['agents/evidence/old.md']);
    });

    it('takes pathspec-file entries verbatim and checks the whole repo for a quoted line', () => {
        write('agents/evidence/council/ sp .md');
        write('agents/evidence/council/end ');
        write('end.txt', 'agents/evidence/council/end \n');
        expect(verdict('git add -f --pathspec-from-file=end.txt')).toEqual(['agents/evidence/council/end ']);
        write('sp.txt', 'agents/evidence/council/ sp .md\r\n');
        expect(verdict('git add -f --pathspec-from-file=sp.txt')).toEqual(['agents/evidence/council/ sp .md']);
        write('q.txt', '"agents/evidence/council/\\040sp\\040.md"\n');
        expect(verdict('git add -f --pathspec-from-file=q.txt')).toEqual(['agents/evidence/council/ sp .md', 'agents/evidence/council/end ']);
        // A quoted entry after a blank line or another entry triggers the same fallback.
        write('q2.txt', '\nsrc/app.ts\n"agents/evidence/council/\\040sp\\040.md"\n');
        expect(verdict('git add -f --pathspec-from-file=q2.txt')).toEqual(['agents/evidence/council/ sp .md', 'agents/evidence/council/end ']);
    });

    it('consumes the separate pathspec-file value instead of counting it as a pathspec', () => {
        expect(parseGitCall('git add -f --pathspec-from-file list.txt')).toMatchObject({ pathspecs: [], pathspecFile: 'list.txt' });
        expect(parseGitCall('git commit -m x --pathspec-from-file list.txt')).toMatchObject({ pathspecs: [], pathspecFile: 'list.txt' });
        // The list file sits outside agents/ and names an artefact elsewhere: the artefact is still found.
        write('agents/evidence/council/run.md');
        write('src/list.txt', '../agents/evidence/council/run.md\n');
        expect(verdict('git add -f --pathspec-from-file list.txt', path.join(repo, 'src'))).toEqual(['agents/evidence/council/run.md']);
    });

    it('needs no check for a non-forced add of an ignored file: git itself refuses and stages nothing', () => {
        write('agents/evidence/council/run.md');
        write('list.txt', 'agents/evidence/council/run.md\n');
        for (const args of [['add', 'agents/evidence/council/run.md'], ['add', '--pathspec-from-file=list.txt']]) {
            expect(() => sh(args)).toThrow(/ignored/);
        }
        expect(sh(['diff', '--cached', '--name-only'])).toBe('');
        expect(verdict('git add --pathspec-from-file=list.txt')).toBeNull();
    });

    it('treats --no-ignore-removal as the synonym of --all that git documents', () => {
        write('agents/evidence/old.md', 'changed\n');
        expect(parseGitCall('git add --no-ignore-removal')).toMatchObject({ all: true });
        expect(verdict('git add --no-ignore-removal')).toEqual(['agents/evidence/old.md']);
    });

    it('catches the commit in a chained command and exits 1 with the deny message', () => {
        write('agents/roadmaps/archive/old.md');
        sh(['add', '-f', 'agents/roadmaps/archive/old.md']);
        setHookStdinOverride(JSON.stringify(envelope('npm test && git commit -m done')));
        expect(main()).toBe(1);
    });
});

describe('allows', () => {
    it('allows untracking a leaked artefact (deletions pass)', () => {
        sh(['rm', '-q', '--cached', 'agents/evidence/old.md']);
        expect(verdict('git commit -m "untrack"')).toBeNull();
    });

    it('allows the shared classes: active roadmaps, decisions, settings, overrides', () => {
        write('agents/roadmaps/road-to-x.md', 'changed\n');
        write('agents/decisions/ADR-001.md');
        write('agents/settings/contexts/c.md');
        write('agents/overrides/rules/r.md');
        sh(['add', '-A']);
        expect(verdict('git commit -m x')).toBeNull();
    });

    it('allows a file the repository re-includes on purpose', () => {
        fs.appendFileSync(path.join(repo, '.gitignore'), '!/agents/evidence/\n');
        write('agents/evidence/shared.md');
        sh(['add', '-A']);
        expect(verdict('git commit -m x')).toBeNull();
    });

    it('allows when the repository does not declare agents/ local-only', () => {
        fs.writeFileSync(path.join(repo, '.gitignore'), '');
        write('agents/evidence/new.md');
        sh(['add', '-A']);
        expect(verdict('git commit -m x')).toBeNull();
    });

    it('allows non-git commands, other tools, outside-repo dirs and malformed envelopes', () => {
        expect(verdict('ls agents/evidence')).toBeNull();
        expect(verdictFor({ payload: { tool_name: 'Write', tool_input: { file_path: 'agents/evidence/a.md' } } } as never)).toBeNull();
        setHookStdinOverride(JSON.stringify(envelope('git commit -m x', os.tmpdir())));
        expect(main()).toBe(0);
        setHookStdinOverride('{not json');
        expect(main()).toBe(0);
    });

    it('allows a pathspec file that names only shared code', () => {
        write('agents/evidence/council/run.md');
        write('src/app.ts', 'changed\n');
        write('list.txt', 'src/app.ts\n');
        expect(verdict('git add -f --pathspec-from-file=list.txt')).toBeNull();
    });

    it('allows a plain add of shared code', () => {
        write('src/app.ts', 'changed\n');
        expect(verdict('git add src/app.ts')).toBeNull();
        expect(verdict('git add -A')).toBeNull();
    });
});

describe('denyMessage', () => {
    it('names the guard, the fix commands and truncates long lists', () => {
        const msg = denyMessage(Array.from({ length: 10 }, (_, i) => `agents/evidence/${i}.md`));
        expect(msg).toContain('block-agent-artifact-commits: BLOCKED — 10');
        expect(msg).toContain('git restore --staged');
        expect(msg).toContain('git rm -r --cached');
        expect(msg).toContain('… and 2 more');
    });
});
