// Hidden helpers report to their parent; only pane-backed agents have unread "done".
export function childStatus(term, listed) {
  if (listed.has(term.address)) return listed.get(term.address).effStatus;
  return term.status === "error" ? "blocked" : term.status === "done" ? "idle" : term.status;
}

export function childSessions(terminals, address) {
  const rows = [];
  const seen = new Set([address]);
  function visit(parent, depth) {
    for (const term of terminals) {
      if (term.parent !== parent || term.state !== "live" || seen.has(term.address)) continue;
      seen.add(term.address);
      rows.push({ term, depth });
      visit(term.address, depth + 1);
    }
  }
  visit(address, 1);
  return rows;
}

// Deduplicate within the displayed list, not across spaces that may be folded.
export function rootSessions(items, children) {
  const nested = new Set(items.flatMap((it) =>
    children.get(it.agent.address).map(({ term }) => term.address)));
  return items.filter((it) => it.agent.pinned || !nested.has(it.agent.address));
}
