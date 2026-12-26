# Next Steps UI

> **Turn read-only AI follow-up suggestions into a one-click three-state decision card (`Advance / Park / Edit`) for Antigravity.**
>
> 把 AI 对话末尾的“下一步建议”从只读文字升级为**三态交互决策卡（推进 / 挂起 / 修改）**——认同的 1 键执行，不急的 1 键静默沉入本地挂起池（零 Token、不打断对话），想微调的原地改完回车即发。
>
> **DeepSeek Harness（dsh）原生版：** [Alimumu/dsh-plugin-next-steps-ui](https://github.com/Alimumu/dsh-plugin-next-steps-ui)（MITNC-1.1，可与 AGY 共享同一挂起池）

---

## 为什么做它？（Why）

传统 AI 对话在每个阶段收尾时，存在 3 个高频摩擦：
1. **认同想继续**：还要手动复制或打字回复。
2. **暂时不想做**：口头说“先放着”，几分钟后就沉在聊天记录里彻底遗忘；留在对话里又污染上下文、消耗注意力。
3. **想微调方向**：得重新打一遍完整上下文。

`Next Steps UI` 基于 **MCP Apps（SEP-1865）**，通过**空间分离与旁路通道**一次性消解这些矛盾：
- **`▶ 推进`**：通过 `app.sendMessage()` 一键把精确指令送入当前对话，零打字。
- **`⏸ 挂起`**：走 `visibility: ["app"]` 旁路工具，静默写入本地 `parked.json`（并可选同步到你的 Obsidian / Markdown 文件），**模型零 Token 消耗、零上下文污染**，日后可在卡片右上角或侧边栏 `挂起池` 一键 `▶ 唤醒`。
- **`✎ 修改`**：原地展开单行输入框，预填原建议，微调后回车直接发送。
- **极低注意力税**：整个插件**仅向模型暴露 1 个工具**（`propose_next_steps`），其余 4 个状态管理工具全部对模型隐藏。

---

## 与同类工具的差异（Comparison）

| 类别与代表项目 | 交互形态 | 与 `Next Steps UI` 的核心差异 |
| :--- | :--- | :--- |
| **阻塞弹窗派**<br>`cunzhi`（寸止）、`interactive-feedback-mcp` | 弹出外部独立 Web/GUI 窗口并阻塞回合 | 本项目基于原生 **MCP Apps（SEP-1865）** 内嵌对话流，不切窗口、不卡死对话 |
| **跟进建议按钮派**<br>`followup-suggest` | 输入框上方生成可点击提示词 | 本项目额外提供 **`⏸ 挂起` 零 Token 旁路落盘 + 本地/Obsidian 挂起池 + 随时唤醒** |
| **结构化问答派**<br>`ask-user-mcp-app` / `ask_question` | 任务中途阻塞式单选/多选表单 | 本项目聚焦**收尾阶段的非阻塞三态决策路由（推进 / 挂起 / 修改）** |

---

## 交互预览（Offline Demo）

无需安装即可在浏览器直接体验完整交互（含推进 / 挂起 / 修改 / 挂起池唤醒）：

```bash
open demo/preview.html
```

```text
┌─────────────────────────────────────────────────────────────┐
│ 下一步建议  [当前主题]                             [挂起池 (1)]│
├─────────────────────────────────────────────────────────────┤
│ N1  核心锚点标题                  [▶ 推进]  [⏸ 挂起]  [✎ 修改] │
│     一句话具体说明...                                         │
│ N2  耗时任务示例 [重/费Token]      [▶ 推进]  [⏸ 挂起]  [✎ 修改] │
│     一句话具体说明...                                         │
└─────────────────────────────────────────────────────────────┘
```

---

## 30 秒安装（零配置、零依赖，开箱即用）

仓库已包含预编译单文件 `ui/app.html` 与内置触发规则 `rules/AGENTS.md`（**无需手改你的 `GEMINI.md`**，开启插件自动生效，关闭插件自动卸载），运行只需系统自带 `python3`（零第三方 Python 依赖，无需 Node.js）：

**macOS / Linux：**

```bash
git clone https://github.com/Alimumu/next-steps-ui.git
cd next-steps-ui
bash install.sh
```

**Windows：**
将本仓库的 `plugin.json`、`mcp_config.json`、`bin/`、`ui/`、`rules/` 复制到 `%USERPROFILE%\.gemini\config\plugins\next-steps-ui\`；若系统仅注册了 `python` 命令（而非 `python3`），将 `mcp_config.json` 中的 `"python3"` 改为 `"python"` 即可。

安装完成后，Antigravity 会自动发现该插件。如需立即生效，可在 **Plugins Manager / MCP Servers** 中刷新或启用 `Next Steps UI`。

---

## 可选：自动同步挂起池到 Obsidian / Markdown

默认挂起项保存在插件数据目录的 `parked.json`。如果你想让点击 `⏸ 挂起` 的条目自动同步到任意本地 Markdown 笔记（例如 Obsidian Vault），编辑安装目录下的 `mcp_config.json`，加上 `--markdown-mirror` 参数即可：

```json
{
  "mcpServers": {
    "ui": {
      "command": "python3",
      "args": [
        "${PLUGIN_ROOT}/bin/server.py",
        "--data-dir",
        "${PLUGIN_DATA}",
        "--markdown-mirror",
        "/path/to/your/vault/parked-steps.md"
      ]
    }
  }
}
```

也支持通过环境变量 `NEXT_STEPS_MARKDOWN_PATH` 指定路径。

---

## 二次开发与重新打包 UI

如果你修改了 `ui-src/app.js` 或样式，重新构建单文件 `ui/app.html`：

```bash
cd ui-src
npm install
node build.mjs
```

> `bin/server.py` 每次响应 `resources/read` 时实时读取 `ui/app.html`，改完重新打包后刷新视图即可生效，无需重启 MCP Server。

---

## 目录结构

```text
next-steps-ui/
├── plugin.json          # Antigravity 插件清单
├── mcp_config.json      # MCP Server 启动配置
├── rules/AGENTS.md      # 内置极简触发规则（免改 GEMINI.md，随插件启停）
├── bin/server.py        # 零依赖 Python MCP stdio Server（仅向模型暴露 1 个工具）
├── ui/app.html          # 预打包单文件 MCP App UI（内嵌 @modelcontextprotocol/ext-apps）
├── ui-src/              # UI 源码与 esbuild 单文件打包脚本
├── demo/preview.html    # 浏览器离线交互演示页
├── install.sh           # 一键安装脚本
└── LICENSE              # MITNC-1.1 (LicenseRef-MITNC-1.1)
```

## License

[MIT + No Capture License (MITNC-1.1)](./LICENSE) (`LicenseRef-MITNC-1.1`, Source-Available License)
