import type { CompassConfig } from "../../../shared/types/compassConfig.ts";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

export const compassConfig: CompassConfig = withUserConfig("compass", {
	enable: false,
	title: "$t:compass",
	description: "$t:compassBanner",
});
