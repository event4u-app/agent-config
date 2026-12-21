/**
 * `personal.reply_language` — the language the user fixed for every reply, or
 * nothing, in which case the pin mirrors each prompt.
 *
 * Read through the established cascade (`iter_setting_overrides`: user-global
 * layers, then the project ones, deepest last). It is read per layer rather
 * than from the merged tree for two reasons: an empty value means "not set at
 * this layer", so a project file carrying the shipped `""` must not mask the
 * user's own global choice (the reading `personal.canary_name` uses); and an
 * unusable value has to name the file it stands in.
 */
import * as path from 'node:path';

import { DEFAULT_PROJECT_FILE, iter_setting_overrides } from './agent_settings.js';

export const REPLY_LANGUAGE_KEY = 'personal.reply_language';
export const REPLY_LANGUAGES = ['de', 'en'] as const;
export type ReplyLanguage = (typeof REPLY_LANGUAGES)[number];

export interface ReplyLanguageSetting {
    /** The deepest usable value; `null` when no layer sets one. */
    readonly language: ReplyLanguage | null;
    /** The deepest unusable value, which is ignored as if its layer were silent. */
    readonly invalid: { readonly value: string; readonly file: string } | null;
}

/** Never throws: a settings problem must not cost the user the turn. */
export function readReplyLanguage(root: string): ReplyLanguageSetting {
    let language: ReplyLanguage | null = null;
    let invalid: ReplyLanguageSetting['invalid'] = null;
    try {
        // `project_path` only answers for a root without a repository anchor,
        // which the cascade would otherwise resolve against the process cwd.
        const layers = iter_setting_overrides({ cwd: root, project_path: path.join(root, DEFAULT_PROJECT_FILE) });
        for (const [key, value, file] of layers) {
            const nested = key.startsWith(`${REPLY_LANGUAGE_KEY}.`);
            if (key !== REPLY_LANGUAGE_KEY && !nested) continue;
            if (value === null || value === undefined) continue;
            const text = typeof value === 'string' ? value.trim() : JSON.stringify(value);
            if (text === '') continue;
            const known = nested ? undefined : REPLY_LANGUAGES.find((l) => l === text);
            if (known !== undefined) language = known;
            else invalid = { value: text.slice(0, 40), file };
        }
    } catch {
        return { language: null, invalid: null };
    }
    return { language, invalid };
}
