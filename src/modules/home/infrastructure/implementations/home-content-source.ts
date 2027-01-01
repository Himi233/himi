import { profileConfig, resolveContentAssetUrl, siteConfig } from "@/crosscutting/content";
import type { IHomeContentSource } from "../../application/ports";
import type { HomeContent } from "../../domain/model";

/** 本地内容实现：读取 himi-content 物化配置并解析资源 URL。 */
export function createHomeContentSource(): IHomeContentSource {
  return {
    load(): HomeContent {
      const homeText = siteConfig.banner?.homeText;
      const images = siteConfig.banner?.images;
      const desktopUrl = images?.desktop === undefined ? undefined : resolveContentAssetUrl(images.desktop);
      const mobileUrl = images?.mobile === undefined ? undefined : resolveContentAssetUrl(images.mobile);

      return {
        banner: {
          title: homeText?.title ?? siteConfig.title,
          lines: homeText?.subtitle ?? [siteConfig.subtitle],
          ...(desktopUrl === undefined ? {} : { desktopUrl }),
          ...(mobileUrl === undefined ? {} : { mobileUrl }),
        },
        profile: {
          name: profileConfig.name,
          bio: profileConfig.bio,
          avatarUrl: resolveContentAssetUrl(profileConfig.avatar),
          links: profileConfig.links.map((link) => ({
            name: link.name,
            url: link.url,
            ...(link.icon === undefined ? {} : { icon: link.icon }),
          })),
        },
      };
    },
  };
}
