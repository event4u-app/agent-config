import { describe, expect, it } from 'vitest';

import { checkChanged, classify, isPlanningRoadmap } from '../../src/scripts/check_roadmap_estate_section.js';

const SECTION = '## Estate reconciliation\n\nScope terms: `alpha`\nNet estate: +0 -0 (net 0)\n\nNo existing artefact in scope. Evidence (executed): `grep -rln alpha src -> 0`.\n';
const PLAN = '---\norigin: analyze:inbox\n---\n';
const added = (rel: string, body: string) => ({ rel, status: 'A' as const, body, prev: null });
const modified = (rel: string, prev: string, body: string) => ({ rel, status: 'M' as const, body, prev });
const exists = (): boolean => true;

describe('check_roadmap_estate_section', () => {
    it('recognises a produced roadmap by its origin, encrypted provenance, a named producer, or the section', () => {
        expect(isPlanningRoadmap(`${PLAN}# x\n`)).toBe(true);
        for (const origin of ['feature:plan', 'roadmap:create', 'implement-ticket', 'jira-ticket', 'challenge-me:founder']) {
            expect(isPlanningRoadmap(`---\norigin: ${origin}\n---\n# x\n`), origin).toBe(true);
        }
        expect(isPlanningRoadmap('# x\n\n> Provenance: Source A — ENC1:abcd\n')).toBe(true);
        expect(isPlanningRoadmap('# x\n\nProduced by `/analyze:reference` on 2026-11-30.\n')).toBe(true);
        expect(isPlanningRoadmap('# x\n\nDrafted with `/roadmap:create` from the inbox note.\n')).toBe(true);
        expect(isPlanningRoadmap(`# x\n\n${SECTION}`)).toBe(true);
        expect(isPlanningRoadmap('---\ntree_pin: a1b2\n---\n# x\n\nA hand-written roadmap.\n')).toBe(false);
        // A body line that only happens to start with the key is not the frontmatter declaration.
        expect(isPlanningRoadmap('# x\n\norigin: a note about provenance\n')).toBe(false);
    });

    it('checks an added produced roadmap, and leaves hand-written roadmaps and carried follow-ups alone', () => {
        expect(classify(added('agents/roadmaps/road-to-alpha.md', `${PLAN}# Road to alpha\n`))).toBe('check');
        expect(classify(added('agents/roadmaps/road-to-alpha.md', '---\norigin: feature:plan\n---\n# Road to alpha\n'))).toBe('check');
        expect(classify(added('agents/roadmaps/road-to-hand.md', '---\ntree_pin: a1\n---\n# Road to hand\n'))).toBe('out_of_scope');
        expect(classify(added('agents/roadmaps/road-to-alpha-carried.md', '---\nparent_roadmap: road-to-alpha\n---\n# c\n\nFrom /analyze:inbox.\n'))).toBe('out_of_scope');
        expect(classify(added('agents/roadmaps/road-to-n.md', '---\nestate_exempt: a retro note that cites the inbox door\n---\n# n\n\n/analyze:inbox\n'))).toBe('exempt');
        expect(classify(added('agents/roadmaps/road-to-n.md', '---\nestate_exempt: tbd\n---\n# n\n\n/analyze:inbox\n'))).toBe('check');
        expect(classify(added('agents/roadmaps/archive/road-to-old.md', `${PLAN}# old\n`))).toBe('out_of_scope');
        expect(classify(added('agents/roadmaps/README.md', '# readme\n'))).toBe('out_of_scope');
    });

    it('checks a modified produced roadmap when a change extends it, and not for an edit or a checkbox flip', () => {
        const rel = 'agents/roadmaps/road-to-plan.md';
        const plan = `${PLAN}# Road to plan\n\n## Phase 1 — a\n\n- [ ] **1.1** b\n`;
        expect(classify(modified(rel, plan, `${plan}\n## Phase 2 — z\n`))).toBe('check');
        expect(classify(modified(rel, plan, plan.replace('**1.1** b', '**1.1** b\n- [ ] **1.2** new work')))).toBe('check');
        expect(classify(modified(rel, `${plan}\n${SECTION}`, `${plan}\n${SECTION.replace('`alpha`', '`alpha`, `beta`')}`))).toBe('check');
        expect(classify(modified(rel, plan, plan.replace('- [ ]', '- [x]')))).toBe('out_of_scope');
        expect(classify(modified(rel, plan, plan.replace('**1.1** b', '**1.1** b, sharpened')))).toBe('out_of_scope');
        expect(classify(modified('agents/roadmaps/road-to-hand.md', '# Road to hand\n', '# Road to hand\n\n## Phase 2 — z\n'))).toBe('out_of_scope');
    });

    it('compares a renamed or moved roadmap with its old content, so a pure move to later/ and back is not checked', () => {
        const plan = `${PLAN}# Road to plan\n\n## Phase 1 — a\n\n- [ ] **1.1** b\n`;
        expect(classify(modified('agents/roadmaps/later/road-to-plan.md', plan, plan))).toBe('out_of_scope');
        expect(classify(modified('agents/roadmaps/road-to-plan.md', plan, `${plan}\n## Phase 2 — z\n`))).toBe('check');
    });

    it('fails an added produced roadmap without the section and passes a reconciled one', () => {
        const res = checkChanged(
            [added('agents/roadmaps/road-to-alpha.md', `${PLAN}# Road to alpha\n`), added('agents/roadmaps/road-to-beta.md', `${PLAN}# Road to alpha beta\n\n${SECTION}`)],
            exists,
            [],
        );
        expect(res.map((r) => [r.rel, r.verdict, r.failures.length])).toEqual([
            ['agents/roadmaps/road-to-alpha.md', 'checked', 1],
            ['agents/roadmaps/road-to-beta.md', 'checked', 0],
        ]);
        expect(res[0]?.failures[0]).toMatch(/^road-to-alpha\.md: carries no "## Estate reconciliation" section/);
    });

    it('resolves a sub-roadmap pointer against the other roadmaps of the same change', () => {
        const res = checkChanged(
            [
                added('agents/roadmaps/road-to-alpha.md', `${PLAN}# Road to alpha\n\n${SECTION}`),
                added('agents/roadmaps/road-to-sub.md', `${PLAN}# s\n\n## Estate reconciliation\n\nReconciled in \`road-to-alpha.md\`.\n`),
            ],
            exists,
            [],
        );
        expect(res.flatMap((r) => r.failures)).toEqual([]);
    });
});
