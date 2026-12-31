import type { AboutConfig } from "../../../shared/types/aboutConfig.ts";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

export const aboutConfig: AboutConfig = withUserConfig("about", {
	enable: true,
	title: "$t:about",
	description: "$t:about",
});
