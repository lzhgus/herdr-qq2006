# herdr-qq2006

**简体中文** | [English](README.en.md)

给 Herdr 桌面版换上 QQ 2006 风格。左边看哪些 Agent 在等你，右边在聊天窗口里用终端。

![QQ 风格的好友列表显示 Codex 正在输入，左侧聊天窗里它正在查升级提醒的逻辑，右侧终端显示 4 项版本测试通过](preview.zh-CN.png)

## 安装方式

[发布版 v0.8.0](https://github.com/wilbeibi/herdr-qq2006/releases/tag/v0.8.0) 已通过 macOS 上 Herdr 桌面版 0.1.21 的加载检查。

把下面这句话发给你的编程 Agent。

> 从 `https://github.com/wilbeibi/herdr-qq2006` 安装 `v0.8.0`，然后把 Herdr 桌面版切换到 `qq2006` 布局。

<details>
<summary>手动安装</summary>

先打开一次 Herdr 桌面版，让它创建配置目录。然后运行以下命令。

```sh
qq_checkout=$(mktemp -d "${TMPDIR:-/tmp}/herdr-qq2006.XXXXXX")
git clone --depth 1 --branch v0.8.0 https://github.com/wilbeibi/herdr-qq2006.git "$qq_checkout"
cp "$qq_checkout/layouts/qq2006.json" "$qq_checkout/layouts/qq2006.svg" ~/.config/herdr-app/layouts/
cp "$qq_checkout/themes/qq2006.json" ~/.config/herdr-app/themes/
rsync -a --delete "$qq_checkout/mods/qq2006/" ~/.config/herdr-app/mods/qq2006/
herdr-app check ~/.config/herdr-app/mods/qq2006
herdr-app do layout.switch '{"name":"qq2006"}'
```

</details>

## 升级方式

把下面这句话发给你的编程 Agent。

> 把 Herdr 桌面版的 `qq2006` 布局升级到 `https://github.com/wilbeibi/herdr-qq2006` 的最新发布版，按该版本 README 的“升级方式”一节操作。

手动升级：把“手动安装”里的命令再运行一遍。这些命令会原地替换已安装的文件，并删掉新版本不再包含的文件。不要用别的名字再装一份。头像选择、声音方案、静音、界面字号和终端字号会保留，因为 Herdr 把它们存在布局的目录之外。

**从 `qq2000` 升级。** 改名之前布局叫 `qq2000`。只有这一次升级会把新版以 `qq2006` 的名字装在旧版旁边，然后删掉旧版。

1. 运行“手动安装”里的命令。它们会把 Herdr 切换到 `qq2006`；`qq2006` 第一次打开时会接过 `qq2000` 的头像选择、声音方案、静音和界面字号。
2. 在 `~/.config/herdr-app/settings.json` 里，把 `sounds` 中 `mods/qq2000/` 下的路径改成 `mods/qq2006/`。
3. 删掉旧布局：
   ```sh
   rm -rf ~/.config/herdr-app/mods/qq2000
   rm -f ~/.config/herdr-app/layouts/qq2000.json ~/.config/herdr-app/layouts/qq2000.svg ~/.config/herdr-app/themes/qq2000.json
   ```
4. 如果装过 Claude Code 插件，在装了插件的每台机器上替换：运行 `claude plugin uninstall qq2000-chat@herdr-qq2000`（以及 `qq2000-model@herdr-qq2000`），再运行 `claude plugin marketplace remove herdr-qq2000`，然后按下文安装 `qq2006-chat`（以及 `qq2006-model`）。给 `qq2000-chat` 设过的名字不会带过来，需要重新设置。

有新版本时，布局会提醒你。

- 离开 6 小时以上再回到 Herdr 时，布局会向 `api.github.com` 发一次请求，查询最新发布版的标签。
- 如果该版本比你的新，会弹出 `QQ 升级提示` 窗口。
- 点 `立即升级`，布局会新建一个空间，在里面启动你的编程 Agent，让它按上面那句话升级到该版本。没有安装编程 Agent 时，这个按钮改为复制这句话。
- 点 `以后再说` 关闭窗口，下次回来时会再弹出。
- 布局自己不下载也不替换任何文件。

## 常用操作

- **建群。** 点「QQ群 / 空间」标题右侧的「+」，或展开后在列表下方的空白处右键，点「创建一个群」。有多台机器时，每台机器一个抽屉，点它的「+」就把群建在那台机器上。
- **看群成员。** 点一个群会切过去并列出群里的 Agent，再点一下收起。点左边的小三角只展开或收起，不切换。
- **换头像。** Agent 的默认头像跟着它的工作走：先看角色标签（`hc label t7 role=review`），再看所在目录，然后看标题。右键头像可以另选一个，用于这个会话、这个目录，或同一角色、模型、程序的所有 Agent。「恢复默认」可以撤销。
- **打开 QQ 秀。** 点标签栏的「QQ秀」显示或收起右侧栏，里面是当前 Agent 的全身形象。点形象可以换装。
- **看文件和改动。** 右侧栏顶部有「QQ秀 / 群共享 / 传文件」三页。「群共享」是当前聊天所在目录的文件，点文件打开就能直接改：⌘S（Windows 和 Linux 上是 Ctrl+S）保存，⌘F 在文件里查找：边打字边找，回车跳到匹配处并高亮，然后用 ⌘G / ⇧⌘G 找下一个、上一个。没保存就离开时会先问你。保存前如果 Agent 也改过这个文件，就不会覆盖它的修改。另一台机器上的文件只能看。「传文件」是还没提交的 Git 改动，点文件看改动，底下可以写说明并提交。聊天窗口工具栏的群图标和「传送文件」图标也能直接打开这两页，再点一次收起。「群共享」会在那台机器上运行 `sh` 列出目录；「传文件」用的是 Herdr 自带的 Changes 面板，由它运行 git。
- **查看子会话。** 好友列表、等待回复列表和展开的群组都会在主会话下显示仍在运行的助手。点三角形收起或展开，点助手查看会话。有独立窗格的助手也能右键置顶或改备注。
- **置顶好友、改备注。** 在头像以外的地方右键一个 Agent，可以置顶、修改备注、收起会话或复制目录路径。
- **久等提醒。** 看得见的聊天窗口等你回复满 60 秒时，标题会抖动一次。
- **试听 QQ 音效。** 点「菜单」试听或选择提示音方案。点底栏的喇叭图标可以静音。
- **调大界面文字。** 打开「菜单 → 界面字号」，选 12、14、16 或 18 px。QQ 界面随之放大，右下角提示窗保持原大小。
- **调终端字号。** 打开 Herdr 的「设置 → Look」，在「终端字号 Terminal text」里选 12、16 或 24 px，默认 16 px。12 和 24 px 像素清晰；16 px 更易读，但边缘略虚。需要 Herdr 桌面版 0.1.19 或更新版本。
- **切换布局。** 打开「菜单 → 切换皮肤 / 布局」，按名称选择。

### 让 Agent 在白底上看得清

把每个 Agent 设成跟随终端颜色，或用浅色主题。不需要装插件。

| Agent | 设置 |
|---|---|
| Claude Code | `/config` 里主题选 `auto` 或 `light` |
| Codex | 不用设，它启动时读取终端颜色 |
| Pi | `/settings` 里主题选 `system` 或 `light` |
| OpenCode | 主题模式不设，或设为 `light` |
| Antigravity | `colorScheme` 设为 `terminal` 或 `light` |

- 不要用 Claude Code 的 `dark-ansi` 主题，它的文字与白底的对比度只有 2.68。
- 如果在 Codex 运行时切换了布局，要重开 Codex。
- 从 Herdr 窗口里启动 Agent。`hc run --bg` 启动的终端在窗口显示它之前，会报告深色背景。

<details>
<summary>在其他 Herdr 布局中也使用 QQ 提示音</summary>

在 `~/.config/herdr-app/settings.json` 的 `sounds` 中设置以下选项。

```json
{
  "sounds": {
    "enabled": true,
    "done": "mods/qq2006/sounds/msg.mp3",
    "blocked": "mods/qq2006/sounds/cough.mp3"
  }
}
```

</details>

<details>
<summary>让 Claude Code 里你发的消息像老 QQ（可选）</summary>

插件 `qq2006-chat` 会在你发的每条消息上方用绿字写出你的名字，消息本身用浅绿底。需要 Claude Code 2.1.333 或更新版本。每台运行 Claude Code 的机器都要单独安装。

```
/plugin install qq2006-chat --marketplace wilbeibi/herdr-qq2006
```

- 名字默认是登录名。要换的话，在 `/config` 里改 `Your name`。
- 插件只改画法，不改模型读到的内容，也不改 Claude Code 的设置。Agent 的输出、展开的消息（ctrl+o）和其他 Agent 用 `hc send` 发来的消息保持 Claude Code 原来的样子。
- 插件看不到当前是哪个布局，所以它在所有 Herdr 终端里都生效。在 Herdr 之外不起作用。
- 不支持 Codex、Antigravity 等其他 Agent。

</details>

<details>
<summary>显示 Claude Code 当前用的模型（可选）</summary>

底部状态栏显示当前 Agent 的 logo 和名字。要让 Claude Code 显示模型名，在每台运行 Claude Code 的机器上安装插件 `qq2006-model`。需要 Claude Code 2.1.333 或更新版本，并且 PATH 里有 `hc`。

```
/plugin install qq2006-model --marketplace wilbeibi/herdr-qq2006
```

- 在 Herdr 里，会话开始和换模型时，它运行 `hc label <终端> claude_model=<模型>`；退出时删掉这个标签。它不改别的东西。
- Claude Code 被强行结束时，标签会留到这个终端的下一次会话。其他程序不会显示这个模型。
- 其他 Agent 要自己加标签：`hc label t7 model=gpt-5`。

</details>

完整的布局与音效说明见 [RECIPE.md](RECIPE.md)。

## 致谢与声明

- 布局和 mod 代码采用 [MIT 协议](LICENSE)。
- 内置的 [Fusion Pixel 12px 字体](https://github.com/TakWolf/fusion-pixel-font)采用 [SIL Open Font License](mods/qq2006/fonts/OFL.txt)。
- QQ 2006 头像、界面切图和音效来自 [mengkunsoft/QQ2006](https://github.com/mengkunsoft/QQ2006) 和 [LaplaceYoung/dsh-qq2006](https://github.com/LaplaceYoung/dsh-qq2006)。素材仅用于非商业怀旧展示，原素材版权归腾讯所有。
- 8 个角色头像是新画的，由 [tools/role-avatars.py](tools/role-avatars.py) 生成，采用 MIT 协议。

## Upgrade

[中文升级步骤](#升级方式) · [Upgrade instructions in English](README.en.md#upgrade)
