import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { siteConfig } from "../../src/crosscutting/site/site-config.ts";
import { buildFontDeclarations } from "./fonts.ts";
import { himiIcons } from "./icons.ts";

const swupOptions = {
	theme: false as const,
	ignore: ['a[href="#"]'],
	animationClass: "transition-swup-",
	containers: ["main", "#toc"],
	smoothScrolling: true,
	cache: true,
	preload: true,
	accessibility: true,
	updateHead: {
		awaitAssets: false,
		persistTags:
			"link[rel=stylesheet]:not([data-swup-optional]), style:not([data-swup-optional])",
	},
	updateBodyClass: false,
	globalInstance: true,
};

const swupForwardOptions = {
	animateHistoryBrowsing: false,
	skipPopStateHandling: (event: { state?: { url?: string } }): boolean =>
		Boolean(event.state?.url?.includes("#")),
};

function svelteCompilerOptions(isDev: boolean) {
	return {
		cssHash: ({ css, hash }: { css: string; hash: (s: string) => string }) =>
			`svelte-${hash(css)}`,
		warningFilter: (): boolean => !isDev,
	};
}

export default function himi(): AstroIntegration {
	return {
		name: "himi",
		hooks: {
			"astro:config:setup": async ({ command, config, updateConfig, logger }) => {
				const projectRoot = fileURLToPath(config.root);
				const src = join(projectRoot, "src");
				const iconifyDist = join(
					dirname(
						createRequire(import.meta.url).resolve("@iconify/svelte/package.json"),
					),
					"dist",
				);
				const [
					{ default: swup },
					{ default: svelte, vitePreprocess },
					{ default: tailwindcss },
				] = await Promise.all([
					import("@swup/astro"),
					import("@astrojs/svelte"),
					import("@tailwindcss/vite"),
				]);
				const fonts = await buildFontDeclarations(projectRoot, {
					subset: command === "build",
				}, {
					info: (message) => logger.info(message),
					warn: (message) => logger.warn(message),
				});

				updateConfig({
					...(siteConfig.site ? { site: siteConfig.site } : {}),
					base: siteConfig.base ?? "/",
					trailingSlash: "always",
					...(fonts ? { fonts: fonts as never } : {}),
					integrations: [
						swup({ ...swupOptions, ...swupForwardOptions }),
						svelte({
							preprocess: [vitePreprocess({ script: true })],
							compilerOptions: svelteCompilerOptions(command === "dev"),
						}),
					],
					vite: {
						resolve: {
							alias: [
								{
									find: "@himi/iconify-offline",
									replacement: join(iconifyDist, "OfflineIcon.svelte"),
								},
								{
									find: "@himi/iconify-offline-functions",
									replacement: join(iconifyDist, "offline-functions.js"),
								},
								{
									find: /^@iconify\/svelte$/,
									replacement: join(src, "shared/ui/atoms/Icon.svelte"),
								},
								{ find: /^@\//, replacement: `${src}/` },
							],
							noExternal: ["@material/material-color-utilities"],
						},
						plugins: [himiIcons(src, logger), tailwindcss()] as never,
						build: {
							minify: "esbuild",
							cssCodeSplit: true,
							cssMinify: "esbuild",
							chunkSizeWarningLimit: 1000,
						},
					},
				});
			},
		},
	};
}
