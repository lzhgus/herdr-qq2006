// Classic QQ Chat Window Header (pane header) with authentic QQ sprites:
// - Glossy blue title bar with real QQ penguin & glossy min/max/close PNG buttons
// - Cream-yellow QQ notice strip (live agent brief) with real 40x40 QQ avatar
// - Classic QQ chat mini-toolbar (表情 / 窗口抖动 / 向右分屏 / 向下分屏)!

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { panes, terminals, spaces, agents, props, run } from "herdr";
import { Nudge } from "./nudge.js";
import { toggleDock, PAGE } from "./dock.js";
import {
  C,
  u,
  qqRoot,
  gradLayer,
  winCtrl,
  qqImg,
  qqAvatar,
  avatarWho,
  avatarPick,
  typingDots,
  safetyTip,
  briefOf,
  openNeed,
  shownStatus,
  sessionLabel,
  shortCwd,
  hostOf,
  sfx,
} from "./kit.js";

export default class QQChatHeader {
  init() {
    this.nudge = new Nudge();
  }

  toolBtn(id, imgFile, tip, onClick) {
    return div()
      .id(id)
      .w(u(22))
      .h(u(22))
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(2)
      .border(1)
      .border_color("#00000000")
      .cursor_pointer()
      .hover((s) => s.bg("#e2f0ff").border_color(C.drawerBorder))
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => onClick(cx))
      .child(qqImg(imgFile, 16));
  }

  render(cx) {
    const id = props()?.pane;
    const p = (panes() ?? []).find((x) => x.pane === id);
    const term = p?.terminal ? (terminals() ?? []).find((t) => t.address === p.terminal) : null;
    const sp = (spaces() ?? []).find((s) => s.tabs?.some((t) => t.id === p?.tab));
    const tab = sp?.tabs?.find((t) => t.id === p?.tab);

    const active = Boolean(p?.focused);
    const zoomed = Boolean(p?.zoomed);
    const brief = briefOf(term);
    const need = openNeed(term);
    const agent = (agents() ?? []).find((a) => a.pane === id);
    const effStatus = shownStatus(agent, term);
    const shaking = this.nudge.active(effStatus === "blocked" ? agent?.since : null, Date.now(), cx);

    const peer = sessionLabel(tab, p);
    const prog = p?.program?.name ?? "";
    const titleStr = prog && peer !== prog ? `与 ${peer} (${prog}) 聊天中` : `与 ${peer} 聊天中`;
    const who = avatarWho(p?.program, p?.terminal, term, id ?? "");

    const statusBadge =
      effStatus === "blocked"
        ? "等待你回复!"
        : effStatus === "done"
          ? "已回复"
          : effStatus === "working"
            ? "对方正在输入"
            : shortCwd(p?.cwd, hostOf(p?.terminal));

    // 1. Glossy QQ Chat Window Title Bar (24px) with real QQ sprites
    const titleBar = h_flex()
      .id(`qq-ch-tb-${id}`)
      .w_full()
      .h(u(24))
      .flex_none()
      .relative()
      .overflow_hidden()
      .border_b(1)
      .border_color(C.frameOuter)
      .on_click((e) => {
        if (e?.click_count === 2) {
          sfx("folder");
          run("pane.zoom", { pane: id });
        } else {
          run("pane.focus", { pane: id });
        }
      })
      .child(
        gradLayer(
          active ? C.titleTop : C.titleOffTop,
          active ? C.titleBot : C.titleOffBot,
          180,
        ),
      )
      .child(
        h_flex()
          .relative()
          .size_full()
          .px(u(6))
          .gap(u(6))
          .items_center()
          .child(
            h_flex()
              .relative()
              .flex_1()
              .min_w(0)
              .gap(u(6))
              .items_center()
              .when(shaking, (el) => el.loop("left", { from: -u(3), to: u(3), period: 144 }))
              .child(qqImg("qq.png", 16))
              .child(div().flex_1().min_w(0).truncate().text_size(u(12)).text_color(C.white).child(titleStr)),
          )
          .when(Boolean(statusBadge), (el) =>
            el.child(
              h_flex()
                .flex_none()
                .px(u(5))
                .py(1)
                .rounded(2)
                .bg(effStatus === "blocked" ? "#ffeb99" : "#11468a")
                .text_size(u(12))
                .text_color(effStatus === "blocked" ? C.flashText : "#d6ecff")
                .child(statusBadge)
                .when(effStatus === "working", (b) => b.child(typingDots())),
            ),
          )
          .child(
            h_flex()
              .flex_none()
              .gap(u(2))
              .items_center()
              .child(winCtrl(`qq-min-${id}`, "min", () => run("tab.settle", { id: p?.tab }), "最小化 (收起标签)"))
              .child(
                winCtrl(
                  `qq-max-${id}`,
                  zoomed ? "restore" : "max",
                  () => run("pane.zoom", { pane: id }),
                  zoomed ? "还原窗口" : "最大化窗口",
                ),
              )
              .child(winCtrl(`qq-cls-${id}`, "close", () => run("pane.close", { pane: id }), "关闭会话")),
          ),
      );

    // 2. Classic QQ Avatar + Cream-Yellow Security/Brief Strip + Real QQ Chat Mini-Toolbar
    const leadLine = need
      ? `【等你回复】${need}`
      : brief?.goal
        ? brief.goal
        : p?.branch
          ? `目录: ${shortCwd(p?.cwd, hostOf(p?.terminal))}  [${p.branch}]`
          : `目录: ${shortCwd(p?.cwd, hostOf(p?.terminal)) || "~"}`;

    const detailLine = need
      ? brief?.goal || ""
      : brief && !brief.stale
        ? brief.did || brief.next || ""
        : brief?.did
          ? `上次进展: ${brief.did}`
          : `QQ 安全提示: ${safetyTip(who.seed)}`;

    const noticeBar = h_flex()
      .w_full()
      .flex_1()
      .min_h(0)
      .px(u(6))
      .py(u(3))
      .gap(u(6))
      .items_center()
      .bg(C.frameFace)
      .border_b(1)
      .border_color(C.frameShadow)
      .child(
        avatarPick(
          who,
          qqAvatar(who, {
            size: 32,
            flash: effStatus === "blocked",
            status: effStatus,
          }),
        ),
      )
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .h_full()
          .px(u(7))
          .py(u(2))
          .justify_center()
          .bg(need ? "#fff3cc" : C.noticeBg)
          .border(1)
          .border_color(need ? C.flashBorder : C.noticeBorder)
          .rounded(2)
          .tooltip(`${leadLine}\n${detailLine}`)
          .child(
            h_flex()
              .w_full()
              .gap(u(4))
              .items_center()
              .child(qqImg("security.png", 12))
              .child(
                div()
                  .flex_1()
                  .min_w(0)
                  .truncate()
                  .text_size(u(12))
                  .text_color(need ? C.flashText : C.text)
                  .child(leadLine),
              ),
          )
          .when(Boolean(detailLine), (el) =>
            el.child(
              div()
                .w_full()
                .truncate()
                .text_size(u(12))
                .text_color(C.noticeText)
                .child(detailLine),
            ),
          ),
      )
      .child(
        h_flex()
          .flex_none()
          .gap(u(2))
          .items_center()
          .child(
            this.toolBtn(`qq-face-${id}`, "tb-face.png", "发送经典表情 (试听滴滴滴滴)", () => {
              sfx("msg", true);
            }),
          )
          .child(
            this.toolBtn(`qq-nudge-${id}`, "tb-nudge.png", "预览窗口抖动 (仅本机)", (cx) => {
              sfx("security", true);
              this.nudge.preview(Date.now());
              cx.notify();
            }),
          )
          .child(
            this.toolBtn(`qq-files-${id}`, "tb-group.png", "群共享 (当前目录的文件)", () => {
              sfx("folder");
              run("pane.focus", { pane: id });
              toggleDock(PAGE.files);
            }),
          )
          .child(
            this.toolBtn(`qq-changes-${id}`, "tb-sendfile.png", "传送文件 (还没提交的 Git 改动)", () => {
              sfx("folder");
              run("pane.focus", { pane: id });
              toggleDock(PAGE.changes);
            }),
          )
          .child(
            this.toolBtn(`qq-sr-${id}`, "tb-catch.png", "向右分屏 (Split Right)", () => {
              sfx("folder");
              run("pane.split", { direction: "right", pane: id });
            }),
          )
          .child(
            this.toolBtn(`qq-sd-${id}`, "tb-pic.png", "向下分屏 (Split Down)", () => {
              sfx("folder");
              run("pane.split", { direction: "down", pane: id });
            }),
          ),
      );

    return qqRoot(
      v_flex()
        .size_full()
        .bg(C.frameFace)
        .child(titleBar)
        .child(noticeBar),
    );
  }
}
