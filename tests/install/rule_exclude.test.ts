/**
 * `projection.rule_exclude` and `profile.rule_exclude` — the consumer's own
 * name-level exclusion on top of the derived workspace / pack scope.
 *
 * The workspace tags are too coarse to cut a rule a consumer has no use for:
 * most rules carry `engineering` or every workspace at once, so a media,
 * finance or roadmap rule reaches an engineering-only install regardless. An
 * excluded rule is neither copied nor recorded, so the reaper removes a copy an
 * earlier install left, and rule-inject — which delivers only rules the host's
 * rule directory carries — stops delivering it as well.
 *
 * The kernel is not negotiable: a `type: always` rule arrives whatever the list
 * says, and the global resolver says so instead of dropping the entry silently.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { resolveGlobalRuleScope } from '../../src/install/globalRuleScope.js';
import {
    excludeDiagnostics,
    profileRuleExcludes,
    ruleFileArrives,
    ruleScopeFromSettings,
    type RuleScope,
} from '../../src/install/rule_scope.js';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rule-exclude-'));
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }));

function writeRule(dir: string, id: string, type: 'auto' | 'always'): string {
    fs.mkdirSync(dir, { recursive: true });
    const p = path.join(dir, `${id}.md`);
    fs.writeFileSync(p, `---\ntype: "${type}"\ndescription: "fixture"\n---\n\n# ${id}\n`);
    return p;
}

describe('ruleFileArrives — the exclusion axis', () => {
    const dir = path.join(TMP, 'arrives');
    const media = writeRule(dir, 'media-rule', 'auto');
    const other = writeRule(dir, 'other-rule', 'auto');
    const kernel = writeRule(dir, 'kernel-rule', 'always');
    const scope: RuleScope = { workspaces: null, packs: null, excluded: ['media-rule', 'kernel-rule'] };

    it('drops an excluded rule and keeps the rest', () => {
        expect(ruleFileArrives(media, scope)).toBe(false);
        expect(ruleFileArrives(other, scope)).toBe(true);
    });

    it('never drops a kernel rule, whatever the list says', () => {
        expect(ruleFileArrives(kernel, scope)).toBe(true);
    });

    it('an absent or empty list excludes nothing', () => {
        expect(ruleFileArrives(media, { workspaces: null, packs: null })).toBe(true);
        expect(ruleFileArrives(media, { workspaces: null, packs: null, excluded: [] })).toBe(true);
    });
});

describe('ruleScopeFromSettings — reading projection.rule_exclude', () => {
    it('reads the list, tolerating a `.md` suffix and surrounding whitespace', () => {
        const scope = ruleScopeFromSettings(
            { projection: { rule_exclude: ['media-governance-routing', ' finance-safety-floor.md '] } },
            REPO_ROOT,
        );
        expect(scope.excluded).toEqual(['finance-safety-floor', 'media-governance-routing']);
    });

    it('a missing key, an empty list and a non-list all exclude nothing', () => {
        for (const projection of [{}, { rule_exclude: [] }, { rule_exclude: 'media-governance-routing' }]) {
            expect(ruleScopeFromSettings({ projection }, REPO_ROOT).excluded ?? []).toEqual([]);
        }
    });

    it('drops a real rule of the shipped tree from the install', () => {
        const scope = ruleScopeFromSettings({ projection: { rule_exclude: ['roadmap-progress-sync'] } }, REPO_ROOT);
        const src = path.join(REPO_ROOT, 'src', 'rules', 'roadmap-progress-sync.md');
        expect(ruleFileArrives(src, scope)).toBe(false);
        expect(ruleFileArrives(src, ruleScopeFromSettings({}, REPO_ROOT))).toBe(true);
    });
});

describe('profileRuleExcludes — the active profile carries its own list', () => {
    const pkg = path.join(TMP, 'pkg');
    const profiles = path.join(pkg, '.agent-src.uncondensed', 'profiles');
    fs.mkdirSync(profiles, { recursive: true });
    fs.writeFileSync(
        path.join(profiles, 'lean.yml'),
        'profile:\n  id: lean\n  packs: [engineering-base]\n  rule_exclude:\n    - media-governance-routing\n    - roadmap-progress-sync.md\n',
    );

    it('reads profile.rule_exclude of the profile the settings name', () => {
        expect(profileRuleExcludes({ profile: { id: 'lean' } }, pkg)).toEqual([
            'media-governance-routing',
            'roadmap-progress-sync',
        ]);
    });

    it('an unknown profile excludes nothing rather than failing the install', () => {
        expect(profileRuleExcludes({ profile: { id: 'no-such-profile' } }, pkg)).toEqual([]);
    });

    it('the shipped profiles exclude nothing today', () => {
        expect(profileRuleExcludes({ profile: { id: 'developer' } }, REPO_ROOT)).toEqual([]);
    });
});

describe('excludeDiagnostics — an entry that cannot take effect is named', () => {
    const rulesDir = path.join(TMP, 'diag');
    writeRule(rulesDir, 'routed', 'auto');
    writeRule(rulesDir, 'kern', 'always');

    it('names a kernel id and an unknown id, and stays silent for a valid one', () => {
        const lines = excludeDiagnostics(['routed', 'kern', 'tpyo'], rulesDir);
        expect(lines).toHaveLength(2);
        expect(lines.join('\n')).toContain('kern');
        expect(lines.join('\n')).toContain('kernel');
        expect(lines.join('\n')).toContain('tpyo');
        expect(lines.join('\n')).not.toContain('"routed"');
    });

    it('says nothing for an empty list', () => {
        expect(excludeDiagnostics([], rulesDir)).toEqual([]);
    });
});

describe('resolveGlobalRuleScope — the global deploy honours and checks the list', () => {
    it('carries the exclusion and warns about a kernel entry', () => {
        const warnings: string[] = [];
        const scope = resolveGlobalRuleScope({
            settingsPath: '/fake/.agent-settings.yml',
            packageRoot: REPO_ROOT,
            readText: () => 'projection:\n  rule_exclude: [roadmap-progress-sync, scope-control]\n',
            parseYaml: (t) => ({ projection: { rule_exclude: t.includes('scope-control') ? ['roadmap-progress-sync', 'scope-control'] : [] } }),
            loadDefaults: () => ({}),
            warn: (m) => warnings.push(m),
        });
        expect(scope.excluded).toEqual(['roadmap-progress-sync', 'scope-control']);
        expect(warnings.join('\n')).toContain('scope-control');
        expect(warnings.join('\n')).not.toContain('"roadmap-progress-sync"');
    });
});
