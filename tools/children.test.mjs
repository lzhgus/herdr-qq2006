import assert from "node:assert/strict";
import test from "node:test";
import { childSessions, childStatus, rootSessions } from "../mods/qq2006/children.js";

// Oracle: Herdr's agents/main.js tree/subRow contract. Only live descendants
// appear; hidden helpers use core status, pane-backed ones use agent status.
test("QQ lists live helpers under their parent, including remote grandchildren", () => {
  const terminals = [
    { address: "t1", state: "live" },
    { address: "dev/t2", parent: "t1", state: "live", status: "working" },
    { address: "dev/t3", parent: "dev/t2", state: "live", status: "error" },
    { address: "t4", parent: "t1", state: "live", status: "done" },
    { address: "t5", parent: "t1", state: "exited", status: "done" },
    { address: "t2", parent: "another", state: "live", status: "idle" },
  ];
  const items = ["t1", "t4"].map((address) => ({ agent: { address }, effStatus: "done" }));
  const listed = new Map(items.map((it) => [it.agent.address, it]));
  const children = new Map(items.map((it) => [it.agent.address, childSessions(terminals, it.agent.address)]));
  assert.deepEqual(children.get("t1").map(({ term, depth }) =>
    [term.address, depth, childStatus(term, listed)]), [
    ["dev/t2", 1, "working"], ["dev/t3", 2, "blocked"], ["t4", 1, "done"],
  ]);
  assert.equal(childStatus(terminals[3], new Map()), "idle");
  assert.deepEqual(rootSessions(items, children).map((it) => it.agent.address), ["t1"]);
  // A child in another space must remain visible when that space is listed alone.
  assert.deepEqual(rootSessions([items[1]], children), [items[1]]);
  assert.deepEqual(childSessions(terminals, "missing"), []);
});

test("pinning a child keeps it at the top even when its parent is folded", () => {
  const child = { agent: { address: "helper", pinned: true } };
  const parent = { agent: { address: "parent" } };
  const children = new Map([
    ["parent", [{ term: { address: "helper" }, depth: 1 }]],
    ["helper", []],
  ]);
  assert.deepEqual(rootSessions([child, parent], children), [child, parent]);
});
