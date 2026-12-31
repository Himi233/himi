/**
 * Narrow `src/crosscutting/i18n/active-locale.ts` to the configured language in builds.
 *
 * The compatibility `i18n(key)` API used by the remaining legacy theme follows the
 * site configuration language (zh-CN or en). Left alone, both dictionaries end up in
 * the client chunk because the lookup is a runtime expression a bundler cannot see
 * through. New layer code calls `translate(locale, key)` with an explicit locale and
 * does not depend on this replacement.
 *
 * Build only: the dev server keeps the general module, so editing
 * `siteConfig.lang` there does not need a restart.
 */

import { join } from "node:path";
import type { Plugin } from "vite";
import { en } from "../../../src/crosscutting/i18n/dictionaries/en.ts";
import { resolveLocaleName } from "../../../src/crosscutting/i18n/locale-aliases.ts";
import { getTranslation } from "../../../src/crosscutting/i18n/locales.ts";
import { normalisePath } from "../resolve/paths.ts";
import type { ResolvedHimiPaths } from "../types.ts";

export function himiActiveLocale(
	paths: ResolvedHimiPaths,
	/** `siteConfig.lang` as the integration loaded it. */
	lang: string | undefined,
): Plugin {
	const target = normalisePath(join(paths.packageSrc, "crosscutting", "i18n", "active-locale.ts"));
	const locale = resolveLocaleName(lang);
	const translation = getTranslation(locale);
	const dictionary = locale === "en" ? { file: "en.ts", exportName: "en" } : { file: "zh-CN.ts", exportName: "zhCN" };
	const fallback = Object.fromEntries(
		Object.entries(en).filter(
			([key]) =>
				typeof translation[key as keyof typeof translation] !== "string",
		),
	);

	return {
		name: "himi:active-locale",
		enforce: "pre",
		apply: "build",
		load(id) {
			const queryStart = id.indexOf("?");
			const path = queryStart === -1 ? id : id.slice(0, queryStart);
			if (normalisePath(path) !== target) return null;
			// A relative specifier, so it resolves from the replaced file and
			// passes through the override system like any other theme import.
			return (
				`import { ${dictionary.exportName} } from "./dictionaries/${dictionary.file}";\n` +
				`export function getActiveTranslation() {\n\treturn ${dictionary.exportName};\n}\n` +
				`const fallback = ${JSON.stringify(fallback)};\n` +
				"export function getFallbackTranslation(key) {\n\treturn Object.hasOwn(fallback, key) ? fallback[key] : key;\n}\n"
			);
		},
	};
}
