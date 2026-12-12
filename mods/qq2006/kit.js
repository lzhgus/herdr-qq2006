// QQ 2006 drawing kit: authentic classic QQ sprites,
// 40x40 original QQ avatars, classic metallic
// blue-silver bevels, real QQ sound effects, and brief reading.

import { div, svg, image, PathBuilder, Background } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, terminals, settings, shared, setShared, playSound, openOverlay, closeOverlay, home } from "herdr";
import { AV_IDS, SUITS, allocateFaces, avatarWho, briefOf, choice, scopes, sessionKey, withChoice, resolve } from "./identity.js";
export { briefOf, avatarWho, modelOf, suitName } from "./identity.js";
import { BASE, sizeOf, scaled } from "./size.js";

export const MOD = "qq2006";
export const ASSETS = `mods/${MOD}`;
export const UI_FONT = "Fusion Pixel 12px Prop zh-Hans";
export const MONO_FONT = "Fusion Pixel 12px Term zh-Hans";

// ---- Text size of the QQ interface. The terminals keep the layout's own font_size.

/** Shared: the text size the person picked in the main menu (one of size.js SIZES). Only the menu writes it, and carryOver once. */
export const SIZE_KEY = "qq2006.size";

// ---- Upgrade from qq2000: up to v0.5.0 the layout was called qq2000 and kept its choices under that name.

/** The choices a person made: avatars, sound preset, mute, text size. Timestamps and overlay ids start afresh. */
const CARRIED = ["avatars.v1", "preset", "mute", "size"];

/**
 * Copies each qq2000 choice to its qq2006 key while that key is unset. Once a key is set, here or by the person,
 * the old one is never read again. The qq2000 keys stay, so a v0.5.0 copy still finds them.
 */
export function carryOver() {
  for (const k of CARRIED) {
    if (shared(`qq2006.${k}`) != null) continue;
    const old = shared(`qq2000.${k}`);
    if (old != null) setShared(`qq2006.${k}`, old);
  }
}

let size = BASE;

/** The picked text size. main.js reads it before a role starts and before each draw, so one draw uses one size. */
export function readSize() {
  size = sizeOf(shared(SIZE_KEY));
  return size;
}

/**
 * Runs `draw` at the standard size, then puts the picked size back: every copy of the mod in the window
 * shares this module, and a click handler in another copy still needs the picked size.
 */
export function atStandardSize(draw) {
  const picked = size;
  size = BASE;
  try {
    return draw();
  } finally {
    size = picked;
  }
}

/**
 * `n` px of the 12px drawing, at the picked text size. Every length this mod draws goes through it,
 * except 1px lines (borders, separators, the frame), which stay 1px.
 * The helpers below take px of the 12px drawing and scale them here: pass `qqImg(file, 16)`, not `u(16)`.
 */
export const u = (n) => scaled(n, size);

// Classic early-2000s Tencent QQ blue-silver metallic palette
export const C = {
  frameOuter: "#1c4a82",
  frameMid: "#4d82be",
  frameFace: "#cde0f5",
  frameLight: "#eef6ff",
  frameHi: "#ffffff",
  frameShadow: "#7da2cc",
  frameDark: "#365f91",

  titleTop: "#6ab5ff",
  titleMid: "#1e6dd0",
  titleBot: "#0f4da3",
  titleOffTop: "#9ab7d9",
  titleOffBot: "#6b8db8",

  drawerTop: "#eff7ff",
  drawerBot: "#c2dbf5",
  drawerHoverTop: "#fff8db",
  drawerHoverBot: "#ffe49e",
  drawerBorder: "#6a95c4",

  listBg: "#f5faff",
  listHover: "#d8ecff",
  listSelBg: "#2874d4",
  listSelText: "#ffffff",

  noticeBg: "#fffbe6",
  noticeBorder: "#e2c46d",
  noticeText: "#664900",

  flashBg: "#ffeb99",
  flashBorder: "#e08e00",
  flashText: "#9e3800",

  text: "#0b2545",
  sub: "#3c5f87",
  dim: "#7390b0",
  white: "#ffffff",
  online: "#16a34a",
  busy: "#e11d48",
  done: "#ea580c",
};

// ---- Brief helper (compatible with ~/.config/bin/herdr-titles)

export function openNeed(term) {
  if (term?.status === "working") return "";
  const b = briefOf(term);
  return (b && !b.stale && b.need) || "";
}

export const needsYou = (status, term) => status === "blocked" || Boolean(openNeed(term));

/**
 * The status a session shows, from its row in `agents()`: Herdr turns "done" into "idle" there
 * once the person has looked, and a terminal's own status does not. null for a pane with no agent.
 */
export const shownStatus = (agent, term) => (needsYou(agent?.status, term) ? "blocked" : (agent?.status ?? null));

const clean = (s) =>
  (s ?? "")
    .replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "")
    .trim();

export function sessionLabel(tab, pane) {
  if (pane?.name) return pane.name;
  if (!tab) return pane?.title || "聊天窗口";
  const prog = pane?.program?.name;
  const live = clean(pane?.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test((pane?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling =
    live &&
    live !== (pane?.terminal ?? pane?.address) &&
    live !== prog &&
    !path &&
    !live.includes("@") &&
    live.toLowerCase() !== pane?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}

/** host: the machine the folder is on, null for this computer. Another machine's home is guessed. */
export function shortCwd(p, host = null) {
  if (!p) return "";
  if (host) return p.replace(/^(\/home\/[^/]+|\/Users\/[^/]+|\/root)(?=\/|$)/, "~");
  const h = home() ?? "";
  if (h && p.startsWith(h) && /^([\\/]|$)/.test(p.slice(h.length))) return "~" + p.slice(h.length);
  return p;
}

/** `~/src/x [main]`, with `joi: ` in front for another machine; "" when the folder is unknown. */
export function placeText(cwd, host, branch) {
  if (!cwd) return "";
  return `${host ? `${host}: ` : ""}${shortCwd(cwd, host)}${branch ? ` [${branch}]` : ""}`;
}

const colsOf = (ch) => (ch.codePointAt(0) < 0x1100 ? 1 : 2);

/** Tooltips never wrap. Breaks text every `max` columns (CJK counts 2), at a space when there is one. */
export function wrapText(text, max = 56) {
  const out = [];
  let line = "";
  let width = 0;
  for (const ch of text) {
    if (ch === "\n") {
      out.push(line);
      line = "";
      width = 0;
      continue;
    }
    const w = colsOf(ch);
    if (width + w > max && !"，。、；：？！）」』”".includes(ch)) {
      const cut = w === 1 && ch !== " " ? line.lastIndexOf(" ") + 1 : 0;
      const keep = cut > max / 2 ? line.slice(cut) : "";
      out.push(keep ? line.slice(0, cut).trimEnd() : line);
      line = keep;
      width = [...keep].reduce((n, c) => n + colsOf(c), 0);
      if (ch === " " && !line) continue;
    }
    line += ch;
    width += w;
  }
  if (line) out.push(line);
  return out.join("\n");
}

/** The machine a terminal address is on (`joi/t7` -> `joi`), null for this computer. */
export const hostOf = (address) => (address?.includes("/") ? address.split("/")[0] : null);
export const hostName = (host) => host ?? "本机";

export function userNick() {
  const h = home() ?? "";
  return h.split(/[\\/]/).filter(Boolean).pop() ?? "QQ用户";
}

// ---- Sounds (real classic QQ MP3s!)

export function isMuted() {
  return isBusy() || settings()?.sounds?.enabled === false;
}

export const isBusy = () => shared("qq2006.mute") === true;

export function toggleMute() {
  setShared("qq2006.mute", !isBusy());
}

// Only the QQ layout (or a clone named qq2006-*) may make QQ sounds, or have its blocks resized.
export const inQQ = () => /^qq2006(-|$)/.test(shared("layout") ?? "");

export function sfx(name, force = false) {
  if (!inQQ()) return;
  if (!force && isMuted()) return;
  try {
    playSound(`${ASSETS}/sounds/${name}.mp3`);
  } catch (_e) {}
}

// ---- Gradients & Bevels

const RECT = () =>
  PathBuilder.fill()
    .move_to("0%", "0%")
    .line_to("100%", "0%")
    .line_to("100%", "100%")
    .line_to("0%", "100%")
    .close()
    .build();

export function gradLayer(from, to, angle = 180) {
  return window
    .paint_path(RECT(), Background.linear_gradient(angle, from, to))
    .absolute()
    .top(0)
    .left(0)
    .size_full();
}

export function qqRoot(el) {
  return el.font_family(UI_FONT).text_size(u(12)).line_height(`${u(16)}px`).text_color(C.text);
}

const BEVELS = {
  raised: [
    [C.frameDark, C.frameHi],
    [C.frameShadow, C.frameLight],
  ],
  pressed: [
    [C.frameHi, C.frameDark],
    [C.frameLight, C.frameShadow],
  ],
  thinRaised: [[C.frameShadow, C.frameHi]],
  well: [[C.frameHi, C.frameShadow]],
  frame: [
    [C.frameOuter, C.frameOuter],
    [C.frameShadow, C.frameHi],
  ],
};

export function bevel(kind, content, o = {}) {
  const layers = BEVELS[kind] ?? [];
  const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0];
  let inner = div()
    .flex()
    .flex_col()
    .flex_1()
    .min_w(0)
    .min_h(0)
    .pt(u(pad[0]))
    .pb(u(pad[0]))
    .pl(u(pad[1]))
    .pr(u(pad[1]));
  if (o.bg) inner = inner.bg(o.bg);
  if (o.center) inner = inner.items_center().justify_center();
  inner = inner.child(content);
  let el = inner;
  for (let i = layers.length - 1; i >= 0; i--) {
    const [rb, tl] = layers[i];
    const a = div().flex().flex_col().flex_1().min_w(0).min_h(0).border_t(1).border_l(1).border_color(tl);
    const b = div().flex().flex_col().min_w(0).min_h(0).border_r(1).border_b(1).border_color(rb);
    el = b.child(a.child(el));
    if (i > 0) el = el.flex_1();
  }
  return el;
}

export function qqButton(id, content, onClick, o = {}) {
  const active = Boolean(o.active);
  const bg = o.bg ?? (active ? C.drawerHoverBot : C.frameFace);
  const face = h_flex()
    .flex_1()
    .items_center()
    .justify_center()
    .gap(u(4))
    .relative()
    .overflow_hidden()
    .when(!o.bg && !active, (el) => el.child(gradLayer(C.drawerTop, C.drawerBot, 180)))
    .when(active, (el) => el.child(gradLayer(C.drawerHoverTop, C.drawerHoverBot, 180)))
    .child(
      h_flex()
        .relative()
        .items_center()
        .justify_center()
        .gap(u(4))
        .px(u(o.px ?? 6))
        .child(typeof content === "string" ? div().text_color(o.color ?? C.text).child(content) : content),
    );
  let b = bevel(active ? "pressed" : "thinRaised", face, { bg })
    .id(id)
    .rounded(2)
    .cursor_pointer()
    .hover((s) => s.bg(C.drawerHoverTop))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation());
  if (o.w) b = b.w(u(o.w));
  if (o.h) b = b.h(u(o.h));
  if (o.tooltip) b = b.tooltip(o.tooltip);
  if (onClick) b = b.on_click((e, cx) => onClick(e, cx));
  return b;
}

// GPUI hover/active styles cannot change an image source. Reveal the next
// sprite underneath, keeping one fixed hit area even when the pointer leaves.
export function spriteButton(id, stem, w, h) {
  const layer = () => div().absolute().top(0).left(0).size_full();
  return div()
    .id(id)
    .relative()
    .w(u(w))
    .h(u(h))
    .flex_none()
    .cursor_pointer()
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .child(qqImg(`${stem}-down.png`, w, h))
    .child(
      layer()
        .id(`${id}-face`)
        .active((s) => s.opacity(0))
        .child(qqImg(`${stem}-hover.png`, w, h))
        .child(layer().hover((s) => s.opacity(0)).child(qqImg(`${stem}.png`, w, h))),
    );
}

export function winCtrl(id, kind, onClick, tip) {
  const el = spriteButton(id, `btn-${kind}`, kind === "min" ? 16 : 17, 16).on_click((e, cx) => {
    cx.stop_propagation();
    sfx("folder");
    onClick?.(e, cx);
  });
  return tip ? el.tooltip(tip) : el;
}

// ---- Authentic QQ PNG Sprites & SVG Icons

export function qqImg(file, w = 16, h = w) {
  return image(`${ASSETS}/img/${file}`).flex_none().w(u(w)).h(u(h));
}

/** Animated `...`, as wide at every step as three dots (a dot is 5px in UI_FONT at 12px), so nothing after it moves. */
export const typingDots = () => div().flex_none().w(u(18)).whitespace_nowrap().frames([".", "..", "..."], 400);

export function qqIcon(name, size = 16) {
  return image(`${ASSETS}/icons/${name}.svg`).flex_none().w(u(size)).h(u(size));
}

/** A program's own logo, from Herdr's program table. */
export function programIcon(program, size = 14) {
  if (!program?.icon) return null;
  return program.tint
    ? svg(program.icon).size(u(size)).flex_none().text_color(C.text)
    : image(program.icon).w(u(size)).h(u(size)).flex_none();
}

// Fallback notice line for a terminal with no brief. The joke goes first: narrow panes cut the end.
const TIPS = [
  "交谈中请勿轻信汇款、中奖信息，谨防 Agent 删库跑路",
  "凡宣称这是最后一个漏洞者，请参照中奖信息谨慎核实",
  "陌生依赖频繁申请加好友时，请逐一核验，切勿一键全通过",
  "好友发来火星文式虚构接口时，请先核查文档",
  "聊天记录未开通漫游服务，好友聊过几轮便会失忆",
  "好友反复诚恳道歉时，请留意其是否开启了自动回复",
  "请勿放任好友通宵挂太阳，谨防额度如 Q 币般见底",
  "谨防好友半夜偷菜，顺手改坏旧配置",
  "谨防好友只踩空间不留言，仅留下一行 TODO",
  "对方自称\"测试全部通过\"，请核实后再合并",
  "对方正在请求 rm -rf 权限，请电话确认是否本人",
  "对方说\"You're absolutely right!\"，不代表你真的对",
];

/** The same terminal always gets the same tip. */
export function safetyTip(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) | 0;
  return TIPS[Math.abs(h) % TIPS.length];
}

// tb-group.png recolored (img/qun-0..7.png, 0 is the original).
const QUN_COUNT = 8;

/** Group icon per space id: hashed, moved to the next free one on a clash. Ids are
 *  sorted first, so reordering spaces changes no icon. Repeats only past QUN_COUNT. */
export function qunIcons(ids) {
  const out = new Map();
  const taken = new Set();
  for (const id of [...ids].sort()) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) | 0;
    let n = Math.abs(h) % QUN_COUNT;
    if (taken.size < QUN_COUNT) while (taken.has(n)) n = (n + 1) % QUN_COUNT;
    taken.add(n);
    out.set(id, `qun-${n}.png`);
  }
  return out;
}

const AV_CHOICES = "qq2006.avatars.v1";
const SUIT_CHOICES = "qq2006.suits.v1";
const keyFor = (suit) => suit ? SUIT_CHOICES : AV_CHOICES;

// The views share this module. Keep only live assignments, never picker preferences.
let roster = new Map();
export function syncFaces(live, byAddress) {
  const people = live.map((a) => avatarWho(a.program, a.address, byAddress.get(a.address)));
  roster = allocateFaces(people, shared(AV_CHOICES), roster);
}

export function avatarOf(who) {
  // A tab or toast can be drawn before the buddy panel.
  if (who.job && who.project && who.address && !roster.has(sessionKey(who))) {
    syncFaces(agents(), new Map(terminals().map((t) => [t.address, t])));
  }
  return resolve(who, shared(AV_CHOICES), shared(SUIT_CHOICES), roster);
}

export function avatarSetFor(who, scope, suit) {
  return choice(shared(keyFor(suit)), who, scope, suit);
}

export function chooseAvatar(who, scope, id, suit) {
  const key = keyFor(suit);
  setShared(key, withChoice(shared(key), who, scope, id));
}

export function avatarImg(id, { size = 16 } = {}) {
  const src = String(id).startsWith("look-") ? "looks/" + id.slice(5) + "-face" : "avatars/" + id;
  return image(ASSETS + "/" + src + ".png").flex_none().w(u(size)).h(u(size));
}

export function suitImg(id, width, height, brand) {
  const path = id === "classic" ? "img/show1.gif"
    : id.startsWith("work-") ? "wardrobe/" + id.slice(5) + "-" + brand + ".webp"
    : "looks/" + id + ".png";
  // GPUI paints at the image's natural aspect ratio from its top left.
  const ratio = id.startsWith("work-") ? 536 / 286 : 394 / 244;
  const w = Math.min(width, Math.floor(height / ratio));
  return h_flex().flex_none().w(width).h(height).items_center().justify_center()
    .child(image(ASSETS + "/" + path).flex_none().w(w).h(Math.round(w * ratio)));
}

export function qqAvatarImg(who, opts) {
  return avatarImg(avatarOf(who).id, opts);
}

// The picker and its popup use the same grid measurements.
export function pickerGrid(suit) {
  return suit
    ? { ids: SUITS, columns: 7, w: 38, h: 70 }
    : { ids: AV_IDS, columns: 8, w: 32, h: 32 };
}

export function avatarPick(who, el, suit = false) {
  if (!who.address || !who.agent) return el;
  const open = (_e, cx) => {
    cx.stop_propagation();
    const { ids, columns, h } = pickerGrid(suit);
    const count = Object.values(scopes(who)).filter(Boolean).length;
    const rows = Math.ceil(ids.length / columns);
    const height = menuHeight({ titles: 1, items: count + 1, seps: 2 }) + rows * (u(h) + 4 + u(2)) + 2;
    openQQMenu(suit ? "suit" : "avatar", "pointer", { width: u(350), height, who });
  };
  const target = div().flex_none().on_mouse_down("right", open);
  if (suit) target.id("qq-pick-suit").cursor_pointer().tooltip("更换 QQ 秀").on_click(open);
  return target.child(el);
}

/** Authentic 40x40 QQ avatar in classic square frame; bounces when flashing! */
export function qqAvatar(who, { size = 26, flash = false, status = null } = {}) {
  const look = avatarOf(who);
  const img = avatarImg(look.id, { size });
  const side = u(size); // the picture; its 1px frame is added below
  const dot = u(7);
  const dotColor =
    status === "blocked" ? C.busy : status === "done" ? C.done : status === "working" ? C.online : null;

  let frame = div()
    .relative()
    .flex_none()
    .w(side + 2)
    .h(side + 2)
    .border(1)
    .border_color(who.color ?? (flash ? C.flashBorder : "#4b7cb5"))
    .bg(C.white)
    .child(img)
    .when(Boolean(who.job) && !look.scope && size >= 26, (el) =>
      el.child(div().absolute().left(-1).bottom(-1).child(qqIcon("job-" + who.job, 12))),
    )
    .when(Boolean(dotColor), (el) =>
      el.child(
        div()
          .absolute()
          .right(-1)
          .bottom(-1)
          .w(dot)
          .h(dot)
          .rounded(dot / 2)
          .bg(dotColor)
          .border(1)
          .border_color(C.white),
      ),
    );

  if (flash) {
    frame = div()
      .relative()
      .flex_none()
      .w(side + 4)
      .h(side + 4)
      .child(
        div()
          .absolute()
          .top(1)
          .left(1)
          .loop("top", { from: 0, to: 3, period: 420 })
          .child(frame),
      );
  }
  return frame;
}

// ---- Popup Menu helper

/**
 * The height of a popup menu with these parts, as menu.js draws them. A popup has the size it is opened
 * with, so whoever opens one counts its parts. Each part is rounded on its own, as it is drawn: scaling
 * the total instead comes out a few px short, and the menu grows a scrollbar.
 */
export function menuHeight({ items = 0, titles = 0, seps = 0 }) {
  const edges = 2 * u(4) + 6; // the list's padding, then the 1px frame and the two bevel lines, top and bottom
  return items * u(22) + titles * (u(16) + 2 * u(2)) + seps * (1 + 2 * u(3)) + edges;
}

/** `extra.width` and `extra.height` are px on screen: scale them with `u` or count them with `menuHeight`. */
export function openQQMenu(kind, at, extra = {}) {
  const prev = shared("qq2006.menuOverlay");
  if (prev) closeOverlay(prev);
  const id = openOverlay({
    mod: MOD,
    kind: "popup",
    frame: "none",
    at,
    width: extra.width ?? u(250),
    height: extra.height ?? u(360),
    props: { role: "menu", kind, ...extra },
  });
  setShared("qq2006.menuOverlay", id);
  return id;
}

/** Opens "发现新版本" for a newer release tag. One per window: opening it again replaces the open one. */
export function openQQUpdate(latest) {
  return openOverlay({
    mod: MOD,
    kind: "window",
    frame: "none",
    key: "qq2006.update",
    width: u(340),
    height: u(168),
    props: { role: "update", latest },
  });
}
