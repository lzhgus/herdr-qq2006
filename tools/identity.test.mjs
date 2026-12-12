import assert from "node:assert/strict";
import { test } from "node:test";
import { avatarWho, resolve, withChoice } from "../mods/qq2006/identity.js";

const claude = { key: "claude", name: "Claude Code", agent: true };
const peer = (address, labels = {}, born = 123, cwd = "/work/app") =>
  avatarWho(claude, address, { created_ms: born, cwd, labels });

test("a reported model keeps its look across terminals, and an explicit role takes precedence", () => {
  const labels = { claude_model: "Claude-Opus-4-6" };
  const first = resolve(peer("t1", labels));
  assert.deepEqual(resolve(peer("joi/t9", labels)), first);
  assert.notEqual(resolve(peer("t1", { claude_model: "sonnet" })).id, first.id);
  assert.equal(resolve(peer("t3", { ...labels, role: "review" })).suit, "reviewer");
});

test("a saved model label still works when the agent also reports a versioned name", () => {
  const who = peer("t2", { model: "Opus", claude_model: "claude-opus-4-6" });
  assert.equal(resolve(who, { model: { opus: 79 } }).id, 79);
});

test("a project survives a new session but cannot leak across machines or directories", () => {
  const who = peer("t1");
  const project = withChoice({}, who, "project", 54);
  const faces = withChoice(project, who, "term", 36);
  assert.equal(resolve(who, faces).id, 36);
  assert.equal(resolve(peer("t1", {}, 456), faces).id, 54);
  assert.equal(resolve(peer("t9", { role: "writer" }), faces).id, 54);
  assert.notEqual(resolve(peer("joi/t1"), project).id, 54);
  assert.notEqual(resolve(peer("t1", {}, 123, "/other/app"), project).id, 54);
});

test("a chosen outfit overrides a matching portrait until that outfit is reset", () => {
  const who = peer("t1");
  const faces = withChoice({}, who, "term", "look-ops");
  const suits = withChoice({}, who, "project", "coder");
  assert.equal(resolve(who, faces, suits).suit, "coder");
  assert.equal(resolve(who, faces, withChoice(suits, who, "project", null)).suit, "ops");
});
