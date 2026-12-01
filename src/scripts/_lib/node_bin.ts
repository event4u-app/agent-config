/**
 * A dependency's executable, found the way node finds the package itself.
 *
 * `<root>/node_modules/.bin/<name>` is right only while this package owns its
 * own `node_modules/`. A workspace that hoists dependencies to its root (this
 * package as `apps/agent-config/` of a larger repository) puts the binary in an
 * ancestor's `node_modules/.bin/`, and a fixed path then names a file that does
 * not exist — the child "never runs", which several gates report as an empty
 * scan (road-to-agent-config-in-the-platform 3.4). The walk is the same one
 * `run.ts` and `scripts-run` do.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

/** The platform's file name for a `node_modules/.bin` entry. */
export function binFileName(name: string): string {
    return process.platform === 'win32' ? `${name}.cmd` : name;
}

/**
 * `node_modules/.bin/<name>` of `from` or its nearest ancestor that has one.
 * When none has it, the path under `from` — so the caller's own "not found"
 * handling sees the same path it always did.
 */
export function nodeBin(name: string, from: string): string {
    const file = binFileName(name);
    for (let dir = path.resolve(from); ; dir = path.dirname(dir)) {
        const candidate = path.join(dir, 'node_modules', '.bin', file);
        if (fs.existsSync(candidate)) return candidate;
        if (path.dirname(dir) === dir) break;
    }
    return path.join(path.resolve(from), 'node_modules', '.bin', file);
}

/** The `node_modules/.bin` directory {@link nodeBin} resolves `name` in. */
export function nodeBinDir(name: string, from: string): string {
    return path.dirname(nodeBin(name, from));
}
