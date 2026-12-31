import { type Locale, translate } from "@/crosscutting/i18n";
import { showSnackbar } from "./events";

/**
 * 复制文本。优先使用异步 Clipboard API；不可用或被拒绝时回退到临时的
 * textarea + execCommand("copy")，与旧菜单复制选区的能力保持一致。
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 权限拒绝 / 非安全上下文：继续尝试旧式回退。
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  try {
    document.body.append(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

/**
 * 复制当前页面链接，并通过 Snackbar 事件给出成功/失败反馈。
 * 调用方负责传入当前 locale（文案由 i18n 字典提供）。
 */
export async function copyPageLink(locale: Locale, href?: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const ok = await copyText(href ?? window.location.href);
  if (ok) {
    showSnackbar(translate(locale, "copySuccess"), { icon: "material-symbols:link-rounded" });
  } else {
    showSnackbar(translate(locale, "copyFailed"));
  }
  return ok;
}
