// Run before a release: node --test tools/
// The text size setting: which stored values count as a size, the room the layout's blocks get at each,
// and when the status bar rewrites the layout.
// Needs Node 22.7 or newer (it loads the mod's .js file as a module without a package.json).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sizeOf, scaled, LayoutFit } from "../mods/qq2006/size.js";

const LAYOUT = JSON.parse(readFileSync(new URL("../layouts/qq2006.json", import.meta.url), "utf8"));
const copy = (tree) => JSON.parse(JSON.stringify(tree));

function find(tree, id) {
  if (tree?.id === id) return tree;
  for (const child of tree?.children ?? []) {
    const hit = find(child, id);
    if (hit) return hit;
  }
  return null;
}

function header(tree) {
  const h = tree?.content?.pane?.header;
  if (h) return h;
  for (const child of tree?.children ?? []) {
    const hit = header(child);
    if (hit) return hit;
  }
  return null;
}

/**
 * [buddy list width, tab strip height, chat header height, status bar height] of a layout tree, in px.
 * The right sidebar's page strip is drawn at the status bar's 26px, so it must follow that number.
 */
function blocks(tree) {
  const status = find(tree, "status").size.px;
  assert.equal(find(tree, "qq-dock-bar").size.px, status, "the page strip follows the status bar");
  return [find(tree, "sidebar").size.px, find(tree, "tabs").size.px, header(tree).height, status];
}

/** A copy of `tree` with those four numbers (the page strip takes the status bar's). */
function withBlocks(tree, [sidebar, tabs, head, status]) {
  const t = copy(tree);
  find(t, "sidebar").size.px = sidebar;
  find(t, "tabs").size.px = tabs;
  header(t).height = head;
  find(t, "status").size.px = status;
  find(t, "qq-dock-bar").size.px = status;
  return t;
}

// [stored value, the size it means]
const STORED = [
  [12, 12],
  [14, 14],
  [16, 16],
  [18, 18],
  [undefined, 12], // never picked
  [null, 12],
  [13, 12],
  [24, 12],
  [0, 12],
  ["16", 12], // a size is a number
  [{}, 12],
];

test("a stored value that is not one of the four sizes means 12", () => {
  for (const [stored, want] of STORED) assert.equal(sizeOf(stored), want, `sizeOf(${JSON.stringify(stored)})`);
});

// [px of the 12px drawing, text size, want]. Worked by hand: n * size / 12, to the nearest whole px.
const SCALED = [
  [22, 12, 22],
  [22.5, 12, 22.5], // the standard size returns the number as written, not a rounded one
  [22, 14, 26], // 25.67
  [7, 14, 8], // 8.17
  [16, 16, 21], // 21.33
  [22, 18, 33],
  [1, 18, 2], // 1.5
];

test("scaled gives whole px, and the number itself at 12", () => {
  for (const [n, size, want] of SCALED) assert.equal(scaled(n, size), want, `scaled(${n}, ${size})`);
});

// What the shipped 258 / 34 / 68 / 26 become, by the same hand arithmetic.
const S12 = [258, 34, 68, 26];
const S14 = [301, 40, 79, 30];
const S16 = [344, 45, 91, 35];
const S18 = [387, 51, 102, 39];

const NARROW = copy(LAYOUT);
find(NARROW, "sidebar").max = 360; // below the 387 that 18 asks for

// One status bar from its first draw on. Each draw: [picked size, the blocks Herdr shows, the blocks asked for].
// null: the layout is left as it is.
const LIVES = [
  ["a first draw at 12 leaves bar heights set by hand", [[12, [258, 40, 68, 30], null], [12, [258, 40, 68, 30], null]]],
  ["a first draw at 14 fits the shipped layout", [[14, S12, S14], [14, S14, null]]],
  ["a first draw at 16 fits the shipped layout", [[16, S12, S16], [16, S16, null]]],
  ["a first draw at 18 fits the shipped layout", [[18, S12, S18], [18, S18, null]]],
  ["a size picked while running fits, 12 included", [[12, S12, null], [14, S12, S14], [14, S14, null], [12, S14, S12], [12, S12, null]]],
  ["a layout file copied back in at 16 is fitted again", [[16, S12, S16], [16, S16, null], [16, S12, S16]]],
  ["a layout file copied back in at 12 is left alone", [[16, S16, null], [12, S16, S12], [12, S12, null], [12, S16, null]]],
  ["a buddy list dragged to its own width keeps it; the bars follow", [[12, [300, 34, 68, 26], null], [16, [300, 34, 68, 26], [300, 45, 91, 35]]]],
  ["a buddy list dragged across another size's width is not pulled back", [[16, S12, S16], [16, S16, null], [16, [301, 45, 91, 35], null]]],
  ["a request Herdr has not carried out is not repeated", [[16, S12, S16], [16, S12, null], [16, S12, null], [16, S16, null], [16, S12, S16]]],
  ["a buddy list held at the layout's max counts as standard, and comes back", [[18, S12, [360, 51, 102, 39]], [12, [360, 51, 102, 39], S12]], NARROW],
];

test("layouts/qq2006.json is the 12px drawing the table below starts from", () => {
  assert.deepEqual(blocks(LAYOUT), S12);
});

for (const [name, draws, base = LAYOUT] of LIVES) {
  test(`LayoutFit: ${name}`, () => {
    const fit = new LayoutFit("qq2006");
    draws.forEach(([size, shown, want], i) => {
      const tree = withBlocks(base, shown);
      const got = fit.next(size, () => tree);
      const at = `draw ${i + 1}: size ${size}, shown ${JSON.stringify(shown)}`;
      assert.deepEqual(got && blocks(got), want, at);
      // Nothing but the four numbers changes: terminal text, borders and the rest of the tree are the person's.
      if (got) assert.deepEqual(withBlocks(got, shown), tree, `${at}: more than the blocks changed`);
    });
  });
}

test("LayoutFit leaves a layout of other mods alone", () => {
  assert.equal(new LayoutFit("another-mod").next(18, () => LAYOUT), null);
});
