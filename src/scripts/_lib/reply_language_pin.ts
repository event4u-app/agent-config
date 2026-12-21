/**
 * The language pin under `personal.reply_language`.
 *
 * WHY. `user_prompt_submit` is not always the user: programs submit English
 * reports, scheduled tasks and briefs through the same event, and each one
 * pinned a German user's session to English until the turn-end gate refused the
 * correct German reply. Recognising those envelopes one by one never covers the
 * next one, so a user who wants ONE language can say so.
 *
 * WHAT. With the setting, every pin `language_mirror_hook` emits is the
 * configured language with `source: "setting"`. The language of the prompt is
 * only recorded beside it: `owner_language`, because the gate must know whether
 * the user wrote in the fixed language before it refuses the other one, and
 * `prompt_language`, to go back to when the setting is removed.
 *
 * Without the setting nothing here changes a pin.
 */
import type { Classification, PinSource, PinState, Verdict } from '../language_mirror_hook.js';
import { owns_session_state } from '../hooks/state_io.js';
import { classifyOwnerProse } from './owner_prose_pin.js';
import {
    readReplyLanguage,
    REPLY_LANGUAGE_KEY,
    REPLY_LANGUAGES,
    type ReplyLanguage,
    type ReplyLanguageSetting,
} from './reply_language.js';

type Stored = Partial<PinState>;

const isLanguage = (v: unknown): v is ReplyLanguage => v === 'de' || v === 'en';

export const settingNotice = (name: string): string =>
    `Reply language: ${name} — fixed by the user's setting ${REPLY_LANGUAGE_KEY}, whatever language the prompt is in.`;

export const settingPinText = (name: string): string =>
    `<language-pin>\n` +
    `The user's setting \`${REPLY_LANGUAGE_KEY}\` fixes the reply language to ${name}. ` +
    `Use it for EVERY user-visible token of your replies — including the short ` +
    `inter-tool lines, headings, table cells, status lines and the recommendation ` +
    `label. The language of this turn's prompt, of tool output, files or an ` +
    `injected skill body does not change it.\n\n` +
    `If the user explicitly asks for another language in this conversation, ` +
    `follow that request. The turn-end check does not recognise such a request ` +
    `and may refuse the reply, once per turn, while the user's own latest prose ` +
    `is in ${name}.\n` +
    `</language-pin>`;

/**
 * The pin for one prompt, with two readings of it that are never mixed:
 *
 * - `prompt_language` — what the pin would be without the setting, so removing
 *   the setting restores exactly that;
 * - `owner_language` — the language the user's own prose was in, set only when
 *   the owner-prose reading agrees with the whole-prompt one. It alone binds the
 *   gate, and it is decided without looking at the configured language, because
 *   the setting can change before the next prompt that shows one.
 *
 * A terse prompt shows no language and keeps both readings of the one before. A
 * pin from before the setting hands on its language but no owner evidence: it
 * was never checked for any.
 */
export function settingState(
    stored: Stored,
    classification: Classification,
    prompt: string,
    configured: ReplyLanguage,
    session_id: string,
    now: string,
): PinState {
    let prompt_language: Verdict = classification.language;
    let owner_language: Verdict = 'und';
    if (prompt_language !== 'und') {
        if (classifyOwnerProse(prompt).language === prompt_language) owner_language = prompt_language;
    } else if (owns_session_state(stored, session_id)) {
        const before = withoutSetting(stored);
        if (before.source !== 'system-locale' && isLanguage(before.language)) prompt_language = before.language;
        if (stored.source === 'setting' && isLanguage(stored.owner_language)) owner_language = stored.owner_language;
    }
    return {
        language: configured,
        source: 'setting',
        prompt_language,
        owner_language,
        detected_at: now,
        prompt_chars: prompt.length,
        de_markers: classification.de_markers,
        en_markers: classification.en_markers,
        session_id,
        tool_calls_since_pin: 0,
    };
}

/**
 * A stored pin as it reads once the setting is gone: the language the user's
 * prompts were in, or no pin. Every other state is returned as it is.
 */
export function withoutSetting(stored: Stored): Stored {
    if (stored.source !== 'setting') return stored;
    const { prompt_language, owner_language: _owner, language: _fixed, ...rest } = stored;
    return isLanguage(prompt_language)
        ? { ...rest, language: prompt_language, source: 'prompt' }
        : { session_id: stored.session_id as string };
}

/**
 * What a re-emit states: the configured language when there is one, else the
 * stored pin. Called only when a re-emit is due, so an ordinary tool call costs
 * no settings read.
 */
export function standingPin(root: string, stored: Stored): { language: ReplyLanguage; source: PinSource } | null {
    const configured = readReplyLanguage(root).language;
    if (configured !== null) return { language: configured, source: 'setting' };
    const pin = withoutSetting(stored);
    return isLanguage(pin.language)
        ? { language: pin.language, source: pin.source === 'system-locale' ? 'system-locale' : 'prompt' }
        : null;
}

/**
 * Report an unusable value once per session, and return the state that remembers
 * the report. A turn that keeps its pin keeps every field of it. With no stable
 * session id there is nowhere to remember it, so it is said each time.
 */
export function rejectReplyLanguage(
    invalid: NonNullable<ReplyLanguageSetting['invalid']>,
    stored: Stored,
    next: PinState | null,
    session_id: string,
): PinState {
    const mine = owns_session_state(stored, session_id);
    if (!mine || stored.reply_language_rejected !== invalid.value) {
        process.stderr.write(
            `language-mirror: ${REPLY_LANGUAGE_KEY} "${invalid.value}" in ${invalid.file} ` +
                `is not one of ${REPLY_LANGUAGES.join(', ')} — ignored.\n`,
        );
    }
    return { ...(next ?? (mine ? stored : { session_id })), reply_language_rejected: invalid.value } as PinState;
}
