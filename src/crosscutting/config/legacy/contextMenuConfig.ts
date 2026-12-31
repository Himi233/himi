import type { ContextMenuConfig } from "@/shared/types/contextMenuConfig";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

/** Optional desktop context-menu enhancement. */
export const contextMenuConfig: ContextMenuConfig = withUserConfig(
	"contextMenu",
	{
		enable: true,
		actions: ["copySelection", "backToTop", "sharePageLink"],
	},
);
