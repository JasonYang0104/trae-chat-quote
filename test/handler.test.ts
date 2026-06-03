import { test } from "node:test";
import assert from "node:assert/strict";
import { createQuoteCommandHandler, QuoteCommandDeps } from "../src/handler";

/** 构造一个可观测的 mock deps，记录调用。 */
function makeDeps(overrides: Partial<{
  clipboard: string;
  readRejects: boolean;
  sourceLabel: string;
}> = {}): {
  deps: QuoteCommandDeps;
  calls: {
    written: string[];
    info: string[];
    warning: string[];
  };
} {
  const calls = { written: [] as string[], info: [] as string[], warning: [] as string[] };
  const deps: QuoteCommandDeps = {
    readClipboard: async () => {
      if (overrides.readRejects) {
        throw new Error("clipboard read failed");
      }
      return overrides.clipboard ?? "";
    },
    writeClipboard: async (text: string) => {
      calls.written.push(text);
    },
    showInfo: (msg: string) => calls.info.push(msg),
    showWarning: (msg: string) => calls.warning.push(msg),
    getSourceLabel: () => overrides.sourceLabel ?? "Agent 回复",
  };
  return { deps, calls };
}

// H1 正常整理
test("H1: 正常文本被写回剪贴板并提示成功", async () => {
  const { deps, calls } = makeDeps({ clipboard: "hello" });
  await createQuoteCommandHandler(deps)();
  assert.equal(calls.written.length, 1);
  assert.equal(calls.written[0].startsWith("> [引用 · Agent 回复]"), true);
  assert.equal(calls.written[0].includes("> hello"), true);
  assert.equal(calls.info.length, 1);
  assert.equal(calls.warning.length, 0);
});

// H2 空剪贴板不覆盖
test("H2: 空剪贴板不写回，给出 warning", async () => {
  const { deps, calls } = makeDeps({ clipboard: "" });
  await createQuoteCommandHandler(deps)();
  assert.equal(calls.written.length, 0);
  assert.equal(calls.warning.length, 1);
  assert.equal(calls.info.length, 0);
});

// H3 纯空白不覆盖
test("H3: 纯空白剪贴板不写回，给出 warning", async () => {
  const { deps, calls } = makeDeps({ clipboard: "   \n  " });
  await createQuoteCommandHandler(deps)();
  assert.equal(calls.written.length, 0);
  assert.equal(calls.warning.length, 1);
});

// H4 使用注入的来源标签
test("H4: 写回内容使用注入的来源标签", async () => {
  const { deps, calls } = makeDeps({ clipboard: "x", sourceLabel: "自定义" });
  await createQuoteCommandHandler(deps)();
  assert.equal(calls.written[0].includes("[引用 · 自定义]"), true);
});

// H5 读剪贴板抛异常
test("H5: 读剪贴板异常时不抛未捕获错误，给出 warning", async () => {
  const { deps, calls } = makeDeps({ readRejects: true });
  await assert.doesNotReject(async () => {
    await createQuoteCommandHandler(deps)();
  });
  assert.equal(calls.warning.length, 1);
  assert.equal(calls.written.length, 0);
});

// H6 已经是本扩展引用格式 → 不二次包裹、不覆盖剪贴板
test("H6: 已引用文本手动整理时不二次包裹", async () => {
  const quoted = "> [引用 · Agent 回复]\n> hello\n\n";
  const { deps, calls } = makeDeps({ clipboard: quoted });
  await createQuoteCommandHandler(deps)();
  assert.equal(calls.written.length, 0);
  assert.equal(calls.warning.length, 0);
  assert.equal(calls.info.length, 1);
});
