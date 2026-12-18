# herdr-qq2006

[简体中文](README.md) | **English**

See which agents need you in a QQ 2006-style buddy list. In Herdr Desktop, your terminals look like chat windows.

![Herdr Desktop with the QQ 2006 buddy list, workspace groups, and split chat panes at the default 16 px terminal text size](preview.png)

## Install

[Release v0.8.0](https://github.com/wilbeibi/herdr-qq2006/releases/tag/v0.8.0). Passed the mod loading check with Herdr Desktop 0.1.21 on macOS.

Give your coding agent this instruction.

> Install `v0.8.0` from `https://github.com/wilbeibi/herdr-qq2006` and switch Herdr Desktop to the `qq2006` layout.

<details>
<summary>Install manually</summary>

Open Herdr Desktop once to create its configuration folders. Then run these commands.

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

## Upgrade

Give your coding agent this instruction.

> Upgrade the `qq2006` layout of Herdr Desktop to the latest release of `https://github.com/wilbeibi/herdr-qq2006`. Follow the "Upgrade" section of that release's README.

To upgrade by hand, run the commands under "Install manually" again. They replace the installed files in place and delete the files the release no longer has. Do not install a second copy under another name. Your avatar choices, sound preset, mute, text size and terminal text size stay, because Herdr stores them outside the layout's folders.

**From `qq2000`.** Before the rename the layout was called `qq2000`. This one upgrade installs the new release beside it under the name `qq2006`, then removes the old one.

1. Run the commands under "Install manually". They switch Herdr to `qq2006`, which takes over your avatar choices, sound preset, mute and text size from `qq2000` when it first opens.
2. In `~/.config/herdr-app/settings.json`, change any `sounds` path under `mods/qq2000/` to `mods/qq2006/`.
3. Remove the old layout:
   ```sh
   rm -rf ~/.config/herdr-app/mods/qq2000
   rm -f ~/.config/herdr-app/layouts/qq2000.json ~/.config/herdr-app/layouts/qq2000.svg ~/.config/herdr-app/themes/qq2000.json
   ```
4. If you installed the Claude Code plugins, replace them on each machine that has them. Run `claude plugin uninstall qq2000-chat@herdr-qq2000` (and `qq2000-model@herdr-qq2000`), then `claude plugin marketplace remove herdr-qq2000`, then install `qq2006-chat` (and `qq2006-model`) as shown below. A name you set for `qq2000-chat` does not carry over: set it again.

The layout tells you when a newer release exists.

- The layout sends one request to `api.github.com` for the latest release tag when you return to Herdr after six hours or more away.
- If that release is newer than yours, a `QQ 升级提示` window opens.
- `立即升级` opens a new space and starts your coding agent there with this instruction for that release. With no coding agent installed, the button copies the instruction instead.
- `以后再说` closes the window. It opens again the next time you return.
- The layout itself downloads and replaces nothing.

## Use the layout

- **Create a space.** Click `+` on the `QQ群 / 空间` header, or right-click the blank area below the expanded list and choose `创建一个群`. With more than one machine, each has its own drawer, and its `+` creates the space there.
- **See who is in a group.** Click a space to open it and list its agents; click it again to fold the list. The arrow folds or unfolds without switching.
- **Change an avatar.** An agent's default face follows its work: its role label (`hc label t7 role=review`), then its folder, then its title. Right-click the avatar to pick another for this session, this directory, or every agent of that role, model or program. `恢复默认` undoes it.
- **Open QQ Show.** Click `QQ秀` in the tab bar to show or hide a sidebar with the focused agent's full-length outfit. Click the outfit to change it.
- **Browse files and changes.** The right sidebar has three pages: `QQ秀`, `群共享` (the files in the focused chat's folder; click one to edit it, ⌘S, or Ctrl+S on Windows and Linux, saves, ⌘F finds in the file as you type, Enter jumps to the match and highlights it, then ⌘G / ⇧⌘G go to the next and previous one; leaving with unsaved changes asks first, a save never overwrites a change an agent made meanwhile, and files on another machine are read-only) and `传文件` (uncommitted Git changes; click a file for its diff, then write a message and commit). The group and `传送文件` icons in the chat toolbar open those pages too; click again to put them away. `群共享` runs `sh` on that machine to list folders; `传文件` is Herdr's own Changes panel, which runs git.
- **See child sessions.** Live helpers appear under their parent in the friends list, waiting list and expanded groups. Click the triangle to fold or expand the list, or click a helper to view it. Right-click a helper with its own pane to pin or rename it.
- **Pin or rename a friend.** Right-click an agent, away from its avatar, to pin it to the top, rename it, put its tab away, or copy its directory path.
- **Notice a long wait.** A visible chat that has waited 60 seconds for your reply shakes its title once.
- **Try the QQ sounds.** Open `菜单` to preview sounds or pick a preset. Click the speaker button to mute them.
- **Make the text bigger.** Open `菜单` → `界面字号` and pick 12, 14, 16 or 18 px. The QQ interface grows with it. Notifications keep their size.
- **Change the terminal text size.** Open Herdr's Settings → Look and pick 12, 16 or 24 px under `终端字号 Terminal text`. 16 px is the default. 12 and 24 px are pixel-exact; 16 px is easier to read but slightly soft. This needs Herdr Desktop 0.1.19 or later.
- **Switch layouts.** Open `菜单` → `切换皮肤 / 布局` and select a layout by name.

### Make agents readable on the white background

Set each agent to follow the terminal's colors, or to use a light theme. No plugin is needed.

| Agent | Setting |
|---|---|
| Claude Code | Theme `auto` or `light` in `/config` |
| Codex | None. It reads the terminal's colors when it starts |
| Pi | Theme `system` or `light` in `/settings` |
| OpenCode | Leave the theme mode unset, or set it to `light` |
| Antigravity | `colorScheme` `terminal` or `light` |

- Do not use Claude Code's `dark-ansi` theme. Its text has a contrast of 2.68 against white.
- If you switch layouts while Codex runs, restart Codex.
- Start agents from a Herdr window. A terminal that `hc run --bg` starts reports a dark background until a window shows it.

<details>
<summary>Use QQ sounds in other Herdr layouts</summary>

Set these `sounds` keys in `~/.config/herdr-app/settings.json`.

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
<summary>Draw your Claude Code messages like old QQ (optional)</summary>

The `qq2006-chat` plugin puts your name in green above each message you send, and the message on a pale green background. It needs Claude Code 2.1.333 or later. Install it on each machine that runs Claude Code.

```
/plugin install qq2006-chat --marketplace wilbeibi/herdr-qq2006
```

- The name is your login name. To change it, set `Your name` in `/config`.
- The plugin changes only the drawing, never what the model reads. It changes no Claude Code setting. Agent output, expanded messages (ctrl+o) and what another agent sends with `hc send` stay as Claude Code draws them.
- It draws in every Herdr terminal, not only under this layout: a plugin cannot see which layout is shown. Outside Herdr it draws nothing.
- Codex, Antigravity and other agents are not supported.

</details>

<details>
<summary>Show which model Claude Code runs (optional)</summary>

The status bar shows the focused agent's logo and name. To show the model instead of the name for Claude Code, install the `qq2006-model` plugin on each machine that runs Claude Code. It needs Claude Code 2.1.333 or later and `hc` on the PATH.

```
/plugin install qq2006-model --marketplace wilbeibi/herdr-qq2006
```

- Inside Herdr it runs `hc label <terminal> claude_model=<model>` when the session starts and when the model changes, and removes the label when you exit. It changes nothing else.
- If Claude Code is killed, the label stays until the next session in that terminal. No other program's model is shown from it.
- For other agents, set a label yourself: `hc label t7 model=gpt-5`.

</details>

See [RECIPE.md](RECIPE.md) for the full layout and sound behavior.

## Credits

- Layout and mod code use the [MIT License](LICENSE).
- The bundled [Fusion Pixel 12px fonts](https://github.com/TakWolf/fusion-pixel-font) use the [SIL Open Font License](mods/qq2006/fonts/OFL.txt).
- The QQ 2006 sprites, avatars, and sounds come from [mengkunsoft/QQ2006](https://github.com/mengkunsoft/QQ2006) and [LaplaceYoung/dsh-qq2006](https://github.com/LaplaceYoung/dsh-qq2006). This layout includes them for non-commercial display. Tencent holds the original copyrights.
- The 8 role avatars are new drawings made by [tools/role-avatars.py](tools/role-avatars.py), under the MIT License.
