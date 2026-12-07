import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WORKFLOWS = join(REPO_ROOT, '.github', 'workflows');

// A workflow step that runs `node --experimental-strip-types <file>.ts` has no
// tsx: plain node resolves a relative specifier exactly as written, so
// `./_lib/x.js` next to `_lib/x.ts` is ERR_MODULE_NOT_FOUND. A step that
// swallows the crash then reads an empty answer as its fallback.
function plainNodeEntries(): string[] {
    const entries = new Set<string>();
    for (const name of readdirSync(WORKFLOWS)) {
        if (!/\.ya?ml$/.test(name)) continue;
        const text = readFileSync(join(WORKFLOWS, name), 'utf-8');
        for (const m of text.matchAll(/node\s+--experimental-strip-types\s+(\S+\.ts)\b/g)) {
            entries.add(m[1]!);
        }
    }
    return [...entries].sort();
}

function unresolvable(entry: string): string[] {
    const missing: string[] = [];
    const seen = new Set<string>();
    const queue = [resolve(REPO_ROOT, entry)];
    while (queue.length > 0) {
        const file = queue.pop()!;
        if (seen.has(file)) continue;
        seen.add(file);
        const source = readFileSync(file, 'utf-8');
        for (const m of source.matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"]*?from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
            const target = resolve(dirname(file), m[1]!);
            if (existsSync(target)) queue.push(target);
            else missing.push(`${file.slice(REPO_ROOT.length + 1)} -> ${m[1]}`);
        }
    }
    return missing;
}

describe('workflow steps that run a script on plain node', () => {
    const entries = plainNodeEntries();

    it('finds the plain-node steps', () => {
        expect(entries).toContain('src/scripts/ci_platform_scope.ts');
    });

    it.each(entries)('%s imports only specifiers plain node can resolve', (entry) => {
        expect(unresolvable(entry)).toEqual([]);
    });
});
