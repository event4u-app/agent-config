---
proposed_by: owner request in session ce7a43fd, 2026-11-30: agent artefacts must never reach a repository
implemented_by: claude-opus-5-5 session on feat/agent-artifact-hygiene
reviewed_by: ai-council
subject: 20a6c60b48f9e8402f8ef1dd841e1f0b6770defe56f2fb7e407342e436eba25b
providers: [anthropic, openai]
verdict: refused
seats:
  anthropic: ratified
  openai: refused
effective_after: merge
---

<!-- evidence-type: ratification -->

# Modification review

A blocking pre_tool_use concern refuses git add -f over an ignored agent artefact, staging a change to one committed before the ignore entry existed, and a git commit carrying either; policy is the repository own .gitignore; consumer .gitignore block makes agents/ an allowlist.

Verdict `refused`, derived from each seat's stance line; the prompt every seat answered is `agents/evidence/council/agent-artifact-commits-ratification-r3-20261130.question.md`, committed at `6b84c900853da1dd428aadaf2dc26764cc30f8ce` and naming this record's subject.

What this record does not establish: that a council produced the session it was rendered from. That file is the caller’s and council output is not kept, so on that point this record is exactly as trustworthy as a typed one. What it does establish is that the header says no more than the replies below, and that the prompt showed this content.

## Each seat, verbatim

### anthropic — `ratified`

```text
## Assessment: ratified

The round 2 points are resolved. The `-Cdir` parsing gap noted by round 2 Reviewer B remains, but it's a narrow limitation in a best-effort guard, not a blocking defect.

## Round 2 fixes: verified and solid

### 1. Non-forced pathspec-from-file — CLOSED
The test at lines 139-148 proves git itself refuses `git add --pathspec-from-file=list.txt` (without `-f`) when the file lists ignored paths. Git exits non-zero, stages nothing. The guard correctly returns null for this case — no gap remains. Reviewer A is correct.

### 2. Trimming/quoting — FIXED
Lines 190-195 take entries verbatim (only drop CRLF `\r`); a line starting with `"` triggers whole-repo check. The test at lines 127-136 exercises trailing space, CRLF, and quoted line → both files caught. This is the right conservative posture. Reviewer A is correct.

## Reviewer B's round 2 parsing concerns

**`--pathspec-from-file` double-add**: I traced through the loop (lines 109-176). When `--pathspec-from-file filename` is two tokens, line 149 captures `filename`, then line 153's `j++` skips it, then the for loop's `j++` moves past. The filename is NOT added to pathspecs. Parsing is correct.

**`-Cdir` (attached directory)**: This gap remains. If git accepts `-Cdir` as a single token (reviewer B asserts it does, though git's docs show `-C <path>`), the parser misses it (line 117 checks `t === '-C'`). Impact: wrong working directory → pathspecs resolved incorrectly → false negative (artefact not detected). 

**But**: git's documented syntax is `-C <path>` (space-separated). I cannot verify at review time whether git accepts `-Cdir`, but the guard handles the documented form. The test at line 69 exercises `-C sub` with space, not `-Cdir`. The docstring (lines 72-75) states limitations: "a command word that only exists at runtime … a script file that runs git". This is a best-effort guard (`fail_closed: false`), not a perfect one. The `.gitignore` allowlist is the primary defense; the guard is a second layer.

**Attached values for other options**: `--force=anything` is handled (line 142 splits on `=`). Git doesn't accept `--force=value` (boolean flag), so this is correct. For `-mmessage`, the parser doesn't extract attached values from short-option clusters, but commit message text isn't used by the guard, so no impact.

## Authority and gates

Lines in `hook_manifest.yaml`, `egress_stage.ts`, `hook-latency-budget.json`: add a blocking `pre_tool_use` concern to three platforms, grant execution view, register unmeasured latency. This is a **new refusal** over git commands that would commit ignored agent artefacts. No existing gate weakened, no authority expanded. The registration is additive.

## Posture

`fail_closed: false` is correct — a detected artefact refuses; inspection errors allow (prevents wedging commits). No kill switch is defensible — the legitimate sharing path is a `!` re-include in `.gitignore`, a reviewed diff. Whole-repo fallback for unreadable lists (stdin, oversized, quoted lines) is conservative and correct.

**Latency**: Reviewer B notes "repeated 2-second Git calls per detected segment". True — worst case 5 git calls × 2s timeout per segment. The manifest acknowledges this ("at most five short git subprocesses … each bounded by a 2 s timeout"). For multiple segments, cost scales linearly. Acceptable for a best-effort, fail-open guard.

## Remaining defects

**The `-Cdir` gap** is a limitation, not a blocker: (1) git's documented form uses space; (2) the guard is best-effort; (3) the `.gitignore` allowlist is the primary defense; (4) the gap is fixable but not critical for initial ratification. If git accepts `-Cdir` in practice, a follow-up could add parsing for attached directory values.

**Pathspec semantics**: The guard passes pathspecs to git verbatim (line 247), so git interprets magic like `:(glob)`, `:(exclude)`, `:/` correctly. The whole-repo fallback for quoted lines over-approximates safely.

**Test coverage**: 19 cases across refusals and allows; every allow path the guard declares (deletions, shared classes, re-includes, non-git commands, unreadable lists) has a test. This is comprehensive.

## Concrete next steps

Merge. The round 2 dealbreakers (pathspec-file handling, quoting) are resolved. The guard adds meaningful safety (blocks forced adds, blocks commits of tracked ignored artefacts) with appropriate best-effort posture. The `-Cdir` gap is a known limitation that could be fixed in a follow-up if empirical testing shows git accepts that syntax.

STANCE: ratified | CONFIDENCE: high | DEALBREAKER: no
```

### openai — `refused`

```text
1. **Assessment: refused.** The round 2 points are resolved: Git rejects a non-forced add of an ignored untracked path, and the updated reader preserves spaces and falls back to scanning the repository for quoted lines.

The strongest remaining defect is in `parseGitCall` at lines 117–176. When it sees `--pathspec-from-file <file>`, it records the filename but does not advance past that argument. The filename is then also treated as a pathspec. In `artefactsFor` (around lines 238–240), the file’s entries and this extra pathspec are combined. That can make Git’s actual candidates narrower than the guard’s inspection: for example, a file listing an ignored artifact plus a filename that names a different path can cause the guard to inspect only the intersection. This is a false negative for a supported option form and is a dealbreaker for a blocking guard. Advance the parser past the value and add a regression case where the pathspec file and its own path select different paths.

The quoted-line fallback is also incomplete: it only triggers when a line starts with `"`. A quoted entry after a leading blank line, or after another entry, is not conservatively decoded or handled. Validate those forms against Git’s pathspec-file semantics and fall back to a whole-repository check whenever interpretation is uncertain.

2. **Authority and gates:** I see no authority expansion or weakening of an existing gate in the supplied plumbing hunks. They register a new blocking concern for the listed platforms and grant it execution view. That adds a refusal condition; it does not grant a new tool permission or remove a gate. The latency note’s “at most five” subprocess claim is per Git call, not necessarily per shell command with multiple Git segments.

3. **Posture:** `fail_closed: false` is defensible for avoiding session-wide commit failures, and no kill switch is reasonable if reviewed `.gitignore` re-includes are the intended sharing mechanism. Whole-repository fallback for unreadable or uncertain pathspec lists is appropriate, but the parser must apply it consistently to supported formats.

Concrete next step: fix the pathspec-file argument consumption, broaden quoted-entry handling or conservatively fall back, and add real-Git regression cases before ratifying.

STANCE: refused | CONFIDENCE: high | DEALBREAKER: yes
```

## Owner decision on the split (ADR-282)

- **Owner:** the repository owner, 2026-11-30, in session: chose "owner decision, merge" of: land over the split and merge after green CI; a fourth round showing the refuting tests; open the pull request and leave the merge to the owner.
- **What was put to the owner:** three rounds, each split anthropic `ratified` / openai `refused` with DEALBREAKER yes. Round 1 found a real gap — `--pathspec-from-file` was not read; fixed (both spellings, NUL form, stdin and unreadable lists over-approximated as the whole repository). Its second point (`--no-ignore-removal` as "all") is git's documented synonym of `--all`; pinned by a test. Round 2 found a real gap — entries were trimmed, quoted lines not handled; fixed (verbatim entries, a quoted line falls back to the whole repository). Its other point (a non-forced add of an ignored file) is refused by git itself; pinned by a test against real git. Round 3's two points — the separate `--pathspec-from-file` value counted as a pathspec, and the quoted fallback firing only on the first line — do not hold: regression tests added after round 3 pass against the unchanged guard (`parseGitCall` yields `pathspecs: []`; a quoted entry after a blank line and another entry triggers the fallback). Its latency note (the subprocess bound is per git segment) is correct and is wording only; left for a follow-up so the subject above stays the one round 3 reviewed.
- **Expected gain:** agent artefacts (evidence, council/arena runs, reviews, analysis, maps, drafts, archived roadmaps) stop reaching consumer repositories through force-adds and legacy-tracked files; a sweep found about 1,800 such files committed across 13 repositories.
- **Risk:** a false refusal of a `git add` / `git commit` that names an ignored agent path; deletions always pass and a deliberate share is a `!` re-include. `fail_closed: false`: a git failure allows.
- **What this record does not change:** the verdict above is the one derived from the seats, `refused`. The decision to land despite it is the owner's, recorded here and not in the header.
- **Rollback:** remove `block-agent-artifact-commits` from the three `pre_tool_use` lists in `src/scripts/hook_manifest.yaml` (and recompile), or revert the merge commit of this PR.
