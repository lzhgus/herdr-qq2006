import assert from "node:assert/strict";
import { test } from "node:test";
import { avatarWho, allocateFaces, resolve, withChoice } from "../mods/qq2006/identity.js";

const coder = (n, born = n, cwd = "/home/me/src/app") =>
  avatarWho({ key: "codex", agent: true }, "t" + n, { created_ms: born, cwd });

test("four same-project coders keep distinct faces through reorder, departure and replacement", () => {
  const [a, b, c, d] = [1, 2, 3, 4].map((n) => coder(n));
  const first = allocateFaces([d, c, b, a]);
  const look = (who, roster) => resolve(who, {}, {}, roster);
  const ids = [a, b, c, d].map((who) => look(who, first).id);
  assert.equal(new Set(ids).size, 4);
  assert.ok(!ids.includes(66), "no frog for coding");
  const second = allocateFaces([c, b, d], {}, first);
  const next = coder(5);
  const third = allocateFaces([next, b, d, c], {}, second);
  for (const who of [b, c, d]) {
    assert.equal(look(who, third).id, look(who, first).id);
    assert.equal(look(who, third).outfit, "work-coder");
  }
  assert.equal(look(next, third).id, ids[0]);
});

test("manual picks reserve faces locally and a reused address starts fresh", () => {
  const a = coder(1), b = coder(2), other = coder(3, 3, "/home/me/src/other");
  const favorite = resolve(a).id;
  const manual = withChoice({}, b, "term", favorite);
  const first = allocateFaces([a, b, other], manual);
  assert.equal(resolve(b, manual, {}, first).id, favorite);
  assert.notEqual(resolve(a, manual, {}, first).id, favorite);
  assert.equal(resolve(other, manual, {}, first).id, favorite);
  const replacement = coder(1, 4);
  assert.equal(resolve(replacement, manual, {}, allocateFaces([replacement], manual, first)).id, favorite);
});

test("simultaneous research sessions on different machines get distinct automatic faces", () => {
  const peers = ["t1", "joi/t2"].map((address, i) =>
    avatarWho({ key: "claude", agent: true }, address, {
      created_ms: i, cwd: i ? "/home/me/research" : "/Users/me/papers",
    }));
  const map = allocateFaces(peers);
  const [local, remote] = peers.map((p) => resolve(p, {}, {}, map));
  assert.notEqual(local.id, remote.id);
  assert.equal(local.outfit, remote.outfit);
});

test("a redraw keeps the fifth coder's face after a second directory fills up", () => {
  const peers = [];
  let map;
  for (const dir of ["a", "a", "a", "a", "b", "a", "b", "b", "b"]) {
    peers.push(coder(peers.length, peers.length, "/src/" + dir));
    map = allocateFaces(peers, {}, map);
  }
  const redraw = allocateFaces(peers, {}, map);
  assert.equal(resolve(peers[5], {}, {}, redraw).id, resolve(peers[5], {}, {}, map).id);
});
