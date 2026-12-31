import type { AlbumsConfig } from "../../../shared/types/albumsConfig.ts";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

export const albumsConfig: AlbumsConfig = withUserConfig("albums", {
	enable: false,
	title: "$t:albums",
	description: "$t:albumsBanner",
});
