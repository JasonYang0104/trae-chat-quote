/**
 * createQuoteCommandHandler · 命令编排逻辑。
 * 零 vscode 依赖：所有副作用（剪贴板/提示/读配置）通过 deps 注入，便于单测 mock。
 * extension.ts 在激活时把真实 vscode API 适配成 QuoteCommandDeps 传入。
 */
import { formatQuote, isQuote } from "./quote";

export type QuoteCommandDeps = {
  readClipboard: () => PromiseLike<string>;
  writeClipboard: (text: string) => PromiseLike<void>;
  showInfo: (msg: string) => void;
  showWarning: (msg: string) => void;
  getSourceLabel: () => string;
};

const MSG_EMPTY =
  "没有可引用的文本。请先在 AI 回复里选中并 Cmd+C 复制，再触发本命令。";
const MSG_SUCCESS =
  "已整理为引用并复制到剪贴板，去 Trae 输入框 Cmd+V 粘贴即可继续追问。";
const MSG_READ_FAIL = "读取剪贴板失败，请重试。";
const MSG_ALREADY_QUOTE = "剪贴板已经是引用格式，无需重复整理。";
const MSG_WRITE_FAIL = "写入剪贴板失败，请重试。";

/** 返回一个可被命令/状态栏/快捷键复用的异步处理函数。 */
export function createQuoteCommandHandler(
  deps: QuoteCommandDeps
): () => Promise<void> {
  return async () => {
    let clipboardText: string;
    try {
      clipboardText = await deps.readClipboard();
    } catch {
      deps.showWarning(MSG_READ_FAIL);
      return;
    }

    const result = formatQuote(clipboardText, {
      sourceLabel: deps.getSourceLabel(),
    });

    if (!result.ok) {
      deps.showWarning(MSG_EMPTY);
      return;
    }
    if (isQuote(clipboardText)) {
      deps.showInfo(MSG_ALREADY_QUOTE);
      return;
    }

    await deps.writeClipboard(result.text);
    deps.showInfo(MSG_SUCCESS);
  };
}

/** 模式 B 自动捕获的依赖：拿到一段刚复制的文本，整理后写回并登记防循环。 */
export type AutoCaptureDeps = {
  writeClipboard: (text: string) => PromiseLike<void>;
  getSourceLabel: () => string;
  /** 把写回的引用值登记给 watcher，避免它把结果当成新复制（自触发）。 */
  notifyWritten: (text: string) => void;
  showWarning: (msg: string) => void;
  /**
   * 当前 IDE 窗口是否为焦点窗口。
   * 系统剪贴板是全局共享的，无法分辨复制来自哪个 App/窗口；
   * 仅在本窗口聚焦时才改写，可避免误伤其他窗口/其他 App 里的复制。
   */
  isWindowFocused: () => boolean;
};

/**
 * 返回一个"捕获处理器"：watcher 检测到新复制文本时调用。
 * 窗口未聚焦 → 直接忽略（不碰其他窗口/App 的复制）。
 * 空白文本 → 忽略；正常文本 → 整理为引用、写回剪贴板、并登记防循环。
 */
export function createAutoCaptureHandler(
  deps: AutoCaptureDeps
): (capturedText: string) => Promise<void> {
  return async (capturedText: string) => {
    if (!deps.isWindowFocused()) {
      return;
    }
    if (isQuote(capturedText)) {
      return;
    }
    const result = formatQuote(capturedText, {
      sourceLabel: deps.getSourceLabel(),
    });
    if (!result.ok) {
      return;
    }
    try {
      await deps.writeClipboard(result.text);
    } catch {
      deps.showWarning(MSG_WRITE_FAIL);
      return;
    }
    deps.notifyWritten(result.text);
  };
}
