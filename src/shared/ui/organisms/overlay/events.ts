/**
 * 共享壳层 Snackbar 事件契约。
 *
 * 事件名与旧主题 `shared/utils/snackbar` 保持同一字符串：过渡期旧 Markdown
 * 复制按钮等仍通过旧 helper 派发的事件可继续被新 Snackbar 接收。新代码统一
 * 从这里导入类型与 showSnackbar，不引用旧 utils。
 */
export const SNACKBAR_EVENT = "m3e:snackbar" as const;

export interface SnackbarAction {
  label: string;
  onClick: () => void;
}

export interface SnackbarOptions {
  action?: SnackbarAction;
  icon?: string;
}

export interface SnackbarDetail {
  message: string;
  action?: SnackbarAction;
  icon?: string;
}

/** 派发一条 Snackbar 提示；仅在浏览器环境生效，SSR 下为无操作。 */
export function showSnackbar(message: string, options?: SnackbarOptions): void {
  if (typeof window === "undefined") return;
  const detail: SnackbarDetail = { message };
  if (options?.action) detail.action = options.action;
  if (options?.icon) detail.icon = options.icon;
  window.dispatchEvent(new CustomEvent<SnackbarDetail>(SNACKBAR_EVENT, { detail }));
}
