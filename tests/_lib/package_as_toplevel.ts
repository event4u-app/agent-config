/**
 * This package's HEAD as the top level of a repository, for a test whose
 * fixture IS "this checkout as a repository".
 *
 * At the package's own root that is the checkout itself and nothing is built.
 * Where the package sits in a subdirectory of a larger repository
 * (`apps/agent-config/`, road-to-agent-config-in-the-platform 3.x), such a test
 * would otherwise clone or read the OUTER repository and find the package one
 * directory down, or meet a gate that refuses a non-toplevel package by design
 * (the ratification digest, ADR-268/281/282). The package's tree at HEAD is
 * then committed as the root of a scratch repository that borrows the outer
 * one's objects through `alternates`, and checked out — the layout the package
 * has at its own root, with its own content, and nothing written to the outer
 * repository.
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export interface PackageCheckout {
    /** The repository root to use: the package itself, or the scratch checkout. */
    readonly root: string;
    /** True when a scratch checkout was built. */
    readonly built: boolean;
    /** Removes the scratch checkout; a no-op at the package's own root. */
    cleanup(): void;
}

const ENV: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'package-as-toplevel',
    GIT_AUTHOR_EMAIL: 'package-as-toplevel@example.invalid',
    GIT_COMMITTER_NAME: 'package-as-toplevel',
    GIT_COMMITTER_EMAIL: 'package-as-toplevel@example.invalid',
};
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete ENV[k];

function git(cwd: string, args: string[]): string {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} in ${cwd}: ${r.stderr ?? ''}`);
    return r.stdout.trim();
}

/** The path of `pkgRoot` below its repository's top level, `''` at the top level. */
export function packagePrefix(pkgRoot: string): string {
    return git(pkgRoot, ['rev-parse', '--show-prefix']);
}

export function packageAsToplevel(pkgRoot: string): PackageCheckout {
    if (packagePrefix(pkgRoot) === '') return { root: pkgRoot, built: false, cleanup: () => undefined };
    const tree = git(pkgRoot, ['rev-parse', 'HEAD:./']);
    const objects = path.resolve(pkgRoot, git(pkgRoot, ['rev-parse', '--git-common-dir']), 'objects');
    // Real path: several callers compare real paths (macOS /var is a symlink).
    const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pkg-as-top-')));
    const root = path.join(work, 'repo');
    try {
        git(work, ['init', '-q', '-b', 'main', root]);
        fs.writeFileSync(path.join(root, '.git', 'objects', 'info', 'alternates'), `${objects}\n`);
        const commit = git(root, ['commit-tree', tree, '-m', 'the package at HEAD, as the top level']);
        git(root, ['update-ref', 'refs/heads/main', commit]);
        git(root, ['reset', '-q', '--hard', 'main']);
    } catch (e) {
        fs.rmSync(work, { recursive: true, force: true });
        throw e;
    }
    return {
        root,
        built: true,
        cleanup: () => fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }),
    };
}
