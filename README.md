# Quote-for-Trae · 会话片段引用

![GitHub release](https://img.shields.io/github/v/release/JasonYang0104/Quote-for-Trae?style=flat-square)
![Tests](https://img.shields.io/badge/tests-34%2F34-1B365D?style=flat-square)
![VS%20Code](https://img.shields.io/badge/VS%20Code-Extension-1B365D?style=flat-square)
![License](https://img.shields.io/badge/license-not%20specified-lightgrey?style=flat-square)

把你在 Trae AI 回复里选中的文本，整理成带来源标记的 Markdown 引用块，再粘回输入框继续追问。

```markdown
> [引用 · Agent 回复]
> 你选中的内容……
```

它解决的是一个很小但高频的问题：想追问 AI 回复里的某一段时，不用再手动拼 `>` 引用、来源标签和换行格式。

## 30 秒开始

1. 打开 [v0.2.5 Release](https://github.com/JasonYang0104/Quote-for-Trae/releases/tag/v0.2.5)。
2. 下载 `quote-for-trae-0.2.5.vsix`。
3. 在 Trae / VS Code 左侧打开扩展面板。
4. 点击扩展面板右上角 `...` → `Install from VSIX... / 从 VSIX 安装...`。
5. 选择刚下载的 `.vsix` 文件，安装后 Reload 窗口。

安装好后，推荐先试这一条路径：

```text
Cmd+' 开启引用监听 → 复制 AI 回复中的一段 → Cmd+V 粘贴到输入框 → Cmd+' 关闭引用监听
```

## 适合谁

- 你经常在 Trae 里针对 AI 回复的某一段继续追问。
- 你希望引用内容发送后仍然留在消息正文里，方便回看。
- 你接受通过剪贴板中转来获得更顺手的引用体验。
- 你知道监听剪贴板有隐私风险，愿意在需要时开启、用完关闭。

## 使用方式

### 方式一：自动监听，推荐日常用

这是最省操作的方式。

1. 按 `Cmd+'`，或点击状态栏的 `引用:关`。
2. 状态栏变成醒目的 `引用监听中`。
3. 在 AI 回复里选中一段文本，按 `Cmd+C`。
4. 剪贴板会自动变成引用格式。
5. 回到 Trae 输入框，按 `Cmd+V` 粘贴。
6. 用完再次按 `Cmd+'` 关闭监听。

连续引用三段时，只需要开一次监听，后面连续复制和粘贴即可，不需要每段都额外触发命令。

### 方式二：手动整理，安全兜底

不想开启监听时，用这个方式。

1. 在 AI 回复里选中文本，按 `Cmd+C`。
2. 打开命令面板 `Cmd+Shift+P`。
3. 运行 `Trae 引用：把剪贴板文本整理为引用`。
4. 回到 Trae 输入框，按 `Cmd+V` 粘贴。

## 隐私与边界

自动监听开启期间，扩展会读取并改写剪贴板内容。为降低误伤，它只在当前 IDE 窗口处于焦点时改写；切到浏览器、密码管理器或其他 App 后复制内容，不应被改写。

仍然建议遵守两条规则：

- 只在需要引用 Trae 回复时开启。
- 用完马上关闭。

这个扩展做不到以下事情：

- 不能在 Trae 聊天气泡里加右键 `引用` 菜单。
- 不能自动把引用文本写进 Trae 输入框。
- 拿不到来源 message ID，所以不能点击引用跳回原文。

原因是外部 VS Code 扩展无法访问 Trae 聊天 webview 的内部 DOM 和 composer 状态。本项目只使用公开、稳定的 VS Code API 和系统剪贴板。

## 配置

| 配置项 | 默认值 | 说明 |
|---|---:|---|
| `traeChatQuote.sourceLabel` | `Agent 回复` | 引用块头部的来源标签 |
| `traeChatQuote.pollIntervalMs` | `400` | 自动监听轮询间隔，越小越灵敏但越耗电 |
| `traeChatQuote.showStatusBarButton` | `true` | 是否显示状态栏开关按钮 |

快捷键可以在键盘快捷方式里改，命令 ID 是 `traeChatQuote.toggleAutoCapture`。

## 故障排查

| 现象 | 处理方式 |
|---|---|
| 状态栏没有 `引用` 开关 | 安装后执行 `Reload Window` |
| 开启监听后复制没有变引用 | 确认状态栏是 `引用监听中`，且复制时当前 IDE 窗口处于焦点 |
| 复制后立刻粘贴还是原文 | 等半秒再粘贴，或调小 `pollIntervalMs` |
| 在浏览器或其他 App 复制被改写 | 不应发生；请确认安装的是 v0.2.5，并先关闭监听 |
| 已经是引用格式的文本又被包了一层 | v0.2.5 起不应发生；请确认安装包版本 |
| 开启监听时报读取剪贴板失败 | 当前系统剪贴板暂不可读，先复制一段普通文本后重试 |

## 开发

```bash
git clone https://github.com/JasonYang0104/Quote-for-Trae.git
cd Quote-for-Trae
npm install
npm test
npm run compile
npm run package
```

常用命令：

| 命令 | 用途 |
|---|---|
| `npm test` | 跑全部 node:test 测试 |
| `npm run compile` | TypeScript 编译 |
| `npm run package` | 打包 VSIX |

当前测试覆盖：34/34。

## Repo 结构

```text
Quote-for-Trae/
├── README.md
├── CHANGELOG.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── src/
│   ├── quote.ts       # formatQuote / isQuote，纯函数核心
│   ├── handler.ts     # 手动整理与自动捕获处理器
│   ├── watcher.ts     # 剪贴板监听、防自触发、生命周期
│   └── extension.ts   # VS Code 扩展入口和状态栏接线
└── test/
    ├── quote.test.ts
    ├── handler.test.ts
    ├── autocapture.test.ts
    ├── watcher.test.ts
    └── reopen.test.ts
```

## 版本

### v0.2.5

- 保留 `Cmd+'` 开启/关闭自动引用监听的核心手感。
- 已引用文本不会被二次包裹。
- 自动写回剪贴板失败时不会污染 watcher 状态。
- 监听中状态栏使用更醒目的警示状态。
- 测试从 31 项增至 34 项。

### v0.2.4

第一个可用版本：手动整理 + 自动监听 + 焦点闸门 + 防自触发 + 先选中再开启支持。

## License

当前未指定开源许可证。公开可见不等于授权复用；如果需要二次分发或商业使用，请先联系作者。
