import { test } from "node:test";
import assert from "node:assert/strict";
import { ClipboardWatcher, WatcherDisposable } from "../src/watcher";
import { isQuote } from "../src/quote";

/** 构造一个可控的 watcher：剪贴板内容可被测试随时改写，schedule 捕获回调供手动触发。 */
function setup(initial: string) {
  let clip = initial;
  const captured: string[] = [];
  let scheduled: (() => void) | null = null;
  let disposed = false;

  const watcher = new ClipboardWatcher(
    {
      readClipboard: async () => clip,
      schedule: (fn: () => void): WatcherDisposable => {
        scheduled = fn;
        return { dispose: () => { disposed = true; scheduled = null; } };
      },
      isAlreadyProcessed: (t: string) => isQuote(t),
    },
    {
      pollIntervalMs: 400,
      onCapture: (text: string) => { captured.push(text); },
    }
  );

  return {
    watcher,
    captured,
    setClipboard: (v: string) => { clip = v; },
    tick: async () => { if (scheduled) await (scheduled as () => unknown)(); },
    isScheduled: () => scheduled !== null,
    isDisposed: () => disposed,
  };
}

// W1：剪贴板出现新文本 → 触发 onCapture
test("W1: 剪贴板变化触发 onCapture", async () => {
  const s = setup("old");
  s.watcher.start("old");
  s.setClipboard("new");
  await s.tick();
  assert.deepEqual(s.captured, ["new"]);
});

// W2：捕获一次后，剪贴板未再变化 → 不重复触发
test("W2: 捕获后剪贴板未变化不重复触发", async () => {
  const s = setup("");
  s.watcher.start("");
  s.setClipboard("hello");
  await s.tick();           // 捕获 hello
  await s.tick();           // 内容未变，不应再捕获
  await s.tick();
  assert.deepEqual(s.captured, ["hello"]);
});

// W3：值等于自写入值 → 跳过（防自触发循环）
test("W3: 自写入值被跳过", async () => {
  const s = setup("base");
  s.watcher.start("base");
  s.watcher.notifyWritten("MY_QUOTE");
  s.setClipboard("MY_QUOTE");
  await s.tick();
  assert.deepEqual(s.captured, []);
});

// W4：同一个新值只捕获一次，不重复触发
test("W4: 同一值只捕获一次", async () => {
  const s = setup("old");
  s.watcher.start("old");
  s.setClipboard("hello");
  await s.tick();
  await s.tick();
  assert.deepEqual(s.captured, ["hello"]);
});

// W5：start 装配轮询，stop 释放它
test("W5: start/stop 生命周期", () => {
  const s = setup("x");
  assert.equal(s.isScheduled(), false);
  s.watcher.start("x");
  assert.equal(s.isScheduled(), true);
  assert.equal(s.watcher.isRunning(), true);
  s.watcher.stop();
  assert.equal(s.isDisposed(), true);
  assert.equal(s.watcher.isRunning(), false);
});

// W6：捕获后用 notifyWritten 登记，改写后的引用不会被二次捕获
test("W6: 捕获→写回登记→不二次捕获", async () => {
  const s = setup("old");
  s.watcher.start("old");
  s.setClipboard("hello");
  await s.tick();                  // 捕获 hello
  s.watcher.notifyWritten("> [引用] hello");
  s.setClipboard("> [引用] hello"); // 模拟扩展把引用写回剪贴板
  await s.tick();                  // 不应再次捕获
  assert.deepEqual(s.captured, ["hello"]);
});

// W7（回归 bug：先选中再开启）：开启时剪贴板已有待引用文本，应被捕获改写，而非被 baseline 永久免疫
test("W7: 开启时已在剪贴板的普通文本应被捕获", async () => {
  const s = setup("我想引用的文字");      // 开启前剪贴板就有这段
  s.watcher.start("我想引用的文字");        // baseline = 这段
  await s.tick();
  assert.deepEqual(s.captured, ["我想引用的文字"], "先选中再开启的内容必须被捕获");
});

// W8：开启时剪贴板已是引用格式（上次残留），不应被二次引用化
test("W8: 开启时已是引用格式的内容不被二次捕获", async () => {
  const quote = "> [引用 · Agent 回复]\n> 旧内容\n\n";
  const s = setup(quote);
  s.watcher.start(quote);
  await s.tick();
  assert.deepEqual(s.captured, [], "已是引用格式不应再次捕获");
});
