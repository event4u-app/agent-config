/**
 * Concern severity declaration (road-to-rule-coherence P0.2 / gate G5).
 *
 * Three PreToolUse concerns document themselves as advisory in PROSE —
 * `design_slop_hook.ts` says "FLAGS, NEVER A BLOCK" three times in its own
 * header — while the transport turned their WARN into a host-level deny. The
 * house correction for that class is: never infer from prose what code does not
 * enforce. So severity is declared in the manifest and the dispatcher enforces
 * the ceiling (`_is_advisory` + the downgrade in the concern loop).
 *
 * This test is the registration gate: a new concern cannot land without
 * declaring which side of the line it is on.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const MANIFEST = path.join(REPO_ROOT, 'src', 'scripts', 'hook_manifest.yaml');

/**
 * The ONLY concerns allowed to block. Each is a real policy guard whose whole
 * purpose is refusal. Adding to this list is a security-relevant decision, so
 * the list is pinned here rather than derived.
 */
const BLOCKING_ALLOWLIST = new Set([
    'block-no-verify',
    'block-kernel-rule-writes',
    // road-to-a-kernel-that-guards-its-plumbing 1.2. The three questions this
    // allowlist exists to have answered, on this concern's own terms:
    //
    //   · SCOPE. Two generated files, `dist/hooks/dispatch.js` and
    //     `hooks/hooks.json`, matched on their trailing path segments so a
    //     consumer tree is covered as well as this one. Not a directory, not a
    //     prefix: a bare `dispatch.js`, or one under `src/hooks/`, passes. The
    //     plumbing SOURCES beside them are deliberately NOT here — they are
    //     edited on purpose and carry the ADR-268 § 4 ratification record
    //     instead, which is what "one mechanism per file class" means.
    //   · fail_closed: TRUE, like its two neighbours above and unlike
    //     block-config-weakening. The guarantee is about a DETECTED write; a
    //     malformed envelope with no target at all ALLOWS, because a guard
    //     that blocks what it cannot read turns a shape defect into a wedged
    //     session. The legitimate writers — `npm run build:hooks`, `task sync`
    //     — reach these files through a build tool and carry none of the
    //     recognised shell write shapes, so they pass by construction.
    //   · WHY REFUSAL RATHER THAN A NUDGE. There is no legitimate hand edit to
    //     refuse the wrong half of. A hand-edited bundle survives until the
    //     next build, reaches every dispatch in the meantime, and is invisible
    //     in a source review — the one class where a warning buys nothing
    //     because nobody was going to do it on purpose anyway.
    //
    // No kill switch, deliberately: the fix is to rebuild the file.
    'block-plumbing-writes',
    'block-config-weakening',
    // road-to-source-silence Phase 4.2. It refuses ONE thing: the creation of a
    // NEW first-level directory under agents/tmp(.old)/ whose name is not an
    // opaque round identifier or a named working set. The three questions this
    // allowlist exists to have answered, on this concern's own terms:
    //
    //   · SCOPE. Not a settings flag and not a whole path prefix. A scratch file
    //     directly under agents/tmp/ passes, an already-existing directory
    //     passes (refusing every later write would wedge a round mid-flight
    //     WITHOUT removing the name — the fix there is a rename, which the
    //     creating call's deny message already asked for), and both acceptance
    //     predicates are read from _lib/source_shape.ts so the guard and
    //     check_no_external_sources cannot drift on what "opaque" means.
    //   · fail_closed: FALSE, unlike its three neighbours here. A detected
    //     violation refuses; a malformed envelope, an unreadable path or any
    //     crash ALLOWS. A scratch-directory guard must never be the reason an
    //     unrelated edit fails, and the guarantee is only ever about the case
    //     the guard actually decided.
    //   · WHY REFUSAL RATHER THAN A NUDGE. The directory name is the root of a
    //     measured leak chain — Phase 0 counted 190 block-tier occurrences of
    //     quoted non-opaque agents/tmp(.old)/<name>/ paths in the TRACKED tree,
    //     plus one tracked findings file named after a round. Every other gate
    //     in that programme catches the quote, after the name is already
    //     citable. This is the only point at which removing it is free.
    //
    // Kill switch: AGENT_CONFIG_ALLOW_SPEAKING_INBOX=1.
    'block-speaking-inbox-dir',
    // road-to-one-detector-and-the-senders-we-own 1.1. It refuses a READ of a
    // credential-class file and a command that prints the environment. The
    // three questions, on this concern's own terms:
    //
    //   · SCOPE. A closed class list in _lib/credential_files.ts, decided from
    //     the path alone: env files (`.env.example` and the other template
    //     names pass), private keys, cloud/CLI and package-registry credential
    //     files. A write-only tool and a name-only tool (Glob, LS) pass, and a
    //     credential path handed to a command that does not print it (`ls`,
    //     `cp`, `rm`, staging it in version control) passes.
    //   · fail_closed: FALSE. A detected read refuses; a malformed envelope or a
    //     crash allows, so the guard is never why an unrelated call fails.
    //   · WHY REFUSAL RATHER THAN A NUDGE. What a session reads is sent to the
    //     model provider; a warning arrives after the value already left. A
    //     value never read cannot leak through any later bug. It is best-effort
    //     over the shapes it recognises, not a boundary.
    //
    // Kill switch: AGENT_CONFIG_ALLOW_CREDENTIAL_READS=1.
    'block-credential-reads',
    // Owner directive 2026-11-30 — local-only agent artefacts never reach a
    // commit. The three questions, on this concern's own terms:
    //
    //   · SCOPE. Only `git add` and `git commit` invocations, and only paths
    //     with an `agents` directory segment that the repository's OWN
    //     .gitignore marks ignored (`git check-ignore --no-index`). Deletions
    //     pass, so untracking a leaked artefact is never refused; a repository
    //     that does not declare a path local-only is never refused either.
    //   · fail_closed: FALSE. A detected artefact refuses; a malformed
    //     envelope, a command it cannot attribute to a repository or a git
    //     failure allows — the allowlist in .gitignore stays behind it.
    //   · WHY REFUSAL RATHER THAN A NUDGE. A commit that lands is pushed and
    //     shared; un-committing does not un-share, and the history keeps it.
    //
    // No kill switch: a deliberate share is a `!` re-include in .gitignore.
    'block-agent-artifact-commits',
    // road-to-agent-behavior-conformance. It refuses only what a rule already
    // declares never-autonomous — the deliberate decision this allowlist
    // exists to record:
    //
    // `block-unauthorized-git` sat here beside it until 2026-09-04, when the
    // OWNER REMOVED IT (ADR-254). It had been measured refusing authorizations
    // the owner had in fact given: a guardrail sentence inside an
    // authorization ("never merge empty PRs") read as a withdrawal and erased
    // the whole ledger, and an answer given as an option number matched no
    // authorizing pattern at all. Git authorization is model-carried now. Do
    // not re-add the entry without reopening that record.
    //
    //   evidence-independence — blocks an evaluation prompt that pre-loads its
    //   verdict, and a second self-review dispatch in one turn. The audit found
    //   a fabricated NO-FINDINGS committed as binding gate evidence over a
    //   delta an unsteered pass then found a live critical in.
    'evidence-independence',
    // road-to-asked-not-parked Phase 5.1. It refuses ONE thing: a call to a
    // host's native question picker whose payload carries more than one
    // question, which `ask-when-uncertain`'s Iron Law and `user-interaction`'s
    // one-decision-point clause already forbid in prose. Three answers on this
    // concern's own terms:
    //
    //   · SCOPE. Filtered by the manifest's `tools:` key to structured-ask
    //     tool names only, so it never sees an ordinary call. It fires on
    //     nothing on every host measured today — no host has an OBSERVED
    //     picker, and the filter lists candidate names rather than claiming
    //     one.
    //   · fail_closed: FALSE, like block-speaking-inbox-dir and unlike the
    //     three above it. An unrecognised payload shape is ALLOWED by the
    //     CONCERN — it returns allow rather than refusing what it cannot parse,
    //     and the guarantee is only about the case the guard actually decided.
    //     Distinguish that from a CRASH: since severity resolves rc >= 3, a
    //     throw here refuses the call. The concern deciding "I cannot read
    //     this, allow" and the concern failing to decide at all are different
    //     events and now get different answers, which is the whole point.
    //   · WHY REFUSAL RATHER THAN A NUDGE. The alternative to a deny is
    //     truncating to the first question, and a truncation hides exactly the
    //     decisions the user was owed — invisibly, at the moment they were
    //     asked for.
    'one-question-per-ask',
    // road-to-conformance-round5 Phase 3. The FIRST concern that refuses a
    // turn-END rather than a tool call, so it is the first entry here whose
    // blast radius is every session rather than one command. Three things
    // make that decision recordable rather than reckless:
    //
    //   · it is default OFF (`hooks.turn_end_gate.enabled`), so it
    //     soaks before it binds — the shape the round-6 council asked for;
    //   · `fail_closed: false` — which the dispatcher no longer reads on the
    //     rc >= 3 branch, because severity decides it now. So a crash here
    //     refuses the FIRST Stop and releases on the retry, where
    //     `stop_hook_active` falls the resolution back to fail-open. The old
    //     note ("a crash lets the turn END") held unconditionally and no longer
    //     does; what it was protecting — a turn-end gate that fails closed
    //     wedges rather than degrades — is protected by the one-retry bound
    //     instead, in the dispatcher, the only layer a crash does not bypass;
    //   · re-entrancy is two independent layers (`stop_hook_active`, and a
    //     marker keyed on the last USER message, never the reply), stated
    //     and tested BEFORE registration — round 6 recorded that hole as the
    //     one a soak would otherwise discover the expensive way.
    //
    // It refuses only what a rule already declares: an unfulfilled promise
    // closing a turn (verify-before-complete § turn-completion) and a reply
    // in the wrong language (language-and-tone Iron Law).
    'turn-end-gate',
    // 2026-11-25, session 58d6a4d2. It refuses ONE thing: a Workflow call whose
    // script `meta` names an arena or a bracket as a word while the script
    // carries no run that meets the bracket engine's own invariants. The three questions, on
    // this concern's own terms:
    //
    //   · SCOPE. Filtered by the manifest's `tools: [Workflow]`, so it never
    //     sees any other call; within a Workflow call it reads only the `name`
    //     and `description` of `meta` for the trigger, and a named run whose
    //     `bracket.json` meets the engine's invariants (runId, taskHash of
    //     task.md) lets it through — a mention or a bare file does not.
    //     Measured against the 19 real scripts with their sessions' cwd: 7/7
    //     hand-written arenas refused, 8/8 carriers of engine runs allowed.
    //   · fail_closed: FALSE. An unreadable `scriptPath`, a saved workflow by
    //     name, a malformed envelope: the concern returns allow. Every read is
    //     inside a try, so the crash branch (rc >= 3 refuses) is not the path
    //     an ordinary unreadable input takes.
    //   · WHY REFUSAL RATHER THAN A NUDGE. A hand-rolled arena is a whole fan-out
    //     of paid agents that, once dispatched, has produced no bracket state:
    //     nothing Agent Switch can show as one, no appeals, no scored matches.
    //     A warning arrives after the spend. The deny message names the engine
    //     commands, so the retry is the right run rather than the same one.
    //
    // Kill switch: AGENT_CONFIG_ALLOW_HANDROLLED_ARENA=1.
    'arena-route',
]);

interface Concern {
    severity?: string;
    fail_closed?: boolean;
    script?: string;
}

function loadConcerns(): Record<string, Concern> {
    const doc = parseYaml(fs.readFileSync(MANIFEST, 'utf-8')) as { concerns?: Record<string, Concern> };
    return doc.concerns ?? {};
}

describe('hook concern severity declarations', () => {
    const concerns = loadConcerns();

    it('the manifest actually declares concerns (dead-scope guard)', () => {
        // A test that silently iterates an empty map exits green while checking
        // nothing — the repo's documented "gates that scan nothing" failure.
        expect(Object.keys(concerns).length).toBeGreaterThan(10);
    });

    it('every concern declares a severity', () => {
        const missing = Object.entries(concerns)
            .filter(([, c]) => !c.severity)
            .map(([name]) => name);
        expect(missing, `concerns missing \`severity:\` — declare advisory|blocking: ${missing.join(', ')}`).toEqual([]);
    });

    it('every severity is one of advisory|blocking', () => {
        const bad = Object.entries(concerns)
            .filter(([, c]) => c.severity !== 'advisory' && c.severity !== 'blocking')
            .map(([name, c]) => `${name}=${String(c.severity)}`);
        expect(bad).toEqual([]);
    });

    it('only allowlisted policy guards are blocking', () => {
        const blocking = Object.entries(concerns)
            .filter(([, c]) => c.severity === 'blocking')
            .map(([name]) => name)
            .sort();
        expect(blocking).toEqual([...BLOCKING_ALLOWLIST].sort());
    });

    it('the four self-declared-advisory PreToolUse concerns are advisory', () => {
        // design-slop, code-graph-context and rtk-wrap all say "never blocks" in
        // their own headers; block-config-weakening's baselines path does too,
        // but it keeps `blocking` severity because its non-baseline path is a
        // real refusal — its advisory branch is handled by the WARN mapping.
        for (const name of ['design-slop', 'code-graph-context', 'rtk-wrap']) {
            expect(concerns[name]?.severity, `${name} must be advisory`).toBe('advisory');
        }
    });

    it('injection-scan is advisory — it warns, it does not refuse', () => {
        expect(concerns['injection-scan']?.severity).toBe('advisory');
    });

    it('every fail_closed concern is blocking (a crash that must stop work)', () => {
        const inconsistent = Object.entries(concerns)
            .filter(([, c]) => c.fail_closed === true && c.severity !== 'blocking')
            .map(([name]) => name);
        expect(
            inconsistent,
            `fail_closed:true implies the concern may refuse, so severity must be blocking: ${inconsistent.join(', ')}`,
        ).toEqual([]);
    });
});
