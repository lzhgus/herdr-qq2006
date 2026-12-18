// The text size of the QQ interface, and the layout sizes that follow it.
// Nothing here imports Herdr, so the rules also run under plain node (tools/size.test.mjs).

/** The text sizes a person can pick, in px. The interface is drawn for the first one. */
export const SIZES = [12, 14, 16, 18];
export const BASE = SIZES[0];

/** The stored choice as a size. Anything that is not one of SIZES means the standard size. */
export function sizeOf(stored) {
  return SIZES.includes(stored) ? stored : BASE;
}

/**
 * `n` px of the 12px drawing at text size `size`, in whole px: a 1x screen has no half pixels.
 * At the standard size it returns `n` itself, so that size draws exactly what the numbers in the code say.
 */
export function scaled(n, size) {
  return size === BASE ? n : Math.round((n * size) / BASE);
}

// What layouts/qq2006.json gives this mod's blocks at the standard size (the test compares them).
const BARS = { tabs: 34, status: 26, dock: 26 };
const HEADER = 68;
const SIDEBAR = 258;

const clamp = (n, min, max) =>
  Math.min(typeof max === "number" ? max : Infinity, Math.max(typeof min === "number" ? min : 0, n));

/** Calls `bar(holder, key, px)` for each height that follows the text size, and `list(node)` for the buddy list. */
function walk(node, mod, size, bar, list) {
  if (!node || typeof node !== "object") return;
  const content = node.content;
  if (content?.mod === mod) {
    const role = content.props?.role;
    if (Object.hasOwn(BARS, role)) bar(node.size, "px", scaled(BARS[role], size));
    if (role === "panel") list(node);
  }
  const header = content?.pane?.header;
  if (header?.content?.mod === mod) bar(header, "height", scaled(HEADER, size));
  for (const child of node.children ?? []) walk(child, mod, size, bar, list);
}

const off = (holder, key, want) => typeof holder?.[key] === "number" && Math.abs(holder[key] - want) >= 0.01;

/** Whether the tab strip, the status bar and the chat header have their height for `size`. */
function barsFit(tree, mod, size) {
  let fits = true;
  const bar = (holder, key, want) => {
    if (off(holder, key, want)) fits = false;
  };
  walk(tree, mod, size, bar, () => {});
  return fits;
}

/**
 * A copy of the layout tree with this mod's blocks sized for text size `size`, or null when they already are.
 *
 *   the tab strip, the status bar, the chat header  -> their height at `size`
 *   the buddy list at its width for some text size  -> its width at `size`
 *   the buddy list at any other width               -> left alone: the person dragged it there
 *
 * Only blocks that show `mod` are touched, and only sizes given in px. Terminal text, pane borders and
 * everything else in the tree stay as they are. Fitting a fitted tree returns null.
 */
function fitLayout(tree, mod, size) {
  if (!tree || typeof tree !== "object") return null;
  const next = JSON.parse(JSON.stringify(tree));
  let changed = false;
  const fit = (holder, key, want) => {
    if (!off(holder, key, want)) return;
    holder[key] = want;
    changed = true;
  };
  walk(next, mod, size, fit, (node) => {
    const width = (s) => clamp(scaled(SIDEBAR, s), node.min, node.max);
    if (SIZES.some((s) => Math.abs(node.size?.px - width(s)) < 0.01)) fit(node.size, "px", width(size));
  });
  return changed ? next : null;
}

/**
 * Decides when the shown layout is rewritten for the picked text size. The status bar keeps one and asks
 * it on every draw.
 *
 *   first draw at 12                      -> nothing: heights someone gave the bars by hand stay
 *   first draw at 14, 16 or 18            -> fit
 *   another size than the draw before     -> fit, 12 included
 *   14, 16 or 18 and a bar lost its height -> fit: an upgrade copied the layout file back in, and Herdr shows it at once
 *   the bars have their height            -> nothing: the buddy list may be in the middle of a drag
 *
 * It returns the same tree once. It returns it again only after it has seen the bars fit, so a layout
 * Herdr will not change costs one request, not one per draw.
 */
export class LayoutFit {
  constructor(mod) {
    this.mod = mod;
    this.size = null; // the size at the draw before. null: no draw yet.
    this.asked = null; // the tree returned last, as JSON, until the bars fit.
  }

  /** The tree to hand to layout.set, or null. `readTree` gives the shown layout. A person who stays at 12 never has it called. */
  next(size, readTree) {
    const first = this.size === null;
    const picked = size !== this.size;
    this.size = size;
    if (size === BASE && (first || !picked)) return null;
    const tree = readTree();
    if (!picked && barsFit(tree, this.mod, size)) {
      this.asked = null;
      return null;
    }
    const next = fitLayout(tree, this.mod, size);
    const asked = next && JSON.stringify(next);
    if (!next || asked === this.asked) return null;
    this.asked = asked;
    return next;
  }
}
