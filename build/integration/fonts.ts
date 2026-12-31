import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { FONT_ROLES } from "../../src/crosscutting/site/font-types.ts";
import { fontConfig, resolvedFontOptions } from "../../src/crosscutting/site/fonts.ts";

interface FontVariantLike {
	file?: string;
	weight?: string | number;
	style?: string;
	source?: string;
	subset?: string;
	unicodeRange?: string[];
}

interface Logger {
	info: (message: string) => void;
	warn: (message: string) => void;
}

const COMMON_SYMBOLS =
	"，。！？；：、‘’“”【】《》（）——…·「」『』〈〉〔〕～￥……^&*+-*/=<>#@~`|\\_";

async function walkFiles(dir: string): Promise<string[]> {
	if (!existsSync(dir)) return [];
	const out: string[] = [];
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...(await walkFiles(full)));
		else if ([".json", ".ts"].includes(extname(entry.name))) out.push(full);
	}
	return out;
}

async function collectSiteText(projectRoot: string): Promise<string> {
	const characters = new Set<string>();
	for (let code = 32; code <= 126; code += 1) {
		characters.add(String.fromCharCode(code));
	}
	for (const char of COMMON_SYMBOLS) characters.add(char);
	const roots = [
		join(projectRoot, "src", "generated", "content"),
		join(projectRoot, "src", "crosscutting", "i18n", "dictionaries"),
	];
	for (const root of roots) {
		for (const file of await walkFiles(root)) {
			const source = await readFile(file, "utf8");
			for (const char of source) {
				if (char.charCodeAt(0) > 31) characters.add(char);
			}
		}
	}
	return [...characters].sort().join("");
}

async function buildFontDeclarations(
	projectRoot: string,
	options: { subset: boolean },
	logger: Logger,
): Promise<unknown[] | null> {
	if (!fontConfig || resolvedFontOptions.mode !== "custom") return null;

	const outputs = new Map<string, string>();
	const localVariants = (fontConfig.fontFamilies ?? [])
		.filter((family) => family.source === "local")
		.flatMap((family) => family.variants ?? [])
		.filter((variant) => Boolean(variant.file)) as Array<
		FontVariantLike & { file: string }
	>;

	if (options.subset && fontConfig.subsetting?.enable && localVariants.length > 0) {
		const charset = await collectSiteText(projectRoot);
		const outDir = join(projectRoot, "src", "assets", "fonts", ".subset");
		await mkdir(outDir, { recursive: true });
		await writeFile(join(outDir, "charset.txt"), charset, "utf8");
		const { default: subsetFont } = await import("subset-font");
		const maxFamilyBytes = fontConfig.budget?.maxFamilyBytes ?? 4 * 1024 * 1024;
		const charsetDigest = createHash("sha256").update(charset).digest("hex");

		for (const variant of localVariants) {
			const source = join(projectRoot, variant.file);
			if (!existsSync(source)) {
				throw new Error(`[himi] Source font file not found: ${variant.file}`);
			}
			const sourceBytes = await readFile(source);
			const digest = createHash("sha256")
				.update(charsetDigest)
				.update(sourceBytes)
				.digest("hex");
			const outputPath = join(
				outDir,
				`${basename(variant.file, extname(variant.file))}-${digest.slice(0, 24)}.subset.woff2`,
			);
			if (!existsSync(outputPath)) {
				const temporary = join(outDir, `${randomUUID()}.tmp`);
				try {
					const buffer = await subsetFont(sourceBytes, charset, {
						targetFormat: "woff2",
					});
					await writeFile(temporary, buffer);
					const size = (await stat(temporary)).size;
					if (size === 0 || size > maxFamilyBytes) {
						throw new Error(
							`[himi] Subset for ${variant.file} is empty or exceeds ${maxFamilyBytes} bytes`,
						);
					}
					await rename(temporary, outputPath);
				} catch (error) {
					await rm(temporary, { force: true }).catch(() => undefined);
					throw error;
				}
			}
			outputs.set(variant.file, outputPath);
		}
		logger.info(`[fonts] subset characters: ${charset.length}`);
	}

	const { fontProviders } = await import("astro/config");
	const declarations: unknown[] = [];
	const hasMonoCjk = Boolean(resolvedFontOptions.roles["mono-cjk"]?.family);
	for (const role of FONT_ROLES) {
		const resolvedRole = resolvedFontOptions.roles[role];
		if (!resolvedRole?.family) continue;
		const fallbackOpts =
			role === "body" || role === "cjk" || (role === "mono" && hasMonoCjk)
				? { fallbacks: [], optimizedFallbacks: false }
				: {};
		const locals = resolvedRole.variants.filter((variant) => variant.source === "local");
		if (locals.length > 0) {
			declarations.push({
				provider: fontProviders.local(),
				name: resolvedRole.family,
				cssVariable: resolvedRole.cssVariable,
				options: {
					variants: locals.map((variant) => {
						const file = variant.file as string;
						const src = outputs.get(file) ?? join(projectRoot, file);
						if (!existsSync(src)) {
							throw new Error(`[himi] Missing font file for "${file}".`);
						}
						return {
							src: [src],
							weight: variant.weight,
							style: variant.style,
							display: resolvedRole.display,
							...(variant.subset ? { subset: variant.subset } : {}),
							...(variant.unicodeRange
								? { unicodeRange: variant.unicodeRange }
								: {}),
						};
					}),
				},
				...fallbackOpts,
			});
		} else if (resolvedRole.variants.some((variant) => variant.source === "fontsource")) {
			declarations.push({
				provider: fontProviders.fontsource(),
				name: resolvedRole.family,
				cssVariable: resolvedRole.cssVariable,
				...fallbackOpts,
			});
		}
	}
	return declarations;
}

export { buildFontDeclarations };
