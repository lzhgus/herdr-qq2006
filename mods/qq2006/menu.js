// Classic QQ Popup Menu with the iconic vertical blue left banner + classic QQ sounds & layout switcher.
// Keeps all state inside Herdr shared state (never reads or writes files outside mods/qq2006).

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, closeOverlay, run, layouts, shared, setShared, knownAgents, checking, notify, agents } from "herdr";
import {
  C,
  pickerGrid,
  suitImg,
  suitName,
  SIZE_KEY,
  u,
  readSize,
  menuHeight,
  qqRoot,
  bevel,
  gradLayer,
  qqImg,
  qqAvatarImg,
  avatarImg,
  avatarWho,
  avatarOf,
  avatarSetFor,
  chooseAvatar,
  sfx,
} from "./kit.js";
import { SIZES, BASE } from "./size.js";

const PRESETS = [
  { id: "classic", label: "经典: 完成=滴滴 / 阻塞=咳咳 / 上线=敲门", test: "msg" },
  { id: "knock", label: "敲门: 完成=咚咚咚 / 阻塞=咳咳", test: "knock" },
  { id: "quiet", label: "极简: 仅等待回复时咳咳", test: "cough" },
];

/** The height of the main menu's popup: what render draws for it below, part for part. */
export const mainMenuHeight = () =>
  menuHeight({ items: 1 + 6 + PRESETS.length + SIZES.length + (layouts() ?? []).length, titles: 4, seps: 4 });

export default class QQMenu {
  init(p, cx) {
    this.agentsList = [];
    if ((p?.kind ?? props()?.kind) === "new" && !checking()) {
      cx.spawn(async (c) => {
        try {
          const all = await knownAgents({});
          this.agentsList = (all ?? []).filter((a) => a.installed).slice(0, 8);
        } catch (_e) {
          this.agentsList = [];
        }
        c.notify();
      });
    }
  }

  close() {
    const ov = props()?.overlay;
    if (ov) closeOverlay(ov);
  }

  sep() {
    return div().w_full().h(1).my(u(3)).bg(C.drawerBorder);
  }

  secTitle(text) {
    return div().px(u(8)).py(u(2)).text_size(u(12)).text_color(C.dim).child(text);
  }

  item(id, iconEl, text, onClick, keepOpen = false) {
    return h_flex()
      .id(`qq-mi-${id}`)
      .w_full()
      .h(u(22))
      .px(u(8))
      .gap(u(7))
      .items_center()
      .cursor_pointer()
      .hover((s) => s.bg(C.listSelBg).text_color(C.white))
      .on_click((e, cx) => {
        onClick?.(e, cx);
        if (!keepOpen) this.close();
      })
      .when(Boolean(iconEl), (el) => el.child(iconEl))
      .child(div().flex_1().min_w(0).truncate().text_size(u(12)).child(text));
  }

  newSpaceItem(id, text = "新建 QQ群 (工作空间)") {
    return this.item(id, qqImg("tb-group.png", 16), text, () => {
      sfx("global");
      run("space.new", {});
    });
  }

  // Right click on an agent's avatar: whose avatar to change, then the grid.
  avatarItems(who, suit) {
    const { ids, columns, w, h } = pickerGrid(suit);
    const now = avatarOf(who);
    const scope = this.scope ?? (suit ? now.suitScope : now.scope) ?? "term";
    const set = avatarSetFor(who, scope, suit);
    const row = (id, text) =>
      this.item(
        `av-for-${id}`,
        div()
          .w(u(16))
          .flex_none()
          .text_size(u(12))
          .child(id === scope ? "●" : "○"),
        text,
        (_e, c) => {
          this.scope = id;
          c.notify();
        },
        true,
      );

    const items = [this.secTitle(suit ? "更换 QQ 秀" : "更换头像"), row("term", "只换这一个")];
    if (who.project) items.push(row("project", `这个目录 · ${who.folder}`));
    if (who.role) items.push(row("role", `所有角色为 ${who.role} 的`));
    if (who.model) items.push(row("model", `所有模型为 ${who.model} 的`));
    if (who.key) items.push(row("kind", `所有 ${who.name || who.key}`));
    items.push(this.sep());
    for (let i = 0; i < ids.length; i += columns) {
      items.push(
        h_flex()
          .px(u(8))
          .gap(u(2))
          .pb(u(2))
          .children(
            ids.slice(i, i + columns).map((id) =>
              div()
                .id(`qq-av-${id}`)
                .w(u(w) + 4)
                .h(u(h) + 4)
                .flex_none()
                .p(1)
                .border(1)
                .border_color(id === (suit ? now.outfit : now.id) ? C.frameOuter : C.listBg)
                .bg(id === (suit ? now.outfit : now.id) ? C.listHover : C.listBg)
                .cursor_pointer()
                .hover((s) => s.border_color(C.flashBorder))
                .on_click(() => {
                  chooseAvatar(who, scope, id, suit);
                  sfx("folder");
                  this.close();
                })
                .when(suit && Boolean(suitName(id)), (el) => el.tooltip(suitName(id)))
                .child(suit ? suitImg(id, u(w), u(h), who.brand) : avatarImg(id, { size: w })),
            ),
          ),
      );
    }
    items.push(this.sep());
    if (set !== null) {
      items.push(
        this.item("av-reset", div().w(u(16)).flex_none(), "恢复默认", () => {
          chooseAvatar(who, scope, null, suit);
          sfx("folder");
        }),
      );
    } else {
      items.push(
        h_flex().w_full().h(u(22)).px(u(8)).pl(u(31)).items_center().text_size(u(12)).text_color(C.dim).child("恢复默认"),
      );
    }
    return items;
  }

  render(_cx) {
    const p = props() ?? {};
    const kind = p.kind ?? "main";
    if (kind === "buddy") {
      const action = (id, icon, label, perform) =>
        this.item(id, qqImg(icon, 16), label, (_e, cx) => {
          // Close before pane.rename opens its keyboard prompt. Never target the focused pane by default.
          this.close();
          if (agents().some((a) => a.address === p.address && a.pane === p.pane && a.tab === p.tab)) perform(cx);
        }, true);
      const list = v_flex().size_full()
        .child(action("pin", "qq.png", p.pinned ? "取消置顶" : "置顶好友", () =>
          run("terminal.pin", { terminal: p.address, pinned: !p.pinned })))
        .child(action("rename", "tb-font.png", "修改备注", () => run("pane.rename", { pane: p.pane })))
        .child(p.settled
          ? action("restore", "friend.png", "展开会话", () => run("agent.focus", { terminal: p.address }))
          : action("settle", "qq-off.png", "收起会话", () => run("tab.settle", { id: p.tab })))
        .child(p.cwd
          ? action("copy", "tb-sendfile.png", "复制目录路径", (cx) => cx.write_to_clipboard(p.cwd))
          : div().h(u(22)).pl(u(31)).text_color(C.dim).child("无目录路径"));
      return qqRoot(bevel("frame", list, { bg: C.listBg }).size_full());
    }

    if (kind === "space-context") {
      const item = this.newSpaceItem("context-new-sp", "创建一个群");
      return qqRoot(bevel("frame", item, { bg: C.listBg }).size_full());
    }

    if (kind === "space") {
      // Without a name, Herdr asks for one. Closed first, so the prompt keeps the keyboard.
      const item = this.item("rename-sp", qqImg("tb-group.png", 16), "修改群名称", () => {
        this.close();
        run("space.rename", { id: p.space });
      }, true);
      return qqRoot(bevel("frame", item, { bg: C.listBg }).size_full());
    }

    const curLayout = shared("layout") ?? "qq2006";
    const curPreset = shared("qq2006.preset") ?? "classic";

    const items = [];
    if (kind === "avatar" || kind === "suit") {
      items.push(...this.avatarItems(p.who ?? avatarWho(null), kind === "suit"));
    } else if (kind === "new") {
      items.push(this.secTitle("发起新对话 (Agent / 终端)"));
      items.push(
        this.item("shell", qqAvatarImg(avatarWho({ key: "shell", shell: true }), { size: 16 }), "命令行终端 (Shell)", () => {
          sfx("knock");
          run("tab.new", {});
        }),
      );
      for (let i = 0; i < this.agentsList.length; i++) {
        const ag = this.agentsList[i];
        const who = avatarWho(ag, null, null, ag.key ?? String(i));
        items.push(
          this.item(`ag-${i}`, qqAvatarImg(who, { size: 16 }), `与 ${ag.name} 聊天`, () => {
            sfx("knock");
            run("tab.new", { name: ag.name, argv: ag.run });
          }),
        );
      }
      items.push(this.sep());
      items.push(this.newSpaceItem("new-sp"));
    } else {
      items.push(this.newSpaceItem("main-new-sp"));
      items.push(this.sep());
      items.push(this.secTitle("经典 QQ 音效试听 (点按不关闭)"));
      items.push(this.item("sfx-msg", qqImg("horn.png", 15), "滴滴滴滴 (收到消息)", () => sfx("msg", true), true));
      items.push(this.item("sfx-cough", qqImg("horn.png", 15), "咳咳 (系统消息/等你回复)", () => sfx("cough", true), true));
      items.push(this.item("sfx-knock", qqImg("friend.png", 15), "咚咚咚 (敲门/敲桌子上线)", () => sfx("knock", true), true));
      items.push(this.item("sfx-call", qqImg("music.png", 15), "呼叫声 (语音邀请)", () => sfx("call", true), true));
      items.push(this.item("sfx-global", qqImg("music.png", 15), "铃声 (系统广播)", () => sfx("global", true), true));
      items.push(this.item("sfx-sec", qqImg("security.png", 15), "安全提示 / 窗口抖动", () => sfx("security", true), true));
      items.push(this.sep());
      items.push(this.secTitle("提示音方案"));
      for (const pr of PRESETS) {
        const on = curPreset === pr.id;
        items.push(
          this.item(`preset-${pr.id}`, qqImg(on ? "qq.png" : "qzone.png", 15), `${on ? "● " : ""}${pr.label}`, () => {
            setShared("qq2006.preset", pr.id);
            sfx(pr.test, true);
            notify({ title: "QQ 音效方案已切换", body: pr.label, level: "success" });
          }),
        );
      }
      items.push(this.sep());
      items.push(this.secTitle("界面字号 (终端文字不变)"));
      const curSize = readSize();
      for (const s of SIZES) {
        const on = s === curSize;
        items.push(
          this.item(
            `size-${s}`,
            qqImg(on ? "qq.png" : "qzone.png", 15),
            `${on ? "● " : ""}${s}px${s === BASE ? " (标准)" : ""}`,
            () => {
              sfx("folder");
              setShared(SIZE_KEY, s);
            },
          ),
        );
      }
      items.push(this.sep());
      items.push(this.secTitle("切换皮肤 / 布局"));
      for (const name of layouts() ?? []) {
        const active = name === curLayout;
        items.push(
          this.item(
            `lay-${name}`,
            qqImg(active ? "qq.png" : "qzone.png", 15),
            `${active ? "● " : ""}${name}`,
            () => {
              sfx("folder");
              run("layout.switch", { name });
            },
          ),
        );
      }
    }

    const sidebar = v_flex()
      .w(u(24))
      .h_full()
      .flex_none()
      .relative()
      .overflow_hidden()
      .border_r(1)
      .border_color(C.frameOuter)
      .child(gradLayer(C.titleBot, C.titleTop, 180))
      .child(
        v_flex()
          .relative()
          .size_full()
          .py(u(8))
          .items_center()
          .justify_between()
          .child(qqImg("qq.png", 18))
          .child(
            v_flex()
              .items_center()
              .gap(1)
              .child(div().text_size(u(12)).text_color(C.white).child("Q"))
              .child(div().text_size(u(12)).text_color(C.white).child("Q"))
              .child(div().text_size(u(12)).text_color("#cbe4ff").child("0"))
              .child(div().text_size(u(12)).text_color("#cbe4ff").child("6")),
          ),
      );

    const body = v_flex()
      .flex_1()
      .min_w(0)
      .h_full()
      .py(u(4))
      .bg(C.listBg)
      .overflow_y_scrollbar()
      .children(items);

    const panel = h_flex().size_full().child(sidebar).child(body);

    return qqRoot(
      div()
        .size_full()
        .bg(C.frameMid)
        .p(1)
        .child(bevel("frame", panel, { bg: C.listBg }).size_full()),
    );
  }
}
