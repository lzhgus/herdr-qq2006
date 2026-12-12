// The job sets the default. Concurrent sessions can borrow a related face.
export const LOOKS = [
  "coder", "scholar", "runner", "scientist", "rocker", "reviewer",
  "tester", "researcher", "writer", "ops", "designer", "planner",
];
const ROLES = ["coder", "reviewer", "tester", "researcher", "writer", "ops", "designer", "planner"];
const JOBS = {
  coder: { name: "写代码", faces: [57, "look-coder", 80, "look-rocker"] },
  reviewer: { name: "代码审查", faces: [36, 52, "look-reviewer", "reviewer"] },
  researcher: { name: "论文调研", faces: [79, 44, "look-scholar", "look-researcher"] },
  investor: { name: "投资研究", faces: [60, 33, "look-planner", "look-scientist"] },
  writer: { name: "写作", faces: [12, "look-writer", 28, "writer"] },
  ops: { name: "运维", faces: [54, "look-ops", "ops", "look-tester"] },
  daily: { name: "日常", faces: [1, 41, 17, 19] },
  designer: { name: "视觉设计", faces: [3, "look-designer", "designer", "look-runner"] },
};
const ALIASES = {
  code: "coder", review: "reviewer", tester: "reviewer", test: "reviewer", research: "researcher",
  write: "writer", design: "designer", plan: "daily", planner: "daily", invest: "investor", devops: "ops",
};
const PALETTES = {
  claude: ["#d97757", "#fff1e3"], codex: ["#4855ed", "#e9ebff"], gemini: ["#6945bf", "#ebf6ff"],
  grok: ["#3c4655", "#eef2f6"], antigravity: ["#008a68", "#e2fff2"],
};
const CLASSIC = [54, 79, 36, 52, 17, 57, 11, 19, 26, 33, 41, 44, 46, 60, 100, 12, 28, 66, 80, 93, 96, 2, 3, 1];
export const AV_IDS = [...CLASSIC, ...ROLES, ...LOOKS.map((id) => "look-" + id)];
export const SUITS = [...Object.keys(JOBS).map((id) => "work-" + id), ...LOOKS, "classic"];
const norm = (s) => String(s ?? "").trim().toLowerCase();

function palette(value) {
  const name = value.match(/(?:^|[^a-z])(claude|sonnet|opus|haiku|codex|gpt|gemini|grok|antigravity|agy)(?![a-z])/)?.[1];
  if (["opus", "sonnet", "haiku"].includes(name)) return "claude";
  if (name === "gpt") return "codex";
  if (name === "agy") return "antigravity";
  return name;
}

// Match complete path components, nearest first. A generic checkout only
// supplies a default, so an explicit review or design task can still win.
const FOLDERS = [
  ["investor", /^(?:(?:.*-)?investments?|finance|investing|stocks|投资|财报)$/],
  ["writer", /^(?:vault|obsidian|notes|writing|blog|.*_blog_src|resume|写作|笔记)$/],
  ["ops", /^(?:\.config|homelab|infra|devops|docker|adguard|freshrss|rsshub|jellyfin|lobechat|运维)$/],
  ["reviewer", /^(?:reviews?|code-review|审查)$/],
  ["researcher", /^(?:research|papers?|arxiv|论文|调研)$/],
  ["designer", /^(?:design|artwork|illustrations|视觉设计)$/],
];
const TASKS = [
  ["reviewer", /\b(?:review|pull request|pr #?\d+)\b|审查|评审|审代码/],
  ["investor", /\b(?:investment|investing|finance|stocks?|valuation|earnings)\b|投资|股票|美股|财报|估值|研报/],
  ["designer", /\b(?:ui|ux|avatar|illustration|logo)\b|视觉|界面设计|头像|配色|换肤|画图|qq\s*秀/],
  ["ops", /\b(?:deploy|docker|dns|ssh|tailscale|launchd|homelab|systemd)\b|运维|部署|家庭网络|网络配置/],
  ["researcher", /\b(?:research|papers?|arxiv)\b|调研|论文|文献/],
  ["writer", /\b(?:writing|blog|obsidian|translate)\b|写作|写文章|写文档|翻译|笔记|润色/],
  ["daily", /\b(?:todo|errands)\b|日常|行程|待办/],
  ["coder", /\b(?:fix|debug|refactor|implement|coding|bug)\b|修复|重构|代码|编程|开发/],
];

function workOf(role, dir, term) {
  if (Object.hasOwn(JOBS, role)) return role;
  if (Object.hasOwn(ALIASES, role)) return ALIASES[role];
  const path = norm(dir).replace(/\\/g, "/").replace(/^\/(?:users|home)\/[^/]+(?=\/|$)/, "~");
  for (const folder of path.split("/").reverse()) {
    const job = FOLDERS.find(([, pattern]) => pattern.test(folder));
    if (job) return job[0];
  }
  const title = norm(term?.title);
  const fromTitle = TASKS.find(([, pattern]) => pattern.test(title));
  if (fromTitle) return fromTitle[0];
  const brief = briefOf(term);
  if (brief && !brief.stale) {
    const goal = norm(brief.goal);
    const fromGoal = TASKS.find(([, pattern]) => pattern.test(goal));
    if (fromGoal) return fromGoal[0];
  }
  if (/(?:^|\/)(?:src|local|programs|repos|projects|code|dev|\.hammerspoon\/[^/]+)(?:\/|$)/.test(path)) return "coder";
  if (/(?:^|\/)(?:\.hammerspoon|\.hermes|\.openclaw|metrics|meilisearch)\/?$/.test(path)) return "ops";
  if (/(?:^|\/)(?:downloads|movies|desktop|documents)(?:\/|$)/.test(path)) return "daily";
  return null;
}

export function briefOf(term) {
  if (!term?.status) return null;
  try {
    const b = JSON.parse(term.labels?.brief ?? "");
    if (!b || !b.goal || b.pid !== term.foreground?.pid) return null;
    return { ...b, stale: term.status !== "working" && (b.turn !== term.turn || b.st === "working") };
  } catch (_e) {
    return null;
  }
}

export function modelOf(program, term) {
  const key = norm(program?.key);
  const base = key.replace(/-resume$/, "");
  const labels = term?.labels ?? {};
  return [labels[key + "_model"], labels[base + "_model"], labels.model]
    .map((s) => String(s ?? "").trim()).find(Boolean) ?? "";
}

export function avatarWho(program, address, term, seed = "") {
  const key = norm(program?.key);
  const agent = Boolean(program?.agent);
  const dir = agent && term?.cwd;
  const host = address?.includes("/") ? address.split("/")[0] : "";
  const project = dir ? JSON.stringify([host, dir]) : "";
  const reported = norm(modelOf(program, term));
  const role = norm(term?.labels?.role);
  const job = agent && workOf(role, dir, term);
  const brand = palette(key) || palette(reported) || "grok";
  const [color, tint] = PALETTES[brand];
  return {
    address: address ?? null,
    born: term?.created_ms ?? null,
    key, agent, name: program?.name ?? "", shell: Boolean(program?.shell),
    role, job, brand, tint,
    // The original picker used the hand-set label. Keep that preference
    // addressable when a plugin also reports a more specific version.
    model: norm(term?.labels?.model) || reported,
    reported,
    project,
    folder: dir ? (host ? host + ": " : "") + (dir.split(/[\\/]/).filter(Boolean).pop() || dir) : "",
    color: agent ? color : null,
    seed: address ?? seed,
  };
}

export function suitName(id) {
  return id?.startsWith("work-") ? JOBS[id.slice(5)]?.name : null;
}

export function scopes(who) {
  return { term: who.address, project: who.project, role: who.role, model: who.model, kind: who.key };
}

export function choice(all, who, scope, suit = false) {
  const at = scopes(who)[scope];
  if (!at) return null;
  let value = all?.[scope]?.[at];
  if (scope === "term") {
    if (value?.born != null && value.born !== who.born) return null;
    value = value?.id;
  }
  return (suit ? SUITS : AV_IDS).includes(value) ? value : null;
}

// Only a picker click writes a preference. A reset affects just its row.
export function withChoice(all, who, scope, id) {
  const at = scopes(who)[scope];
  if (!at) return all;
  const value = scope === "term" ? { id, born: who.born } : id;
  const part = { ...all?.[scope], [at]: value };
  if (id === null) delete part[at];
  const next = { ...all, [scope]: part };
  if (scope !== "term" && id !== null && who.address && all?.term?.[who.address]?.born === who.born) {
    next.term = { ...all.term };
    delete next.term[who.address];
  }
  return next;
}

export function sessionKey(who) {
  return JSON.stringify([who.address, who.born, who.project, who.job]);
}

// Rebuild from live agents only. Reserve explicit picks first, then keep
// survivors in place regardless of focus, pinning or list order.
export function allocateFaces(people, faces, previous = new Map()) {
  const next = new Map();
  const groups = new Map();
  const visible = new Map();
  const pending = [];
  const count = (map, id) => map.get(id) ?? 0;
  const assign = (key, counts, id) => {
    next.set(key, id);
    counts.set(id, count(counts, id) + 1);
    visible.set(id, count(visible, id) + 1);
  };
  const active = people.filter((p) => p.address && p.project && p.job);
  active.sort((a, b) => a.born - b.born || a.address.localeCompare(b.address));
  for (const who of active) {
    const group = JSON.stringify([who.project, who.job]);
    if (!groups.has(group)) groups.set(group, new Map());
    const counts = groups.get(group);
    const key = sessionKey(who);
    const { scope, id } = resolve(who, faces);
    if (scope) {
      counts.set(id, count(counts, id) + 1);
      next.set(key, null);
    } else pending.push({ key, counts, pool: JOBS[who.job].faces });
  }
  for (const { key, counts } of pending) {
    const last = previous.get(key);
    if (last != null && !counts.has(last)) assign(key, counts, last);
  }
  for (const { key, counts, pool } of pending) {
    if (next.has(key)) continue;
    // Once the four faces are in use, keep an equally good previous pick.
    const last = previous.get(key);
    const compare = (a, b) =>
      count(counts, a) - count(counts, b) || Number(b === last) - Number(a === last) ||
      count(visible, a) - count(visible, b);
    assign(key, counts, pool.reduce((a, b) => compare(a, b) <= 0 ? a : b));
  }
  return next;
}

export function resolve(who, faces, suits, roster) {
  let id = null, scope = null, suit = null, suitScope = null;
  for (const key of Object.keys(scopes(who))) {
    const face = choice(faces, who, key);
    if (!scope && face !== null) {
      id = face;
      scope = key;
    }
    if (suit === null) {
      suit = choice(suits, who, key, true);
      if (suit) suitScope = key;
    }
  }
  const shell = who.shell || who.key === "shell";
  if (suit === null && String(id).startsWith("look-")) suit = id.slice(5);
  if (suit === null && ROLES.includes(id)) suit = id;
  const job = who.job || "daily";
  const outfit = suit ?? (shell ? "classic" : "work-" + job);
  // Keep a model cue only when there is no evidence about the task.
  const unknown = /opus/.test(who.reported) ? 79 : /sonnet/.test(who.reported) ? 12 : /haiku/.test(who.reported) ? 19 : 1;
  const face = shell ? 1 : who.job ? roster?.get(sessionKey(who)) ?? JOBS[job].faces[0] : unknown;
  return { id: id ?? face, scope, outfit, suit: outfit.replace(/^work-/, ""), suitScope };
}
