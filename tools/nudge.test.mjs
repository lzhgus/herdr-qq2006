import assert from "node:assert/strict";
import { test } from "node:test";
import { Nudge } from "../mods/qq2006/nudge.js";

// Run a chat header on a clock we advance by hand. Herdr notifies a view
// once per timer, independent of any redraws caused by incoming data.
function header() {
  const nudge = new Nudge();
  const tasks = new Set();
  const cx = {
    timer: {
      after(delay, fire) {
        const task = { delay, fire, cancel: () => tasks.delete(task), is_done: () => !tasks.has(task) };
        tasks.add(task);
        return task;
      },
    },
  };
  return {
    draw: (since, now) => nudge.active(since, now, cx),
    preview: (now) => nudge.preview(now),
    pending: () => [...tasks].map((task) => task.delay),
    wake() {
      const [task] = tasks;
      tasks.delete(task);
      let notified = false;
      task.fire({ notify: () => (notified = true) });
      assert.ok(notified, "a timer must wake the header without new agent activity");
    },
  };
}

const since = 1_800_000_000_000;

test("a continuous wait shakes once at 60 seconds for 720 ms, even across redraws", () => {
  const h = header();
  assert.equal(h.draw(since, since + 59_900), false);
  assert.equal(h.draw(since, since + 59_999), false);
  assert.deepEqual(h.pending(), [100]);
  h.wake();
  assert.equal(h.draw(since, since + 60_000), true);
  assert.deepEqual(h.pending(), [720]);
  h.wake();
  assert.equal(h.draw(since, since + 60_720), false);
  assert.equal(header().draw(since, since + 90_000), false);
  assert.deepEqual(h.pending(), []);
});

test("answering cancels a pending reminder and a local preview leaves the next wait intact", () => {
  const h = header();
  h.draw(since, since);
  h.draw(null, since + 100);
  assert.deepEqual(h.pending(), []);
  h.preview(since + 200);
  assert.equal(h.draw(null, since + 200), true);
  h.wake();
  assert.equal(h.draw(since + 500, since + 920), false);
  assert.deepEqual(h.pending(), [59_580]);
});
