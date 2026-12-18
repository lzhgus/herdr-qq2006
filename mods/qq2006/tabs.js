// Classic QQ merged chat-window tab bar using real 40x40 QQ avatars!

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, panes, terminals, run } from "herdr";
import { dockState, toggleDock, PAGE } from "./dock.js";
import {
  C,
  ASSETS,
  u,
  menuHeight,
  qqRoot,
  gradLayer,
  qqButton,
  qqImg,
  qqAvatarImg,
  avatarWho,
  avatarPick,
  needsYou,
  sessionLabel,
  sfx,
  openQQMenu,
} from "./kit.js";

function leadPane(allPanes, tabId) {
  const mine = allPanes.filter((p) => p.tab === tabId && p.terminal);
  return mine.find((p) => p.focused) ?? mine.find((p) => p.program?.agent) ?? mine[0];
}

export default class QQTabs {
  init() {}

  render(_cx) {
    const sp = (spaces() ?? []).find((s) => s.active);
    const allPanes = panes() ?? [];
    const termByAddr = new Map((terminals() ?? []).map((t) => [t.address, t]));
    const visibleTabs = (sp?.tabs ?? []).filter((t) => !t.settled);
    const dock = dockState();
    const onShow = dock.shown && dock.page === PAGE.show;

    const tabEls = visibleTabs.map((t, idx) => {
      const lead = leadPane(allPanes, t.id);
      const term = lead?.terminal ? termByAddr.get(lead.terminal) : null;
      const wait = needsYou(t.status, term);
      const done = !wait && t.status === "done";
      const working = !wait && !done && t.status === "working";
      const active = Boolean(t.active);
      const label = sessionLabel(t, lead);
      const who = avatarWho(lead?.program, lead?.terminal, term, t.id);

      const topGrad = active ? "#ffffff" : wait ? C.drawerHoverTop : C.drawerTop;
      const botGrad = active ? "#e8f3ff" : wait ? C.drawerHoverBot : C.drawerBot;

      return h_flex()
        .id(`qq-tab-${idx}-${t.id}`)
        .h(u(26))
        .max_w(u(204))
        .flex_none()
        .relative()
        .overflow_hidden()
        .rounded_t(4)
        .border_t(1)
        .border_l(1)
        .border_r(1)
        .border_b(active ? 0 : 1)
        .border_color(active ? C.frameOuter : wait ? C.flashBorder : C.drawerBorder)
        .cursor_pointer()
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click(() => run("tab.select", { id: t.id }))
        .on_mouse_down("middle", (_e, cx) => {
          cx.stop_propagation();
          run("tab.close", { id: t.id });
        })
        .child(gradLayer(topGrad, botGrad, 180))
        .child(
          h_flex()
            .relative()
            .w_full()
            .h_full()
            .px(u(6))
            .gap(u(5))
            .items_center()
            .child(avatarPick(who, qqAvatarImg(who, { size: 16 })))
            .child(
              div()
                .flex_1()
                .min_w(0)
                .truncate()
                .text_size(u(12))
                .text_color(wait ? C.flashText : active ? C.frameOuter : C.text)
                .child(label),
            )
            .when(wait || done || working, (el) =>
              el.child(
                div()
                  .flex_none()
                  .w(u(6))
                  .h(u(6))
                  .rounded(3)
                  .bg(wait ? C.busy : done ? C.done : C.online)
                  .when(wait, (dot) => dot.loop("opacity", { from: 0.25, to: 1, period: 550 })),
              ),
            )
            .child(
              div()
                .id(`qq-tab-x-${idx}-${t.id}`)
                .w(u(14))
                .h(u(14))
                .flex_none()
                .flex()
                .items_center()
                .justify_center()
                .rounded(2)
                .hover((s) => s.bg("#df5b4f").text_color(C.white))
                .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                .on_click((_e, cx) => {
                  cx.stop_propagation();
                  sfx("folder");
                  run("tab.close", { id: t.id });
                })
                .child(svg(`${ASSETS}/icons/ctl-close.svg`).w(u(8)).h(u(8)).text_color(C.sub)),
            ),
        );
    });

    const newBtn = qqButton(
      "qq-new-tab",
      h_flex()
        .items_center()
        .gap(u(3))
        .child(svg(`${ASSETS}/icons/ctl-plus.svg`).w(u(9)).h(u(9)).text_color(C.frameOuter))
        .child(div().text_size(u(12)).text_color(C.text).child("新聊天")),
      (e) => {
        sfx("folder");
        const pos = e?.position ?? { x: 340, y: 38 };
        // A title, the shell, at most 8 agents and 新建 QQ群 under a separator (menu.js).
        const height = menuHeight({ titles: 1, items: 10, seps: 1 });
        openQQMenu("new", { x: pos.x, y: pos.y + 8 }, { width: u(224), height });
      },
      { h: 22, px: 6, tooltip: "新建终端或 Agent 聊天窗口" },
    );

    const layoutBtn = qqButton(
      "qq-switch-layout",
      div().text_size(u(12)).text_color(C.sub).child("换肤"),
      () => {
        sfx("folder");
        run("layout.switch", {});
      },
      { h: 22, px: 6, tooltip: "切换下一个布局 · 也可按 Ctrl+Shift+L" },
    );

    return qqRoot(
      h_flex()
        .size_full()
        .relative()
        .overflow_hidden()
        .border_b(1)
        .border_color(C.frameDark)
        .child(gradLayer("#b8d4f2", "#8bb6e6", 180))
        .child(
          h_flex()
            .relative()
            .size_full()
            .px(u(8))
            .pt(u(6))
            .gap(u(4))
            .items_end()
            .child(
              h_flex()
                .flex_1()
                .min_w(0)
                .h_full()
                .gap(u(3))
                .items_end()
                .overflow_hidden()
                .children(tabEls),
            )
            .child(
              h_flex()
                .flex_none()
                .pb(u(4))
                .gap(u(4))
                .items_center()
                .child(newBtn)
                .when(dock.present, (el) =>
                  el.child(qqButton(
                    "qq-toggle-show",
                    h_flex().gap(u(3)).items_center().child(qqImg("show.png", 16)).child("QQ秀"),
                    () => toggleDock(PAGE.show),
                    { h: 22, px: 5, active: onShow, tooltip: onShow ? "收起 QQ 秀" : "展开 QQ 秀" },
                  )),
                )
                .child(layoutBtn),
            ),
        ),
    );
  }
}
