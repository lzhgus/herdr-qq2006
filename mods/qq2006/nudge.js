// Herdr supplies the time of the last agent status change, even after a
// reload. Only animate in this window, never replay an old wait on focus.
const WAIT_MS = 60_000;
const BURST_MS = 720;

function reminderAt(since, now) {
  return Number.isFinite(since) && since > 0 && since <= now ? since + WAIT_MS : null;
}

export class Nudge {
  preview(now) {
    this.previewUntil = now + BURST_MS;
  }

  // The QQ Show bubble stays in the long-wait state after the title stops moving.
  overdue(since, now, cx) {
    const start = reminderAt(since, now);
    this.schedule(start > now ? start : null, now, cx);
    return start !== null && now >= start;
  }

  active(since, now, cx) {
    const start = reminderAt(since, now);
    const waiting = start !== null && now < start;
    const end = Math.max(this.previewUntil ?? 0, !waiting && start !== null ? start + BURST_MS : 0);
    this.schedule(end > now ? end : waiting ? start : null, now, cx);
    return end > now;
  }

  // One wakeup per view. Late callbacks only request a fresh read of the agent.
  schedule(next, now, cx) {
    if (next !== this.deadline || this.wakeup?.is_done()) {
      this.wakeup?.cancel();
      this.deadline = next;
      this.wakeup = next === null ? null : cx.timer.after(next - now, (c) => c.notify());
    }
  }
}
