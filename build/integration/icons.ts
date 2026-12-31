import { extname, join } from "node:path";
import type { Plugin } from "vite";
import {
	buildIconCollections,
	ICON_COLLECTIONS_ID,
	SOURCE_EXTENSIONS,
} from "./vite/icon/collections.ts";

const RESOLVED_ID = `\0${ICON_COLLECTIONS_ID}`;

export function himiIcons(src: string, logger?: { warn: (message: string) => void }): Plugin {
	const roots = [src];
	const localIconDir = join(src, "icons");
	const reported = new Set<string>();
	let isBuild = false;
	let code = "export const localIconCollections = [];\n";

	const generate = (): boolean => {
		try {
			const result = buildIconCollections({ roots, localIconDir });
			for (const { icon, file } of result.unknown) {
				if (reported.has(icon)) continue;
				reported.add(icon);
				logger?.warn(`Unknown icon ${icon} (referenced in ${file}) is skipped.`);
			}
			const changed = result.code !== code;
			code = result.code;
			return changed;
		} catch (error) {
			const message = `[himi] icon collection generation failed: ${
				error instanceof Error ? error.message : String(error)
			}`;
			if (isBuild) throw new Error(message, { cause: error });
			logger?.warn(message);
			return false;
		}
	};

	return {
		name: "himi:icons",
		enforce: "pre",
		configResolved(config) {
			isBuild = config.command === "build";
		},
		resolveId(source) {
			return source === ICON_COLLECTIONS_ID ? RESOLVED_ID : null;
		},
		load(id) {
			return id === RESOLVED_ID ? code : null;
		},
		buildStart() {
			generate();
		},
		configureServer(server) {
			server.watcher.on("all", (_event, file) => {
				if (!SOURCE_EXTENSIONS.has(extname(file))) return;
				if (!file.replace(/\\/g, "/").startsWith(`${src.replace(/\\/g, "/")}/`)) return;
				if (generate()) {
					for (const environment of Object.values(server.environments)) {
						const module = environment.moduleGraph.getModuleById(RESOLVED_ID);
						if (module) environment.reloadModule(module);
					}
					server.environments.client.hot.send({ type: "full-reload" });
				}
			});
		},
	};
}
