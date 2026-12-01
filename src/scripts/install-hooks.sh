#!/usr/bin/env bash
# Install git hooks for this repository.
# Run once: bash src/scripts/install-hooks.sh
#
# TRUST MODEL. The hooks this writes execute code FROM THE CHECKOUT —
# `./agent-config`, `./scripts-run`, `task`, `npm run build:cli` — on commit,
# checkout, merge, rebase and push. That is acceptable in exactly one place:
# this package's own development tree, whose code the developer already runs
# (tests, `prepare`, the CLI itself). A globally installed `agent-config` would
# be an older build of the same code, so the checkout's own is the right one
# HERE. It is wrong anywhere else: run from a consumer's
# `node_modules/@event4u/agent-config/`, this script would resolve the
# CONSUMER's git directory and install these hooks into a repository whose
# code nobody vetted for them. The guard below enforces the boundary — the
# project root must be the git top-level AND its package.json must name
# @event4u/agent-config — and consumer freshness travels through the
# `code-graph-refresh` session concern instead, which never runs repository
# code (road-to-code-graph-refresh-follow-ups 3.1 / 3.2).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# This installer lives at src/scripts/install-hooks.sh, so the repo root
# (which owns .git/) is two levels up.
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

TOPLEVEL="$(git -C "$PROJECT_ROOT" rev-parse --show-toplevel 2>/dev/null || true)"
# A checkout of this package in a SUBFOLDER of a larger repository (a monorepo
# that carries it as `apps/agent-config/`). Git hooks are repository-wide: from
# here they would run this package's checks on every change in that repository,
# its other products included. So nothing is installed, and the run says so and
# succeeds — it is not an error to develop the package there. A consumer's
# `node_modules` copy is not this case and still meets the refusal below. The
# inspection seam (AGENT_CONFIG_HOOKS_DIR) writes nowhere repository-wide, so it
# still renders.
if [ -n "$TOPLEVEL" ] \
    && [ "$(cd "$TOPLEVEL" && pwd -P)" != "$(cd "$PROJECT_ROOT" && pwd -P)" ] \
    && case "$(cd "$PROJECT_ROOT" && pwd -P)/" in */node_modules/*) false ;; *) true ;; esac \
    && grep -Eq '"name"[[:space:]]*:[[:space:]]*"@event4u/agent-config"' "$PROJECT_ROOT/package.json" 2>/dev/null; then
    if [ -z "${AGENT_CONFIG_HOOKS_DIR+set}" ]; then
        echo "ℹ️  install-hooks: $PROJECT_ROOT is a subfolder of the repository at $TOPLEVEL." >&2
        echo "    Git hooks are repository-wide, so none are installed from here; run the package's checks with \`task\` in this folder." >&2
        exit 0
    fi
    NESTED_INSPECTION=1
fi
if [ -n "${NESTED_INSPECTION:-}" ]; then
    :
elif [ -z "$TOPLEVEL" ] \
    || [ "$(cd "$TOPLEVEL" && pwd -P)" != "$(cd "$PROJECT_ROOT" && pwd -P)" ] \
    || ! grep -Eq '"name"[[:space:]]*:[[:space:]]*"@event4u/agent-config"' "$PROJECT_ROOT/package.json" 2>/dev/null; then
    echo "❌  refusing to install the development git hooks: $PROJECT_ROOT is not the top level of an" >&2
    echo "    @event4u/agent-config checkout. These hooks run code from the checkout (TRUST MODEL above)." >&2
    exit 1
fi
# Resolve the SHARED hooks dir via git so this also works from a linked worktree
# (where $PROJECT_ROOT/.git is a file, not a dir, and a literal .git/hooks path
# would break under `set -e`). --git-common-dir points at the main .git even from
# a worktree; fall back to the literal path only outside a git repo.
#
# AGENT_CONFIG_HOOKS_DIR overrides the destination. It exists so that
# `check_installed_hooks_fresh` can render what this installer WOULD write into
# a scratch directory and byte-compare it against what is installed — the only
# way to answer "is the installed copy stale?" without re-parsing these
# heredocs, which carry an appended block (post-merge / post-checkout) that no
# heredoc slice can reproduce. It is a test/inspection seam; a normal install
# never sets it.
if [ -n "${AGENT_CONFIG_HOOKS_DIR+set}" ]; then
    # SET-BUT-EMPTY is refused rather than ignored. A caller that meant to
    # redirect an inspection run and passed an empty value would otherwise fall
    # through to the real .git/hooks and INSTALL over it — including over a
    # pre-push that is running the inspection, which truncates it silently.
    if [ -z "$AGENT_CONFIG_HOOKS_DIR" ]; then
        echo "❌  AGENT_CONFIG_HOOKS_DIR is set but empty — refusing to fall back to the real .git/hooks." >&2
        exit 2
    fi
    HOOKS_DIR="$AGENT_CONFIG_HOOKS_DIR"
elif CONFIGURED_HOOKS_PATH="$(git -C "$PROJECT_ROOT" config --get core.hooksPath 2>/dev/null)" \
    && [ -n "$CONFIGURED_HOOKS_PATH" ]; then
    # core.hooksPath wins over .git/hooks WHEREVER IT IS SET — git stops looking
    # in the common dir entirely once it is configured. Installing into
    # .git/hooks while git reads somewhere else writes six hooks that never run,
    # and the freshness gate would then compare the copy nothing executes.
    # Resolved relative to PROJECT_ROOT because git interprets a relative
    # core.hooksPath against the top level of the working tree, not against CWD.
    case "$CONFIGURED_HOOKS_PATH" in
        /*) HOOKS_DIR="$CONFIGURED_HOOKS_PATH" ;;
        *) HOOKS_DIR="$PROJECT_ROOT/$CONFIGURED_HOOKS_PATH" ;;
    esac
elif COMMON_GIT_DIR="$(git -C "$PROJECT_ROOT" rev-parse --git-common-dir 2>/dev/null)"; then
    case "$COMMON_GIT_DIR" in /*) : ;; *) COMMON_GIT_DIR="$PROJECT_ROOT/$COMMON_GIT_DIR" ;; esac
    HOOKS_DIR="$COMMON_GIT_DIR/hooks"
else
    HOOKS_DIR="$PROJECT_ROOT/.git/hooks"
fi

mkdir -p "$HOOKS_DIR"
# Name the destination. AGENT_CONFIG_HOOKS_DIR is a global override, and a
# stray non-empty value would otherwise redirect a real `task install-hooks`
# while it printed six "hook installed" lines that name no path at all — the
# freshness check would then report every hook missing with nothing pointing at
# the cause.
echo "→  installing git hooks into $HOOKS_DIR" >&2

cat > "$HOOKS_DIR/pre-push" << 'EOF'
#!/usr/bin/env bash
# Pre-push hook: replay the CI gate jobs LOCALLY (src/scripts/ci_mirror.ts)
# so every failure CI would report is caught BEFORE push, all at once.
#
# THIS HOOK REFUSES. IT NEVER MERGES, AND NO ONE MAY "IMPROVE" IT INTO ONE.
# A merge inside pre-push rewrites the working tree at the exact moment the
# contributor believes their work is finished: one rejected push silently
# becomes an unreviewed commit, and a conflict lands them mid-merge with no
# warning and no way back to the state they typed `git push` from. Detection
# belongs here; resolution belongs to a step run with the result in front of
# you. When this hook refuses for staleness, the thing that fixes it is
#
#     task push-ready BASE=<base>          # fetch -> integrate the base SET -> regenerate
#                                          # -> verify -> re-check freshness -> push
#     task push-ready DRY=1 BASE=<base>    # the same six steps, read-only
#
# `<base>` is the base the refusal names. Without BASE the base comes from the
# open pull request (gh pr view), and is the default branch only when there is
# no open pull request or no gh.
#
# The base is a SET: a branch targeting a release line or a stacked parent may
# also have to integrate the default branch, per the branch-convergence policy
# read at the TARGET commit (src/scripts/_lib/branch_convergence.ts). The
# default is merged FIRST, so a conflict surfaces against the broader base
# where it is cheapest to abandon.
#
# History: the remote "Consistency" check failed in a large share of PRs, and
# the hook answered with growing subsets of CI — `task consistency`, then the
# 22-gate `task preflight`, then a changed-files typecheck. Each subset left the
# rest of CI unpredicted. The CI MIRROR block below replays the CI jobs
# themselves instead; see its comment for what it reads and what it costs.

# A delete-only push has no content to gate, so every check below is answering
# a question nobody asked. Measured 2026-08-18 during the 14.0.0 release:
# `git push origin --delete release/14.0.0` was refused by the branch-freshness
# gate because the CHECKED-OUT branch was behind main — a fact with no bearing
# on removing a remote ref. The deletion had to go through the GitHub API to
# happen at all, which routes around the whole hook rather than around one gate.
#
# Git feeds pre-push one line per ref on stdin:
#   <local ref> <local sha> <remote ref> <remote sha>
# and a deletion carries the all-zero local sha. Reading stdin is safe here:
# nothing below consumes it.
#
# A tag-only push skips them when every tagged commit is already on a remote
# branch: that commit went through these gates there, and the gates read the
# CHECKED-OUT tree, not the tag. A tag on a local-only commit is gated, because
# the push would carry that commit to the remote ungated. Measured 2026-10-28 on 19.0.0: the release tool's
# step 9 pushed the tag, the hook spent minutes re-checking `main` with the ssh
# session open, and GitHub dropped it (`Connection reset by peer`).
delete_only=1
tags_only=1
pushed_shas=""

saw_ref=0
while read -r _local_ref local_sha remote_ref _remote_sha; do
    [ -z "${local_sha:-}" ] && continue
    saw_ref=1
    # Any non-zero character means a real object is being pushed.
    case "$local_sha" in
        *[!0]*) delete_only=0; pushed_shas="$pushed_shas $local_sha" ;;
    esac
    case "$remote_ref" in
        refs/tags/*)
            # Only a tag whose commit is already on a remote branch was gated
            # there. A tag on a local-only commit would carry that commit to the
            # remote with no gate run, so it is gated like any other push.
            tag_commit=$(git rev-parse --verify --quiet "${local_sha}^{commit}" 2>/dev/null || true)
            if [ -z "$tag_commit" ] || [ -z "$(git branch -r --contains "$tag_commit" 2>/dev/null)" ]; then
                tags_only=0
            fi
            ;;
        *) tags_only=0 ;;
    esac
done
if [ "$saw_ref" = "1" ] && [ "$delete_only" = "1" ]; then
    echo "🗑️  Delete-only push — no ref advances, so the content gates have nothing to check. Skipping."
    exit 0
fi
if [ "$saw_ref" = "1" ] && [ "$tags_only" = "1" ]; then
    echo "🏷️  Tag-only push of commit(s) already on a remote branch — gated there. Skipping."
    exit 0
fi

fail=0

# BASE FRESHNESS — first, and it EXITS rather than setting fail=1.
#
# The header above has promised "when this hook refuses for staleness" since the
# hook was written, and nothing below ever asked. Measured over the 50 PRs
# preceding 2026-09-04: 25 of them carried at least one `Merge branch 'main'
# into <branch>` commit (52 such commits in total), and 17 of the 36 PRs whose
# workflow runs were still readable had at least one FAILED run — the three
# workflows that failed most (Tests 18, Consistency 16, Rule Backstops 13) are
# exactly the base-relative ones: ratchets, budgets and generated counts that
# were green against the base the branch forked from and red against the base it
# merges into. A branch pushed behind its base buys a CONFLICTING PR, a red run,
# or both, and the contributor pays for it after the work looks finished.
#
# It runs FIRST because everything after it is invalidated by the merge that has
# to happen anyway: the CI mirror would judge the stale base, the merge then
# changes the tree, and the mirror's minutes are spent twice. And
# it EXITS instead of accumulating into `fail`, for the same reason — there is
# no useful second finding to collect from a tree that is about to move.
#
# It never merges. `check_branch_freshness` asks the REMOTE (one `ls-remote`,
# measured 4.5s) and returns 1 on a VERIFIED behind state, or when the remote
# answered without the base at all (a misspelled or deleted base); offline, in
# CI, on a detached HEAD, or standing on the base itself it returns 0 and says
# so. So an unreachable network cannot block a push, and a stale local tracking
# ref cannot fake a green. The refusal below names which of the two it was, read
# from the gate's own lines, so a typo is never reported as staleness.
echo "🔍 Base freshness — is this branch behind the base it will merge into?"
if [ "${AGENT_CONFIG_SKIP_PREPUSH_FRESHNESS:-}" = "1" ]; then
    echo "⏭️  skipped via AGENT_CONFIG_SKIP_PREPUSH_FRESHNESS=1"
elif [ ! -x ./scripts-run ]; then
    echo "⚠️  ./scripts-run not found — skipping the freshness check for this push."
else
    fresh_rc=0
    fresh_out=$(./scripts-run src/scripts/check_branch_freshness --quiet 2>&1) || fresh_rc=$?
    [ -z "$fresh_out" ] || printf '%s\n' "$fresh_out"
fi
if [ "${fresh_rc:-0}" -ne 0 ]; then
    # The gate prints the base in the spelling `task push-ready` accepts.
    base=$(printf '%s\n' "$fresh_out" | sed -n 's/^ *task push-ready BASE=\([^ ]*\).*/\1/p' | head -n 1)
    absent=$(printf '%s\n' "$fresh_out" | sed -n 's/.*base `\([^`]*\)` does not exist on \([^ ]*\) .*/\2\/\1/p' | head -n 1)
    echo ""
    if [ -n "$base" ]; then
        echo "   Push blocked — the branch is behind its base, and the gates you just"
        echo "   passed were answered against a base that no longer exists."
        echo ""
        echo "     task push-ready BASE=$base         # fetch → integrate the base SET"
        echo "                                         # → regenerate → verify → re-check"
        echo "     task push-ready DRY=1 BASE=$base   # the same steps, read-only"
    elif printf '%s\n' "$fresh_out" | grep -q 'branch is BEHIND'; then
        # A strategy that does not merge gets no push-ready line; its remedy
        # is printed by the gate itself.
        echo "   Push blocked — the branch is behind its base. The remedy for this"
        echo "   project's update strategy is printed above."
    elif [ -n "$absent" ]; then
        echo "   Push blocked — the base $absent does not exist on the remote: a"
        echo "   misspelled or deleted base, not a stale branch. Name a branch the"
        echo "   remote has (--base main and --base origin/main are the same branch)."
    else
        echo "   Push blocked — the freshness gate refused without a verdict line;"
        echo "   its output is above."
    fi
    echo ""
    echo "   This hook refuses; it never merges. Bypass a genuine WIP push with"
    echo "   AGENT_CONFIG_SKIP_PREPUSH_FRESHNESS=1."
    exit 1
fi

# BRANCH WORK COMMITTED — after base freshness, before everything else.
#
# Ordering is deliberate in BOTH directions. It runs AFTER base freshness
# because the remedy there (`task push-ready`) merges, and a merge changes the
# working tree this gate reads — checking first would answer against a tree the
# operator is about to replace. It runs BEFORE the remaining gates because they
# all answer against the working tree, and a tree carrying unfinished work
# makes their verdicts describe something that is not being pushed.
#
# Measured twice, and both placements were wrong for a different reason.
# Placing it FIRST reded tests/scripts/prepush_base_freshness.test.ts, which
# executes the whole hook and asserts the freshness block is reached. Placing
# it between the next block's comment header and that block's `echo` reded
# check_installed_hooks_fresh's advisory pin, whose extraction runs from that
# header to the following task-availability check and so swallowed this block's
# `exit 1`. A block goes BEFORE a neighbour's comment header, never between the
# header and its code.
#
# And this paragraph may NOT name that header literally: the pin locates it with
# a plain indexOf over the rendered hook, so a comment quoting the string
# becomes the first match and truncates the block to nothing. An anchor that is
# also content is not an anchor — spelled out here because the obvious edit to
# this comment is to put the string back in for clarity.
#
# The defect it exists for, measured 2026-09-07: a reconciled baseline was
# written into gate-violation-baselines.json AFTER `git add`, so
# `git commit --no-edit` captured the staged side, the edit stayed in the tree,
# and the push shipped a branch whose commits contradicted it. CI cannot see
# this class at all — it checks out the commit, not the tree the edit is in.
#
# It blocks only what it can attribute to THIS branch (staged paths, and dirty
# paths this branch's own commits touch). A gate script's report output and a
# parallel session's edit are named and waved through, which is what keeps this
# from becoming the blanket clean-tree rule that would train the operator to
# set the skip variable.
echo "🔍 Branch work committed — is any of this branch's own work still uncommitted?"
if [ "${AGENT_CONFIG_SKIP_PREPUSH_WORKTREE:-}" = "1" ]; then
    echo "⏭️  skipped via AGENT_CONFIG_SKIP_PREPUSH_WORKTREE=1"
elif [ ! -x ./scripts-run ]; then
    echo "⚠️  ./scripts-run not found — skipping the worktree check for this push."
elif ! ./scripts-run src/scripts/check_branch_work_committed --quiet; then
    echo ""
    echo "   Push blocked — this branch's own work is not all committed, so the"
    echo "   pushed branch would carry commits its own tree contradicts."
    echo ""
    echo "   Commit them, or 'git restore' whatever was not meant to land."
    echo ""
    echo "   This hook refuses; it never commits for you. Bypass a genuine WIP"
    echo "   push with AGENT_CONFIG_SKIP_PREPUSH_WORKTREE=1."
    exit 1
fi

# INSTALLED-HOOK FRESHNESS — ADVISORY, and deliberately AFTER base freshness.
#
# What it answers: are the hooks in .git/hooks still what THIS checkout's
# install-hooks.sh would write? Measured 2026-09-05: the installed pre-push here
# was 146 lines against a 189-line source body, missing the entire base-freshness
# gate above, merged five days earlier. It read as live in the source, in CI and
# in the skill documenting it, and did not run here.
#
# WHY IT DOES NOT REFUSE. The predicate is "installed == what this checkout
# renders", and .git/hooks is SHARED by every linked worktree through the common
# dir. With two worktrees whose installer bodies differ, at most one can satisfy
# it at a time and each re-install flips which — so a refusal would fire on
# ordinary parallel work, and the documented skip variable would become routine,
# which retires the gate rather than enforcing it. An AI council (claude-sonnet-4-5
# + codex-default, 2026-09-05, 2 of 2 seats) chose advisory unanimously after an
# independent review raised exactly that. Blocking returns only with a
# single-referent predicate — per-worktree hook isolation via core.hooksPath, or a
# branch-independent dispatcher installed once in the common dir.
#
# WHY AFTER BASE FRESHNESS. Being behind a base that moved the installer is the
# most common cause of a mismatch, and the repair for THAT is to merge, not to
# re-install: re-installing from a behind-base checkout writes the OLDER hook set
# over the shared directory. Base freshness exits first, so that contributor is
# told the correct thing and never reaches this notice.
echo "🔍 Installed-hook freshness — do .git/hooks still match this checkout?"
if [ "${AGENT_CONFIG_SKIP_PREPUSH_HOOKFRESH:-}" = "1" ]; then
    echo "⏭️  skipped via AGENT_CONFIG_SKIP_PREPUSH_HOOKFRESH=1"
elif [ ! -x ./scripts-run ] || [ ! -d node_modules ] \
    || [ ! -f src/scripts/check_installed_hooks_fresh.ts ]; then
    # Three guards, and each has been a real miss. `-d node_modules`: without
    # dependencies ./scripts-run cannot start tsx and the non-zero exit would
    # read as staleness. `-f`: .git/hooks is shared, so this file also runs in a
    # worktree standing on a branch that predates the gate, and calling a script
    # that is not on that checkout would report the wrong thing.
    echo "⏭️  check_installed_hooks_fresh not runnable on this checkout — skipping."
else
    ./scripts-run src/scripts/check_installed_hooks_fresh --quiet
    hookfresh_rc=$?
    # The gate's three exit codes mean three different things, and collapsing
    # them reports a false cause: 0 = match or nothing installed, 1 = mismatch,
    # 2 = it could not render (installer failed, unwritable TMPDIR, usage error).
    if [ "$hookfresh_rc" = "2" ]; then
        echo "⚠️  could not compare the installed hooks (see above) — not a staleness verdict."
    fi
    # Advisory in both cases: nothing here sets fail=1 or exits.
fi

echo "🔍 Checking for leftover conflict markers / unmerged paths..."
if ! ./scripts-run src/scripts/check_no_conflict_markers --quiet; then
    echo "❌  Conflict markers or unmerged paths present. Resolve them (e.g. 'git checkout HEAD -- <file>' or finish the merge), then re-push."
    echo "   Push blocked."
    exit 1
fi

# CI MIRROR — a green replay of the CI gate jobs must be on record for every
# pushed commit.
#
# The mirror (src/scripts/ci_mirror.ts) replaced three hand-kept subsets of CI
# (`task consistency`, the 22-gate `task preflight`, a changed-files
# typecheck), which left 295 CI gates able to fail only after a push. It reads
# the jobs named in src/config/ci-mirror.json straight from the workflow
# files, replays them in throwaway worktrees, reports every failure at once,
# and on a green, complete run records a stamp for that commit under the
# shared git directory.
#
# THE REPLAY DOES NOT RUN IN THIS HOOK, and that is measured, not a choice of
# taste: `git push` opens the connection to the remote BEFORE it runs pre-push,
# and GitHub closes an idle push connection after a few minutes. A 5-minute
# replay here ended green and the push still failed ("Connection to github.com
# closed by remote host", exit 141) — twice. So this block only checks, in
# milliseconds, that the stamp exists; the replay runs first, on its own:
#
#     ./scripts-run src/scripts/ci_mirror      # ≈5 min, then `git push`
#
# A refused ratification record is an owner decision there: the mirror stays
# green, but CI will show that step red. Such a push is refused until the owner
# has answered in the session; then AGENT_CONFIG_PUSH_OWNER_DECIDED=1 lets it
# through, printed on every use (owner, 2026-11-21: no known-red push).
# Emergency bypass, printed on every use: AGENT_CONFIG_SKIP_PREPUSH_MIRROR=1.
for legacy in AGENT_CONFIG_SKIP_PREPUSH_PREFLIGHT AGENT_CONFIG_SKIP_PREPUSH_STATIC; do
    if [ "${!legacy:-}" = "1" ]; then
        echo "⚠️  $legacy no longer skips anything: the CI mirror replaced preflight and"
        echo "    the static pass. A refused ratification no longer needs a bypass."
    fi
done
echo "🔍 CI mirror — is a green replay on record for the pushed commit(s)?"
if [ "${AGENT_CONFIG_SKIP_PREPUSH_MIRROR:-}" = "1" ]; then
    echo "⚠️  CI mirror SKIPPED via AGENT_CONFIG_SKIP_PREPUSH_MIRROR=1 — this push is unverified,"
    echo "    and CI is its first gate."
else
    stamp_dir="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)/ci-mirror"
    missing=""
    for sha in $pushed_shas; do
        commit=$(git rev-parse --verify --quiet "${sha}^{commit}" 2>/dev/null || echo "$sha")
        [ -f "$stamp_dir/$commit.json" ] || missing="$missing ${commit:0:10}"
    done
    if [ -n "$missing" ]; then
        echo "❌  No green CI-mirror replay on record for:$missing"
        echo "    Run it first (about 5 minutes), then push again:"
        echo "        ./scripts-run src/scripts/ci_mirror"
        echo "    It cannot run inside this hook: git holds the connection to GitHub open"
        echo "    while the hook runs, and GitHub closes it after a few idle minutes."
        fail=1
    else
        echo "✅  green replay on record — CI's locally reproducible gates already passed for this commit."
        owner_red=""
        for sha in $pushed_shas; do
            commit=$(git rev-parse --verify --quiet "${sha}^{commit}" 2>/dev/null || echo "$sha")
            grep -Eq '"verdict"[[:space:]]*:[[:space:]]*"owner-decision"' "$stamp_dir/$commit.json" 2>/dev/null && owner_red="$owner_red ${commit:0:10}"
        done
        if [ -n "$owner_red" ] && [ "${AGENT_CONFIG_PUSH_OWNER_DECIDED:-}" = "1" ]; then
            echo "⚠️  Owner decision pending on:$owner_red — pushed via AGENT_CONFIG_PUSH_OWNER_DECIDED=1."
            echo "    CI shows the ratification step red until the owner merges past it."
        elif [ -n "$owner_red" ]; then
            echo "❌  CI will be red for:$owner_red — the mirror recorded an owner decision"
            echo "    (a ratification record whose verdict is not ratified). Pushing now only"
            echo "    turns the PR red. Hand the decision to the owner instead: ask the owner"
            echo "    one question in the session (merge past it / one more bounded council"
            echo "    round / park). After the owner's answer, push with"
            echo "        AGENT_CONFIG_PUSH_OWNER_DECIDED=1 git push"
            fail=1
        fi
    fi
fi

if [ $fail -ne 0 ]; then
    echo ""
    echo "   Push blocked — fix the failures above and re-push."
    exit 1
fi
EOF

chmod +x "$HOOKS_DIR/pre-push"
echo "✅  Pre-push hook installed." >&2

# Pre-commit: marketplace consistency -----------------------------------------
#
# Distribution manifests (.claude-plugin/marketplace.json) drift silently —
# adding a skill on disk without updating the manifest renders it invisible to
# Claude Code Plugin Marketplace consumers. CI catches it, but a structural
# pre-commit gate stops the bad commit from landing in the first place.
# Runtime is ~40 ms; always-on is cheaper than scoped detection.

cat > "$HOOKS_DIR/pre-commit" << 'EOF'
#!/usr/bin/env bash
# Pre-commit hook: verify .claude-plugin/marketplace.json lists every skill
# that exists on disk under the committed skill sources (dist/agent-src/skills/
# + .claude-plugin/skills/), AND verify
# agents/roadmaps-progress.md is in sync with the current state of
# agents/roadmaps/ (roadmap-progress-sync Iron Law).

# A dashboard this repository ignores never enters a commit. It is a local
# view, and CI refuses it ("Verify the roadmap dashboard is not committed"),
# so a staged copy only buys a red run. Staging an ignored file takes
# `git add -f`, which is exactly what the old "then stage it" advice below
# produced on every regeneration.
if git diff --cached --name-only --diff-filter=AM | grep -qx 'agents/roadmaps-progress.md' \
    && git check-ignore -q --no-index agents/roadmaps-progress.md; then
    echo ""
    echo "❌  Commit blocked — agents/roadmaps-progress.md is staged, but this repository"
    echo "   does not commit the dashboard (it is gitignored; CI refuses it)."
    echo "       git rm --cached agents/roadmaps-progress.md"
    exit 1
fi

./scripts-run src/scripts/lint_marketplace
status=$?

if [ $status -ne 0 ]; then
    echo ""
    echo "❌  Commit blocked — .claude-plugin/marketplace.json is out of sync."
    echo "   Add the missing skill to the manifest (or remove the stale entry),"
    echo "   then re-stage and commit. To bypass for an unrelated WIP commit:"
    echo "       git commit --no-verify"
    exit 1
fi

# Roadmap dashboard sync — only fires when staged changes touch a roadmap
# file or the dashboard itself, so unrelated commits stay fast.
if git diff --cached --name-only | grep -qE '^agents/roadmaps(-progress\.md|/)'; then
    ./scripts-run src/scripts/roadmap_progress_hook --check
    rstatus=$?
    if [ $rstatus -ne 0 ]; then
        # The check fails for THREE distinct reasons and prints the real one
        # above: a stale dashboard, an unresolved `[~]` deferred item (Iron
        # Law 3), or a completed-but-unarchived roadmap. Naming only the first
        # sent a maintainer chasing a regeneration that was already correct —
        # and a safety gate whose text points at the wrong cause trains people
        # to distrust the gate, which costs more than the wrong message.
        echo ""
        echo "❌  Commit blocked — the roadmap dashboard gate failed."
        echo "   The cause is printed above. The three it reports:"
        echo "     · dashboard stale      → './agent-config roadmap:progress'. Stage the"
        echo "                               dashboard only where it is tracked; this"
        echo "                               repository ignores it, so never stage it here"
        echo "     · Iron Law 3           → unresolved '[~]' deferred items. Surface"
        echo "                               them and ask the user; NOT the agent's"
        echo "                               to clear (roadmap-management § 4b)"
        echo "     · completed roadmap    → 'git mv' it into agents/roadmaps/archive/,"
        echo "                               then regenerate"
        echo "   To bypass for an unrelated WIP commit: git commit --no-verify"
        exit 1
    fi

    # Empty-roadmap backstop — refuse 0-byte / whitespace-only roadmap files.
    # An external "chore: add uncomitted roadmaps" auto-commit has twice staged
    # 0-byte placeholders; this gate stops the class from landing.
    if ! ./scripts-run src/scripts/lint_empty_roadmaps --quiet; then
        echo ""
        echo "❌  Commit blocked — empty (0-byte / whitespace-only) roadmap file staged."
        ./scripts-run src/scripts/lint_empty_roadmaps || true
        echo "   To bypass for an unrelated WIP commit: git commit --no-verify"
        exit 1
    fi
fi

# Phase-0 pack gates (road-to-6.0.0-D) — pack.yaml schema + dependency/DAG +
# single-namespace collision lints. Only fires when staged changes touch pack
# sources, the packs vocab, or the gate scripts themselves, so unrelated
# commits stay fast.
if git diff --cached --name-only | grep -qE '^(packages/|src/config/discovery/packs\.yml|src/scripts/(validate_pack_yaml|lint_pack_dependencies|lint_namespace_collisions|generate_pack_manifests)\.ts|src/scripts/schemas/pack\.schema\.json|src/scripts/pack_dependency_allowlist\.json)'; then
    if ! ./scripts-run src/scripts/validate_pack_yaml \
        || ! ./scripts-run src/scripts/lint_pack_dependencies \
        || ! ./scripts-run src/scripts/lint_namespace_collisions; then
        echo ""
        echo "❌  Commit blocked — Phase-0 pack gate failed (schema / dependency / namespace)."
        echo "   Run 'task generate-pack-manifests' if manifests drifted, fix the"
        echo "   reported reference, then re-stage and commit."
        echo "   To bypass for an unrelated WIP commit: git commit --no-verify"
        exit 1
    fi
fi

# Knowledge team-sharing gate (road-to-knowledge-system Phase 3) — refuses a
# gitignored agents/memory/intake/ file staged by accident, and refuses a
# agents/knowledge/ page marked visibility: private (belongs in the
# user-global store, never the team-shared repo). Only fires when staged
# changes touch agents/knowledge/ or agents/memory/intake/, so unrelated
# commits stay fast.
if git diff --cached --name-only | grep -qE '^(agents/knowledge/|agents/memory/intake/)'; then
    if ! ./scripts-run src/scripts/check_knowledge_sharing; then
        echo ""
        echo "❌  Commit blocked — knowledge team-sharing gate failed."
        echo "   Unstage the intake/private file, or drop the private page from"
        echo "   this commit (it belongs in the user-global knowledge store)."
        echo "   To bypass for an unrelated WIP commit: git commit --no-verify"
        exit 1
    fi
fi
EOF

chmod +x "$HOOKS_DIR/pre-commit"
echo "✅  Pre-commit hook installed." >&2

# Chat-history bridge hooks ----------------------------------------------------
#
# Augment IDE plugin (and any other agent surface without native chat
# lifecycle hooks) cannot fire SessionStart/Stop/PostToolUse. Git hooks
# are the platform-agnostic lifecycle surface that fires regardless of
# IDE — every commit, merge, checkout, and rewrite turns into a phase
# boundary in agents/runtime/.agent-chat-history when an agent session is active.
#
# The hooks are silent no-ops when no agent session is active (the
# chat_history.ts hook-append script returns "skipped_no_sidecar" with
# exit 0) and `|| true` belt-and-suspenders ensures git operations are
# never blocked.

write_chat_history_hook() {
    local name="$1"
    local phase_tag="$2"
    cat > "$HOOKS_DIR/$name" << EOF
#!/usr/bin/env bash
# $name: append a phase boundary to agents/runtime/.agent-chat-history when an agent
# session is active. Silent no-op otherwise. Never blocks git.

if [ -x ./agent-config ]; then
    ref="\$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
    payload="{\"phase\":\"$phase_tag\",\"source\":\"git-hook:\$ref\"}"
    ./agent-config chat-history:checkpoint --payload "\$payload" \
        >/dev/null 2>&1 || true
fi
# NOTE: no explicit exit 0 here — the auto-sync block (appended below
# for post-merge / post-checkout) needs to run after this. Every
# command above is guarded by "|| true", so the implicit exit is 0.
EOF
    chmod +x "$HOOKS_DIR/$name"
    echo "✅  $name hook installed." >&2
}

write_chat_history_hook "post-commit"   "git:post-commit"
write_chat_history_hook "post-merge"    "git:post-merge"
write_chat_history_hook "post-checkout" "git:post-checkout"
write_chat_history_hook "post-rewrite"  "git:post-rewrite"

# Auto-sync agent-tool projections after pull / branch-switch ---------------
#
# When `.agent-src.uncondensed/`, `dist/agent-src/`, `src/scripts/condense.ts`,
# `agents/.agent-tools.yml`, or `Taskfile.yml` change between the previous and
# new HEAD, the developer's working tree has stale `.claude/`,
# `.augment/`, etc. projections until they remember to run `task sync`.
# These hooks bridge that gap: fast idempotent re-projection.
#
# The same staleness bites the compiled CLI: the Claude/agent hooks run
# `./agent-config` → `dist/cli/` (gitignored tsc output). A pull that adds
# or moves a TS module leaves `dist/` stale and EVERY subsequent tool-use
# hook fails with ERR_MODULE_NOT_FOUND until someone rebuilds. So when the
# range touches TS sources, rebuild via `npm run build:cli` — tsc only,
# deliberately NOT the full `npm run build`: the install-bundle step
# rewrites the committed `dist/install/install.mjs` and has produced
# spurious tracked diffs from worktrees before.
#
# Bypass: `git pull --no-verify` does not exist, but devs can disable the
# hooks per-command via `git -c core.hooksPath=/dev/null ...` or by
# editing the file. Runtime ~200 ms when nothing relevant changed
# (path-diff check exits early); ~2 s on full re-projection; ~2 s extra
# for the tsc rebuild when TS sources changed.

append_auto_sync_block() {
    local name="$1"
    local arg_offset="$2"   # post-merge: $1=is_squash; post-checkout: $3=is_branch
    cat >> "$HOOKS_DIR/$name" << EOF

# --- auto-sync agent-tool projections ---------------------------------------
# Skip when this is a file-checkout (post-checkout \$3 = 0) — only fire on
# branch switches and merges, where source files realistically changed.
if [ "$name" = "post-checkout" ] && [ "\${3:-1}" = "0" ]; then
    exit 0
fi

# Range: prev..new. For post-merge git provides ORIG_HEAD; for
# post-checkout the previous SHA is \$1.
if [ "$name" = "post-merge" ]; then
    prev="\$(git rev-parse ORIG_HEAD 2>/dev/null || echo)"
    new="\$(git rev-parse HEAD 2>/dev/null || echo)"
elif [ "$name" = "post-checkout" ]; then
    prev="\${1:-}"
    new="\${2:-}"
fi

if [ -n "\$prev" ] && [ -n "\$new" ] && [ "\$prev" != "\$new" ]; then
    changed="\$(git diff --name-only "\$prev" "\$new" 2>/dev/null)"
    if printf '%s\n' "\$changed" | \\
        grep -qE '^(dist/agent-src/|\\.agent-src\\.uncondensed/|src/scripts/condense\\.ts|\\.agent-tools\\.yml|Taskfile\\.yml)'; then
        if command -v task >/dev/null 2>&1; then
            task sync >/dev/null 2>&1 || true
            task generate-tools >/dev/null 2>&1 || true
        fi
    fi
    # TS sources changed → the gitignored tsc output (dist/cli, dist/scripts,
    # …) is stale and the ./agent-config hook chain breaks with
    # ERR_MODULE_NOT_FOUND. Rebuild tsc output only (build:cli), never the
    # full build (install-bundle rewrites committed dist/install/install.mjs).
    # Skip silently without node_modules (fresh clone / bare worktree).
    if printf '%s\n' "\$changed" | \\
        grep -qE '^(src/(cli|server|shared|install|scripts)/|tsconfig\\.json|package\\.json)'; then
        if command -v npm >/dev/null 2>&1 && [ -d node_modules ]; then
            npm run build:cli >/dev/null 2>&1 || true
        fi
        # Installed-hook staleness — REPORT it here, never repair it here.
        #
        # This is the event that CAUSES the staleness, so it is where the news
        # belongs. It is NOT where the repair belongs: linked worktrees SHARE
        # .git/hooks through the common dir, so re-running the installer from a
        # checkout would let one worktree silently redefine the gates every
        # other worktree runs, and an older branch would reinstall older hooks
        # over newer ones. An AI council (claude-sonnet-4-5 + codex-default,
        # 2026-09-05, 2 of 2 seats) refused that mutation unanimously.
        #
        # Output goes to stderr and is NOT swallowed: the rest of this block is
        # "|| true" so a pull is never blocked, and a repair notice nobody can
        # see is the same silence this check exists to remove.
        # The -f guard is not belt-and-braces: this hook is shared across
        # linked worktrees, so it also runs on checkouts that predate the gate.
        if [ -x ./scripts-run ] && [ -d node_modules ] \
            && [ -f src/scripts/check_installed_hooks_fresh.ts ]; then
            ./scripts-run src/scripts/check_installed_hooks_fresh --quiet >&2 || true
        fi
    fi
fi
EOF
}

append_auto_sync_block "post-merge"    "1"
append_auto_sync_block "post-checkout" "3"
echo "✅  Auto-sync block appended to post-merge / post-checkout hooks." >&2

# Code-graph freshness, from git, with no daemon ----------------------------
#
# road-to-a-graph-that-is-shipped 1.3. A code graph goes stale the moment a
# commit lands, and the only thing that knew were the reader — after it had
# already answered from a stale index. These hooks close that without a
# resident process: git tells us HEAD moved, and a detached child rebuilds.
#
# Four hooks, because HEAD moves through four doors (measured with a probe
# repo): a commit fires post-commit, a branch switch post-checkout, a
# fast-forward `git pull` ONLY post-merge, and a rebase post-checkout at its
# START and post-rewrite at its end. Without the last two, `git pull` left the
# graph stale and a rebase refreshed against an intermediate HEAD.
#
# Four properties, each load-bearing:
#
#   · BACKGROUND. The refresh is `&`-detached with stdout/stderr closed, so a
#     commit never waits on a parse. Git's own runtime is unchanged.
#   · SINGLE-FLIGHT. `refresh --single-flight` takes the engine's own mkdir
#     lock (code_graph/refresh_lock.ts), the one the session-start concern and
#     a manual `map` take too, so of two concurrent commits exactly one
#     rebuilds. This is Risk 3 in the roadmap's register — "git hooks pile up
#     rebuilds". The hook used to hold its own shell lock; a ratification round
#     of 2026-10-23 found two lock protocols racing on one directory, so there
#     is now one, and its stale-lock reclaim is mutex-guarded and re-checked.
#   · BUDGETED. `--budget-seconds` is the engine's own wall-clock ceiling; a
#     child that exceeds it is SIGKILLed and the OLD cache is left untouched
#     (cli.ts's refresh contract). Kill register K7 — never block on a stale
#     graph — holds by construction here, since nothing waits at all.
#   · NEVER BUILDS ONE UNBIDDEN. The block is a no-op unless a cache already
#     exists. Building a graph for someone who never asked for one is the pure
#     cost Risk 1 names; refreshing one they built is the service.
#
# No `--map`: the hooks refresh the gitignored graph cache under `.build/` and
# never redraw `agents/map/`. The committed map is a generated artifact drawn on
# purpose and checked in CI; a background redraw dirtied the tracked tree after
# every commit (road-to-a-map-that-holds-on-the-real-repo, step 4.1).

append_code_graph_refresh_block() {
    local name="$1"
    cat >> "$HOOKS_DIR/$name" << EOF

# --- code-graph background refresh ------------------------------------------
EOF
    if [ "$name" = "post-checkout" ]; then
        cat >> "$HOOKS_DIR/$name" << 'EOF'
# A file-checkout ($3 = 0) moves no commits, so there is nothing to be behind.
if [ "${3:-1}" = "0" ]; then
    exit 0
fi
EOF
    fi
    if [ "$name" = "post-rewrite" ]; then
        cat >> "$HOOKS_DIR/$name" << 'EOF'
# An amend already fired post-commit; only a finished rebase is news here.
if [ "${1:-}" != "rebase" ]; then
    exit 0
fi
EOF
    fi
    cat >> "$HOOKS_DIR/$name" << 'EOF'
if { [ -f agents/map/.build/code-graph-v1.json ] || [ -f agents/runtime/state/code-graph-v1.json ]; } && [ -x ./agent-config ]; then
    ./agent-config code-graph refresh --single-flight --budget-seconds 60 \
        </dev/null >/dev/null 2>&1 &
fi
exit 0
EOF
}

append_code_graph_refresh_block "post-commit"
append_code_graph_refresh_block "post-checkout"
append_code_graph_refresh_block "post-merge"
append_code_graph_refresh_block "post-rewrite"
echo "✅  Code-graph refresh block appended to post-commit / post-checkout / post-merge / post-rewrite hooks." >&2
