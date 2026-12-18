// 群共享: the focused chat's folder as a tree. A file opens in an editor with find (⌘F) and save (⌘S).
// Lists folders with `sh` on the folder's machine; reads with readTextFile and saves with writeTextFile,
// which writes only while the file still holds what was opened, so an agent's edit is never overwritten.

import { div } from "gpui-kit";
import { h_flex, v_flex, Editor, EditorState, InputState, Input } from "gpui-base";
import { exec, focused, panes, readTextFile, settings, spaces, theme, watchFolder, window, writeTextFile } from "herdr";
import { C, u, qqRoot, gradLayer, qqIcon, qqButton, sfx } from "./kit.js";

const PER_FOLDER = 500;
const EDIT_MAX = 400000; // larger files open read-only: the editor gets slow, and readTextFile stops at 1 MiB
const SKIP = new Set([".git", ".DS_Store"]);
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", cjs: "js", jsonc: "json", toml: "yaml", yml: "yaml", svelte: "html", vue: "html" };

// Prints "d\0name\0" or "f\0name\0" per entry, hidden ones included, at most PER_FOLDER + 1.
const LIST = `cd -- "$1" || exit 1
n=0
for p in * .[!.]* ..?*; do
  [ -e "$p" ] || [ -L "$p" ] || continue
  if [ -d "$p" ]; then k=d; else k=f; fi
  printf '%s\\0%s\\0' "$k" "$p"
  n=$((n+1)); [ "$n" -gt ${PER_FOLDER} ] && break
done
exit 0`;

/** The focused pane's folder and the machine it is on (null: this computer). */
function place() {
  const f = focused();
  const space = (spaces() ?? []).find((s) => s.active);
  const pane = f?.pane ? (panes() ?? []).find((p) => p.pane === f.pane) : null;
  const on = (f?.pane === null && f?.terminal?.includes("/") ? f.terminal.split("/")[0] : space?.machine) || null;
  return { root: pane?.cwd || f?.cwd || space?.folder || null, on };
}

const join = (root, rel) => (rel ? `${root.replace(/\/$/, "")}/${rel}` : root);
const base = (path) => path?.split("/").filter(Boolean).pop() ?? "";

async function listFolder(path, on) {
  const r = await exec("sh", ["-c", LIST, "qq-files", path], { on, timeout: 10000 });
  if (r.code !== 0) throw new Error((r.stderr || "无法打开这个目录").trim());
  const parts = r.stdout.split("\0");
  const out = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (!SKIP.has(parts[i + 1])) out.push({ name: parts[i + 1], dir: parts[i] === "d" });
  }
  const more = out.length > PER_FOLDER;
  return { entries: out.slice(0, PER_FOLDER).sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)), more };
}

/** Offsets of every case-insensitive match of `q` in `text` (UTF-16, as the editor counts). */
export function findAll(text, q) {
  if (!q) return [];
  const hay = text.toLowerCase();
  const needle = q.toLowerCase();
  const at = [];
  for (let i = hay.indexOf(needle); i !== -1 && at.length < 10000; i = hay.indexOf(needle, i + needle.length)) at.push(i);
  return at;
}

export default class QQFiles {
  init(_props, cx) {
    this.cx = cx;
    this.root = null;
    this.on = null;
    this.entries = new Map(); // folder (relative, "" = root) -> {entries, more}
    this.open = new Set(); // unfolded folders
    this.saved = new Map(); // root -> {open, file}: what each folder showed when you left it
    this.file = null; // relative path of the open file
    this.code = null; // EditorState
    this.original = null; // the file's text as opened or last saved
    this.readonly = false;
    this.note = null; // {text, bad}
    this.leaving = null; // what to do once unsaved changes are settled: () => void
    this.find = InputState.new({ placeholder: "查找" });
    this.finding = false;
    this.hits = [];
    this.hit = -1;
    this.find.on("change", (_e, cx) => {
      this.search();
      this.step(0);
      this.shown = false; // the editor draws the match only once it has the keyboard
      cx.notify();
    });
    // Herdr's keymap takes ⌘F for terminal search before a key handler sees it: bindings in our own
    // context, deeper in, come first. Outside this page the chords keep their usual meaning.
    const mod = window()?.platform === "macos" ? "cmd" : "ctrl";
    try {
      cx.bind_keys([
        { keystroke: `${mod}-s`, action: "qq_files_save", context: "QQFiles" },
        { keystroke: `${mod}-f`, action: "qq_files_find", context: "QQFiles" },
        { keystroke: `${mod}-g`, action: "qq_files_next", context: "QQFiles" },
        { keystroke: `${mod}-shift-g`, action: "qq_files_prev", context: "QQFiles" },
        { keystroke: "escape", action: "qq_files_escape", context: "QQFiles" },
      ]);
    } catch {}
    this.keys = mod === "cmd" ? { find: "⌘F", save: "⌘S", next: "⌘G", prev: "⇧⌘G" } : { find: "Ctrl+F", save: "Ctrl+S", next: "Ctrl+G", prev: "Ctrl+Shift+G" };
    // Enter first shows the match typing found, then moves on.
    this.find.on("submit", (_e, cx) => this.jump(this.shown ? 1 : 0, cx));
  }

  get dirty() {
    return Boolean(this.code && !this.readonly && this.code.value() !== this.original);
  }

  // ---- folders

  follow(cx) {
    const { root, on } = place();
    if (root === this.root && on === this.on) return;
    if (this.dirty) return; // stay on the file until its changes are saved or dropped
    if (this.root) this.saved.set(JSON.stringify([this.on, this.root]), { open: this.open, file: this.file });
    const back = this.saved.get(JSON.stringify([on, root]));
    this.root = root;
    this.on = on;
    this.entries = new Map();
    this.open = new Set(back?.open);
    this.close();
    this.error = null;
    if (!root) return;
    this.reload(cx);
    this.watch(root, on, cx);
    if (back?.file) this.show(back.file, cx);
  }

  reload(cx) {
    const root = this.root;
    const on = this.on;
    for (const rel of ["", ...this.open]) {
      cx.spawn(async (cx) => {
        try {
          const got = await listFolder(join(root, rel), on);
          if (this.root !== root) return;
          this.entries.set(rel, got);
          this.error = null;
        } catch (e) {
          if (this.root !== root) return;
          if (rel === "") this.error = String(e.message ?? e);
          else this.open.delete(rel);
        }
        cx.notify();
      });
    }
  }

  watch(root, on, cx) {
    this.watching?.cancel();
    this.watching = null;
    if (on) return; // another machine: the 刷新 button reloads
    let w;
    try {
      w = watchFolder(root);
    } catch {
      return;
    }
    this.watching = w;
    cx.spawn(async (cx) => {
      while (this.watching === w) {
        let paths;
        try {
          paths = await w;
        } catch {
          return;
        }
        if (this.watching !== w) return;
        if (paths.length) {
          this.reload(cx);
          this.refreshFile(cx);
        } else {
          await cx.sleep(1000); // the watch was reclaimed: wait a little before asking again
        }
        if (this.watching !== w) return;
        w = watchFolder(root);
        this.watching = w;
      }
    });
  }

  toggle(rel, cx) {
    if (this.open.has(rel)) {
      for (const f of [...this.open]) if (f === rel || f.startsWith(rel + "/")) this.open.delete(f);
    } else {
      this.open.add(rel);
      if (!this.entries.has(rel)) this.reload(cx);
    }
    cx.notify();
  }

  // ---- the open file

  close() {
    this.code?.release();
    this.code = null;
    this.file = null;
    this.original = null;
    this.note = null;
    this.leaving = null;
    this.finding = false;
    this.hits = [];
    this.hit = -1;
  }

  show(rel, cx) {
    this.close();
    this.file = rel;
    const root = this.root;
    const on = this.on;
    cx.spawn(async (cx) => {
      try {
        const text = await readTextFile(join(root, rel), { on });
        if (this.file !== rel || this.root !== root) return;
        if (text === null) this.note = { text: "这个文件已经不在了", bad: true };
        else if (text.includes("\0")) this.note = { text: "二进制文件，不能预览", bad: true };
        else this.load(rel, text, cx);
      } catch {
        if (this.file === rel) this.note = { text: "打不开这个文件（太大或者不是文本）", bad: true };
      }
      cx.notify();
    });
    cx.notify();
  }

  load(rel, text, cx) {
    const t = theme();
    const big = text.length > EDIT_MAX;
    const ext = rel.includes(".") ? rel.split(".").pop().toLowerCase() : "txt";
    this.readonly = big || Boolean(this.on);
    this.original = text;
    this.code = EditorState.new({
      language: LANG[ext] ?? ext,
      readonly: this.readonly,
      value: big ? text.slice(0, EDIT_MAX) + "\n… (文件太长，后面没有显示)" : text,
      syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 },
    });
    this.code.on("change", (_e, cx) => {
      if (this.finding) this.search();
      cx.notify();
    });
    if (big) this.note = { text: "文件太大，只能看" };
    else if (this.on) this.note = { text: `${this.on} 上的文件，只能看` };
    if (this.finding) this.search();
  }

  /** After a change on disk: an unchanged editor takes the new text; an edited one keeps yours. */
  refreshFile(cx) {
    const rel = this.file;
    if (!rel || !this.code || this.readonly) return;
    const root = this.root;
    cx.spawn(async (cx) => {
      const text = await readTextFile(join(root, rel)).catch(() => null);
      if (this.file !== rel || this.root !== root || text === null || text === this.original) return;
      if (this.dirty) {
        this.note = { text: "别人也改了这个文件。保存会失败，可以先复制你的修改再重新载入", bad: true };
      } else {
        this.original = text;
        this.code.set_value(text);
        if (this.finding) this.search();
      }
      cx.notify();
    });
  }

  save(cx) {
    if (!this.dirty || this.saving) return;
    const rel = this.file;
    const text = this.code.value();
    this.saving = true;
    cx.spawn(async (cx) => {
      try {
        await writeTextFile(join(this.root, rel), text, this.original);
        if (this.file === rel) {
          this.original = text;
          this.note = { text: "已保存" };
          sfx("folder");
          const then = this.leaving;
          this.leaving = null;
          then?.();
        }
      } catch (e) {
        if (this.file === rel) this.note = { text: `没保存上：${String(e.message ?? e)}`, bad: true };
      } finally {
        this.saving = false;
        cx.notify();
      }
    });
    cx.notify();
  }

  /** Runs `go` now, or once the unsaved changes are saved or dropped. */
  leave(go, cx) {
    if (!this.dirty) go();
    else this.leaving = go;
    cx.notify();
  }

  revert(cx) {
    const rel = this.file;
    this.leaving = null;
    this.show(rel, cx);
  }

  // ---- find

  search() {
    this.hits = this.code ? findAll(this.code.value(), this.find.value()) : [];
    this.hit = -1;
  }

  /** Selects the next (dir 1), previous (-1) or current (0) match: the one at or after the cursor. */
  step(dir) {
    if (!this.code || !this.hits.length) return;
    const n = this.hits.length;
    if (this.hit !== -1 && dir !== 0) {
      this.hit = (this.hit + dir + n) % n;
    } else {
      const sel = this.code.selected_range();
      if (dir === -1) {
        let i = n - 1; // the last match before the cursor, else the last one
        while (i > 0 && this.hits[i] >= sel.start) i--;
        this.hit = this.hits[i] < sel.start ? i : n - 1;
      } else {
        const from = dir === 1 ? sel.end : sel.start;
        const i = this.hits.findIndex((at) => at >= from);
        this.hit = i === -1 ? 0 : i;
      }
    }
    const at = this.hits[this.hit];
    this.code.set_selected_range({ start: at, end: at + this.find.value().length });
  }

  /** Moves to a match and gives the editor the keyboard, so it draws the match highlighted. */
  jump(dir, cx) {
    if (!this.code || !this.find.value()) return;
    if (!this.finding || this.hit === -1) this.search(); // the text may have changed while the find bar was shut
    this.step(dir);
    if (this.hit !== -1) {
      this.shown = true;
      this.code.focus();
    }
    cx.notify();
  }

  openFind(cx) {
    if (!this.code) return;
    this.finding = true;
    this.search();
    this.shown = false;
    this.find.focus();
    cx.notify();
  }

  closeFind(cx) {
    this.finding = false;
    this.code?.focus();
    cx.notify();
  }

  // ---- drawing

  rows(rel, depth, out) {
    for (const e of this.entries.get(rel)?.entries ?? []) {
      const path = rel ? `${rel}/${e.name}` : e.name;
      const open = e.dir && this.open.has(path);
      out.push(
        h_flex()
          .id(`qq-file-${path}`)
          .h(u(20))
          .flex_none()
          .pl(u(4 + depth * 14))
          .pr(u(6))
          .gap(u(4))
          .items_center()
          .cursor_pointer()
          .hover((s) => s.bg(C.listHover))
          .tooltip(path)
          .on_click((_e, cx) => (e.dir ? this.toggle(path, cx) : this.show(path, cx)))
          .child(e.dir ? qqIcon(open ? "tri-down" : "tri-right", 9) : div().w(u(9)).flex_none())
          .child(qqIcon(e.dir ? (open ? "folder-open" : "folder") : "file", 16))
          .child(div().flex_1().min_w(0).truncate().child(e.name)),
      );
      if (open) this.rows(path, depth + 1, out);
    }
    if (this.entries.get(rel)?.more) {
      out.push(div().pl(u(18 + depth * 14)).py(u(2)).text_color(C.dim).child(`只显示前 ${PER_FOLDER} 项`));
    }
    return out;
  }

  caption(cx) {
    const file = this.file;
    return h_flex()
      .relative()
      .w_full()
      .h(u(24))
      .flex_none()
      .border_b(1)
      .border_color(C.drawerBorder)
      .child(gradLayer(C.drawerTop, C.drawerBot))
      .child(
        h_flex()
          .relative()
          .size_full()
          .px(u(4))
          .gap(u(4))
          .items_center()
          .when(Boolean(file), (el) =>
            el.child(qqButton("qq-files-back", "← 返回", (_e, cx) => this.leave(() => this.close(), cx), { h: 18, px: 4 })),
          )
          .child(qqIcon(file ? "file" : "folder-open", 16))
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .tooltip(file ? join(this.root, file) : (this.root ?? ""))
              .child((file ?? base(this.root)) + (this.dirty ? " *" : "")),
          )
          .when(Boolean(file && this.code), (el) =>
            el
              .child(qqButton("qq-files-find", "查找", (_e, cx) => (this.finding ? this.closeFind(cx) : this.openFind(cx)), { h: 18, px: 4, active: this.finding, tooltip: `在文件里查找 (${this.keys.find})` }))
              .when(!this.readonly, (el) =>
                el.child(qqButton("qq-files-save", this.saving ? "保存中" : "保存", (_e, cx) => this.save(cx), { h: 18, px: 4, color: this.dirty ? C.text : C.dim, tooltip: `保存 (${this.keys.save})` })),
              ),
          )
          .when(!file, (el) => el.child(qqButton("qq-files-reload", "刷新", (_e, cx) => this.reload(cx), { h: 18, px: 4 }))),
      );
  }

  findBar() {
    const total = this.hits.length;
    const at = this.hits[this.hit];
    const line = at === undefined ? "" : ` · 第${this.code.value().slice(0, at).split("\n").length}行`;
    const count = !this.find.value() ? "" : total ? `${this.hit + 1 || "-"}/${total}${line}` : "没找到";
    const arrow = (id, label, tip, go) =>
      div()
        .id(id)
        .px(u(4))
        .cursor_pointer()
        .text_color(C.sub)
        .hover((s) => s.text_color(C.text))
        .tooltip(tip)
        .on_click((_e, cx) => go(cx))
        .child(label);
    const move = (dir) => (cx) => this.jump(dir, cx);
    return h_flex()
      .w_full()
      .h(u(26))
      .flex_none()
      .px(u(4))
      .gap(u(2))
      .items_center()
      .bg(C.frameFace)
      .border_b(1)
      .border_color(C.drawerBorder)
      .child(
        div()
          .flex_1()
          .min_w(0)
          .h(u(20))
          .px(u(3))
          .flex()
          .items_center()
          .bg(C.white)
          .border(1)
          .border_color(C.frameShadow)
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .child(Input.new(this.find).h_full().text_size(u(12)).text_color(C.text)),
      )
      .child(div().flex_none().text_color(total || !this.find.value() ? C.sub : C.busy).child(count))
      .child(arrow("qq-find-prev", "▲", `上一个 (${this.keys.prev})`, move(-1)))
      .child(arrow("qq-find-next", "▼", `下一个 (回车 / ${this.keys.next})`, move(1)))
      .child(arrow("qq-find-close", "✕", "关闭查找 (Esc)", (cx) => this.closeFind(cx)));
  }

  noticeBar(cx) {
    if (this.leaving) {
      const btn = (id, label, go) => qqButton(id, label, go, { h: 18, px: 4 });
      return h_flex()
        .w_full()
        .flex_none()
        .px(u(5))
        .py(u(3))
        .gap(u(4))
        .items_center()
        .bg(C.flashBg)
        .border_b(1)
        .border_color(C.flashBorder)
        .text_color(C.flashText)
        .child(div().flex_1().min_w(0).child("修改还没保存"))
        .child(btn("qq-leave-save", "保存", (_e, cx) => this.save(cx)))
        .child(btn("qq-leave-drop", "不保存", (_e, cx) => {
          const go = this.leaving;
          this.leaving = null;
          this.original = this.code?.value() ?? this.original; // nothing left to protect
          go();
          cx.notify();
        }))
        .child(btn("qq-leave-stay", "取消", (_e, cx) => {
          this.leaving = null;
          cx.notify();
        }));
    }
    const n = this.note;
    if (!n) return null;
    return h_flex()
      .w_full()
      .flex_none()
      .px(u(5))
      .py(u(3))
      .gap(u(4))
      .items_center()
      .bg(n.bad ? "#fff2f2" : C.noticeBg)
      .border_b(1)
      .border_color(n.bad ? "#e8a0a0" : C.noticeBorder)
      .text_color(n.bad ? C.busy : C.noticeText)
      .child(div().flex_1().min_w(0).child(n.text))
      .when(Boolean(n.bad && this.code && !this.readonly), (el) =>
        el.child(qqButton("qq-files-revert", "重新载入", (_e, cx) => this.revert(cx), { h: 18, px: 4, tooltip: "丢掉你的修改，读回磁盘上的内容" })),
      );
  }

  render(cx) {
    this.follow(cx);
    const font = settings();
    const body = this.file
      ? this.code
        ? div() // the editor takes its parent's full height: bound it, or the bars above push its end off screen
            .flex_1()
            .min_h(0)
            .relative()
            .child(Editor.new(this.code).font_family(font.font_family).text_size(font.font_size).absolute().inset_0())
        : div().flex_1().p(u(8)).text_color(C.dim).child(this.note ? "" : "正在打开…")
      : v_flex()
          .id("qq-files-tree")
          .flex_1()
          .min_h(0)
          .py(u(2))
          .overflow_y_scrollbar()
          .children(this.rows("", 0, []))
          .when(!this.entries.get("")?.entries?.length, (el) =>
            el.child(div().p(u(8)).text_color(C.dim).child(this.error || (!this.root ? "没有打开的目录" : this.entries.has("") ? "这个目录是空的" : "正在读取…"))),
          );
    const notice = this.file ? this.noticeBar(cx) : null;
    return qqRoot(
      v_flex()
        .id("qq-files")
        .size_full()
        .min_h(0)
        .bg(C.listBg)
        .key_context("QQFiles")
        .on_action("qq_files_save", (_e, cx) => this.save(cx))
        .on_action("qq_files_find", (_e, cx) => this.openFind(cx))
        .on_action("qq_files_next", (_e, cx) => this.jump(1, cx))
        .on_action("qq_files_prev", (_e, cx) => this.jump(-1, cx))
        .on_action("qq_files_escape", (_e, cx) => {
          if (this.finding) this.closeFind(cx);
          else if (this.leaving) {
            this.leaving = null;
            cx.notify();
          }
        })
        .child(this.caption(cx))
        .when(Boolean(notice), (el) => el.child(notice))
        .when(this.finding && Boolean(this.code), (el) => el.child(this.findBar()))
        .child(body),
    );
  }
}
