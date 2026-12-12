import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { avatarWho, resolve, withChoice } from "../mods/qq2006/identity.js";

function friend(cwd, key = "codex", extra = {}) {
  return avatarWho({ key, agent: true }, "t1", { cwd, ...extra });
}

test("classic faces follow the work, while all five palettes have a matching QQ Show", () => {
  const jobs = [
    ["src/app", "coder", 57], ["reviews", "reviewer", 36], ["papers", "researcher", 79],
    ["Local/oh-my-investment", "investor", 60], ["vaults/Vault/Notes", "writer", 12],
    [".config/bin", "ops", 54], ["Downloads", "daily", 1], ["design", "designer", 3],
  ];
  for (const [dir, job, face] of jobs) {
    for (const brand of ["claude", "codex", "gemini", "grok", "antigravity"]) {
      const who = friend("/home/user/" + dir, brand === "claude" ? "claude-code" : brand);
      assert.equal(who.brand, brand);
      const { id, outfit } = resolve(who);
      assert.equal(id, face, dir);
      assert.equal(outfit, "work-" + job);
      for (const path of ["avatars/" + id + ".png", "wardrobe/" + job + "-" + brand + ".webp"]) {
        assert.ok(existsSync(new URL("../mods/qq2006/" + path, import.meta.url)), path);
      }
    }
  }
});

test("a role beats a specialist folder, and a task can refine a general code directory", () => {
  const work = (dir, extra) => resolve(friend("/Users/me/" + dir, "codex", extra)).suit;
  assert.equal(work("Local/Finance", { title: "调研公司" }), "investor");
  assert.equal(work("Vault", { labels: { role: "review" } }), "reviewer");
  assert.equal(work("src/tool", { title: "代码审查" }), "reviewer");
  assert.equal(work("Local/tool", { title: "调整 QQ 秀头像" }), "designer");
  assert.equal(work("src/preview", { title: "Claude Code" }), "coder");
  assert.equal(work("Vault/Finance"), "investor");
  const extra = { foreground: { pid: 1 }, status: "idle", turn: 3,
    labels: { brief: JSON.stringify({ pid: 1, turn: 3, goal: "读论文" }) } };
  assert.equal(work("src/tool", extra), "researcher");
  assert.equal(work("src/tool", { ...extra, turn: 4 }), "coder");
});

test("manual outfits preserve legacy art and new choices adapt to the current agent", () => {
  const who = friend("/home/me/src/app", "codex-resume", { labels: { model: "opus" } });
  assert.equal(who.brand, "codex");
  const saved = withChoice({}, who, "project", "work-writer");
  const next = friend("/home/me/src/app", "claude");
  assert.equal(resolve(next, {}, saved).outfit, "work-writer");
  assert.equal(resolve(next, {}, withChoice(saved, who, "project", "writer")).outfit, "writer");
  assert.equal(resolve(next, {}, withChoice(saved, who, "project", null)).outfit, "work-coder");
  assert.equal(resolve(avatarWho({ key: "shell", shell: true })).outfit, "classic");
});
