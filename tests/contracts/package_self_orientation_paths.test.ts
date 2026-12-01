/**
 * The installers and scripts `package-self-orientation.md` names exist
 * (road-to-agent-config-in-the-platform 3.5). The contract once named a
 * Composer release and a Python installer long after both were gone; a reader
 * orienting from it looked for files that were not there.
 *
 * Every backticked script name in the doc must be a tracked file, the basename
 * of one, or a build output a `package.json` script writes.
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DOC = path.join(REPO_ROOT, 'docs', 'contracts', 'package-self-orientation.md');

const SCRIPT_TOKEN = /`([\w./-]+\.(?:sh|py|ts|mjs|js))`/g;

describe('package-self-orientation names files that exist', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: REPO_ROOT, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean);
    const trackedSet = new Set(tracked);
    const basenames = new Set(tracked.map((f) => path.posix.basename(f)));
    const scripts = Object.values(
        (JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8')) as { scripts: Record<string, string> }).scripts,
    ).join('\n');
    const named = [...fs.readFileSync(DOC, 'utf-8').matchAll(SCRIPT_TOKEN)].map((m) => m[1] as string);

    it('names at least the installer', () => {
        expect(named).toContain('src/scripts/install.ts');
    });

    it.each(named)('%s exists', (name) => {
        const resolves = name.includes('/')
            ? trackedSet.has(name) || (name.startsWith('dist/') && scripts.includes(name))
            : basenames.has(name);
        expect(resolves, `${name} is named by the doc but is not tracked, nor built by a package.json script`).toBe(true);
    });
});
