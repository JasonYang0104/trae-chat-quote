import { test } from "node:test";
import assert from "node:assert/strict";
import { createAutoCaptureHandler, AutoCaptureDeps } from "../src/handler";

function makeDeps(label = "Agent 回复", focused = true) {
  const calls = {
    written: [] as string[],
    registered: [] as string[],
    warning: [] as string[],
  };
  const deps: AutoCaptureDeps = {
    writeClipboard: async (text: string) => { calls.written.push(text); },
    getSourceLabel: () => label,
    notifyWritten: (text: string) => { calls.registered.push(text); },
    isWindowFocused: () => focused,
    showWarning: (msg: string) => { calls.warning.push(msg); },
  };
  return { deps, calls };
}

// A1：捕获到普通文本 → 改写成引用并写回 + 登记自写入值
test("A1: 捕获文本→改写为引用并写回，且登记防循环", async () => {
  const { deps, calls } = makeDeps();
  await createAutoCaptureHandler(deps)("hello");
  assert.equal(calls.written.length, 1);
  assert.equal(calls.written[0], "> [引用 · Agent 回复]\n> hello\n\n");
  // 写回的值必须登记给 watcher，避免自触发
  assert.deepEqual(calls.registered, [calls.written[0]]);
});

// A2：空/纯空白 → 不写回、不登记、不报错
test("A2: 空白文本不改写不报错", async () => {
  const { deps, calls } = makeDeps();
  await createAutoCaptureHandler(deps)("   \n  ");
  assert.equal(calls.written.length, 0);
  assert.equal(calls.registered.length, 0);
});

// A3：使用注入的来源标签
test("A3: 使用注入的来源标签", async () => {
  const { deps, calls } = makeDeps("第7轮回复");
  await createAutoCaptureHandler(deps)("x");
  assert.equal(calls.written[0].includes("[引用 · 第7轮回复]"), true);
});

// A4：窗口未聚焦 → 不改写（避免误伤其他窗口/其他 App 的复制）
test("A4: 窗口未聚焦时不改写、不登记", async () => {
  const { deps, calls } = makeDeps("Agent 回复", false);
  await createAutoCaptureHandler(deps)("hello");
  assert.equal(calls.written.length, 0);
  assert.equal(calls.registered.length, 0);
});

// A5：窗口聚焦 → 正常改写
test("A5: 窗口聚焦时正常改写", async () => {
  const { deps, calls } = makeDeps("Agent 回复", true);
  await createAutoCaptureHandler(deps)("hello");
  assert.equal(calls.written.length, 1);
});

// A6：已是本扩展引用格式 → 不二次包裹
test("A6: 已引用文本不被自动二次包裹", async () => {
  const { deps, calls } = makeDeps();
  const quoted = "> [引用 · Agent 回复]\n> hello\n\n";
  await createAutoCaptureHandler(deps)(quoted);
  assert.equal(calls.written.length, 0);
  assert.equal(calls.registered.length, 0);
  assert.equal(calls.warning.length, 0);
});

// A7：写剪贴板失败 → 不抛未捕获错误，不登记失败值
test("A7: 自动写回失败时给出 warning 且不登记防循环值", async () => {
  const { deps, calls } = makeDeps();
  deps.writeClipboard = async () => {
    throw new Error("write failed");
  };
  await assert.doesNotReject(async () => {
    await createAutoCaptureHandler(deps)("hello");
  });
  assert.equal(calls.registered.length, 0);
  assert.equal(calls.warning.length, 1);
});
