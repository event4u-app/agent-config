/**
 * A release of this package counts its own tags and its own directory
 * (road-to-agent-config-in-the-platform 3.3). Fixture repositories put the
 * package at `apps/agent-config/` beside another product, and at the root, and
 * read them through the same functions `release.ts` reads with.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { pickPreviousTag } from '../../src/scripts/_lib/release_scope.js';
import {
    compareReleaseTags,
    newestReleaseTag,
    packageLogScope,
    releaseTagVersion,
} from '../../src/scripts/_lib/release_tag_scope.js';
import { newest_release_tag } from '../../src/scripts/_lib/changelog_eras.js';
import { collect_span_commits, previous_release_tag } from '../../src/scripts/_lib/release_highlights.js';
import { commits_since, infer_bump, latest_tag } from '../../src/scripts/release.js';

let tmp: string;
afterEach(() => {
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
    const r = spawnSync('git', args, { cwd, encoding: 'utf-8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout;
}

function commit(top: string, rel: string, subject: string): void {
    const file = path.join(top, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${subject}\n`);
    git(top, 'add', '-A');
    git(top, 'commit', '-q', '--no-verify', '-m', subject);
}

/** A repository with the package at `prefix` (or at the root when empty), tagged `tag`. */
function fixture(prefix: string, tag: string): { top: string; pkg: string } {
    tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'release-scope-')));
    const top = tmp;
    git(top, 'init', '-q', '-b', 'main');
    git(top, 'config', 'user.name', 'fixture');
    git(top, 'config', 'user.email', 'fixture@example.invalid');
    git(top, 'config', 'commit.gpgsign', 'false');
    git(top, 'config', 'tag.gpgsign', 'false');
    const pkg = prefix === '' ? top : path.join(top, prefix);
    commit(top, path.join(prefix, 'package.json'), 'feat: first package release');
    git(top, 'tag', tag);
    return { top, pkg };
}

describe('release tags with and without a prefix', () => {
    it('reads config-v1.2.3 as 1.2.3 and orders tags by the version they name', () => {
        expect(releaseTagVersion('config-v1.2.3')).toBe('1.2.3');
        expect(releaseTagVersion('1.2.3')).toBe('1.2.3');
        expect(releaseTagVersion('switch-v1.2.3')).toBeNull();
        expect(releaseTagVersion('legacy/config/1.2.3')).toBeNull();
        expect(compareReleaseTags('config-v1.10.0', '1.9.9')).toBeGreaterThan(0);
        expect(newestReleaseTag(['1.9.9', 'config-v1.10.0', 'rebase-backup', 'switch-v9.0.0'])).toBe('config-v1.10.0');
        expect(pickPreviousTag('1.3.0', ['config-v1.2.3', 'switch-v1.2.9'])).toBe('config-v1.2.3');
    });

    it('finds a prefixed tag as the latest release tag, ignoring another product’s tag', () => {
        const { top, pkg } = fixture('apps/agent-config', 'config-v1.2.3');
        commit(top, 'apps/other/a.ts', 'feat: other product');
        git(top, 'tag', 'switch-v9.9.9');
        expect(latest_tag(pkg)).toBe('config-v1.2.3');
        expect(newest_release_tag(pkg)).toBe('config-v1.2.3');
        commit(top, 'apps/agent-config/b.ts', 'fix: package');
        expect(previous_release_tag('HEAD', pkg)).toBe('config-v1.2.3');
    });
});

describe('the commit range is the package directory', () => {
    it('a commit outside the package does not bump the package', () => {
        const { top, pkg } = fixture('apps/agent-config', 'config-v1.2.3');
        commit(top, 'apps/other/a.ts', 'feat: other product');
        const commits = commits_since('config-v1.2.3', pkg);
        expect(commits).toEqual([]);
        expect(collect_span_commits('config-v1.2.3', 'HEAD', pkg)).toEqual([]);

        commit(top, 'apps/agent-config/src/b.ts', 'fix: a package fix');
        const after = commits_since('config-v1.2.3', pkg);
        expect(after.map((c) => c.subject)).toEqual(['a package fix']);
        expect(infer_bump(after)).toBe('patch');
        expect(collect_span_commits('config-v1.2.3', 'HEAD', pkg)).toHaveLength(1);
    });

    it('at the repository root every commit still counts, as before', () => {
        const { top, pkg } = fixture('', '1.2.3');
        expect(packageLogScope(pkg)).toEqual([]);
        commit(top, 'apps/other/a.ts', 'feat: elsewhere in the same repository');
        expect(commits_since('1.2.3', pkg).map((c) => c.subject)).toEqual(['elsewhere in the same repository']);
        expect(latest_tag(pkg)).toBe('1.2.3');
    });
});
