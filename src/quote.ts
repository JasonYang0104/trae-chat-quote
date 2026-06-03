/**
 * formatQuote · 剪贴板引用体验的业务逻辑核心。
 * 纯函数，零 vscode 依赖，可在纯 Node 下单测覆盖。
 */

export type FormatQuoteOptions = {
  /** 引用块头部显示的来源标签，例如 "Agent 回复"。 */
  sourceLabel: string;
};

export type FormatQuoteResult =
  | { ok: true; text: string }
  | { ok: false; reason: "empty" };

/**
 * 把一段（来自剪贴板的）文本整理成带来源标记的 Markdown 引用块。
 *
 * 输出形态：
 *   > [引用 · <sourceLabel>]
 *   > 第一行
 *   > 第二行
 *   <空行>
 *
 * - 多行/内部空行均加 `> ` 前缀，保证 blockquote 渲染不断裂。
 * - 末尾留一个空行，光标粘贴后可直接接着写问题。
 * - 输入为空或纯空白时返回 { ok:false }，调用方据此不覆盖剪贴板。
 */
export function formatQuote(
  input: string,
  options: FormatQuoteOptions
): FormatQuoteResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: "empty" };
  }

  // CRLF / CR 归一化为 LF，避免残留 \r
  const normalized = trimmed.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  const header = `> [引用 · ${options.sourceLabel}]`;
  const body = normalized
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  // 末尾一个空行：以 \n\n 结尾
  return { ok: true, text: `${header}\n${body}\n\n` };
}

/**
 * 判断一段文本是否已是本扩展产出的引用格式（头部为 `> [引用 · ...]`）。
 * 用于避免对已经引用化的剪贴板内容再次包裹。
 */
export function isQuote(text: string): boolean {
  return /^>\s\[引用 · /.test(text.trimStart());
}
