/**
 * 内容数据条目类型（restore-theme 兼容层）。
 * 这些类型原先由内容数据文件（src/data/anime.ts、compass.ts、friends.ts）导出；
 * 为保证 CI 夹具（纯 JS 语法的极简数据）与真实内容两种来源都能通过类型检查，
 * 在此集中声明；真实内容数据仍由 himi-content 经 scripts/theme/sync.mjs 物化。
 */
import type { AnimeIdentity } from "./animeConfig.ts";

/** 收藏状态（Bangumi 领域通行五态） */
export type AnimeStatus = "watching" | "completed" | "planned" | "onHold" | "dropped";

export interface AnimeItem {
	title: string;
	/** 封面图地址（相对 /public 或绝对 URL）；省略 = 渐变占位 */
	cover?: string;
	/** 条目外链（Bangumi/官方站等）；省略则封面不可点 */
	link?: string;
	status: AnimeStatus;
	/** 个人评分 0-10 */
	rating: number;
	/** 追番进度：已看 / 总集数（未知时可选省略） */
	progress?: { watched: number; total: number };
	/** 一句话感想 */
	description?: string;
	/** 放送年份（展示用） */
	year: string;
	/** 制作公司 */
	studio?: string;
	/** 题材标签 */
	genres: string[];
	/** 观看时间段（年-月） */
	period?: { start: string; end: string };
	/** 条目来源身份标识（可选，用于跨源去重与归档） */
	identity?: AnimeIdentity;
}

/** 单条站点记录（罗盘） */
export interface CompassEntry {
	label: string;
	href: string;
	note?: string;
	icon?: string;
	image?: string;
}

/** 罗盘分组 */
export interface CompassShelf {
	key: string;
	name: string;
	icon?: string;
	blurb?: string;
	entries: CompassEntry[];
}

/** 友情链接条目 */
export interface FriendItem {
	id: number;
	title: string;
	imgurl: string;
	desc: string;
	siteurl: string;
	tags: string[];
}
