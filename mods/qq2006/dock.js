// The right sidebar's page strip, like the tabs on the side of a QQ 2006 chat window:
//   QQ秀    the QQ Show cards (role "show")
//   群共享  the focused pane's folder, with an editor (role "files", files.js)
//   传文件  the folder's uncommitted Git changes: Herdr's own `changes` panel

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run } from "herdr";
import { C, u, qqRoot, gradLayer, qqImg, qqIcon, winCtrl, sfx } from "./kit.js";

const SIDE = "qq-show";
const STACK = "qq-dock";
export const PAGE = { show: "qq-dock-show", files: "qq-dock-files", changes: "qq-dock-changes" };
const PAGES = [
  { id: PAGE.show, icon: () => qqImg("show.png", 16), label: "QQ秀", tip: "对方和我的 QQ 秀" },
  { id: PAGE.files, icon: () => qqIcon("folder-open", 16), label: "群共享", tip: "当前目录的文件" },
  { id: PAGE.changes, icon: () => qqImg("tb-sendfile.png", 16), label: "传文件", tip: "还没提交的 Git 改动" },
];
// The file tree and the diff need room: a narrower sidebar widens to this when one of them opens.
const WIDE = 340;

function find(node, id) {
  if (!node || typeof node !== "object") return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = find(child, id);
    if (hit) return hit;
  }
  return null;
}

/** Whether the sidebar is in this layout, whether it is shown, and which page it shows. */
export function dockState() {
  const tree = layout();
  const side = find(tree, SIDE);
  const stack = find(tree, STACK);
  return { present: Boolean(side), shown: Boolean(side && !side.hidden), page: stack?.active ?? PAGE.show, width: side?.size?.px };
}

/** Shows the sidebar on `page`. */
export function openDock(page) {
  const { width } = dockState();
  run("layout.show", { id: SIDE });
  run("layout.select", { stack: STACK, child: page });
  if (page !== PAGE.show && typeof width === "number" && width < WIDE) run("layout.resize", { id: SIDE, px: WIDE });
}

/** Hides the sidebar when it already shows `page`, otherwise shows it there. */
export function toggleDock(page) {
  const { shown, page: now } = dockState();
  if (shown && now === page) run("layout.hide", { id: SIDE });
  else openDock(page);
}

function pageTab(p, active) {
  return h_flex()
    .id(`qq-dock-tab-${p.id}`)
    .h(u(21))
    .flex_none()
    .relative()
    .overflow_hidden()
    .rounded_t(3)
    .border_t(1)
    .border_l(1)
    .border_r(1)
    .border_b(active ? 0 : 1)
    .border_color(active ? C.frameOuter : C.drawerBorder)
    .cursor_pointer()
    .tooltip(p.tip)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click(() => {
      if (active) return;
      sfx("folder");
      openDock(p.id);
    })
    .child(gradLayer(active ? C.white : C.drawerTop, active ? C.listBg : C.drawerBot, 180))
    .child(
      h_flex()
        .relative()
        .h_full()
        .px(u(5))
        .gap(u(3))
        .items_center()
        .child(p.icon())
        .child(div().whitespace_nowrap().text_color(active ? C.frameOuter : C.text).child(p.label)),
    );
}

export default class QQDock {
  render(_cx) {
    const { page } = dockState();
    return qqRoot(
      h_flex()
        .relative()
        .size_full()
        .overflow_hidden()
        .border_b(1)
        .border_color(C.frameOuter)
        .child(gradLayer(C.titleTop, C.titleBot))
        .child(
          h_flex()
            .relative()
            .size_full()
            .pl(u(4))
            .pr(u(5))
            .gap(u(2))
            .items_end()
            .children(PAGES.map((p) => pageTab(p, p.id === page)))
            .child(div().flex_1())
            .child(
              h_flex()
                .h_full()
                .items_center()
                .child(winCtrl("qq-dock-hide", "close", () => run("layout.hide", { id: SIDE }), "收起侧栏")),
            ),
        ),
    );
  }
}
