import { packMasonry, setupMasonry } from "./masonry";

export type PostListMode = "list" | "grid";

const MODE_KEY = "post-list-mode";
const MODE_CLASS: Record<PostListMode, string> = {
  list: "m3e-post-list--list",
  grid: "m3e-post-list--grid",
};

export type PreferenceReader = Pick<Storage, "getItem">;

/** 只返回访客显式保存的有效偏好；没有偏好时保留 SSR 渲染的站点默认。 */
export function readStoredPostListMode(
  storage: PreferenceReader | null = typeof localStorage === "undefined" ? null : localStorage,
): PostListMode | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(MODE_KEY);
    return value === "list" || value === "grid" ? value : null;
  } catch {
    return null;
  }
}

export function applyStoredPostListMode(container: HTMLElement | null): void {
  if (!container) return;
  const mode = readStoredPostListMode();
  if (!mode) return;
  container.classList.remove(MODE_CLASS.list, MODE_CLASS.grid);
  container.classList.add(MODE_CLASS[mode]);
  container.dataset.layoutMode = mode;
}

/**
 * 保持旧 Layout 的 post-list 生命周期：内容替换后重新应用访客偏好、
 * 重新建立 ResizeObserver，并在字体就绪后重排瀑布流。
 */
export function bindPostListLayout(): void {
  let disconnectPostList: (() => void) | undefined;

  const syncPostList = () => {
    disconnectPostList?.();
    disconnectPostList = undefined;
    const container = document.getElementById("post-list");
    if (!container) return;
    applyStoredPostListMode(container);
    disconnectPostList = setupMasonry(container);
    void document.fonts?.ready.then(() => {
      if (container.isConnected) packMasonry(container);
    });
  };

  document.addEventListener("swup:content:replace", syncPostList);
  syncPostList();
}
