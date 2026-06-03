/**
 * ClipboardWatcher · 模式 B（常驻自动改写）的核心。
 * 轮询剪贴板，检测到新文本时回调 onCapture；登记自写入值以杜绝自触发循环。
 * 零 vscode 依赖：定时器与剪贴板读取均通过 deps 注入，便于单测（见 docs/test-plan-v2）。
 */

export type WatcherDisposable = { dispose: () => void };

export type WatcherDeps = {
  readClipboard: () => PromiseLike<string>;
  /** 装配一个周期性回调，返回可释放句柄。extension 侧用 setInterval 实现。 */
  schedule: (fn: () => void, ms: number) => WatcherDisposable;
  /**
   * 判断一段文本是否"已处理过/无需再捕获"（如已是引用格式）。可选。
   * 用于 start 时决定：开启瞬间已在剪贴板的内容，若尚未处理则应被捕获
   * （支持"先选中再开启"），若已是引用格式则跳过（避免二次包裹）。
   */
  isAlreadyProcessed?: (text: string) => boolean;
};

export type WatcherOptions = {
  pollIntervalMs: number;
  /** 检测到剪贴板出现新文本（且非自写入）时回调。 */
  onCapture: (text: string) => void;
};

export class ClipboardWatcher {
  private timer: WatcherDisposable | null = null;
  /** 上一次见过的剪贴板值（已处理过的，不再重复捕获）。 */
  private lastSeen = "";
  /** 扩展自己写回的值，轮询时遇到要跳过，避免把"引用结果"当成新复制。 */
  private lastWritten: string | null = null;

  constructor(
    private readonly deps: WatcherDeps,
    private readonly options: WatcherOptions
  ) {}

  isRunning(): boolean {
    return this.timer !== null;
  }

  /**
   * 开始监听。
   * - 若开启瞬间剪贴板内容尚未处理（不是引用格式），不把它设为 lastSeen，
   *   使首个 poll 能捕获它 —— 支持"先选中文字再开启"。
   * - 若已是引用格式（如上次残留），设为 lastSeen 以跳过，避免二次包裹。
   */
  start(baseline: string): void {
    if (this.timer) {
      return;
    }
    const alreadyProcessed = this.deps.isAlreadyProcessed?.(baseline) ?? false;
    this.lastSeen = alreadyProcessed ? baseline : "";
    this.timer = this.deps.schedule(() => {
      void this.poll();
    }, this.options.pollIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      this.timer.dispose();
      this.timer = null;
    }
  }

  /** 登记一次扩展自身的写回值，使其在随后轮询中被跳过。 */
  notifyWritten(text: string): void {
    this.lastWritten = text;
    this.lastSeen = text;
  }

  /** 单次轮询：读剪贴板，判断是否为需要捕获的新文本。 */
  async poll(): Promise<void> {
    let current: string;
    try {
      current = await this.deps.readClipboard();
    } catch {
      return; // 读失败本轮跳过，不崩溃
    }

    if (current === this.lastSeen) {
      return; // 没变化
    }
    if (this.lastWritten !== null && current === this.lastWritten) {
      this.lastSeen = current; // 是自己写回的引用，记录但不捕获
      return;
    }

    this.lastSeen = current;
    this.options.onCapture(current);
  }
}
