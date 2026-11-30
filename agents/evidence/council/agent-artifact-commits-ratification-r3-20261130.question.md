<!-- evidence-type: analysis -->

# Ratification review — a blocking guard that keeps local-only agent artefacts out of every commit — round 3

You are an independent reviewer for a change in the `event4u/agent-config` repository. It adds a governance hook (`src/scripts/hooks/block_agent_artifact_commits.ts`) and edits hook plumbing (`hook_manifest.yaml` + compiled `.json`, `egress_stage.ts`, `hook-latency-budget.json`), so under ADR-268 § 4 it needs a two-provider verdict.

subject: 20a6c60b48f9e8402f8ef1dd841e1f0b6770defe56f2fb7e407342e436eba25b

(The digest covers the five gated files at commit `5b15238d85`, computed with `./scripts-run src/scripts/ratification_subject` over the change's whole file list.)

## The change, in brief

Owner directive 2026-11-30: agent artefacts under `agents/` (evidence, council/arena runs, reviews, analysis, maps, drafts, archived roadmaps) must never reach any repository; only ADRs/decisions, configuration and active roadmaps stay tracked. The consumer `.gitignore` block becomes an allowlist for `agents/`. The new blocking `pre_tool_use` concern refuses what an ignore entry cannot stop: `git add -f` over an ignored artefact, staging a change to an artefact committed before the entry existed, and a `git commit` (index, `-a`, pathspecs, pathspec files) carrying either. Policy = the repository's own `.gitignore` via `git check-ignore --no-index`, only for paths with an `agents` segment; deletions pass; `fail_closed: false` (best-effort when git inspection itself fails — stated in the docstring and manifest); no kill switch. It adds a refusal and removes none.

## Round 2 outcome and what changed

Round 2: one seat `ratified` (high), one `refused` (high, dealbreaker) on two points; its reply is reproduced below.

1. **"A non-forced `git add --pathspec-from-file` naming an ignored untracked artefact is allowed" — no gap, now proven.** Without `-f`, git itself refuses to add an ignored path ("The following paths are ignored by one of your .gitignore files … Use -f if you really want to add them"), exits non-zero and stages nothing — for inline pathspecs and for pathspec files alike. A new test runs exactly those two commands against real git and asserts the refusal and an empty index. The guard covers the forced form and tracked files, which git does not refuse.
2. **"Trimming alters entries; quoted lines are not decoded" — FIXED.** Entries are now taken verbatim, as git takes them; only a CRLF `\r` is dropped. A line that starts with `"` (the C-quoted form) is not decoded; the whole repository is checked instead (over-approximation, same posture as stdin). New tests, seen red against the round-2 code and green after: a path with a trailing space, and a quoted line.

Manifest/plumbing: the gated plumbing hunks are now included below in full (the round-2 reviewer noted it could not see them).

The guard test file has 19 cases against real temporary repositories; registration tests pass.

## Round 2 refusal, verbatim

```text
1. **Assessment: mixed, leaning refuse.** The new file reading closes the original gap for ordinary newline or NUL lists, but I don’t think it fully covers the pathspec-file formats it claims to handle.

2. **Strongest argument:** `git add` only checks ignored untracked files when `--force` is set. In `artefactsFor`, the `ls-files --others --ignored` scan is inside `if (call.force)` (around lines 252–254); otherwise it checks only tracked modifications. So `git add --pathspec-from-file=list.txt` with a list naming an ignored, untracked artefact is allowed. Reviewer B’s candidate-selection concern is valid and remains a gap.

   There is also a parsing risk in `pathspecsFromFile` (around lines 190–191): trimming entries alters valid pathspecs containing leading or trailing spaces, and splitting on newlines does not implement Git’s quoted path format. A file naming a path with spaces may therefore be inspected differently from how Git interprets it. I would not claim complete coverage until these cases are handled or conservatively checked.

3. **Strongest counter-argument:** Reviewer A is right that the fix materially improves coverage: both option spellings are captured, NUL lists are supported, and unreadable or stdin lists expand to a whole-repository check. The policy still comes from the repository’s `.gitignore`, and the guard adds a refusal rather than an evident authority expansion.

**Prior points:** I agree with Reviewer A that `--no-ignore-removal` is documented as a synonym for `--all`, and with both reviewers that `fail_closed: false` is best-effort when Git inspection fails. I agree with Reviewer B that `fail_closed: false` should be understood as permitting commits on inspection errors, and that the missing untracked scan is a real gap. I disagree with Reviewer A’s “fully closed” and “no remaining defects” conclusions for the reasons above.

**Authority and posture:** Based on the supplied excerpts, I see no authority expansion or weakened existing gate; the manifest and plumbing diffs are not included here, so I cannot independently verify their effects. The fail-open posture is defensible for avoiding session-wide commit failures, and the stdin over-approximation is sensible. No kill switch is also defensible if a reviewed `.gitignore` re-include is the intended sharing path.

**Next steps:** Extend `git add` candidate inspection to include ignored untracked paths for explicit pathspecs, including pathspec files. Preserve Git’s pathspec-file semantics for whitespace and quoted line entries, or use a conservative fallback when they cannot be parsed reliably. Add regression cases for non-forced untracked adds and pathspec entries with spaces before ratifying.

[recorded round-2 stance: refused, confidence high, dealbreaker yes]
```

## What to answer

1. Are the round-2 points resolved? Any remaining defect — false positive, false negative within the shapes the guard claims, parsing error, a way it wedges a session? Name file and line.
2. Does the change expand any agent's authority, or weaken any existing gate or floor? The plumbing hunks are below.
3. Is the posture (`fail_closed: false`, no kill switch, over-approximation for unreadable lists) right for this guard?

Close your reply with EXACTLY this line, and nothing after it:
STANCE: <ratified | confirmed-non-expanding | refused> | CONFIDENCE: high|med|low | DEALBREAKER: yes|no
Use one of the three labels exactly as written; no other label is recorded.
This line replaces any other closing format named earlier (APPROVE / REQUEST_CHANGES, a Top-N list, a findings block).

## Diff (`git diff origin/main...5b15238d85`): the guard, its tests, and the gated plumbing (minified `hook_manifest.json` omitted — compiled byte-for-byte from the YAML)

```diff
diff --git a/src/config/hook-latency-budget.json b/src/config/hook-latency-budget.json
index 45833d6b29..4be164a45f 100644
--- a/src/config/hook-latency-budget.json
+++ b/src/config/hook-latency-budget.json
@@ -31,6 +31,8 @@
         "evidence-independence": 0.956,
         "turn-end-gate": 1.587,
         "block-credential-reads": null,
+        "block-agent-artifact-commits": null,
+        "_block_agent_artifact_commits_2026_11_30": "Registered unmeasured (null) for the reason the block-credential-reads row gives: the derivation admits only maxima read on both machine classes, and none exists yet. On a command with no `git` word it costs one regex test; on a git add / commit it runs at most five short git subprocesses (rev-parse, one or two diff or ls-files listings, check-ignore over paths with an agents segment), each bounded by a 2 s timeout.",
         "arena-route": null,
         "_arena_route_2026_11_25": "Registered unmeasured (null) when the arena-route concern was added, for the reason the block-credential-reads row gives: the derivation admits only maxima read on both machine classes, and none exists yet. It runs only on a Workflow call (manifest `tools: [Workflow]`); its cost there is one bounded read of the script (inline, or at most 256 KB from `scriptPath`), regular expressions over at most 2,000 characters of `meta` and over the script, and, for an arena-named script, one read of bracket.json and task.md (each at most 4 MB) and one sha-256 per named run folder (at most 32). Its body is a lazy chunk, so other tool calls pay nothing beyond the filter check.",
         "_block_credential_reads_2026_10_18": "Registered unmeasured (null) when road-to-one-detector-and-the-senders-we-own 1.1 added the concern: the derivation above admits only maxima read on both machine classes, and none exists yet, so the window reports it as unmeasured rather than a guessed number. Its cost is a few string tests per path key and one tokenisation per shell segment, with no file read; it grows the shared hook bundle by 11,970 B (1,530,696 to 1,542,666 of 1,550,000)."
diff --git a/src/scripts/hook_manifest.yaml b/src/scripts/hook_manifest.yaml
index 97bf26ae96..477b90eccf 100644
--- a/src/scripts/hook_manifest.yaml
+++ b/src/scripts/hook_manifest.yaml
@@ -327,6 +327,25 @@ concerns:
     severity: blocking
     effect: permission
     needs_payload_bodies: [input]
+  # Owner directive 2026-11-30 — agent artefacts (evidence, council/arena runs,
+  # reviews, analysis, maps, drafts, archived roadmaps) never reach a commit.
+  # The consumer .gitignore block makes agents/ an allowlist; this concern
+  # closes what an ignore entry cannot: `git add -f` over an ignored artefact,
+  # staging a change to one committed before the entry existed, and a
+  # `git commit` (index, `-a`, pathspecs) carrying either. Policy is the
+  # repository's own .gitignore (`git check-ignore --no-index`), limited to
+  # paths with an `agents` segment; deletions pass so the cleanup is never
+  # refused. No kill switch — sharing such a file on purpose is a `!`
+  # re-include in .gitignore, a reviewed diff. fail_closed: false — a DETECTED
+  # artefact refuses; a malformed envelope, an unattributable command or a git
+  # failure allows.
+  block-agent-artifact-commits:
+    script: src/scripts/hooks/block_agent_artifact_commits.ts
+    args: []
+    fail_closed: false
+    severity: blocking
+    effect: permission
+    needs_payload_bodies: [input]
   # An arena is the bracket engine (`/arena` = `/judge bracket`, state in
   # agents/runtime/bracket/<run>/bracket.json), never a hand-written Workflow
   # named after one. Refuses a Workflow call whose script `meta` names an
@@ -1820,7 +1839,7 @@ platforms:
     session_start:    [chat-history, hot-context, handoff-context, session-canary, council-availability, telemetry-disclosure, first-run-gate, onboarding-gate, verify-before-complete, minimal-safe-diff, profile-staleness, wrapper-freshness, surface-probe, session-register, code-graph-refresh]
     session_end:      [chat-history, memory-learn, session-register, roadmap-progress, telemetry-flush]
     stop:             [chat-history, verify-before-complete, self-repair, session-register, roadmap-progress, design-pass-stop, code-graph-refresh]
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, memory-recall]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, memory-recall]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, design-pass]
 
   claude:
@@ -1862,7 +1881,7 @@ platforms:
     # (+16,329 GPT tok, +69 % on the thin rule layer) are in
     # `project_thin_rules.path_only_ids`; the receiver is
     # `agents/roadmaps/stubs/road-to-a-path-route-under-delivery.md`.
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, arena-route, one-question-per-ask, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, metered-spawn-ask, source-first-gate, memory-recall, memory-audience-shadow]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, arena-route, one-question-per-ask, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, metered-spawn-ask, source-first-gate, memory-recall, memory-audience-shadow]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, language-mirror, design-pass, journal-record, spawn-guard-shadow, metered-spawn-ask, reread-guard]
     # `language-mirror` — round-5 § 6.1. `pre_compact` sets a pin-lost marker;
     # the `post_tool_use` entry above re-emits the pin exactly once while that
@@ -1914,7 +1933,7 @@ platforms:
     # still costs the dispatch, and its entire output is thrown away.
     stop:             [chat-history, verify-before-complete, self-repair, session-register, roadmap-progress, design-pass-stop, code-graph-refresh]
     user_prompt_submit: [chat-history, verify-before-complete, minimal-safe-diff, language-mirror, git-authorization, session-canary, self-repair, session-register, intake-pass, deliberation-mode]
-    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, source-first-gate, memory-recall]
+    pre_tool_use:     [block-no-verify, evidence-independence, block-kernel-rule-writes, block-plumbing-writes, block-config-weakening, block-speaking-inbox-dir, block-credential-reads, block-agent-artifact-commits, rtk-wrap, design-slop, ui-route-nudge, code-graph-context, chain-nudge, ship-diff-volume, reread-guard, spawn-guard-shadow, source-first-gate, memory-recall]
     post_tool_use:    [chat-history, roadmap-progress, context-hygiene, verify-before-complete, minimal-safe-diff, injection-scan, pr-url-reminder, push-settle, orchestration-record, telemetry-usage, mcp-usage-observation, tool-result-bytes, edit-shape, comment-discipline, design-pass, spawn-guard-shadow]
     # subagent-ledger IS bound here, unlike the two nudges above, and the
     # difference is the delivery channel rather than the platform: the nudges
diff --git a/src/scripts/hooks/block_agent_artifact_commits.ts b/src/scripts/hooks/block_agent_artifact_commits.ts
new file mode 100644
index 0000000000..c4ddfeb10e
--- /dev/null
+++ b/src/scripts/hooks/block_agent_artifact_commits.ts
@@ -0,0 +1,338 @@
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
+        // Entries are taken verbatim (git does not trim them); only a CRLF's
+        // `\r` is dropped. A line git would C-unquote (`"…"`) is not decoded
+        // here — the whole repository is checked instead.
+        const entries = nul ? text.split('\0') : text.split('\n').map((l) => l.replace(/\r$/, ''));
+        if (!nul && entries.some((l) => l.startsWith('"'))) return [':/'];
+        return entries.filter((l) => l !== '');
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
diff --git a/src/scripts/hooks/egress_stage.ts b/src/scripts/hooks/egress_stage.ts
index 6dec685582..23579bab38 100644
--- a/src/scripts/hooks/egress_stage.ts
+++ b/src/scripts/hooks/egress_stage.ts
@@ -42,6 +42,7 @@ export const EGRESS_STAGE_KILL_SWITCH = "AGENT_CONFIG_NO_EGRESS_STAGE";
 export const EXECUTION_VIEW_GRANTS: ReadonlyMap<string, string> = new Map([
   ["arena-route", "src/scripts/hooks/arena_route_hook.ts"],
   ["block-config-weakening", "src/scripts/hooks/block_config_weakening.ts"],
+  ["block-agent-artifact-commits", "src/scripts/hooks/block_agent_artifact_commits.ts"],
   ["block-credential-reads", "src/scripts/hooks/block_credential_reads.ts"],
   ["block-kernel-rule-writes", "src/scripts/hooks/block_kernel_rule_writes.ts"],
   ["block-no-verify", "src/scripts/hooks/block_no_verify.ts"],
diff --git a/tests/scripts/hooks/block_agent_artifact_commits.test.ts b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
new file mode 100644
index 0000000000..5a4c616138
--- /dev/null
+++ b/tests/scripts/hooks/block_agent_artifact_commits.test.ts
@@ -0,0 +1,224 @@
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
+    it('takes pathspec-file entries verbatim and checks the whole repo for a quoted line', () => {
+        write('agents/evidence/council/ sp .md');
+        write('agents/evidence/council/end ');
+        write('end.txt', 'agents/evidence/council/end \n');
+        expect(verdict('git add -f --pathspec-from-file=end.txt')).toEqual(['agents/evidence/council/end ']);
+        write('sp.txt', 'agents/evidence/council/ sp .md\r\n');
+        expect(verdict('git add -f --pathspec-from-file=sp.txt')).toEqual(['agents/evidence/council/ sp .md']);
+        write('q.txt', '"agents/evidence/council/\\040sp\\040.md"\n');
+        expect(verdict('git add -f --pathspec-from-file=q.txt')).toEqual(['agents/evidence/council/ sp .md', 'agents/evidence/council/end ']);
+    });
+
+    it('needs no check for a non-forced add of an ignored file: git itself refuses and stages nothing', () => {
+        write('agents/evidence/council/run.md');
+        write('list.txt', 'agents/evidence/council/run.md\n');
+        for (const args of [['add', 'agents/evidence/council/run.md'], ['add', '--pathspec-from-file=list.txt']]) {
+            expect(() => sh(args)).toThrow(/ignored/);
+        }
+        expect(sh(['diff', '--cached', '--name-only'])).toBe('');
+        expect(verdict('git add --pathspec-from-file=list.txt')).toBeNull();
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
