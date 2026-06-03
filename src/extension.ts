/**
 * extension.ts · VS Code 扩展入口（薄壳）。
 * 职责：注册命令、状态栏，把真实 vscode API 适配成各 handler 的 deps。
 * 可测逻辑均已下沉到 quote.ts / handler.ts / watcher.ts。
 */
import * as vscode from "vscode";
import {
  createQuoteCommandHandler,
  createAutoCaptureHandler,
  QuoteCommandDeps,
  AutoCaptureDeps,
} from "./handler";
import { ClipboardWatcher } from "./watcher";
import { isQuote } from "./quote";

const COMMAND_QUOTE = "traeChatQuote.quoteFromClipboard";
const COMMAND_TOGGLE = "traeChatQuote.toggleAutoCapture";
const CONFIG_NS = "traeChatQuote";

function getSourceLabel(): string {
  return vscode.workspace
    .getConfiguration(CONFIG_NS)
    .get<string>("sourceLabel", "Agent 回复");
}

function buildQuoteDeps(): QuoteCommandDeps {
  return {
    readClipboard: () => vscode.env.clipboard.readText(),
    writeClipboard: (text) => vscode.env.clipboard.writeText(text),
    showInfo: (msg) => void vscode.window.showInformationMessage(msg),
    showWarning: (msg) => void vscode.window.showWarningMessage(msg),
    getSourceLabel,
  };
}

export function activate(context: vscode.ExtensionContext): void {
  // ---- v0：手动整理命令（保留，仍可用）----
  const manualHandler = createQuoteCommandHandler(buildQuoteDeps());
  context.subscriptions.push(
    vscode.commands.registerCommand(COMMAND_QUOTE, () => manualHandler())
  );

  // ---- v2 模式 B：剪贴板自动监听 ----
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
  );
  statusBarItem.command = COMMAND_TOGGLE;
  context.subscriptions.push(statusBarItem);

  const watcher = new ClipboardWatcher(
    {
      readClipboard: () => vscode.env.clipboard.readText(),
      schedule: (fn, ms) => {
        const id = setInterval(fn, ms);
        return { dispose: () => clearInterval(id) };
      },
      // 开启时已在剪贴板的内容：若已是引用格式则跳过，否则首个 poll 会捕获它
      //（支持"先选中文字再开启"）。
      isAlreadyProcessed: (text) => isQuote(text),
    },
    {
      pollIntervalMs: vscode.workspace
        .getConfiguration(CONFIG_NS)
        .get<number>("pollIntervalMs", 400),
      onCapture: (text) => void autoHandler(text),
    }
  );
  context.subscriptions.push({ dispose: () => watcher.stop() });

  const autoDeps: AutoCaptureDeps = {
    writeClipboard: (text) => vscode.env.clipboard.writeText(text),
    getSourceLabel,
    notifyWritten: (text) => watcher.notifyWritten(text),
    showWarning: (msg) => void vscode.window.showWarningMessage(msg),
    // 仅在本 IDE 窗口聚焦时才改写：系统剪贴板全局共享，无法分辨复制来源，
    // 用焦点闸门避免误伤其他窗口/其他 App 里的复制。
    isWindowFocused: () => vscode.window.state.focused,
  };
  const autoHandler = createAutoCaptureHandler(autoDeps);

  function renderStatusBar(): void {
    if (watcher.isRunning()) {
      statusBarItem.text = "$(circle-large-filled) 引用监听中";
      statusBarItem.backgroundColor = new vscode.ThemeColor(
        "statusBarItem.warningBackground"
      );
      statusBarItem.tooltip =
        "剪贴板引用监听已开启：本 IDE 窗口聚焦时，复制内容会自动整理成引用。用完请点击或按 Cmd+' 关闭。";
    } else {
      statusBarItem.text = "$(circle-slash) 引用:关";
      statusBarItem.backgroundColor = undefined;
      statusBarItem.tooltip =
        "剪贴板引用监听已关闭。点击开启后，只在本 IDE 窗口聚焦时改写剪贴板。";
    }
    statusBarItem.show();
  }

  async function toggle(): Promise<void> {
    if (watcher.isRunning()) {
      watcher.stop();
      vscode.window.showInformationMessage("引用监听已关闭。");
    } else {
      let baseline: string;
      try {
        baseline = await vscode.env.clipboard.readText();
      } catch {
        vscode.window.showWarningMessage("读取剪贴板失败，引用监听未开启。");
        return;
      }
      watcher.start(baseline);
      vscode.window.showInformationMessage(
        "引用监听已开启：本 IDE 窗口聚焦时，复制内容会自动整理成引用；用完请按 Cmd+' 关闭。"
      );
    }
    renderStatusBar();
  }

  context.subscriptions.push(
    vscode.commands.registerCommand(COMMAND_TOGGLE, () => toggle())
  );

  renderStatusBar(); // 初始：默认关闭
}

export function deactivate(): void {
  // 资源通过 context.subscriptions 自动释放。
}
