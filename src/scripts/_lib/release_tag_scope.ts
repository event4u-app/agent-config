/**
 * What a release of this package counts: its own tags and its own directory.
 *
 * WHY THIS EXISTS (road-to-agent-config-in-the-platform 3.3): the package is
 * going to live at `apps/agent-config/` of a repository that also releases
 * other products. There, `git log <tag>..HEAD` counts every commit of every
 * product — a commit that only touched another product would bump this
 * package's version and enter its changelog — and a bare `X.Y.Z` tag is no
 * longer an unambiguous name, so releases made there are tagged with a prefix.
 *
 * Both halves are written so that nothing changes where the package IS the
 * repository: the scope arguments are empty at the git toplevel, and the tag
 * pattern still accepts the bare `X.Y.Z` every existing tag carries.
 */
import { spawnSync } from 'node:child_process';

/** Tag-name prefixes a release of this package may carry, bare first. */
export const RELEASE_TAG_PREFIXES: readonly string[] = ['', 'config-v'];

/** A release tag of this package: `X.Y.Z` or `config-vX.Y.Z`. */
export const RELEASE_TAG_RE = /^(?:config-v)?(\d+)\.(\d+)\.(\d+)$/u;

/** `git describe --match` / `git tag --list` globs for {@link RELEASE_TAG_RE}. */
export const RELEASE_TAG_GLOBS: readonly string[] = RELEASE_TAG_PREFIXES.map((p) => `${p}[0-9]*.[0-9]*.[0-9]*`);

/** The `X.Y.Z` a release tag names, or null when it is not one. */
export function releaseTagVersion(tag: string): string | null {
    const m = RELEASE_TAG_RE.exec(tag.trim());
    return m === null ? null : `${m[1]}.${m[2]}.${m[3]}`;
}

/** Numeric `X.Y.Z` order; tags with a prefix compare by the version they name. */
export function compareReleaseTags(a: string, b: string): number {
    const va = (releaseTagVersion(a) ?? '0.0.0').split('.').map(Number);
    const vb = (releaseTagVersion(b) ?? '0.0.0').split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        const d = (va[i] ?? 0) - (vb[i] ?? 0);
        if (d !== 0) return d;
    }
    return a.length - b.length;
}

/** The newest of `tags` that is a release tag of this package, or null. */
export function newestReleaseTag(tags: readonly string[]): string | null {
    const released = tags.map((t) => t.trim()).filter((t) => RELEASE_TAG_RE.test(t));
    released.sort((a, b) => compareReleaseTags(b, a));
    return released[0] ?? null;
}

/**
 * Trailing `git log` arguments that keep a commit range inside the package.
 *
 * Empty when `cwd` is the git toplevel — the package is the repository and the
 * range is read exactly as before. Otherwise `--full-history -- .`: the path
 * limit drops commits that touched nothing in the package, and
 * `--full-history` stops git from pruning side branches a path limit would
 * otherwise simplify away. Append it LAST — it ends with a pathspec.
 */
export function packageLogScope(cwd: string): string[] {
    const r = spawnSync('git', ['rev-parse', '--show-prefix'], { cwd, encoding: 'utf-8' });
    if (r.status !== 0 || (r.stdout ?? '').trim() === '') return [];
    return ['--full-history', '--', '.'];
}
