// The installed version, and the rules for asking GitHub about a newer one.
// Nothing here imports Herdr, so the rules also run under plain node (tools/version.test.mjs).

/** Must equal the release tag without its `v`. `node --test tools/` fails while the READMEs install another version. */
export const VERSION = "0.8.0";

export const REPO_URL = "https://github.com/wilbeibi/herdr-qq2006";
export const LATEST_URL = "https://api.github.com/repos/wilbeibi/herdr-qq2006/releases/latest";

const HOUR = 60 * 60 * 1000;
/** Away this long counts as coming back. Also the shortest time between two answered checks. */
export const AWAY_MS = 6 * HOUR;
/** An unanswered check (offline, or a request that never settles) is tried again after this long. */
export const RETRY_MS = HOUR / 2;

function parts(version) {
  const m = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(version);
  return m ? m.slice(1).map(Number) : null;
}

/**
 * The tag, when it names a release newer than `current`; else null.
 * Only `vX.Y.Z` counts, so text from the network that reaches the window or an agent is a checked tag.
 */
export function newerTag(tag, current = VERSION) {
  if (typeof tag !== "string" || !tag.startsWith("v")) return null;
  const theirs = parts(tag.slice(1));
  const ours = parts(String(current));
  if (!theirs || !ours) return null;
  for (let i = 0; i < 3; i++) {
    if (theirs[i] !== ours[i]) return theirs[i] > ours[i] ? tag : null;
  }
  return null;
}

/**
 * Decides when to ask. Call `tick` on each timer tick at which the person can see and is using the
 * window; it returns true when a check should start now.
 *
 *   coming back (the first tick, or one AWAY_MS or more after the last)  -> a check is wanted
 *   wanted, but GitHub answered less than AWAY_MS ago                    -> dropped
 *   wanted otherwise                                                     -> start now, and again every
 *                                                                           RETRY_MS until GitHub answers
 *
 * `checkedAt` is when GitHub last answered (ms since the epoch, 0 for never). The caller stores it:
 * a copy of the mod restarts on every layout switch and saved file, and must not ask again then.
 */
export class UpdateWatch {
  constructor() {
    this.seen = -Infinity; // never: the first tick is a return
    this.wanted = false;
    this.retryAt = 0;
  }

  tick(now, checkedAt) {
    if (now - this.seen >= AWAY_MS) this.wanted = true;
    this.seen = now;
    if (!this.wanted) return false;
    // A stamp far in the future is a clock that was wrong when it was written, not a recent answer.
    if (checkedAt > 0 && Math.abs(now - checkedAt) < AWAY_MS) {
      this.wanted = false;
      return false;
    }
    if (now < this.retryAt && this.retryAt - now <= RETRY_MS) return false;
    this.retryAt = now + RETRY_MS;
    return true;
  }
}
