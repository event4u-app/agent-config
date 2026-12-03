/**
 * Install-time rule scoping for the consumer install
 * (road-to-request-scoped-rule-load Phase 1b).
 *
 * Naming: this is the CONSUMER INSTALL path, not `docs/architecture.md`'s
 * Pipeline B (which is the `.augment/` projection). Earlier drafts called it
 * "Pipeline B" and collided with that name; use "the consumer install" here.
 *
 * The projection filter (`rule_in_scope`, now `shared/ruleInScope.ts`) covered only the
 * maintainer projection; the consumer install pipeline shipped rules
 * unfiltered (dead `EXCLUDE_RULES` in install.sh; no exclude at all on the
 * global payload). This module is the ONE scoping surface both install
 * paths consume — it deliberately re-uses `rule_in_scope` so the install
 * semantics can never drift from the projection semantics.
 *
 * ## The `source-of-truth.md` decision (Phase 1b Step 2 — recorded here)
 *
 * Before this module, `install.sh` excluded `source-of-truth.md` from
 * PROJECT installs (hardcoded name) while the GLOBAL payload shipped it —
 * the documented contradiction. Decision: the rule is excluded from BOTH
 * consumer paths, always (even under legacy-all). Rationale: its Iron Law
 * ("NEVER EDIT ANY GENERATED PROJECTION … ALWAYS WORK IN src/") describes
 * THIS repository's build layout; in a consumer project there is no `src/`
 * authoring tree and the installed files ARE the working surface — the rule
 * is not merely useless there, it actively forbids legitimate consumer
 * edits. Shipping it globally was the bug; project installs had it right.
 * The compat list below is the pre-flip carrier of that decision; once the
 * Phase-1 human gate flips consumer defaults to scoped, the rule drops out
 * via its maintainer-only workspace tag and this list can retire.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import * as YAML from 'yaml';

import { profile_file } from '../scripts/config/profiles.js';
import { RULE_PACKS_AUTO, consumerRuleWorkspaces, resolve_rule_pack_scope } from '../scripts/_lib/scoped_projection.js';
import { DISCIPLINE_PROFILE_RULES } from '../shared/disciplineProfiles.js';
import { parseFrontmatter, rule_in_scope } from './ruleInScope.js';

/**
 * Rules excluded from EVERY consumer install path regardless of scope —
 * same treatment on project and global (see module doc for the decision).
 */
export const COMPAT_ALWAYS_EXCLUDED: readonly string[] = ['source-of-truth.md'];

/**
 * Workspace/pack/role scope read from consumer settings. `null` axis =
 * unset. `roles` is optional (additive — road-to-lean-agent-init Phase 4,
 * the subagent role-scoping axis) so pre-existing `RuleScope` literals
 * without the field keep compiling unchanged.
 */
export interface RuleScope {
    readonly workspaces: readonly string[] | null;
    readonly packs: readonly string[] | null;
    readonly roles?: readonly string[] | null;
    /**
     * Non-kernel rule ids an explicit narrowing `discipline_profile` installs;
     * `null` = no profile filter. Kernel rules arrive regardless.
     */
    readonly profileRules?: readonly string[] | null;
    /**
     * Rule ids the consumer excluded by name — `projection.rule_exclude` plus
     * the active profile's `profile.rule_exclude`. `null` / absent = none.
     * Kernel rules arrive regardless; see {@link excludeDiagnostics}.
     */
    readonly excluded?: readonly string[] | null;
}

/**
 * Rule ids from a settings value: strings only, trimmed, `.md` dropped,
 * deduplicated and sorted. Anything that is not a list yields `[]` — a typo'd
 * scalar must exclude nothing rather than something.
 */
export function normalizeRuleIds(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const ids = new Set<string>();
    for (const v of value) {
        if (typeof v !== 'string') continue;
        const id = v.trim().replace(/\.md$/, '');
        if (id !== '') ids.add(id);
    }
    return [...ids].sort();
}

/**
 * `profile.rule_exclude` of the profile `settings.profile.id` names.
 *
 * The profile file is found through `profile_file`, the one resolver every
 * other profile reader uses. No `profile.id`, an unknown profile or an
 * unreadable file all exclude nothing: a profile that cannot be read must ship
 * more than it should, never less.
 */
export function profileRuleExcludes(settings: Record<string, unknown>, packageRoot: string): string[] {
    const block = settings['profile'];
    const id = typeof block === 'object' && block !== null && !Array.isArray(block)
        ? (block as Record<string, unknown>)['id']
        : undefined;
    if (typeof id !== 'string' || id === '') return [];
    let parsed: unknown;
    try {
        parsed = YAML.parse(fs.readFileSync(profile_file(packageRoot, id), 'utf-8'));
    } catch {
        return [];
    }
    const profile = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>)['profile'] : null;
    if (typeof profile !== 'object' || profile === null || Array.isArray(profile)) return [];
    return normalizeRuleIds((profile as Record<string, unknown>)['rule_exclude']);
}

/**
 * One line per excluded id that cannot take effect: a kernel rule (always
 * installed — the floor is not a consumer's to remove) or an id that names no
 * rule in `rulesDir` (a typo would otherwise exclude nothing in silence).
 */
export function excludeDiagnostics(ids: readonly string[], rulesDir: string): string[] {
    const lines: string[] = [];
    for (const id of ids) {
        const file = path.join(rulesDir, `${id}.md`);
        if (!fs.existsSync(file)) {
            lines.push(`rule_exclude: "${id}" names no shipped rule — ignored`);
        } else if (_isKernelRule(file)) {
            lines.push(`rule_exclude: "${id}" is a kernel rule (type: always) and is always installed — exclusion ignored`);
        }
    }
    return lines;
}

function _isKernelRule(sourcePath: string): boolean {
    const [meta] = parseFrontmatter(fs.readFileSync(sourcePath, 'utf-8'));
    return meta['type'] === 'always' || meta['alwaysApply'] === true;
}

/**
 * The rule set an EXPLICIT `discipline_profile` narrows the install to.
 *
 * Only `essential` and `off` narrow. `full`, `auto`, `custom`, an unrendered
 * placeholder and an absent key return `null` and ship every rule: `auto`
 * resolves per session against a model id the installer does not have, and
 * the shipped default stays the full set until it is re-measured.
 */
export function disciplineProfileRules(settings: Record<string, unknown>): readonly string[] | null {
    const value = settings['discipline_profile'];
    if (value === 'essential' || value === 'off') {
        return DISCIPLINE_PROFILE_RULES[value];
    }
    return null;
}

export const LEGACY_ALL: RuleScope = { workspaces: null, packs: null };

/** Non-empty string-array extraction; anything else → null (legacy-all). */
export function _list(value: unknown): readonly string[] | null {
    if (Array.isArray(value) && value.length > 0) {
        return value.map((v) => String(v));
    }
    return null;
}

/**
 * Extract `projection.rule_workspaces` / `projection.rule_packs` from an
 * already-parsed settings object (same key contract as condense's
 * `_read_projection_list` — absent / empty = legacy-all).
 */
export function ruleScopeFromSettings(
    settings: Record<string, unknown>,
    packageRoot?: string,
): RuleScope {
    // The WORKSPACE axis is derived from the pack vocabulary since ADR-293 step
    // 4.6, so it no longer depends on a `projection` block existing at all — a
    // rule is not a setting, and a settings file that happens to omit a section
    // cannot switch one off. The role axis is still read, so a missing block
    // leaves it inactive exactly as before.
    const derivedWorkspaces = packageRoot === undefined ? null : consumerRuleWorkspaces(packageRoot);
    // The PACK axis is derived too since step 4.9 (owner directive 2026-10-24):
    // the active-pack set, the same set the skill/command prune uses, whether or
    // not a settings file says anything. A leftover `projection.rule_packs` is
    // ignored since 19.0.0; its tombstone in `REMOVED_KEYS` names it on stderr.
    const proj = settings['projection'];
    const p = typeof proj === 'object' && proj !== null && !Array.isArray(proj) ? (proj as Record<string, unknown>) : {};
    const packs =
        packageRoot === undefined
            ? null
            : resolve_rule_pack_scope(RULE_PACKS_AUTO, packageRoot, _list(_runtimeActivePacks(settings)) ?? []);
    const excluded = normalizeRuleIds([
        ...normalizeRuleIds(p['rule_exclude']),
        ...(packageRoot === undefined ? [] : profileRuleExcludes(settings, packageRoot)),
    ]);
    return {
        // DERIVED since ADR-293 step 4.6, not read. `projection.rule_workspaces`
        // carried this list as a settings default — the nine consumer workspace
        // ids, re-typed into the template and needing a re-type whenever a pack
        // arrived with a new one. What it encoded is a RULE: maintainer-only
        // rules never project to a consumer. `consumerRuleWorkspaces` derives
        // exactly that from the pack vocabulary, and the derived set equals the
        // old default (asserted in `consumer_rule_workspaces.test.ts`).
        // Without a package root there is no vocabulary to read, so the axis is
        // INACTIVE rather than empty — the same degradation `rule_packs` makes
        // above, and the same reason: a package that cannot read its own pack
        // list must ship more than it should, never less.
        workspaces: derivedWorkspaces,
        packs,
        roles: _list(p['rule_roles']),
        profileRules: disciplineProfileRules(settings),
        excluded: excluded.length > 0 ? excluded : null,
    };
}

/** `runtime.active_packs` overlay from an already-parsed settings object. */
export function _runtimeActivePacks(settings: Record<string, unknown>): unknown {
    const rt = settings['runtime'];
    return typeof rt === 'object' && rt !== null && !Array.isArray(rt)
        ? (rt as Record<string, unknown>)['active_packs']
        : null;
}

/**
 * Whether a rule FILE (path into the shipped `dist/agent-src/rules` tree)
 * arrives in a consumer install under `scope`.
 *
 * Delegates the scoping decision to the projection-path predicate
 * (`rule_in_scope` — kernel always ships, untagged axes fail safe) and adds
 * the compat exclusion on top. Non-rule files (non-`.md`) always arrive.
 */
export function ruleFileArrives(sourcePath: string, scope: RuleScope): boolean {
    if (!sourcePath.endsWith('.md')) {
        return true;
    }
    const basename = path.basename(sourcePath);
    if (COMPAT_ALWAYS_EXCLUDED.includes(basename)) {
        return false;
    }
    if (!rule_in_scope(sourcePath, scope.workspaces, scope.packs, scope.roles ?? null)) {
        return false;
    }
    const id = basename.replace(/\.md$/, '');
    const excluded = scope.excluded ?? null;
    const profileRules = scope.profileRules ?? null;
    if ((excluded === null || !excluded.includes(id)) && profileRules === null) {
        return true;
    }
    if (_isKernelRule(sourcePath)) {
        return true;
    }
    if (excluded !== null && excluded.includes(id)) {
        return false;
    }
    return profileRules === null || profileRules.includes(id);
}

/**
 * Basenames from `rulesDir` that are EXCLUDED under `scope` — the shape the
 * bash installer consumes (one basename per line via the CLI below).
 */
export function excludedRuleBasenames(rulesDir: string, scope: RuleScope): string[] {
    let entries: string[];
    try {
        entries = fs.readdirSync(rulesDir).sort();
    } catch {
        return [];
    }
    const out: string[] = [];
    for (const name of entries) {
        if (!name.endsWith('.md')) {
            continue;
        }
        const full = path.join(rulesDir, name);
        try {
            if (!fs.statSync(full).isFile()) {
                continue;
            }
        } catch {
            continue;
        }
        if (!ruleFileArrives(full, scope)) {
            out.push(name);
        }
    }
    return out;
}
