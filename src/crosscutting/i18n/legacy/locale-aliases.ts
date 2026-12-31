/**
 * Which locale module a site lang value selects.
 *
 * Kept free of imports on purpose: the integration reads it in plain Node to
 * learn the site's locale before Vite exists (see
 * `build/integration/vite/active-locale.ts`).
 */
export const LOCALE_NAMES = ["en", "zh_CN"] as const;

/** A module under `src/crosscutting/i18n/legacy/languages/`; also its export name. */
export type LocaleName = (typeof LOCALE_NAMES)[number];

/** Lower-cased site lang values, including regional aliases. */
const LOCALE_ALIASES: Record<string, LocaleName> = {
	en: "en",
	en_us: "en",
	en_gb: "en",
	en_au: "en",
	zh: "zh_CN",
	zh_cn: "zh_CN",
};

export const DEFAULT_LOCALE_NAME: LocaleName = "en";

/** An unknown or missing language falls back to English. */
export function resolveLocaleName(lang: string | undefined): LocaleName {
	const key = (lang || DEFAULT_LOCALE_NAME).toLowerCase();
	return Object.hasOwn(LOCALE_ALIASES, key)
		? LOCALE_ALIASES[key]
		: DEFAULT_LOCALE_NAME;
}
