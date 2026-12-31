import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getPublishedInstant, getUpdatedInstant } from "@utils/content-date";
import { getListedPosts } from "@utils/content-utils";
import { isEncryptedPost } from "@utils/post-encryption";
import { getPostUrl } from "@utils/url-utils";
import sanitizeHtml from "sanitize-html";
import { siteMarkdownProcessor } from "./markdown-processor.mjs";

let renderer:
	| ReturnType<typeof siteMarkdownProcessor.createRenderer>
	| undefined;

export interface FeedPostItem {
	id: string;
	title: string;
	link: string;
	pubDate: Date;
	updated: Date;
	description: string;
	contentHtml: string;
	category?: string;
	tags: string[];
	isEncrypted: boolean;
}

export function escapeXml(value: unknown): string {
	return String(value ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

export function cdata(value: string): string {
	return `<![CDATA[${value.replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;
}

export function sanitizeMdxForFeed(raw: string): string {
	return raw
		.replace(/^import\s+[\s\S]*?['"][^'"]*['"];?\s*$/gm, "")
		.replace(
			/^export\s+(?:const|let|var|function|class|default)\s+[\s\S]*?;/gm,
			"",
		)
		.replace(/<[A-Z][A-Za-z0-9_]*(\s+[^>]*)?\/>/g, "")
		.replace(
			/<[A-Z][A-Za-z0-9_]*(\s+[^>]*)?>([\s\S]*?)<\/[A-Z][A-Za-z0-9_]*>/g,
			"$2",
		)
		.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
		.trim();
}

export function stripInvalidXmlChars(str: string): string {
	return str.replace(
		// biome-ignore lint/suspicious/noControlCharactersInRegex: https://www.w3.org/TR/xml/#charsets
		/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFDD0-\uFDEF\uFFFE\uFFFF]/g,
		"",
	);
}

export async function getFeedPosts(site: URL): Promise<FeedPostItem[]> {
	// 列出版：未列出（hidden）文章不进 RSS/Atom 订阅源
	const blog = await getListedPosts();

	return Promise.all(
		blog.map(async (post) => {
			const isEncrypted = isEncryptedPost(post.data);
			let contentHtml: string;

			if (isEncrypted) {
				const notice = i18n(I18nKey.postRssEncryptedNotice);
				contentHtml = `<p><em>🔒 ${notice}</em></p>`;
			} else {
				const isMdx =
					post.filePath?.endsWith(".mdx") || post.id.endsWith(".mdx");
				const rawContent =
					typeof post.body === "string" ? post.body : String(post.body || "");
				const contentToRender = isMdx
					? sanitizeMdxForFeed(rawContent) || post.data.description || ""
					: rawContent;
				const cleanedContent = stripInvalidXmlChars(contentToRender);
				renderer ??= siteMarkdownProcessor.createRenderer({});
				const { code } = await (await renderer).render(cleanedContent, {
					fileURL: post.filePath
						? pathToFileURL(resolve(post.filePath))
						: undefined,
				});
				contentHtml = sanitizeHtml(code, {
					allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img"]),
					allowedAttributes: {
						...sanitizeHtml.defaults.allowedAttributes,
						img: ["src", "alt", "title", "width", "height"],
					},
				});
			}

			const postUrl = new URL(getPostUrl(post), site).href;
			const pubDate = getPublishedInstant(post.data);
			const updated = getUpdatedInstant(post.data);

			return {
				id: post.id,
				title: isEncrypted ? `🔒 ${post.data.title}` : post.data.title,
				link: postUrl,
				pubDate,
				updated,
				description:
					isEncrypted && post.data.hideHomeContent
						? i18n(I18nKey.postEncryptedSummary)
						: post.data.description || "",
				contentHtml,
				category: post.data.category || undefined,
				tags: post.data.tags || [],
				isEncrypted,
			};
		}),
	);
}
