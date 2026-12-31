/**
 * 兼容出口：字体配置已迁至 `crosscutting/site/fonts.ts`（S2 PR-F2a）。
 * 保留本路径供构建集成与字体预算脚本继续按配置模块名加载。
 */
export {
	fontConfig,
	resolveFontOptions,
	resolvedFontOptions,
} from "../../site/fonts.ts";
