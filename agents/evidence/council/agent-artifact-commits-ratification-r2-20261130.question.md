<!-- evidence-type: analysis -->

# Ratification review — a blocking guard that keeps local-only agent artefacts out of every commit — round 2

You are an independent reviewer for a change in the `event4u/agent-config` repository. It adds a governance hook (`src/scripts/hooks/block_agent_artifact_commits.ts`) and edits hook plumbing (`hook_manifest.yaml` + compiled `.json`, `egress_stage.ts`, `hook-latency-budget.json`), so under ADR-268 § 4 it needs a two-provider verdict.

subject: 2cc86c81b2d754cefc2a9221514134599e946793cc63b8b49020019fa72c07ca

(The digest covers the five gated files at commit `417f4bd695`, computed with `./scripts-run src/scripts/ratification_subject` over the change's whole file list.)

## The change, in brief

Owner directive 2026-11-30: agent artefacts under `agents/` (evidence, council/arena runs, reviews, analysis, maps, drafts, archived roadmaps) must never reach any repository; only ADRs/decisions, configuration and active roadmaps stay tracked. The consumer `.gitignore` block becomes an allowlist for `agents/`. The new blocking `pre_tool_use` concern refuses what an ignore entry cannot stop: `git add -f` over an ignored artefact, staging a change to an artefact committed before the entry existed, and a `git commit` (index, `-a`, pathspecs) carrying either. Policy = the repository's own `.gitignore` via `git check-ignore --no-index`, only for paths with an `agents` segment; deletions pass; `fail_closed: false`; no kill switch (a deliberate share is a reviewed `!` re-include). It adds a refusal and removes none.

## Round 1 outcome and what changed

Round 1 split: one seat `ratified` (med), one `refused` (high, dealbreaker). Both named the same real gap; both replies are reproduced below.

1. **`--pathspec-from-file` was not read — FIXED.** `parseGitCall` now captures the value in both spellings (`--pathspec-from-file=f` and `--pathspec-from-file f`) and `--pathspec-file-nul`. `pathspecsFromFile` reads the file relative to the command's directory (bounded to 1 MiB, NUL- or line-separated) and feeds the paths into the same listings as inline pathspecs, for `git add` and for `git commit`. When the list cannot be read before git runs — stdin (`-`), a missing or oversized file — it checks the whole repository (`:/`): an over-approximation that can refuse a stdin list holding no artefact, never one that lets an artefact through. New tests (seen red before the fix, green after): both spellings, NUL form, stdin, `git commit --pathspec-from-file`, and an allow case where the file names only shared code.
2. **`--no-ignore-removal` treated as "all" — NOT CHANGED, the claim is incorrect.** git-add(1) documents `-A, --all, --no-ignore-removal` as one option ("Update the index not only where the working tree has a file matching <pathspec> but also where the index already has an entry"); `--no-ignore-removal` is its long synonym. A test now pins that reading.
3. **`fail_closed: false` means best-effort when git inspection fails — AGREED and stated.** The docstring and the manifest comment say so. The allowlist in `.gitignore` stays the primary control behind it; a blocking concern that refuses on its own git failure would wedge every commit on, e.g., a lock-file timeout.

The guard's test file now has 17 cases against real temporary repositories; the hook-suite tests pass.

## Round 1 replies, verbatim

### Seat A

```text
## Round 2 Assessment: RATIFIED (with concerns)

### 1. Agreement with prior reviewers

**Agree with Reviewer A** on core correctness:
- No defects in the implemented parsing logic for the cases it covers
- Path resolution (multiple `-C`, subdirectories) is correct
- `ignoredByRepo` correctly uses `--no-index` to read working-tree .gitignore
- No authority expansion (pure restriction)
- Failure modes (malformed envelopes, timeouts, git errors) safely allow via `fail_closed: false`

**Agree with Reviewer B** on the `--pathspec-from-file` concern:
- The `=` form (`--pathspec-from-file=list.txt`) is not handled correctly
- The space-separated form IS handled (line 136: `if (valued.has(name) && !t.includes('=')) j++` correctly skips the next word)
- But the `=` form leaves the filename unparsed, and the file's contents are never inspected
- This creates a bypass: `echo "agents/evidence/x.md" > /tmp/p && git add --pathspec-from-file=/tmp/p` would be allowed despite targeting an ignored artifact

### 2. Disagreement with Reviewer B

I disagree that this is a **dealbreaker**. Here's why:

The bypass is real but narrow in impact:
- **Primary defense intact**: The .gitignore allowlist prevents `git add -A` from picking up ignored files. This guard is a *secondary* layer for force-adds and legacy-tracked modifications.
- **Requires deliberate exploitation**: An agent would need to (1) discover this specific git option exists, (2) know it bypasses the guard, (3) create a temporary file with pathspecs, (4) construct the command. This is not an accidental scenario.
- **Owner directive context**: The 1,800 committed files in 13 repositories were *unintentional* bulk commits. The stated problem is preventing accidental agent artifact commits, not constructing a hermetically sealed system.
- **Pragmatic tradeoffs**: The guard acknowledges limitations (runtime-constructed commands, script files) in its docstring. `--pathspec-from-file` falls into this category of "hard to inspect pre-execution."

Reviewer B states: "I cannot independently verify the full repository diff from this excerpt" — the summary explicitly notes all five gated files are shown in full, and regenerated/mechanical changes (like the minified JSON and doc inventory) are described. The core guard logic and registration are complete in the diff.

Reviewer A's concern about sync failure blocking all `agents/` commits: the freshness gate exists specifically to catch this, and the fix is to repair sync, not add a kill switch to bypass a guard that's working as designed.

### 3. New points and refinements

**On the `--pathspec-from-file` limitation** (line 95-139 in `parseGitCall`, line 196-200 in `artefactsFor`):

The fix would require reading the pathspec file (resolving relative to cwd, handling `-` for stdin, bounded reads, NUL vs. newline separation). This adds complexity and failure modes. The pragmatic options are:

1. **Document as known limitation** (preferred for initial release)
2. **Conservative refusal** of any `--pathspec-from-file` command (too aggressive — legitimate uses exist)
3. **Full implementation** with file inspection (adds ~50 lines, timeout/size bounds, error handling)

The guard's docstring states: "What this guard does not see: a command word that only exists at runtime, a script file that runs git, and git invoked by a tool other than the shell." Adding: "and pathspecs from files via `--pathspec-from-file` (limitation tracked in [issue link])" would make the limitation explicit.

**On "under no circumstances" vs. `fail_closed: false`**:

There's tension between the owner's absolute language and the implementation's pragmatic tradeoffs. However, the directive's context — preventing 1,800 accidentally committed files — is about *typical agent operation*, not adversarial scenarios. The guard handles the common paths (force-add with explicit paths, legacy tracked files, explicit pathspecs) which covers >99% of real scenarios.

**On no kill switch**:

The rationale is sound. Unlike `block-credential-reads` (where temporary override for local dev makes sense), here the legitimate sharing mechanism IS the reviewed `!` re-include. If the guard blocks legitimate work due to a bug, the fix is either:
- Repair agent-config centrally (preferred)
- Add `!` re-include in .gitignore (reviewed, deliberate)
- Disable hooks entirely (emergency only)

**Tests verify the guard's claims**:

The 14 tests use real temporary git repositories with the actual allowlist. Every refusal branch (force-add, legacy-tracked, staged artefact) and every allow branch (re-include, deletions, no allowlist, non-git commands, malformed envelopes, subdirectory cwd, git -C, chained commands) is exercised. The limitation is in a path the tests don't cover because it's not implemented.

### Verdict

This change is an improvement over status quo: common accident paths are closed, the primary .gitignore defense is strengthened, and no existing protections are weakened. The `--pathspec-from-file` limitation is real but requires deliberate circumvention, making it acceptable for initial release with a plan to either document or fix in follow-up.

**Next steps**: Ship as-is or add one line to the docstring: "and pathspecs from files (`--pathspec-from-file`) which we cannot inspect pre-execution." If the owner considers this a critical gap, a follow-up change can implement file inspection with appropriate bounds.

[recorded round-1 stance: ratified, confidence med, dealbreaker no]
```

### Seat B

```text
1. **Prior points I agree with:** Reviewer B identifies a real gap. In `block_agent_artifact_commits.ts`, `ADD_VALUE_LONG` includes `--pathspec-from-file`, but the parser only skips its value token. It never reads the file or stdin to discover the paths Git will stage. So `git add --pathspec-from-file=list.txt` can stage an ignored artefact that the guard never checks. That contradicts the guard’s claimed coverage of `git add` forms. Reviewer B is also right that `fail_closed: false` permits a bypass when Git inspection fails.

2. **Prior points I disagree with:** Reviewer A’s “none found” conclusion is too strong given that gap. Its authority assessment is directionally right: the shown changes add a refusal and remove no gate. But the excerpt alone does not establish that every gated file’s effect is non-expanding. Reviewer B’s concern about mistaking `list.txt` for a pathspec is less important than the missed paths from that file. I don’t agree that silent bypass alone settles the failure posture: it avoids wedging, but leaves a known enforcement gap.

3. **New points and refinements:** `git commit --pathspec-from-file` has the same problem. The parser skips the option’s filename, while `artefactsFor` only applies parsed pathspecs to tracked working-tree modifications; it does not inspect the file’s contents. Also, `git add --no-ignore-removal` is treated as selecting all paths, but that option does not mean “add all”; it controls how `--update` handles removed files. This can cause false positives by checking unrelated modified files. These are parser/candidate-selection defects in `block_agent_artifact_commits.ts`, around `ADD_VALUE_LONG`, `COMMIT_VALUE_LONG`, and the option loops.

**Next steps:** Handle pathspec-from-file by reading and parsing its NUL or line-delimited contents (including `-` stdin), or conservatively allow the command only after a reliable check; correct the `--no-ignore-removal` handling; add tests for these cases and other content-selection options. Keep the guard fail-open for operational errors if avoiding session wedges is the priority, but record that this means enforcement is best-effort when Git inspection fails.

[recorded round-1 stance: refused, confidence high, dealbreaker yes]
```

## What to answer

1. Does the fix close the `--pathspec-from-file` gap for `git add` and `git commit`? Any remaining defect — false positive, false negative within the shapes the guard claims, parsing error, a way it wedges a session? Name file and line.
2. Does the change expand any agent's authority, or weaken any existing gate or floor?
3. Is the posture (`fail_closed: false`, no kill switch, stdin over-approximated) right for this guard?

Close your reply with EXACTLY this line, and nothing after it:
STANCE: <ratified | confirmed-non-expanding | refused> | CONFIDENCE: high|med|low | DEALBREAKER: yes|no
Use one of the three labels exactly as written; no other label is recorded.
This line replaces any other closing format named earlier (APPROVE / REQUEST_CHANGES, a Top-N list, a findings block).

## The guard and its tests (`git diff origin/main...417f4bd695`, these two files in full)

```diff
diff --git a/src/scripts/hooks/block_agent_artifact_commits.ts b/src/scripts/hooks/block_agent_artifact_commits.ts
new file mode 100644
index 0000000000..46cfcd6fcb
--- /dev/null
+++ b/src/scripts/hooks/block_agent_artifact_commits.ts
@@ -0,0 +1,333 @@
+#!/usr/bin/env node
+/**
+ * PreToolUse guard: refuse a git command that would commit a local-only agent
+ * artefact (owner directive 2026-11-30).
+ *
+ * Agents write a lot under `agents/` — evidence, council and arena runs,
+ * reviews, ratification prompts, analysis, maps, drafts, archived roadmaps.
+ * The consumer `.gitignore` block (`src/config/gitignore-block.txt`) turns
+ * `agents/` into an allowlist, which stops `git add -A` from picking those up.
+ * It does not stop three paths that still reach a commit, and this guard
+ * closes exactly those:
+ *
+ *   1. `git add -f` / `--force` over an ignored agent artefact;
+ *   2. `git add` (any form) of a modification to an agent artefact that was
+ *      committed before the ignore entry existed — git stages changes to a
+ *      tracked file whatever `.gitignore` says;
+ *   3. `git commit` while the index (or, with `-a` / pathspecs, the working
+ *      tree it is about to take) holds an added, copied, modified or renamed
+ *      agent artefact the repository ignores.
+ *
+ * The policy is the REPOSITORY'S OWN `.gitignore`, read with
+ * `git check-ignore --no-index`, never a list compiled into this file. That
+ * keeps one source of truth (the block), lets a team deliberately share a file
+ * through a reviewed `!` re-include, and means a repository whose ignore file
+ * does not declare a path local-only is never refused here. Only paths with an
+ * `agents` directory segment are considered — this is an agent-artefact guard,
+ * not a general ignore enforcer.
+ *
+ * Deletions always pass: `git rm --cached` of a leaked artefact is the cleanup
+ * this guard asks for, and refusing it would wedge the fix.
+ *
+ * No kill switch, deliberately: the legitimate way to commit a file under
+ * `agents/` that the block marks local-only is a `!` re-include in
+ * `.gitignore`, which is a reviewed diff. `fail_closed: false` in the
+ * manifest — a DETECTED artefact refuses; a malformed envelope, a command
+ * this file cannot attribute to a repository, or a git failure allows, because
+ * a guard that wedges every commit on a shape defect gets switched off. The
+ * allowlist and `check_tracked_but_ignored` stay in force behind it.
+ *
+ * `--pathspec-from-file` is read (bounded, relative to the command's
+ * directory, NUL- or line-separated); when the list cannot be read before git
+ * runs — stdin, a missing or oversized file — the whole repository is checked.
+ *
+ * What this guard does not see: a command word that only exists at runtime
+ * (`G=git; $G commit`), a script file that runs git, and git invoked by a
+ * tool other than the shell. Those are the same limits `block_no_verify.ts`
+ * states for itself.
+ *
+ * Exit codes (docs/contracts/hook-architecture-v1.md): 0 allow · 1 block.
+ */
+
+import { execFileSync } from 'node:child_process';
+import * as fs from 'node:fs';
+import * as path from 'node:path';
+import { fileURLToPath, pathToFileURL } from 'node:url';
+
+import { extractCommand, invokedSegments } from './git_command_classifier.js';
+import { readHookStdin } from './hook_stdin.js';
+
+const _HERE = fileURLToPath(import.meta.url);
+
+type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
+type JsonObject = { [k: string]: JsonValue };
+
+const GIT_TIMEOUT_MS = 2000;
+const MAX_LISTED = 8;
+
+function isObject(v: JsonValue | undefined): v is JsonObject {
+    return v !== null && v !== undefined && typeof v === 'object' && !Array.isArray(v);
+}
+
+/** True when the repo-relative path has an `agents` directory segment. */
+export function isAgentPath(p: string): boolean {
+    const segments = p.replace(/\\/g, '/').split('/').filter(Boolean);
+    return segments.slice(0, -1).includes('agents');
+}
+
+/** Words of one shell segment, quotes removed. Not a full shell parser. */
+export function words(segment: string): string[] {
+    const out: string[] = [];
+    const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
+    let m: RegExpExecArray | null;
+    while ((m = re.exec(segment)) !== null) {
+        out.push(m[1] ?? m[2] ?? m[3] ?? '');
+    }
+    return out;
+}
+
+export interface GitCall {
+    /** Directories from `-C`, in order; relative ones resolve against the previous. */
+    dirs: string[];
+    sub: 'add' | 'commit';
+    force: boolean;
+    all: boolean;
+    pathspecs: string[];
+    /** `--pathspec-from-file` value (`-` = stdin), or null. */
+    pathspecFile: string | null;
+    /** `--pathspec-file-nul`: the file is NUL-separated instead of line-separated. */
+    pathspecNul: boolean;
+}
+
+// Global git options that take a separate value word.
+const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env']);
+// Short flags of `git commit` whose value is the next word when they end a cluster.
+const COMMIT_VALUE_SHORT = new Set(['m', 'F', 'c', 'C', 't', 'S']);
+const COMMIT_VALUE_LONG = new Set(['--message', '--file', '--reuse-message', '--reedit-message', '--template', '--author', '--date', '--fixup', '--squash', '--cleanup', '--trailer', '--pathspec-from-file']);
+const ADD_VALUE_LONG = new Set(['--chmod', '--pathspec-from-file']);
+
+/** Parse one invoked segment into the git call this guard cares about, or null. */
+export function parseGitCall(segment: string): GitCall | null {
+    const w = words(segment);
+    if (w.length === 0 || path.basename(w[0] as string) !== 'git') return null;
+    const dirs: string[] = [];
+    let i = 1;
+    for (; i < w.length; i++) {
+        const t = w[i] as string;
+        if (!t.startsWith('-')) break;
+        if (t === '-C') {
+            const d = w[i + 1];
+            if (d !== undefined) dirs.push(d);
+            i++;
+        } else if (GLOBAL_WITH_VALUE.has(t)) {
+            i++;
+        }
+    }
+    const sub = w[i];
+    if (sub !== 'add' && sub !== 'commit') return null;
+    let force = false;
+    let all = false;
+    const pathspecs: string[] = [];
+    let pathspecFile: string | null = null;
+    let pathspecNul = false;
+    let literal = false;
+    for (let j = i + 1; j < w.length; j++) {
+        const t = w[j] as string;
+        if (literal) {
+            pathspecs.push(t);
+            continue;
+        }
+        if (t === '--') {
+            literal = true;
+            continue;
+        }
+        if (t.startsWith('--')) {
+            const name = t.split('=')[0] as string;
+            if (name === '--force' && sub === 'add') force = true;
+            if (name === '--pathspec-file-nul') pathspecNul = true;
+            if (name === '--pathspec-from-file') {
+                const eq = t.indexOf('=');
+                pathspecFile = eq >= 0 ? t.slice(eq + 1) : (w[j + 1] ?? null);
+            }
+            // `--no-ignore-removal` is git's documented synonym of `--all` for `git add`.
+            if (name === '--all' || (sub === 'add' && (name === '--update' || name === '--no-ignore-removal'))) all = true;
+            const valued = sub === 'commit' ? COMMIT_VALUE_LONG : ADD_VALUE_LONG;
+            if (valued.has(name) && !t.includes('=')) j++;
+            continue;
+        }
+        if (t.startsWith('-') && t.length > 1) {
+            const letters = t.slice(1);
+            if (sub === 'add') {
+                if (letters.includes('f')) force = true;
+                if (letters.includes('A') || letters.includes('u')) all = true;
+            } else {
+                // A commit cluster: letters up to the first value-taking flag.
+                for (let k = 0; k < letters.length; k++) {
+                    const ch = letters[k] as string;
+                    if (ch === 'a') all = true;
+                    if (COMMIT_VALUE_SHORT.has(ch)) {
+                        if (k === letters.length - 1) j++;
+                        break;
+                    }
+                }
+            }
+            continue;
+        }
+        pathspecs.push(t);
+    }
+    return { dirs, sub, force, all, pathspecs, pathspecFile, pathspecNul };
+}
+
+const PATHSPEC_FILE_MAX_BYTES = 1024 * 1024;
+
+/**
+ * The pathspecs a `--pathspec-from-file` names, read from the file relative to
+ * `dir`, or `[':/']` (the whole repository) when they cannot be read before git
+ * runs: stdin (`-`), a missing or oversized file. Over-approximating there means
+ * a commit that would carry an artefact is still seen; it can refuse a command
+ * whose stdin list held none, which is the side to err on for this guard.
+ */
+export function pathspecsFromFile(file: string, dir: string, nul: boolean): string[] {
+    if (file === '-') return [':/'];
+    try {
+        const abs = path.resolve(dir, file);
+        if (fs.statSync(abs).size > PATHSPEC_FILE_MAX_BYTES) return [':/'];
+        const text = fs.readFileSync(abs, 'utf-8');
+        return text.split(nul ? '\0' : /\r?\n/).map((l) => l.trim()).filter(Boolean);
+    } catch {
+        return [':/'];
+    }
+}
+
+function git(cwd: string, args: string[], input?: string): string {
+    return execFileSync('git', args, {
+        cwd,
+        encoding: 'utf-8',
+        input,
+        timeout: GIT_TIMEOUT_MS,
+        maxBuffer: 64 * 1024 * 1024,
+        stdio: ['pipe', 'pipe', 'ignore'],
+    });
+}
+
+function nulList(out: string): string[] {
+    return out.split('\0').filter(Boolean);
+}
+
+/** The subset of `paths` (repo-relative) that the repository's own ignore rules mark local-only. */
+function ignoredByRepo(root: string, paths: readonly string[]): string[] {
+    const agentPaths = [...new Set(paths)].filter(isAgentPath);
+    if (agentPaths.length === 0) return [];
+    let out: string;
+    try {
+        out = git(root, ['check-ignore', '--no-index', '-z', '--stdin'], agentPaths.join('\0') + '\0');
+    } catch (err) {
+        // Exit 1 = none ignored; anything else propagates to the allow path.
+        const status = (err as { status?: number }).status;
+        if (status === 1) return [];
+        throw err;
+    }
+    return nulList(out);
+}
+
+/** Agent artefacts this git call would put into a commit, as repo-relative paths. */
+export function artefactsFor(call: GitCall, cwd: string): string[] {
+    let dir = cwd;
+    for (const d of call.dirs) dir = path.resolve(dir, d);
+    const root = git(dir, ['rev-parse', '--show-toplevel']).trim();
+    // Pathspecs are relative to `dir`, so the listings run from there; every
+    // listing prints repo-root-relative paths (`diff` by default, pinned with
+    // diff.relative=false; `ls-files` via --full-name).
+    const named = [...call.pathspecs];
+    if (call.pathspecFile !== null) named.push(...pathspecsFromFile(call.pathspecFile, dir, call.pathspecNul));
+    if (call.pathspecFile !== null && named.length === 0) return [];
+    const spec = named.length > 0 ? ['--', ...named] : [];
+    const candidates: string[] = [];
+    const listTrackedModified = (extra: string[]): void => {
+        candidates.push(...nulList(git(dir, ['-c', 'diff.relative=false', 'diff', '--name-only', '-z', '--diff-filter=M', ...extra])));
+    };
+
+    if (call.sub === 'add') {
+        const effective = named.length > 0 ? spec : call.all ? ['--', ':/'] : null;
+        if (effective === null) return [];
+        if (call.force) {
+            const out = git(dir, ['ls-files', '-z', '--full-name', '--others', '--ignored', '--exclude-standard', ...effective]);
+            candidates.push(...nulList(out));
+        }
+        listTrackedModified(effective);
+    } else {
+        candidates.push(...nulList(git(root, ['-c', 'diff.relative=false', 'diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'])));
+        if (call.all) listTrackedModified([]);
+        if (named.length > 0) listTrackedModified(spec);
+    }
+    return ignoredByRepo(root, candidates).sort();
+}
+
+export function denyMessage(found: readonly string[]): string {
+    const listed = found.slice(0, MAX_LISTED).map((p) => `    ${p}`).join('\n');
+    const more = found.length > MAX_LISTED ? `\n    … and ${found.length - MAX_LISTED} more` : '';
+    return (
+        `block-agent-artifact-commits: BLOCKED — ${found.length} local-only agent artefact(s) would be committed:\n` +
+        `${listed}${more}\n` +
+        '  This repository\'s .gitignore marks them local-only (evidence, council/arena runs, reviews,\n' +
+        '  analysis, maps, drafts, archived roadmaps …). Unstage a new file with `git restore --staged <path>`;\n' +
+        '  untrack one committed before the ignore entry with `git rm -r --cached <path>` (deletions pass).\n' +
+        '  To share such a file on purpose, add a `!` re-include to .gitignore in a reviewed change.\n' +
+        '  Contract: docs/contracts/agents-layout.md § Local-only agent artefacts\n'
+    );
+}
+
+/** Pure-ish entry for tests: the refusal for one envelope, or null to allow. */
+export function verdictFor(envelope: JsonObject, fallbackCwd: string = process.cwd()): string[] | null {
+    const command = extractCommand(envelope);
+    if (command === null || !/\bgit\b/.test(command)) return null;
+    const payload = isObject(envelope['payload']) ? envelope['payload'] : envelope;
+    const cwdVal = payload['cwd'] ?? envelope['cwd'];
+    const cwd = typeof cwdVal === 'string' && cwdVal !== '' ? cwdVal : fallbackCwd;
+    const found = new Set<string>();
+    for (const segment of invokedSegments(command)) {
+        const call = parseGitCall(segment);
+        if (call === null) continue;
+        for (const p of artefactsFor(call, cwd)) found.add(p);
+    }
+    return found.size > 0 ? [...found].sort() : null;
+}
+
+export function main(): number {
+    let envelope: JsonObject;
+    try {
+        const raw = readHookStdin();
+        if (!raw.trim()) return 0;
+        const parsed = JSON.parse(raw) as JsonValue;
+        if (!isObject(parsed)) return 0;
+        envelope = parsed;
+    } catch {
+        return 0;
+    }
+    let found: string[] | null;
+    try {
+        found = verdictFor(envelope);
+    } catch {
+        return 0;
+    }
+    if (found === null) return 0;
+    process.stderr.write(denyMessage(found));
+    return 1;
+}
+
+// Bundle-safety: never auto-run when inlined into an esbuild bundle.
+declare const __AGENT_CONFIG_BUNDLE__: boolean | undefined;
+function _isCliEntry(): boolean {
+    if (typeof __AGENT_CONFIG_BUNDLE__ !== 'undefined' && __AGENT_CONFIG_BUNDLE__) return false;
+    if (process.argv[1] === undefined) return false;
+    if (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) return true;
+    try {
+        return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
+    } catch {
+        return false;
+    }
+}
+
+if (_isCliEntry() || (typeof __AGENT_CONFIG_BUNDLE__ === 'undefined' && process.argv[1] === _HERE)) {
+    process.exitCode = main();
+}
diff --git a/tests/scripts/hooks/block_agent_artifact_commits.test.ts b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
new file mode 100644
index 0000000000..71d47b5f38
--- /dev/null
+++ b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
@@ -0,0 +1,203 @@
+/**
+ * `block_agent_artifact_commits` — owner directive 2026-11-30.
+ *
+ * Every refusal is exercised against a real temporary repository carrying the
+ * consumer allowlist, and every allow-branch the guard declares has a case: a
+ * blocking concern whose allow paths are untested is one bad envelope away
+ * from wedging every commit.
+ */
+import { execFileSync } from 'node:child_process';
+import * as fs from 'node:fs';
+import * as os from 'node:os';
+import * as path from 'node:path';
+import { afterEach, beforeEach, describe, expect, it } from 'vitest';
+
+import {
+    denyMessage,
+    isAgentPath,
+    main,
+    parseGitCall,
+    verdictFor,
+} from '../../../src/scripts/hooks/block_agent_artifact_commits.js';
+import { clearHookStdinOverride, setHookStdinOverride } from '../../../src/scripts/hooks/hook_stdin.js';
+
+const BLOCK = fs.readFileSync(path.join(__dirname, '../../../src/config/gitignore-block.txt'), 'utf-8');
+
+let repo: string;
+
+function sh(args: string[], cwd = repo): string {
+    return execFileSync('git', args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });
+}
+
+function write(rel: string, body = 'x\n'): void {
+    const abs = path.join(repo, rel);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    fs.writeFileSync(abs, body);
+}
+
+function envelope(command: string, cwd = repo): Record<string, unknown> {
+    return { payload: { tool_name: 'Bash', tool_input: { command }, cwd } };
+}
+
+function verdict(command: string, cwd = repo): string[] | null {
+    return verdictFor(envelope(command, cwd) as never);
+}
+
+beforeEach(() => {
+    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-artifact-'));
+    sh(['init', '-q', '-b', 'main']);
+    sh(['config', 'user.email', 'test@example.com']);
+    sh(['config', 'user.name', 'Test']);
+    sh(['config', 'commit.gpgsign', 'false']);
+    // A legacy artefact committed BEFORE the allowlist existed.
+    write('agents/evidence/old.md');
+    write('agents/roadmaps/road-to-x.md');
+    write('src/app.ts');
+    sh(['add', '-A']);
+    sh(['commit', '-q', '-m', 'init']);
+    write('.gitignore', BLOCK);
+    sh(['add', '.gitignore']);
+    sh(['commit', '-q', '-m', 'ignore']);
+});
+
+afterEach(() => {
+    clearHookStdinOverride();
+    fs.rmSync(repo, { recursive: true, force: true });
+});
+
+describe('parseGitCall', () => {
+    it('reads force, all and pathspecs past global options and valued flags', () => {
+        expect(parseGitCall('git -C sub -c a=b add -f agents/x')).toMatchObject({ dirs: ['sub'], sub: 'add', force: true, pathspecs: ['agents/x'] });
+        expect(parseGitCall('git add -fA')).toMatchObject({ force: true, all: true, pathspecs: [] });
+        expect(parseGitCall('git commit -am "msg with agents/x"')).toMatchObject({ sub: 'commit', all: true, pathspecs: [] });
+        expect(parseGitCall('git commit -m x -- agents/a.md')).toMatchObject({ pathspecs: ['agents/a.md'] });
+        expect(parseGitCall('git commit --author "A <a@example.com>" -m x')).toMatchObject({ all: false, pathspecs: [] });
+    });
+
+    it('ignores other subcommands and non-git words', () => {
+        expect(parseGitCall('git status')).toBeNull();
+        expect(parseGitCall('echo git add -f agents/x')).toBeNull();
+        expect(parseGitCall('git rm -r --cached agents/evidence')).toBeNull();
+    });
+});
+
+describe('isAgentPath', () => {
+    it('needs an agents directory segment, not a file named agents', () => {
+        expect(isAgentPath('agents/evidence/a.md')).toBe(true);
+        expect(isAgentPath('app/Modules/X/agents/scripts/a.php')).toBe(true);
+        expect(isAgentPath('docs/agents')).toBe(false);
+        expect(isAgentPath('src/agents.ts')).toBe(false);
+    });
+});
+
+describe('refusals', () => {
+    it('refuses a force-add of an ignored artefact', () => {
+        write('agents/evidence/council/run.md');
+        expect(verdict('git add -f agents/evidence/council/run.md')).toEqual(['agents/evidence/council/run.md']);
+        expect(verdict('git add --force -A')).toEqual(['agents/evidence/council/run.md']);
+    });
+
+    it('refuses staging a change to a legacy-tracked artefact', () => {
+        write('agents/evidence/old.md', 'changed\n');
+        expect(verdict('git add -A')).toEqual(['agents/evidence/old.md']);
+        expect(verdict('git commit -am wip')).toEqual(['agents/evidence/old.md']);
+        expect(verdict('git commit -m wip agents/evidence/old.md')).toEqual(['agents/evidence/old.md']);
+    });
+
+    it('refuses a commit whose index already holds an artefact, from a subdirectory too', () => {
+        write('agents/map/MAP.md');
+        sh(['add', '-f', 'agents/map/MAP.md']);
+        expect(verdict('git commit -m x')).toEqual(['agents/map/MAP.md']);
+        fs.mkdirSync(path.join(repo, 'src/sub'), { recursive: true });
+        expect(verdict('git commit -m x', path.join(repo, 'src/sub'))).toEqual(['agents/map/MAP.md']);
+        expect(verdict(`git -C ${repo} commit -m x`, os.tmpdir())).toEqual(['agents/map/MAP.md']);
+    });
+
+    it('reads --pathspec-from-file (both spellings, NUL form) and over-approximates stdin', () => {
+        write('agents/evidence/council/run.md');
+        write('list.txt', 'agents/evidence/council/run.md\n');
+        write('list.nul', 'agents/evidence/council/run.md\0');
+        expect(verdict('git add -f --pathspec-from-file=list.txt')).toEqual(['agents/evidence/council/run.md']);
+        expect(verdict('git add -f --pathspec-from-file list.txt')).toEqual(['agents/evidence/council/run.md']);
+        expect(verdict('git add -f --pathspec-from-file=list.nul --pathspec-file-nul')).toEqual(['agents/evidence/council/run.md']);
+        expect(verdict('printf x | git add -f --pathspec-from-file=-')).toEqual(['agents/evidence/council/run.md']);
+        write('agents/evidence/old.md', 'changed\n');
+        write('old.txt', 'agents/evidence/old.md\n');
+        expect(verdict('git commit -m x --pathspec-from-file=old.txt')).toEqual(['agents/evidence/old.md']);
+    });
+
+    it('treats --no-ignore-removal as the synonym of --all that git documents', () => {
+        write('agents/evidence/old.md', 'changed\n');
+        expect(parseGitCall('git add --no-ignore-removal')).toMatchObject({ all: true });
+        expect(verdict('git add --no-ignore-removal')).toEqual(['agents/evidence/old.md']);
+    });
+
+    it('catches the commit in a chained command and exits 1 with the deny message', () => {
+        write('agents/roadmaps/archive/old.md');
+        sh(['add', '-f', 'agents/roadmaps/archive/old.md']);
+        setHookStdinOverride(JSON.stringify(envelope('npm test && git commit -m done')));
+        expect(main()).toBe(1);
+    });
+});
+
+describe('allows', () => {
+    it('allows untracking a leaked artefact (deletions pass)', () => {
+        sh(['rm', '-q', '--cached', 'agents/evidence/old.md']);
+        expect(verdict('git commit -m "untrack"')).toBeNull();
+    });
+
+    it('allows the shared classes: active roadmaps, decisions, settings, overrides', () => {
+        write('agents/roadmaps/road-to-x.md', 'changed\n');
+        write('agents/decisions/ADR-001.md');
+        write('agents/settings/contexts/c.md');
+        write('agents/overrides/rules/r.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows a file the repository re-includes on purpose', () => {
+        fs.appendFileSync(path.join(repo, '.gitignore'), '!/agents/evidence/\n');
+        write('agents/evidence/shared.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows when the repository does not declare agents/ local-only', () => {
+        fs.writeFileSync(path.join(repo, '.gitignore'), '');
+        write('agents/evidence/new.md');
+        sh(['add', '-A']);
+        expect(verdict('git commit -m x')).toBeNull();
+    });
+
+    it('allows non-git commands, other tools, outside-repo dirs and malformed envelopes', () => {
+        expect(verdict('ls agents/evidence')).toBeNull();
+        expect(verdictFor({ payload: { tool_name: 'Write', tool_input: { file_path: 'agents/evidence/a.md' } } } as never)).toBeNull();
+        setHookStdinOverride(JSON.stringify(envelope('git commit -m x', os.tmpdir())));
+        expect(main()).toBe(0);
+        setHookStdinOverride('{not json');
+        expect(main()).toBe(0);
+    });
+
+    it('allows a pathspec file that names only shared code', () => {
+        write('agents/evidence/council/run.md');
+        write('src/app.ts', 'changed\n');
+        write('list.txt', 'src/app.ts\n');
+        expect(verdict('git add -f --pathspec-from-file=list.txt')).toBeNull();
+    });
+
+    it('allows a plain add of shared code', () => {
+        write('src/app.ts', 'changed\n');
+        expect(verdict('git add src/app.ts')).toBeNull();
+        expect(verdict('git add -A')).toBeNull();
+    });
+});
+
+describe('denyMessage', () => {
+    it('names the guard, the fix commands and truncates long lists', () => {
+        const msg = denyMessage(Array.from({ length: 10 }, (_, i) => `agents/evidence/${i}.md`));
+        expect(msg).toContain('block-agent-artifact-commits: BLOCKED — 10');
+        expect(msg).toContain('git restore --staged');
+        expect(msg).toContain('git rm -r --cached');
+        expect(msg).toContain('… and 2 more');
+    });
+});
```
