// Classic Tencent QQ 2006 Main Buddy Panel (left sidebar)
// powered by authentic original QQ sprites, 40x40 avatars, and classic sound effects!

import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  spaces,
  machines,
  agents,
  terminals,
  panes,
  focused,
  run,
  shared,
  setShared,
  setAgentOrder,
  notify,
  layouts,
  settings,
  window as appWindow,
  checking,
} from "herdr";
import {
  C,
  ASSETS,
  u,
  qqRoot,
  bevel,
  gradLayer,
  qqButton,
  spriteButton,
  qqImg,
  qqIcon,
  qunIcons,
  qqAvatar,
  qqAvatarImg,
  avatarWho,
  syncFaces,
  avatarPick,
  briefOf,
  openNeed,
  shownStatus,
  sessionLabel,
  hostOf,
  hostName,
  placeText,
  wrapText,
  userNick,
  isBusy,
  isMuted,
  toggleMute,
  sfx,
  openQQMenu,
} from "./kit.js";
import { mainMenuHeight } from "./menu.js";
import { childSessions, childStatus, rootSessions } from "./children.js";

const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

function buddyColor({ focused, pinned }) {
  if (pinned) return focused ? "#ffe0e0" : "#c31836";
  return focused ? C.listSelText : C.text;
}

function statusTag(st) {
  if (st === "blocked") return { text: "[等你回复]", color: C.busy };
  if (st === "done") return { text: "[新消息!]", color: C.done };
  if (st === "working") return { text: "[输入中...]", color: C.online };
  return { text: "[空闲]", color: C.sub };
}

// One drawer per machine, this computer first: `machines()`, so a machine with no
// space keeps its drawer, plus any machine only a space names.
function machineGroups(allSpaces, allMachines) {
  const groups = new Map([[null, { name: null, layout: "ready", spaces: [] }]]);
  for (const m of allMachines) groups.set(m.name ?? null, { name: m.name ?? null, layout: m.layout, spaces: [] });
  for (const s of allSpaces) {
    const name = s.machine ?? null;
    if (!groups.has(name)) groups.set(name, { name, layout: "unavailable", spaces: [] });
    groups.get(name).spaces.push(s);
  }
  return [...groups.values()];
}

export default class QQPanel {
  init(_p, _cx) {
    this.open = {
      needs: true,
      friends: true,
      spaces: true,
      settled: false,
    };
    this.foldedAgents = new Set();
    this.openGroups = new Set(); // space ids showing their members
    this.foldedMachines = new Set(); // machine names ("" here) hiding their groups
    this.prev = null;
    if (!checking()) {
      const now = Date.now();
      const last = Number(shared("qq2006.bootAt")) || 0;
      if (now - last > 15000) {
        setShared("qq2006.bootAt", now);
        sfx("knock");
      }
    }
  }

  checkSounds(items) {
    if (checking()) return;
    const next = new Map();
    for (const it of items) {
      next.set(it.agent.address, { raw: it.agent.status, eff: it.effStatus, need: Boolean(it.need) });
    }
    if (this.prev === null) {
      this.prev = next;
      return;
    }
    const preset = shared("qq2006.preset") ?? "classic";
    const nativeSnd = settings()?.sounds ?? {};
    const nativeDoneQQ = typeof nativeSnd.done === "string" && nativeSnd.done.includes("qq2006");
    const nativeBlockedQQ = typeof nativeSnd.blocked === "string" && nativeSnd.blocked.includes("qq2006");

    let play = null;
    for (const [addr, cur] of next.entries()) {
      const old = this.prev.get(addr);
      if (old && old.raw === cur.raw && old.eff === cur.eff) continue;
      if (cur.eff === "blocked" && old?.eff !== "blocked") {
        // Avoid double-playing if user also wired settings.json sounds.blocked to qq2006
        if (!(cur.raw === "blocked" && nativeBlockedQQ)) {
          play = "cough";
          break;
        }
      }
      if (preset === "quiet") continue;
      if (cur.raw === "done" && old?.raw !== "done") {
        if (!nativeDoneQQ) {
          play = play ?? (preset === "knock" ? "knock" : "msg");
        }
      } else if (cur.raw === "working" && (!old || old.raw === "idle" || old.raw === "done")) {
        play = play ?? (preset === "knock" ? "input" : "knock");
      }
    }
    this.prev = next;
    if (play) sfx(play);
  }

  drawerHeader(id, label, countText, open, alert, onToggle, action, dim = false) {
    return h_flex()
      .id(`qq-grp-${id}`)
      .w_full()
      .h(u(23))
      .flex_none()
      .relative()
      .overflow_hidden()
      .border_t(1)
      .border_b(1)
      .border_color(alert ? C.flashBorder : C.drawerBorder)
      .cursor_pointer()
      .on_mouse_down("left", (_e, c) => c.stop_propagation())
      .on_click((_e, cx) => {
        sfx("folder");
        onToggle();
        cx.notify();
      })
      .child(
        gradLayer(
          alert ? C.drawerHoverTop : C.drawerTop,
          alert ? C.drawerHoverBot : C.drawerBot,
          180,
        ),
      )
      .child(
        h_flex()
          .relative()
          .w_full()
          .h_full()
          .px(u(6))
          .gap(u(5))
          .items_center()
          .child(qqImg(open ? "group-open.png" : "group-close.png", 13))
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .text_color(alert ? C.flashText : dim ? C.dim : C.text)
              .child(label),
          )
          .child(
            div()
              .flex_none()
              .text_size(u(12))
              .text_color(alert ? C.flashText : C.sub)
              .child(countText),
          )
          .when(Boolean(action), (el) => el.child(action)),
      );
  }

  // `machine`: where the group goes ("" here). Without it Herdr picks the shown space's machine.
  newSpaceBtn(machine) {
    return div()
      .id(machine === undefined ? "qq-grp-new-space" : `qq-grp-new-space-${machine}`)
      .w(u(16))
      .h(u(16))
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(2)
      .cursor_pointer()
      .hover((s) => s.bg("#b7d6f5"))
      .tooltip(machine ? `在 ${machine} 上创建一个群` : "创建一个群")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => {
        cx.stop_propagation();
        sfx("global");
        run("space.new", machine === undefined ? {} : { machine });
      })
      .child(svg(`${ASSETS}/icons/ctl-plus.svg`).w(u(9)).h(u(9)).text_color(C.frameOuter));
  }

  // The hover card: what the row cuts off, and where the agent works.
  agentTip({ agent, need, brief, tab, pane }) {
    const did = brief?.did ? `${brief.stale ? "上次进展" : "进展"}: ${brief.did}` : "";
    const place = placeText(pane?.cwd, hostOf(agent.address), pane?.branch);
    return [
      sessionLabel(tab, pane) || agent.program?.name || agent.app,
      need ? `等你回复: ${need}` : did,
      place && `目录: ${place}`,
    ]
      .filter(Boolean)
      .map((s) => wrapText(s))
      .join("\n");
  }

  childFold(address, scope) {
    const children = this.children.get(address) ?? [];
    if (!children.length) return null;
    const open = !this.foldedAgents.has(address);
    const blocked = children.some(({ term }) => childStatus(term, this.listed) === "blocked");
    return h_flex()
      .id(`qq-fold-${scope}-${address}`)
      .flex_none()
      .items_center()
      .gap(u(3))
      .px(u(3))
      .h(u(18))
      .tooltip(open ? "收起子会话" : "展开子会话")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => {
        cx.stop_propagation();
        if (!this.foldedAgents.delete(address)) this.foldedAgents.add(address);
        cx.notify();
      })
      .child(qqIcon(open ? "tri-down" : "tri-right", 9))
      .when(!open, (el) => el.child(div().text_color(blocked ? C.busy : C.sub).child(String(children.length))));
  }

  withChildren(it, row, scope) {
    const address = it.agent.address;
    if (this.foldedAgents.has(address)) return [row];
    return [row, ...(this.children.get(address) ?? []).map(({ term, depth }) => {
      const listed = this.listed.get(term.address);
      const id = `qq-child-${scope}-${address}-${term.address}`;
      if (listed) return this.renderMemberRow(listed, id, it.space?.machine, depth);
      const status = childStatus(term, this.listed);
      const tag = statusTag(status);
      const selected = this.shownAgent === term.address;
      const who = avatarWho(term.program, term.address, term);
      const name = term.name || term.template || term.program?.name || term.address;
      return h_flex()
        .id(id)
        .w_full()
        .pl(u(20 + depth * 12))
        .pr(u(8))
        .py(u(3))
        .gap(u(6))
        .items_center()
        .bg(selected ? C.listSelBg : status === "blocked" ? "#fff9e0" : C.listBg)
        .cursor_pointer()
        .hover((s) => s.bg(selected ? C.listSelBg : C.listHover))
        .tooltip(wrapText(`${name}\n${term.address}`))
        .on_click(() => run("terminal.peek", { terminal: term.address }))
        .child(div().w(u(7)).h(u(10)).flex_none().border_l(1).border_b(1).border_color(C.drawerBorder))
        .child(qqAvatarImg(who, { size: 16 }))
        .child(div().flex_1().min_w(0).truncate().text_color(selected ? C.listSelText : C.sub).child(name))
        .child(div().flex_none().text_color(selected ? "#ffe58f" : tag.color).child(tag.text));
    })];
  }

  buddyMenu({ agent, pane, tab }, cx) {
    cx.stop_propagation();
    openQQMenu("buddy", "pointer", {
      width: u(164),
      height: 4 * u(22) + 6,
      address: agent.address,
      pinned: Boolean(agent.pinned),
      pane: agent.pane,
      tab: agent.tab,
      settled: Boolean(tab?.settled),
      cwd: pane?.cwd,
    });
  }

  renderAgentRow(it, idx) {
    const { agent, effStatus, need, brief, tab, space, pane, term } = it;
    const who = avatarWho(agent.program, agent.address, term);
    const host = hostOf(agent.address);
    const isSel = Boolean(agent.focused);
    const flash = effStatus === "blocked" || effStatus === "done";
    const name = sessionLabel(tab, pane) || agent.program?.name || agent.app || "好友";
    const subText = need || (brief && !brief.stale ? brief.did : "") || space?.name || "";
    const tag = statusTag(effStatus);

    return h_flex()
      .id(`qq-ag-${idx}-${agent.address}`)
      .w_full()
      .px(u(8))
      .py(u(5))
      .gap(u(8))
      .items_center()
      .bg(isSel ? C.listSelBg : flash ? "#fff9e0" : C.listBg)
      .border_b(1)
      .border_color("#e4effa")
      .cursor_pointer()
      .hover((s) => s.bg(isSel ? C.listSelBg : C.listHover))
      .tooltip(this.agentTip(it))
      .on_mouse_down("right", (_e, cx) => this.buddyMenu(it, cx))
      .on_click(() => run("agent.focus", { terminal: agent.address }))
      .when(this.children.get(agent.address).length > 0, (el) => el.child(this.childFold(agent.address, idx)))
      .child(
        avatarPick(
          who,
          qqAvatar(who, {
            size: 28,
            flash,
            status: effStatus,
          }),
        ),
      )
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .gap(1)
          .child(
            h_flex()
              .w_full()
              .gap(u(4))
              .items_center()
              .child(
                div()
                  .flex_1()
                  .min_w(0)
                  .truncate()
                  .text_color(buddyColor(agent))
                  .child(name),
              )
              .child(
                div()
                  .flex_none()
                  .text_size(u(12))
                  .text_color(isSel ? "#ffe58f" : tag.color)
                  .child(tag.text),
              ),
          )
          .when(Boolean(subText || host), (el) =>
            el.child(
              h_flex()
                .w_full()
                .gap(u(4))
                .items_center()
                .child(
                  div()
                    .flex_1()
                    .min_w(0)
                    .truncate()
                    .text_size(u(12))
                    .text_color(isSel ? "#dceeff" : need ? C.flashText : C.sub)
                    .child(subText),
                )
                .when(Boolean(host), (line) =>
                  line.child(
                    div()
                      .flex_none()
                      .text_size(u(12))
                      .text_color(isSel ? "#dceeff" : C.dim)
                      .child(host),
                  ),
                ),
            ),
          ),
      );
  }

  toggleGroup(id, cx) {
    if (!this.openGroups.delete(id)) this.openGroups.add(id);
    sfx("folder");
    cx.notify();
  }

  renderMemberRow(it, id, machine, depth = 0) {
    const { agent, effStatus, tab, pane, term } = it;
    const who = avatarWho(agent.program, agent.address, term);
    const isSel = Boolean(agent.focused);
    const flash = effStatus === "blocked" || effStatus === "done";
    const tag = statusTag(effStatus);
    const host = hostOf(agent.address);
    return h_flex()
      .id(id)
      .w_full()
      .pl(u(depth ? 20 + depth * 12 : 27))
      .pr(u(8))
      .py(u(3))
      .gap(u(6))
      .items_center()
      .bg(isSel ? C.listSelBg : flash ? "#fff9e0" : C.listBg)
      .border_b(1)
      .border_color("#e6f0fa")
      .cursor_pointer()
      .hover((s) => s.bg(isSel ? C.listSelBg : C.listHover))
      .tooltip(this.agentTip(it))
      .on_mouse_down("right", (_e, cx) => this.buddyMenu(it, cx))
      .on_click(() => run("agent.focus", { terminal: agent.address }))
      .when(!depth && this.children.get(agent.address).length > 0, (el) => el.child(this.childFold(agent.address, id)))
      .child(avatarPick(who, qqAvatarImg(who, { size: 16 })))
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_color(buddyColor(agent))
          .child(sessionLabel(tab, pane) || agent.program?.name || agent.app || "好友"),
      )
      // The drawer names the group's machine; an agent can be on another one (hc run --on).
      .when(host !== (machine ?? null), (el) =>
        el.child(div().flex_none().text_color(isSel ? "#dceeff" : C.dim).child(hostName(host))),
      )
      .child(
        div()
          .flex_none()
          .text_color(isSel ? "#ffe58f" : tag.color)
          .child(tag.text),
      );
  }

  // A machine's groups. A folded drawer lights up when an agent in it waits for a reply.
  renderMachine({ name, layout, spaces: list }, groupRows, waiting) {
    const key = name ?? "";
    const open = !this.foldedMachines.has(key);
    const ready = layout === "ready";
    const suffix = ready ? "" : layout === "loading" ? " (登录中...)" : " (离线)";
    const header = this.drawerHeader(
      `machine-${key}`,
      `${name === null ? "我的QQ群" : `${name} 的QQ群`}${suffix}`,
      `[${list.length}]`,
      open,
      !open && waiting.some((x) => list.some((sp) => sp.id === x.agent.space)),
      () => {
        if (!this.foldedMachines.delete(key)) this.foldedMachines.add(key);
      },
      ready ? this.newSpaceBtn(key) : null,
      !ready,
    );
    return open ? [header, ...groupRows(list)] : [header];
  }

  // A space as a QQ group: clicking another group shows it and its members,
  // clicking the shown one folds or unfolds them. The arrow only folds.
  // Right click renames it.
  renderGroup(sp, icon, members) {
    const open = this.openGroups.has(sp.id);
    const rows = [this.renderSpaceRow(sp, icon, members, open)];
    if (!open) return rows;
    if (members.length) return rows.concat(rootSessions(members, this.children).flatMap((it) =>
      this.withChildren(it, this.renderMemberRow(it, `qq-mem-${sp.id}-${it.agent.address}`, sp.machine), sp.id)));
    return rows.concat(
      div().pl(u(27)).pr(u(8)).py(u(3)).text_color(C.dim).child("群里还没有 Agent"),
    );
  }

  renderSpaceRow(sp, icon, members, open) {
    const active = Boolean(sp.active);
    // Unread: agents waiting for a reply (blocked) or finished unseen (done).
    const blocked = members.some((x) => x.effStatus === "blocked");
    const unread = members.filter((x) => x.effStatus === "blocked" || x.effStatus === "done").length;
    const activeCount = members.filter((x) => x.effStatus !== "idle").length;
    return h_flex()
      .id(`qq-sp-${sp.id}`)
      .w_full()
      .pl(u(3))
      .pr(u(8))
      .py(u(4))
      .gap(u(4))
      .items_center()
      .bg(active ? C.listSelBg : C.listBg)
      .border_b(1)
      .border_color("#e6f0fa")
      .cursor_pointer()
      .hover((s) => s.bg(active ? C.listSelBg : C.listHover))
      .on_click((_e, cx) => {
        if (active) return this.toggleGroup(sp.id, cx);
        this.openGroups.add(sp.id);
        run("space.select", { id: sp.id });
        cx.notify();
      })
      .on_mouse_down("right", (_e, c) => {
        c.stop_propagation();
        openQQMenu("space", "pointer", { width: u(152), height: u(30), space: sp.id });
      })
      .child(
        div()
          .id(`qq-sp-fold-${sp.id}`)
          .w(u(13))
          .h(u(16))
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click((_e, cx) => {
            cx.stop_propagation();
            this.toggleGroup(sp.id, cx);
          })
          .child(
            svg(`${ASSETS}/icons/${open ? "tri-down" : "tri-right"}.svg`)
              .w(u(9))
              .h(u(9))
              .text_color(active ? C.listSelText : C.sub),
          ),
      )
      .child(qqImg(icon, 16))
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .child(
            h_flex()
              .w_full()
              .gap(u(4))
              .items_center()
              .child(
                div()
                  .flex_1()
                  .min_w(0)
                  .truncate()
                  .text_color(active ? C.listSelText : C.text)
                  .child(sp.name),
              )
              .when(unread > 0, (el) =>
                el.child(
                  h_flex()
                    .flex_none()
                    .h(u(14))
                    .min_w(u(14))
                    .px(u(4))
                    .items_center()
                    .justify_center()
                    .rounded(u(14) / 2)
                    .bg(blocked ? C.busy : C.done)
                    .text_size(u(11))
                    .text_color("#ffffff")
                    .child(String(unread)),
                ),
              )
              .child(
                div()
                  .flex_none()
                  .text_size(u(12))
                  .text_color(active ? "#d0e7ff" : C.dim)
                  .child(`[${activeCount}/${members.length}]`),
              ),
          )
          .when(Boolean(sp.branch), (el) =>
            el.child(
              div()
                .w_full()
                .truncate()
                .text_size(u(12))
                .text_color(active ? "#cde4ff" : C.dim)
                .child(sp.branch),
            ),
          ),
      );
  }

  serviceBtn(id, imgFile, tip, onClick) {
    return div()
      .id(id)
      .w(u(20))
      .h(u(20))
      .flex()
      .items_center()
      .justify_center()
      .rounded(2)
      .cursor_pointer()
      .hover((s) => s.bg("#b7d6f5"))
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => onClick?.())
      .child(qqImg(imgFile, 16));
  }

  render(_cx) {
    const allSpaces = spaces() ?? [];
    const allAgents = agents() ?? [];
    const allTerms = terminals() ?? [];
    const allPanes = panes() ?? [];
    const termByAddr = new Map(allTerms.map((t) => [t.address, t]));
    syncFaces(allAgents, termByAddr);
    const paneById = new Map(allPanes.map((p) => [p.pane, p]));
    const spaceById = new Map(allSpaces.map((s) => [s.id, s]));
    const qunById = qunIcons(allSpaces.map((s) => s.id));
    const tabById = new Map();
    for (const s of allSpaces) for (const t of s.tabs ?? []) tabById.set(t.id, t);

    const items = allAgents.map((a) => {
      const term = termByAddr.get(a.address);
      const brief = briefOf(term);
      const need = openNeed(term);
      const effStatus = shownStatus(a, term);
      return {
        agent: a,
        term,
        brief,
        need,
        effStatus,
        space: spaceById.get(a.space),
        tab: tabById.get(a.tab),
        pane: paneById.get(a.pane),
      };
    });

    items.sort(
      (a, b) =>
        Number(Boolean(b.agent.pinned)) - Number(Boolean(a.agent.pinned)) ||
        (RANK[b.effStatus] ?? 0) - (RANK[a.effStatus] ?? 0),
    );
    this.listed = new Map(items.map((it) => [it.agent.address, it]));
    this.children = new Map(items.map((it) => [it.agent.address, childSessions(allTerms, it.agent.address)]));
    this.shownAgent = focused()?.agent;
    const roots = rootSessions(items, this.children);
    for (const address of this.foldedAgents) {
      if (!this.children.get(address)?.length) this.foldedAgents.delete(address);
    }
    setAgentOrder(items.map((x) => x.agent.address));
    this.checkSounds(items);

    const waiting = items.filter((x) => x.effStatus === "blocked");
    const activeCount = items.filter((x) => x.effStatus !== "idle").length;
    const activeSpace = allSpaces.find((s) => s.active);
    const settledTabs = [];
    for (const s of allSpaces) {
      for (const t of s.tabs ?? []) {
        if (t.settled) settledTabs.push({ space: s, tab: t });
      }
    }

    const mac = appWindow()?.platform === "macos";
    const muted = isMuted();
    const busy = isBusy();

    // 1. Classic Glossy QQ Title Bar
    const header = h_flex()
      .w_full()
      .h(u(28))
      .flex_none()
      .relative()
      .overflow_hidden()
      .border_b(1)
      .border_color(C.frameOuter)
      .child(gradLayer(C.titleTop, C.titleBot, 180))
      .child(
        h_flex()
          .relative()
          .w_full()
          .h_full()
          .pl(mac ? 72 : u(8)) // 72: room for the three window buttons macOS draws, which do not grow
          .pr(u(8))
          .gap(u(5))
          .items_center()
          .child(qqImg("qq.png", 18))
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .text_size(u(12))
              .text_color(C.white)
              .child("QQ 2006"),
          )
          .child(
            h_flex()
              .id("qq-presence")
              .flex_none()
              .items_center()
              .gap(u(3))
              .px(u(3))
              .h(u(19))
              .rounded(2)
              .text_size(u(12))
              .text_color(C.white)
              .cursor_pointer()
              .hover((s) => s.bg("#1254a2"))
              .tooltip(busy ? "切换为在线，解除 QQ 提示音静音" : "切换为忙碌，静音 QQ 提示音")
              .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
              .on_click((_e, cx) => {
                toggleMute();
                cx.notify();
              })
              .child(busy
                ? qqIcon("sound-off", 13)
                : div().w(u(8)).h(u(8)).rounded(u(4)).border(1).border_color(C.white).bg("#38d463"))
              .child(busy ? "忙碌" : "在线"),
          ),
      );

    // 2. Classic User Card + Original QQ Mini Service Icons (空间/邮箱/宠物/音乐/游戏)
    const profile = v_flex()
      .w_full()
      .flex_none()
      .relative()
      .overflow_hidden()
      .border_b(1)
      .border_color(C.drawerBorder)
      .child(gradLayer("#eaf4ff", "#c4dcf5", 180))
      .child(
        h_flex()
          .relative()
          .w_full()
          .px(u(8))
          .pt(u(7))
          .pb(u(4))
          .gap(u(8))
          .items_center()
          .child(
            div()
              .relative()
              .flex_none()
              .w(u(36) + 4)
              .h(u(36) + 4)
              .border(1)
              .border_color(C.frameDark)
              .bg(C.white)
              .p(1)
              .child(image(`${ASSETS}/avatars/1.png`).w(u(36)).h(u(36))),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(u(2))
              .child(
                h_flex()
                  .w_full()
                  .gap(u(4))
                  .items_center()
                  .child(div().flex_none().text_size(u(12)).text_color(C.text).child(userNick()))
                  .child(qqIcon("level-sun", 11))
                  .child(qqIcon("level-moon", 11))
                  .child(qqIcon("level-star", 11)),
              )
              .child(
                div()
                  .w_full()
                  .truncate()
                  .text_size(u(12))
                  .text_color(C.sub)
                  .child(activeSpace ? `群: ${activeSpace.name}` : "今天你写代码了吗?"),
              )
              .child(
                h_flex()
                  .gap(u(3))
                  .items_center()
                  .child(
                    this.serviceBtn("qq-svc-qzone", "qzone.png", "QQ 空间 (踩踩空间)", () => {
                      sfx("global");
                      notify({ title: "QQ 空间", body: "你的空间今日人气 +1，记得去踩好友哦~", level: "info" });
                    }),
                  )
                  .child(
                    this.serviceBtn("qq-svc-mail", "mail.png", "QQ 邮箱 (查看未读消息)", () => {
                      sfx("msg");
                      if (waiting.length > 0) run("agent.next", {});
                      else notify({ title: "QQ 邮箱", body: "收件箱空空如也，没有待回复 Agent", level: "info" });
                    }),
                  )
                  .child(
                    this.serviceBtn("qq-svc-pet", "pet.png", "QQ 宠物 (喂企鹅)", () => {
                      sfx("knock");
                      notify({ title: "Q 宠宝贝", body: "主人好！我今天帮你盯着所有 Agent 干活啦~", level: "success" });
                    }),
                  )
                  .child(
                    this.serviceBtn("qq-svc-music", "music.png", "QQ 音乐 (试听滴滴声)", () => {
                      sfx("msg", true);
                    }),
                  )
                  .child(
                    this.serviceBtn("qq-svc-game", "game.png", "QQ 游戏大厅 (切换 Win98 玩扫雷)", () => {
                      sfx("folder");
                      if ((layouts() ?? []).includes("win98")) run("layout.switch", { name: "win98" });
                      else run("app.palette", {});
                    }),
                  ),
              ),
          ),
      );

    const groups = machineGroups(allSpaces, machines() ?? []);
    const grouped = groups.length > 1;
    const groupRows = (list) =>
      list.flatMap((sp) =>
        this.renderGroup(
          sp,
          qunById.get(sp.id),
          items.filter((x) => x.agent.space === sp.id),
        ),
      );

    // 3. Scrollable Buddy List
    const listArea = v_flex()
      .id("qq-buddy-list")
      .flex_1()
      .min_h(0)
      .w_full()
      .bg(C.listBg)
      .overflow_y_scrollbar()
      .when(waiting.length > 0, (el) =>
        el
          .child(
            this.drawerHeader(
              "needs",
              "等待回复",
              `[${waiting.length}条新消息]`,
              this.open.needs,
              true,
              () => (this.open.needs = !this.open.needs),
            ),
          )
          .when(this.open.needs, (e2) => e2.children(rootSessions(waiting, this.children).flatMap((it, i) =>
            this.withChildren(it, this.renderAgentRow(it, i), "needs")))),
      )
      .child(
        this.drawerHeader(
          "friends",
          "我的好友 (Agents)",
          `[${activeCount}/${items.length}]`,
          this.open.friends,
          false,
          () => (this.open.friends = !this.open.friends),
        ),
      )
      .when(this.open.friends, (el) =>
        items.length
          ? el.children(roots.flatMap((it, i) => this.withChildren(it, this.renderAgentRow(it, 100 + i), "friends")))
          : el.child(
              div()
                .px(u(12))
                .py(u(10))
                .text_size(u(12))
                .text_color(C.dim)
                .child("暂无在线 Agent，点右上角[+ 新聊天]新建"),
            ),
      )
      .children(
        grouped
          ? groups.flatMap((g) => this.renderMachine(g, groupRows, waiting))
          : [
              this.drawerHeader(
                "spaces",
                "QQ群 / 空间",
                `[${allSpaces.length}]`,
                this.open.spaces,
                false,
                () => (this.open.spaces = !this.open.spaces),
                this.newSpaceBtn(),
              ),
              ...(this.open.spaces ? groupRows(allSpaces) : []),
            ],
      )
      .when(settledTabs.length > 0, (el) =>
        el
          .child(
            this.drawerHeader(
              "settled",
              "已收起会话",
              `[${settledTabs.length}]`,
              this.open.settled,
              false,
              () => (this.open.settled = !this.open.settled),
            ),
          )
          .when(this.open.settled, (e2) =>
            e2.children(
              settledTabs.map(({ space, tab }, i) =>
                h_flex()
                  .id(`qq-set-${i}-${tab.id}`)
                  .w_full()
                  .px(u(10))
                  .py(u(4))
                  .gap(u(6))
                  .items_center()
                  .bg(C.listBg)
                  .border_b(1)
                  .border_color("#e6f0fa")
                  .cursor_pointer()
                  .hover((s) => s.bg(C.listHover))
                  .on_click(() => {
                    run("space.select", { id: space.id });
                    run("tab.select", { id: tab.id });
                  })
                  .child(qqImg("qq-off.png", 14))
                  .child(
                    div()
                      .flex_1()
                      .min_w(0)
                      .truncate()
                      .text_size(u(12))
                      .text_color(C.dim)
                      .child(`${tab.name} · ${space.name}`),
                  ),
              ),
            ),
          ),
      )
      .when(grouped || this.open.spaces, (el) =>
        el.child(
          div()
            .id("qq-spaces-blank")
            .w_full()
            .flex_1()
            .min_h(u(24))
            .on_mouse_down("right", (_e, c) => {
              c.stop_propagation();
              openQQMenu("space-context", "pointer", { width: u(152), height: u(30) });
            }),
        ),
      );

    // 4. Classic Bottom QQ Control Strip with REAL green glossy 菜单 button!
    const footer = h_flex()
      .w_full()
      .h(u(34))
      .flex_none()
      .px(u(5))
      .gap(u(4))
      .items_center()
      .relative()
      .overflow_hidden()
      .border_t(1)
      .border_color(C.drawerBorder)
      .child(gradLayer("#deecfa", "#b4d0ee", 180))
      .child(
        spriteButton("qq-btn-menu", "menu-btn", 65, 24)
          .tooltip("QQ 主菜单 (原版音效试听 / 切换皮肤 / 新建)")
          .on_click((e) => {
            sfx("folder");
            const pos = e?.position ?? { x: 10, y: 420 };
            // Above the button, and no taller than the room there: the menu's list scrolls when it is cut.
            const height = Math.min(mainMenuHeight(), Math.max(u(120), pos.y - 44));
            openQQMenu("main", { x: 8, y: Math.max(40, pos.y - 4 - height) }, { width: u(266), height });
          }),
      )
      .child(
        qqButton(
          "qq-btn-find",
          h_flex()
            .items_center()
            .gap(u(3))
            .child(qqImg("search.png", 14))
            .child(div().text_color(C.text).child("查找")),
          () => {
            sfx("folder");
            run("app.palette", {});
          },
          { h: 24, px: 6, tooltip: "查找命令 / 会话 (Command Palette)" },
        ),
      )
      .child(div().flex_1())
      .child(
        qqButton(
          "qq-btn-horn",
          h_flex()
            .items_center()
            .gap(u(2))
            .child(qqImg("horn.png", 15))
            .when(waiting.length > 0, (el) =>
              el.child(div().text_size(u(12)).text_color(C.busy).child(String(waiting.length))),
            ),
          () => {
            if (waiting.length > 0) {
              sfx("msg");
              run("agent.next", {});
            } else {
              sfx("msg", true);
            }
          },
          {
            h: 24,
            px: 5,
            active: waiting.length > 0,
            tooltip: waiting.length > 0 ? "跳转到下一条待回复消息" : "试听原版滴滴滴滴声",
          },
        ),
      )
      .child(
        qqButton(
          "qq-btn-snd",
          qqIcon(muted ? "sound-off" : "sound-on", 14),
          (_e, cx) => {
            toggleMute();
            if (!isMuted()) sfx("folder");
            cx.notify();
          },
          { h: 24, px: 5, tooltip: muted ? "开启 QQ 经典音效" : "静音 QQ 音效" },
        ),
      );

    const shell = v_flex()
      .size_full()
      .bg(C.frameFace)
      .child(header)
      .child(profile)
      .child(
        div()
          .flex_1()
          .min_h(0)
          .w_full()
          .p(u(4))
          .bg(C.frameFace)
          .child(bevel("well", listArea, { bg: C.listBg }).size_full()),
      )
      .child(footer);

    return qqRoot(
      div()
        .size_full()
        .p(u(2))
        .bg(C.frameMid)
        .child(bevel("frame", shell, { bg: C.frameFace }).size_full()),
    );
  }
}
