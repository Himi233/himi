import type { MomentsConfig } from "../../../shared/types/momentsConfig.ts";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

export const momentsConfig: MomentsConfig = withUserConfig("moments", {
	enable: false,
	title: "$t:moments",
	description: "$t:momentsBanner",
});
