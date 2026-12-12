import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { Nudge } from "./nudge.js";
import { agents, focused, panes, run, spaces, terminals } from "herdr";
import {
  ASSETS, C, u, qqRoot, bevel, gradLayer, qqImg, winCtrl, sessionLabel, userNick, hostOf, placeText,
  avatarWho, avatarOf, avatarPick, suitImg, suitName, shownStatus, typingDots,
} from "./kit.js";

function caption(sprite, text) {
  return h_flex()
    .relative().w_full().h(u(22)).flex_none()
    .border_b(1).border_color(C.drawerBorder)
    .child(gradLayer(C.drawerTop, C.drawerBot))
    .child(h_flex().relative().size_full().items_center().px(u(6)).gap(u(5))
      .child(qqImg(sprite, 16)).child(text));
}

function label(text) {
  return div().w_full().px(u(5)).py(u(3)).truncate().tooltip(text).text_color(C.sub).child(text);
}

function bubble(status, waitingLong) {
  const waiting = status === "blocked";
  const [icon, text] = waiting
    ? waitingLong ? ["tb-nudge.png", "还在等你哦"] : ["mail.png", "等你回复"]
    : status === "working" ? ["tb-font.png", "在忙"]
    : status === "done" ? ["tb-face.png", "搞定啦！"] : ["qq.png", "随时待命"];
  return h_flex().items_center().gap(u(3)).px(u(6)).py(u(2)).rounded(u(8))
    .border(1).border_color(waiting ? C.flashBorder : C.drawerBorder)
    .bg(waiting ? C.noticeBg : C.white).text_color(waiting ? C.flashText : C.text)
    .child(qqImg(icon, 13)).child(text)
    .when(status === "working", (el) => el.child(typingDots()));
}

function portrait(title, name, who, status, waitingLong) {
  const width = Math.min(u(132), 146);
  const height = Math.round(width * 1.615);
  const suit = who && avatarOf(who).outfit;
  const classic = !who || suit === "classic";
  const figure = who
    ? avatarPick(who, suitImg(suit, width, height, who.brand), true)
    : image(`${ASSETS}/img/show3.gif`).w(width).h(height);
  return v_flex().w_full().flex_none().items_center().bg(C.white).border(1).border_color(who?.color ?? C.drawerBorder)
    .child(caption("friend.png", suitName(suit) ? title + " · " + suitName(suit) : title))
    .child(v_flex().relative().w_full().items_center().pt(u(5)).gap(u(4))
      .when(!classic, (el) => el.child(gradLayer("#f8fcff", who.tint)))
      .when(Boolean(status), (el) => el.child(bubble(status, waitingLong)))
      .child(figure))
    .child(label(name));
}

export default class QQShow {
  init() {
    this.nudge = new Nudge();
  }

  render(cx) {
    const at = focused();
    const pane = panes().find((p) => p.pane === at?.pane);
    const space = spaces().find((s) => s.active);
    const tab = space?.tabs?.find((t) => t.id === at?.tab);
    const place = placeText(at?.cwd, hostOf(at?.terminal), pane?.branch);
    const agent = agents().find((a) => a.address === at?.terminal);
    const term = agent && terminals().find((t) => t.address === agent.address);
    const who = agent && avatarWho(agent.program, agent.address, term);
    const status = shownStatus(agent, term);
    const waitingLong = this.nudge.overdue(status === "blocked" ? agent?.since : null, Date.now(), cx);
    const bar = h_flex().relative().w_full().h(u(26)).flex_none()
      .child(gradLayer(C.titleTop, C.titleBot))
      .child(h_flex().relative().size_full().items_center().px(u(6)).gap(u(5))
        .child(qqImg("show.png", 16))
        .child(div().flex_1().text_color(C.white).child("QQ 秀"))
        .child(winCtrl("qq-hide-show", "close", () => run("layout.hide", { id: "qq-show" }), "收起 QQ 秀")));
    const cards = v_flex().id("qq-show-cards").flex_1().min_h(0).p(u(4)).gap(u(4)).overflow_y_scrollbar()
      .child(portrait("对方形象", sessionLabel(tab, pane), who, status, waitingLong))
      .child(v_flex().w_full().flex_none().bg(C.listBg).border(1).border_color(C.drawerBorder)
        .child(caption("qzone.png", "个人空间"))
        .child(label(space?.name || "暂无空间"))
        .when(Boolean(place), (el) => el.child(label(place))))
      .child(portrait("我的形象", userNick()));
    return qqRoot(bevel("frame", v_flex().size_full().child(bar).child(cards), { bg: C.frameFace }).size_full());
  }
}
