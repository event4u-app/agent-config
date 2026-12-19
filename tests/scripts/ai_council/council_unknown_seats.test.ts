// A council run from a directory whose probe record is empty (2026-12-19, a
// subagent working from its session scratchpad). Both seats read `unknown`, and
// the pre-run output said `cli-skip · unavailable`, `0/2 present — INCONCLUSIVE
// — release gate holds` and `2 member(s) did not answer` before any seat had
// been asked. The run is designed to dispatch those seats anyway; the agent read
// the banner as the outcome and reported the council as unreachable.
import { describe, expect, it } from 'vitest';

import { format_install_hints } from '../../../src/scripts/ai_council/cli_hints.js';
import type { QuorumResult } from '../../../src/scripts/ai_council/quorum.js';
import { _format_quorum_line } from '../../../src/scripts/ai_council/quorum_wiring.js';
import { qualifyMember } from '../../../src/scripts/ai_council/qualification.js';
import { qualificationStatusLines } from '../../../src/scripts/ai_council/qualification_wiring.js';

const noneCounted: QuorumResult = { status: 'inconclusive', threshold: 1, total: 2, present: 0 };

describe('pre-run attendance is a forecast, not an outcome', () => {
    it('does not say any member "did not answer" before a member was asked', () => {
        const pre = _format_quorum_line(noneCounted, 'pre_run');
        expect(pre).toContain('before the run');
        expect(pre).not.toContain('did not answer');
        expect(pre).not.toContain('release gate holds');
        expect(pre).toContain('still dispatched');
    });

    it('the post-run reading of the same numbers keeps the full verdict', () => {
        const post = _format_quorum_line(noneCounted, 'post_run');
        expect(post).toContain('INCONCLUSIVE — release gate holds');
        expect(post).toContain('DEGRADED — 2 member(s) did not answer');
    });

    it('a pre-run line that already concludes is unchanged', () => {
        const ok: QuorumResult = { status: 'concluded', threshold: 1, total: 2, present: 2 };
        expect(_format_quorum_line(ok, 'pre_run')).toBe(
            'council:quorum · before the run · 2/2 present, needed 1 — concluded.',
        );
    });
});

describe('an unqualified seat is not rendered as a skipped one', () => {
    it('says the seat is still dispatched', () => {
        const out = format_install_hints([
            {
                member: 'anthropic',
                reason: 'unavailable',
                detail: 'anthropic: unknown (live_probe: no exchange with this provider has ever been recorded)',
                dispatched: true,
            },
        ]);
        expect(out).not.toContain('cli-skip');
        expect(out).toBe(
            'council:unqualified · anthropic · still dispatched, not yet counted · ' +
                'anthropic: unknown (live_probe: no exchange with this provider has ever been recorded)',
        );
    });

    it('a real skip keeps its cli-skip line', () => {
        expect(format_install_hints([{ member: 'x', reason: 'unavailable', detail: 'd' }])).toBe(
            'council:cli-skip · x · unavailable · d',
        );
    });
});

describe('status names the probe record it read', () => {
    const unknownSeat = qualifyMember({
        name: 'openai',
        transport: { available: true, transport: 'cli', reason: null, absentReason: null },
        modelId: 'codex-default',
        lastProbe: null,
    });

    it('an unknown seat points at the per-project record, so a wrong cwd is visible', () => {
        expect(unknownSeat.verdict).toBe('unknown');
        const lines = qualificationStatusLines([unknownSeat], '/tmp/scratch/agents/runtime/state/council-probes.json');
        const text = lines.join('\n');
        expect(text).toContain('/tmp/scratch/agents/runtime/state/council-probes.json');
        expect(text).toContain('still dispatched');
    });

    it('without a path the lines stay as they were', () => {
        const lines = qualificationStatusLines([unknownSeat]);
        expect(lines.join('\n')).not.toContain('council-probes.json');
    });
});
