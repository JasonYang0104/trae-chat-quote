import { test } from "node:test";
import assert from "node:assert/strict";
import { ClipboardWatcher } from "../src/watcher";
import { createAutoCaptureHandler, AutoCaptureDeps } from "../src/handler";

/**
 * 复现「关闭后再开启失效」：把 watcher 与真实 autoHandler 接起来，
 * 模拟系统剪贴板，跑 开→捕获→关→再开→再捕获 的完整循环。
 */
function makeRig() {
  let clip = "";
  let focused = true;
  let scheduled: (() => void) | null = null;

  const watcher = new ClipboardWatcher(
    {
      readClipboard: async () => clip,
      schedule: (fn) => {
        scheduled = fn;
        return { dispose: () => { scheduled = null; } };
      },
    },
    {
      pollIntervalMs: 400,
      onCapture: (text) => void autoHandler(text),
    }
  );

  const autoDeps: AutoCaptureDeps = {
    writeClipboard: async (text) => { clip = text; },
    getSourceLabel: () => "Agent 回复",
    notifyWritten: (text) => watcher.notifyWritten(text),
    isWindowFocused: () => focused,
  };
  const autoHandler = createAutoCaptureHandler(autoDeps);

  return {
    watcher,
    setClipboard: (v: string) => { clip = v; },
    getClipboard: () => clip,
    tick: async () => { if (scheduled) await (scheduled as () => unknown)(); },
  };
}

// R1：开→复制→变引用；关；再开→复制→应当再次变引用
test("R1: 关闭后再开启，仍能正常捕获改写", async () => {
  const rig = makeRig();

  // 第一次开启
  rig.watcher.start(rig.getClipboard());
  rig.setClipboard("hello");
  await rig.tick();
  assert.equal(rig.getClipboard(), "> [引用 · Agent 回复]\n> hello\n\n", "第一次应改写成功");

  // 关闭
  rig.watcher.stop();

  // 再次开启：baseline = 当前剪贴板（上一次的引用）
  rig.watcher.start(rig.getClipboard());
  rig.setClipboard("world");
  await rig.tick();
  assert.equal(
    rig.getClipboard(),
    "> [引用 · Agent 回复]\n> world\n\n",
    "再次开启后应能再次改写"
  );
});

// R2：关闭后再开启，复制与上一次相同的文本，也应能改写
test("R2: 再开启后复制相同文本仍能改写", async () => {
  const rig = makeRig();

  rig.watcher.start(rig.getClipboard());
  rig.setClipboard("same");
  await rig.tick();
  const firstQuote = rig.getClipboard();
  assert.equal(firstQuote, "> [引用 · Agent 回复]\n> same\n\n");

  rig.watcher.stop();
  rig.watcher.start(rig.getClipboard());
  rig.setClipboard("same"); // 复制同样的原文
  await rig.tick();
  assert.equal(rig.getClipboard(), "> [引用 · Agent 回复]\n> same\n\n", "相同原文也应改写");
});

// R3：模拟真机最易触发的序列——剪贴板在关闭期间被外部改回了"上次的引用值"，
// 再开启后复制新内容，不能因为 lastWritten 残留而被误判为自写入跳过。
test("R3: lastWritten 不跨开启残留", async () => {
  const rig = makeRig();

  rig.watcher.start("");
  rig.setClipboard("hello");
  await rig.tick();
  const quoteA = rig.getClipboard(); // 引用A，且 lastWritten=引用A
  assert.equal(quoteA, "> [引用 · Agent 回复]\n> hello\n\n");

  rig.watcher.stop();

  // 再开启，baseline 仍是引用A
  rig.watcher.start(quoteA);
  // 用户复制的新文本，碰巧扩展整理后又等于 quoteA（复制了同样的 hello）
  rig.setClipboard("hello");
  await rig.tick();
  // 期望：被改写（剪贴板从 "hello" 变成引用A），而不是因 lastWritten 残留被跳过
  assert.equal(rig.getClipboard(), quoteA, "复制相同内容再开启时不应被误跳过");
});
