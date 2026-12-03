// The opt-in thinned install — Phase 1 of
// `road-to-an-installed-layer-that-is-thinned`, plus its step 2.2 fixture.
//
// Every case states a layer state BEFORE any code is consulted, and the fixture
// is a synthetic package root rather than this repository's own tree: the
// properties under test are about what the installer does to an arbitrary rule
// set, and pinning them to the live corpus would make them restate whatever the
// corpus happens to contain today.
//
// The one case that is NOT about thinning is the load-bearing one.
// `template-is-not-consent` holds the boundary the whole phase sits on: the
// shipped template already says `lean_projection.mode: delivery`, so an
// installer that resolved the mode through the shared resolver alone would thin
// every consumer's `~/.claude/rules` with nobody having decided it. Whether that
// default flips is owner-reserved (blocker `default-flip-of-the-installed-layer`,
// decision D4), so the gate must refuse a value that reached it from the
// template and from nowhere else.

import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    RULE_BODIES_INDEX,
    resolveBodyPointer,
    describeThinInstalledLayer,
    installReceiptBudgetLines,
    thinInstalledRuleLayer,
} from '../../src/install/installThinLayer.js';
import { decideDeployWrite } from '../../src/install/preserve.js';
import { installerThinsHost } from '../../src/scripts/_lib/lean_projection_mode.js';
import {
    is_thin_entry,
    STUB_LAW_OPEN,
    THIN_BODY_POINTER_RE,
    THIN_ENTRY_MARKER,
} from '../../src/scripts/_lib/thin_rules.js';
import { lawText, ruleBody } from '../../src/scripts/_lib/rule_law_section.js';

let tmp: string;
let pkg: string;
let home: string;
let rulesDir: string;
let sourceRules: string;
let savedHome: string | undefined;
let savedUserProfile: string | undefined;
let savedEvent4uHome: string | undefined;

/** A source rule as `dist/agent-src/rules/` carries it: full frontmatter, full body. */
function sourceRule(id: string, body: string): string {
    return (
        '---\n' +
        `description: "What ${id} is for"\n` +
        'triggers:\n' +
        `  - keyword: "${id}-word"\n` +
        '---\n' +
        `\n# ${id}\n\n${body}\n`
    );
}

/** The same rule as the installer leaves it after the copy and the host rewrite. */
function installedRule(id: string, body: string): string {
    return (
        '---\n' +
        'package: event4u/agent-config\n' +
        `source_path: dist/agent-src/rules/${id}.md\n` +
        '---\n' +
        `\n# ${id}\n\n${body}\n`
    );
}

/**
 * Bodies are deliberately LONG — a real rule body runs to thousands of
 * characters, and a one-sentence fixture would make the saving assertion of the
 * upgrade case pass or fail on the stub's own overhead rather than on the
 * mechanism. `padBody` is what makes `charsAfter < charsBefore` a statement
 * about thinning instead of about fixture size.
 */
function padBody(lead: string): string {
    return `${lead}\n\n${'Paragraph of rule prose that the stub replaces. '.repeat(40)}`;
}

const LAW_BODY =
    '## The Iron Law\n\n```\nNEVER SHIP A SHORTENED COPY OF A LAW.\n```\n\n' +
    'Paragraph of rule prose that the stub replaces. '.repeat(40);

/**
 * A package root with four rules, one per branch of `build_thin`'s predicate.
 *
 * `kern` is kernel, `pathy` is path-only, `mute` has no trigger, `routed` and
 * `lawful` are thinnable — `lawful` through the stub-with-law arm.
 */
function makePackage(): void {
    fs.mkdirSync(path.join(pkg, 'dist', 'agent-src', 'rules'), { recursive: true });
    fs.mkdirSync(path.join(pkg, 'src', 'config'), { recursive: true });
    fs.writeFileSync(
        path.join(pkg, 'dist', 'router.json'),
        JSON.stringify({
            schema_version: 2,
            kernel: ['kern'],
            tier_1: [
                { id: 'routed', triggers: [{ keyword: 'routed-word' }], workspaces: [] },
                { id: 'lawful', triggers: [{ keyword: 'lawful-word' }], workspaces: [] },
                { id: 'pathy', triggers: [{ file_pattern: '*.php' }], workspaces: [] },
                { id: 'mute', triggers: [], workspaces: [] },
            ],
            tier_2: [],
            profiles: {},
        }),
        'utf-8',
    );
    fs.writeFileSync(
        path.join(pkg, 'src', 'config', 'rule-consequence-class.json'),
        JSON.stringify({
            criterion_ref: 'test fixture',
            members: { lawful: { reason: 'carries a law a stub must stand behind' } },
            no_stub: {},
            excluded: {},
        }),
        'utf-8',
    );
    // A package ships its clause audit; this one declares no rule contract-bearing,
    // so `lawful` takes the law-stub path. Without the audit the installer fails
    // safe and keeps every class member whole (startup_contract_missing_fallback).
    fs.writeFileSync(path.join(pkg, 'src', 'config', 'startup-contract-clauses.json'), JSON.stringify({ rules: {} }), 'utf-8');
    for (const [id, body] of [
        ['kern', padBody('Kernel body, never thinned.')],
        ['routed', padBody('A long routed body that the stub replaces.')],
        ['lawful', LAW_BODY],
        ['pathy', padBody('A path-only body, kept full.')],
        ['mute', padBody('A trigger-less body, kept full.')],
    ] as const) {
        fs.writeFileSync(path.join(sourceRules, `${id}.md`), sourceRule(id, body), 'utf-8');
    }
}

/** The installed layer a 16.2.0-shaped install left behind: every body, verbatim. */
function makeInstalledLayer(): void {
    fs.mkdirSync(rulesDir, { recursive: true });
    for (const [id, body] of [
        ['kern', padBody('Kernel body, never thinned.')],
        ['routed', padBody('A long routed body that the stub replaces.')],
        ['lawful', LAW_BODY],
        ['pathy', padBody('A path-only body, kept full.')],
        ['mute', padBody('A trigger-less body, kept full.')],
    ] as const) {
        fs.writeFileSync(path.join(rulesDir, `${id}.md`), installedRule(id, body), 'utf-8');
    }
}

/** Write a settings cascade under a fake HOME, and point the resolver at it. */
function writeUserGlobalSettings(yaml: string | null): void {
    const dir = path.join(home, '.event4u', 'agent-config', 'settings');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, '.agent-settings.yml');
    if (yaml === null) {
        if (fs.existsSync(file)) fs.rmSync(file);
        return;
    }
    fs.writeFileSync(file, yaml, 'utf-8');
}

/** The shipped template, verbatim in the shape that matters: it already says `delivery`. */
function writeShippedTemplate(): void {
    fs.writeFileSync(
        path.join(pkg, 'src', 'config', 'agent-settings.template.yml'),
        'lean_projection:\n  mode: delivery\n  hosts:\n    - claude-code\n',
        'utf-8',
    );
}

const read = (id: string): string => fs.readFileSync(path.join(rulesDir, `${id}.md`), 'utf-8');

beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'install-thin-'));
    pkg = path.join(tmp, 'pkg');
    home = path.join(tmp, 'home');
    rulesDir = path.join(home, '.claude', 'rules');
    sourceRules = path.join(pkg, 'dist', 'agent-src', 'rules');
    makePackage();
    writeShippedTemplate();
    makeInstalledLayer();
    savedHome = process.env['HOME'];
    savedUserProfile = process.env['USERPROFILE'];
    savedEvent4uHome = process.env['EVENT4U_CONFIG_HOME'];
    process.env['HOME'] = home;
    process.env['USERPROFILE'] = home;
    // Pinned explicitly rather than left to `os.homedir()`. The user-global
    // layer resolves through `user_global_paths.event4u_root`, which honours
    // this override FIRST — so a machine that happens to carry one would
    // otherwise read the developer's real settings into these cases.
    process.env['EVENT4U_CONFIG_HOME'] = path.join(home, '.event4u', 'agent-config');
});

afterEach(() => {
    if (savedHome === undefined) delete process.env['HOME'];
    else process.env['HOME'] = savedHome;
    if (savedUserProfile === undefined) delete process.env['USERPROFILE'];
    else process.env['USERPROFILE'] = savedUserProfile;
    if (savedEvent4uHome === undefined) delete process.env['EVENT4U_CONFIG_HOME'];
    else process.env['EVENT4U_CONFIG_HOME'] = savedEvent4uHome;
    fs.rmSync(tmp, { recursive: true, force: true });
});

describe('the installer applies the projector predicate when asked', () => {
    it('thins the routed rules and leaves the rest of the layer alone', () => {
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });

        expect(res.thinned).toBe(2);
        expect(res.kept).toBe(3);
        expect(res.failed).toEqual([]);

        expect(is_thin_entry(read('routed'))).toBe(true);
        expect(is_thin_entry(read('lawful'))).toBe(true);
        for (const id of ['kern', 'pathy', 'mute']) {
            expect(is_thin_entry(read(id)), id).toBe(false);
            expect(read(id), id).toContain('Paragraph of rule prose');
        }
    });

    it('keeps a keepWhole rule full and counts it as kept, not as a consumer edit', () => {
        const before = read('lawful');
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg, keepWhole: new Set(['lawful']) });

        expect(read('lawful')).toBe(before);
        expect(is_thin_entry(read('routed'))).toBe(true);
        expect(res.thinned).toBe(1);
        expect(res.kept).toBe(4);
        expect(res.preserved).toEqual([]);
    });

    it('writes a bare pointer and ONE index that declares the absolute bodies directory', () => {
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        // The pattern comes from the WRITER (step 2.3), so a detector cannot re-spell it.
        const link = THIN_BODY_POINTER_RE.exec(read('routed'));
        expect(link).not.toBeNull();
        const pointer = (link as RegExpExecArray)[1] as string;
        expect(pointer).toBe('routed.md');
        expect(read('routed')).not.toContain('../../dist/agent-src/rules/');

        // The index names the directory once; joined with the bare pointer it resolves.
        const index = fs.readFileSync(path.join(rulesDir, RULE_BODIES_INDEX), 'utf-8');
        expect(res.index).toBe(path.join(rulesDir, RULE_BODIES_INDEX));
        expect(index).toContain('package: event4u/agent-config');
        expect(index).toContain(`${sourceRules}/`);
        const target = resolveBodyPointer(pointer, res.bodyLinkPrefix);
        expect(path.isAbsolute(target)).toBe(true);
        expect(target).toBe(path.join(sourceRules, 'routed.md'));
        expect(fs.existsSync(target)).toBe(true);
    });

    it('rewrites the index when the bodies directory changes, and removes it when no stub stands', () => {
        const full = new Map(['routed', 'lawful'].map((id) => [id, read(id)]));
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg, bodyLinkRoot: path.join(tmp, 'runtime-a') });
        expect(fs.readFileSync(path.join(rulesDir, RULE_BODIES_INDEX), 'utf-8')).toContain(path.join(tmp, 'runtime-a'));
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg, bodyLinkRoot: path.join(tmp, 'runtime-b') });
        const index = fs.readFileSync(path.join(rulesDir, RULE_BODIES_INDEX), 'utf-8');
        expect(index).toContain(path.join(tmp, 'runtime-b'));
        expect(index).not.toContain(path.join(tmp, 'runtime-a'));

        // The next install's copy restores the full bodies; keeping both whole leaves no stub.
        for (const [id, text] of full) fs.writeFileSync(path.join(rulesDir, `${id}.md`), text, 'utf-8');
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg, keepWhole: new Set(['routed', 'lawful']) });
        expect(res.thinned).toBe(0);
        expect(res.index).toBeNull();
        expect(fs.existsSync(path.join(rulesDir, RULE_BODIES_INDEX))).toBe(false);
    });

    it('keeps the ownership keys — they are the reaper only evidence', () => {
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        for (const id of ['routed', 'lawful']) {
            expect(read(id), id).toContain('package: event4u/agent-config');
            expect(read(id), id).toContain(`source_path: dist/agent-src/rules/${id}.md`);
        }
    });

    it('keeps the description, read from the source and not from the rewritten file — and no `Fires on:` hint', () => {
        // The installer thins only on a reached carrier, where rule-inject matches
        // the router's triggers itself; the hint would repeat them at every session start.
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        const stub = read('routed');
        expect(stub).toContain(THIN_ENTRY_MARKER);
        expect(stub).toContain('What routed is for');
        expect(stub).not.toContain('Fires on:');
    });

    it('is idempotent — a second pass over a thinned layer changes no byte', () => {
        const first = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        const after_one = read('routed');
        expect(first.rewritten).toBe(2);

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        expect(read('routed')).toBe(after_one);
        expect(res.thinned).toBe(2);
        // and the receipt does not claim work it did not do
        expect(res.rewritten).toBe(0);
        expect(describeThinInstalledLayer(res)[0]).toContain('already thinned');
        expect(describeThinInstalledLayer(res)[0]).not.toContain('thinned 2 rule(s) to stubs');
    });

    it('reports a rule the layer does not carry rather than creating it', () => {
        fs.rmSync(path.join(rulesDir, 'routed.md'));
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        expect(res.absent).toEqual(['routed.md']);
        expect(fs.existsSync(path.join(rulesDir, 'routed.md'))).toBe(false);
    });

    it('leaves a rule this run did not deploy byte-identical — the reaper must see the recorded bytes', () => {
        // A rule still in the package's stub map but out of this install's scope
        // (retired, or excluded by the consumer) was thinned BEFORE the reaper
        // ran; its bytes then differed from the ledger digest and the reaper
        // kept it as a user edit, forever.
        const before = read('lawful');
        const res = thinInstalledRuleLayer({
            rulesDir,
            packageRoot: pkg,
            deployed: new Set([path.resolve(path.join(rulesDir, 'routed.md'))]),
        });
        expect(read('lawful')).toBe(before);
        expect(is_thin_entry(read('routed'))).toBe(true);
        expect(res.thinned).toBe(1);
        expect(res.absent).toContain('lawful.md');
    });
});

// ADR-293 removed `lean_projection.*`; road-to-a-session-start-under-the-host-limit
// 3.2 then made the installer thin its default host with no opt-in (owner D1:
// no opt-in path). So every case here asserts the same thing from a different
// direction: claude-code is thinned and no other host is, and no settings value
// — template, user-global, project, a pinned file, the cwd — moves that answer.
// The consumer brake is `install --full`, read by `prepareClaudeCarrier`, not here.
describe('the installer thins its default host, and no settings value moves that', () => {
    it('thins claude-code when the only layer carrying a mode is the shipped template', () => {
        writeUserGlobalSettings(null);
        expect(installerThinsHost('claude-code', { packageRoot: pkg })).toBe(true);
    });

    it('a leftover user-global delivery opt-in changes nothing', () => {
        writeUserGlobalSettings('lean_projection:\n  mode: delivery\n');
        expect(installerThinsHost('claude-code', { packageRoot: pkg })).toBe(true);
    });

    it('a leftover eager-all does not opt a consumer out — the pin does', () => {
        writeUserGlobalSettings('lean_projection:\n  mode: eager-all\n');
        expect(installerThinsHost('claude-code', { packageRoot: pkg })).toBe(true);
    });

    it('a leftover hosts list enrols no other host', () => {
        writeUserGlobalSettings('lean_projection:\n  mode: delivery\n  hosts:\n    - cursor\n');
        expect(installerThinsHost('claude-code', { packageRoot: pkg })).toBe(true);
        // `cursor` was the host this leftover opted IN before ADR-293 — the
        // sensitive direction stays closed.
        expect(installerThinsHost('cursor', { packageRoot: pkg })).toBe(false);
        expect(installerThinsHost('cline', { packageRoot: pkg })).toBe(false);
    });

    it('ignores a project layer and the cwd in both directions', () => {
        const project = path.join(tmp, 'cwd-checkout');
        fs.mkdirSync(project, { recursive: true });
        fs.writeFileSync(
            path.join(project, '.agent-settings.yml'),
            'lean_projection:\n  mode: eager-all\n',
            'utf-8',
        );
        const saved = process.cwd();
        try {
            process.chdir(project);
            writeUserGlobalSettings(null);
            expect(installerThinsHost('claude-code', { packageRoot: pkg })).toBe(true);
            writeUserGlobalSettings('lean_projection:\n  mode: delivery\n');
            expect(installerThinsHost('cursor', { packageRoot: pkg })).toBe(false);
        } finally {
            process.chdir(saved);
        }
    });

    it('accepts an explicit settingsPath and is unmoved by it — no caller has to change', () => {
        const pinned = path.join(tmp, 'pinned.yml');
        fs.writeFileSync(pinned, 'lean_projection:\n  mode: eager-all\n', 'utf-8');
        writeUserGlobalSettings(null);
        expect(installerThinsHost('claude-code', { packageRoot: pkg, settingsPath: pinned })).toBe(true);
    });
});

describe('a file this pass must not corrupt', () => {
    it('leaves a rule whose frontmatter block never closes exactly as found', () => {
        // `split_frontmatter` answers `['', text]` for an unterminated block, so
        // a naive `frontmatter + stub` would write the stub with NO frontmatter
        // — deleting the `package:` line the orphan reaper calls its only
        // ownership evidence. The failure is silent and permanent, which is why
        // it is asserted on the bytes rather than on a count.
        const target = path.join(rulesDir, 'routed.md');
        const broken = '---\npackage: event4u/agent-config\nsource_path: x.md\n';
        fs.writeFileSync(target, broken, 'utf-8');

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });

        expect(fs.readFileSync(target, 'utf-8')).toBe(broken);
        expect(res.failed.map((f) => f.rule)).toContain('routed.md');
        expect(res.thinned).toBe(1);
    });

    it('calls an unreadable rule a failure, not an absence', () => {
        // `absent` means "the copy's rule scope did not place this here". A
        // directory where a file belongs is a failure wearing that word, and the
        // receipt prints failures and not absences — so sharing the bucket would
        // make a real breakage invisible.
        fs.rmSync(path.join(rulesDir, 'routed.md'));
        fs.mkdirSync(path.join(rulesDir, 'routed.md'));

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });

        expect(res.absent).not.toContain('routed.md');
        expect(res.failed.map((f) => f.rule)).toContain('routed.md');
    });
});

describe('rollback', () => {
    it('the manifest digest must be taken AFTER the thin pass, or the stub is preserved forever', () => {
        // The ORDERING is the rollback, so the case has to be able to fail on
        // the ordering. Passing one digest as both `recorded` and `onDisk`
        // cannot: equal digests return `write` by definition, whichever order
        // produced them. So both digests are taken, the early one and the late
        // one, and each is run through the real decision.
        const target = path.join(rulesDir, 'routed.md');
        const digest = (): string =>
            createHash('sha256').update(fs.readFileSync(target)).digest('hex');

        const beforePass = digest();
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        const afterPass = digest();
        expect(afterPass).not.toBe(beforePass);

        // Recorded too early: the installer reads its OWN stub as a user
        // modification and preserves it, so no later copy can ever undo it.
        expect(
            decideDeployWrite({
                exists: true,
                recordedSha256: beforePass,
                onDiskSha256: afterPass,
                force: false,
            }),
        ).toBe('preserve');

        // Recorded after, which is what `record_deploy` does: the stub is ours,
        // unchanged since we wrote it, and the next verbatim copy may replace it.
        expect(
            decideDeployWrite({
                exists: true,
                recordedSha256: afterPass,
                onDiskSha256: afterPass,
                force: false,
            }),
        ).toBe('write');

        fs.copyFileSync(path.join(sourceRules, 'routed.md'), target);
        expect(is_thin_entry(read('routed'))).toBe(false);
    });

    it('the installer really does thin BEFORE it records the manifest', () => {
        // The consequence is pinned above; this pins the fact it rests on, by
        // index rather than by line number so it survives an edit elsewhere.
        // Asserted on the source because no fixture can run a whole deploy.
        const installer = fs.readFileSync(
            path.join(__dirname, '..', '..', 'src', 'scripts', 'install.ts'),
            'utf-8',
        );
        const thinAt = installer.indexOf('thinInstalledRuleLayer({');
        // The record is written inside `recordGlobalDeploy` (src/install/ownershipLedger.ts),
        // at the per-tool call in the copy loop — claude-desktop's own call records only its marker.
        const recordAt = installer.search(/recordGlobalDeploy\(\{\s*toolId:\s*tool_id\b/);
        expect(thinAt).toBeGreaterThan(-1);
        expect(recordAt).toBeGreaterThan(-1);
        expect(thinAt).toBeLessThan(recordAt);
    });
});

describe('upgrade', () => {
    it('converges a 16.2.0-shaped layer to the thinned one', () => {
        for (const id of ['routed', 'lawful']) expect(is_thin_entry(read(id))).toBe(false);
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        expect(res.thinned).toBe(2);
        expect(res.charsAfter).toBeLessThan(res.charsBefore);
        for (const id of ['routed', 'lawful']) expect(is_thin_entry(read(id))).toBe(true);
    });

    it('preserves a user-modified rule and reports it, never overwrites it', () => {
        const target = path.join(rulesDir, 'routed.md');
        const edited = `${installedRule('routed', 'A long routed body that the stub replaces.')}\nMY OWN NOTE\n`;
        fs.writeFileSync(target, edited, 'utf-8');

        const res = thinInstalledRuleLayer({
            rulesDir,
            packageRoot: pkg,
            preserved: new Set([path.resolve(target)]),
        });

        expect(fs.readFileSync(target, 'utf-8')).toBe(edited);
        expect(res.preserved).toEqual(['routed.md']);
        expect(res.thinned).toBe(1);
        expect(describeThinInstalledLayer(res).join('\n')).toContain('routed.md');
    });

    it('reports both standing totals', () => {
        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        const line = describeThinInstalledLayer(res)[0] as string;
        expect(line).toContain(`${String(res.charsBefore)} -> ${String(res.charsAfter)} chars`);
        expect(res.charsBefore).toBeGreaterThan(0);
        expect(res.charsAfter).toBeGreaterThan(0);
    });
});

describe('the receipt step 1.4 asks for', () => {
    it('reports the split against the published limit AT INSTALL, not only from the report CLI', () => {
        // The step says "at install, the receipt reports … and warns". The
        // measurement lived only behind the standalone report CLI, so the step
        // could be green against a surface a consumer never runs. This asserts
        // the installer-side producer directly.
        const lines = installReceiptBudgetLines(pkg, home);
        expect(lines.length).toBeGreaterThan(0);
        expect(lines.join('\n')).toContain('host instruction budgets');
        expect(lines.join('\n')).toContain('package-owned');
        expect(lines.some((l) => l.includes('claude-code'))).toBe(true);
    });

    it('never throws, whatever it is pointed at — a receipt is not worth a failed install', () => {
        expect(() => installReceiptBudgetLines(path.join(tmp, 'nope'), path.join(tmp, 'nope'))).not.toThrow();
    });
});

describe('a silent no-op is a failure, not a success', () => {
    it('says so when there are no rule bodies to build stubs from', () => {
        // `_globSortedMd` swallows an unreadable directory and answers `[]`, so
        // a wrongly resolved package root produces zero stubs — and zero stubs
        // and zero thinnable rules print the same counters. The failure entry is
        // what tells the two apart.
        const emptyPkg = path.join(tmp, 'empty-pkg');
        fs.mkdirSync(path.join(emptyPkg, 'dist', 'agent-src', 'rules'), { recursive: true });
        fs.mkdirSync(path.join(emptyPkg, 'src', 'config'), { recursive: true });
        fs.copyFileSync(
            path.join(pkg, 'dist', 'router.json'),
            path.join(emptyPkg, 'dist', 'router.json'),
        );
        fs.copyFileSync(
            path.join(pkg, 'src', 'config', 'rule-consequence-class.json'),
            path.join(emptyPkg, 'src', 'config', 'rule-consequence-class.json'),
        );

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: emptyPkg });

        expect(res.thinned).toBe(0);
        expect(res.failed.length).toBe(1);
        expect(describeThinInstalledLayer(res).join('\n')).toContain('no rule bodies found');
    });

    it('classifies kept-vs-thinned by identity, so a marker in a source body cannot corrupt it', () => {
        // `build_thin` returns the SOURCE TEXT for a full-bodied rule, so the
        // branch is "map value equals source file". A content sniff would read
        // a kernel rule whose body happens to contain the marker as thinnable
        // and write `installedFrontmatter + fullSourceText` — two frontmatter
        // blocks in one file.
        const poisoned = sourceRule('kern', `${THIN_ENTRY_MARKER}\n\n${padBody('Kernel body.')}`);
        fs.writeFileSync(path.join(sourceRules, 'kern.md'), poisoned, 'utf-8');
        fs.writeFileSync(path.join(rulesDir, 'kern.md'), installedRule('kern', 'Kernel body.'), 'utf-8');

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });

        expect(res.kept).toBe(3);
        expect(read('kern')).toBe(installedRule('kern', 'Kernel body.'));
    });

    it('refuses a frontmatter claim behind a BOM or leading whitespace', () => {
        const target = path.join(rulesDir, 'routed.md');
        const broken = '\uFEFF  ---\npackage: event4u/agent-config\n';
        fs.writeFileSync(target, broken, 'utf-8');

        const res = thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });

        expect(fs.readFileSync(target, 'utf-8')).toBe(broken);
        expect(res.failed.map((f) => f.rule)).toContain('routed.md');
    });
});

describe('standing-only', () => {
    it('carries every consequence-class law byte-equal to its source section', () => {
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        const sourceLaw = lawText(ruleBody(fs.readFileSync(path.join(sourceRules, 'lawful.md'), 'utf-8')));
        expect(sourceLaw).not.toBeNull();
        expect(read('lawful')).toContain(sourceLaw as string);
    });

    it('does not put a law into a stub for a rule that is not in the class', () => {
        thinInstalledRuleLayer({ rulesDir, packageRoot: pkg });
        expect(read('routed')).not.toContain(STUB_LAW_OPEN);
    });
});

