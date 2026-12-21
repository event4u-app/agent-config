import { readReplyLanguage } from '../_lib/reply_language.js';
import type { Verdict } from '../language_mirror_hook.js';

/**
 * The language a pin obliges the reply to, or `und` when the pin was not set
 * by owner prose (road-to-a-language-pin-from-owner-prose, D1). A locale pin
 * reflects the machine, and a prompt pin with `owner_prose_chars: 0` has no
 * typed text behind it; refusing a reply on either refuses the owner for
 * something they never wrote. A present `owner_prose_chars` that is not a
 * positive integer is malformed and obliges nothing either. Only a pin missing
 * BOTH fields, or a prompt pin missing the count, was written before they
 * existed and keeps the language-only reading; a pin that carries a count must
 * also say `source: prompt`, and a locale pin is exempt either way.
 *
 * A `setting` pin (`personal.reply_language`) carries the language the user
 * fixed, not the one they wrote in, so it obliges only when `prompt_language`
 * says their own prose was in it as well: an English reply to an English prompt
 * is the model's choice to correct, not a turn to refuse.
 *
 * Pure, so the turn-end gate and
 * `measure_turn_end_gate --language-split` apply the same rule.
 */
export function gatePinLanguage(pin: Record<string, unknown>): Verdict {
    const lang = pin['language'];
    if (lang !== 'de' && lang !== 'en') return 'und';
    const source = pin['source'];
    if (source === 'setting') return pin['prompt_language'] === lang ? lang : 'und';
    const chars = pin['owner_prose_chars'];
    if (source !== 'prompt' && (source !== undefined || chars !== undefined)) return 'und';
    if (chars !== undefined && !(typeof chars === 'number' && Number.isInteger(chars) && chars > 0)) return 'und';
    return lang;
}

/**
 * What the live gate reads off a stored pin. The provenance rule above applies
 * to a `setting` pin only; the other sources keep the language-only reading
 * until road-to-a-language-pin-from-owner-prose-live-wiring wires them in.
 */
export function livePinLanguage(pin: Record<string, unknown>): Verdict {
    if (pin['source'] === 'setting') return gatePinLanguage(pin);
    const lang = pin['language'];
    return lang === 'de' || lang === 'en' ? lang : 'und';
}

/**
 * Drop a language finding on a reply in the language the user fixed with
 * `personal.reply_language`, whatever pin is on disk: a pin can predate the
 * setting. The setting is read only when there is a finding to drop, so a turn
 * without one pays nothing.
 */
export function unlessFixedLanguage<F>(workspaceRoot: string, pinned: Verdict, finding: F | null): F | null {
    if (finding === null) return null;
    // A finding means the reply classified as the language that is not pinned.
    const replied = pinned === 'de' ? 'en' : 'de';
    return readReplyLanguage(workspaceRoot).language === replied ? null : finding;
}
