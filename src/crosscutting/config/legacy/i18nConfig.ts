import type { I18nConfig } from "../../../shared/types/i18nConfig.ts";
import { withUserConfig } from "../../../shared/utils/config-overlay.ts";

export const i18nConfig: I18nConfig = withUserConfig("i18n", {});
