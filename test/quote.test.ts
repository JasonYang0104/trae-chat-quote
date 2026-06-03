import { test } from "node:test";
import assert from "node:assert/strict";
import { formatQuote, isQuote } from "../src/quote";

const LABEL = "Agent 回复";

// U1 单行普通文本
test("U1: 单行文本整理为带来源标记的引用块", () => {
  const r = formatQuote("Daemon 常驻进程", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(
    r.ok && r.text,
    "> [引用 · Agent 回复]\n> Daemon 常驻进程\n\n"
  );
});

// U2 多行文本每行加前缀
test("U2: 多行文本每行都有 > 前缀", () => {
  const r = formatQuote("a\nb\nc", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(
    r.ok && r.text,
    "> [引用 · Agent 回复]\n> a\n> b\n> c\n\n"
  );
});

// U3 空串返回 empty
test("U3: 空串返回 ok:false reason:empty", () => {
  const r = formatQuote("", { sourceLabel: LABEL });
  assert.deepEqual(r, { ok: false, reason: "empty" });
});

// U4 纯空白返回 empty
test("U4: 纯空白返回 ok:false reason:empty", () => {
  const r = formatQuote("  \n\t ", { sourceLabel: LABEL });
  assert.deepEqual(r, { ok: false, reason: "empty" });
});

// U5 首尾空白被 trim
test("U5: 首尾空白被 trim", () => {
  const r = formatQuote("  hi  ", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.text, "> [引用 · Agent 回复]\n> hi\n\n");
});

// U6 文本内部空行也加前缀
test("U6: 内部空行也加 > 前缀，blockquote 不断裂", () => {
  const r = formatQuote("a\n\nb", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(
    r.ok && r.text,
    "> [引用 · Agent 回复]\n> a\n> \n> b\n\n"
  );
});

// U7 自定义来源标签
test("U7: 使用自定义来源标签", () => {
  const r = formatQuote("x", { sourceLabel: "第7轮回复" });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.text.startsWith("> [引用 · 第7轮回复]\n"), true);
});

// U8 末尾恰好一个空行
test("U8: 输出以一个空行结尾（\\n\\n）", () => {
  const r = formatQuote("anything", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.text.endsWith("\n\n"), true);
  assert.equal(r.ok && r.text.endsWith("\n\n\n"), false);
});

// U9 CRLF 换行归一化
test("U9: CRLF 归一化，不残留 \\r", () => {
  const r = formatQuote("a\r\nb", { sourceLabel: LABEL });
  assert.equal(r.ok, true);
  assert.equal(r.ok && r.text.includes("\r"), false);
  assert.equal(r.ok && r.text, "> [引用 · Agent 回复]\n> a\n> b\n\n");
});

// U10 isQuote 识别引用格式
test("U10: isQuote 识别本扩展产出的引用", () => {
  const quoted = formatQuote("hi", { sourceLabel: LABEL });
  assert.equal(quoted.ok && isQuote(quoted.text), true);
  assert.equal(isQuote("普通文本"), false);
  assert.equal(isQuote("> 普通 blockquote 但非本扩展引用"), false);
  assert.equal(isQuote(""), false);
});
