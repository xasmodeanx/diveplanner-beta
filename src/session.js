// JB-187. One editable plan in the controller. The session keeps its briefing,
// the guest snapshot and the owner of a pending clipboard operation distinct.
function createOutingSession() {
  'use strict';
  let active = null, pending = null;
  const briefing = { outcome: 'Preparing', team: 'To discuss' };
  function activate(edition, source) {
    // The caller has validated the URL or preview. Clone even nested input
    // so a subsequent form edit cannot change a pending clipboard operation.
    const copy = structuredClone(edition);
    if (copy.swim) Object.freeze(copy.swim);
    if (copy.leader) Object.freeze(copy.leader);
    for (const pair of Object.values(copy.profile)) Object.freeze(pair);
    Object.freeze(copy.profile);
    active = Object.freeze({ edition: Object.freeze(copy), source });
  }
  function clear() {
    active = null;
  }
  // Do not queue a second write. It could lose its user gesture or become
  // obsolete before the first browser operation settles. No timeout can
  // revoke a write already handed to the browser.
  async function copy(owner, write) {
    if (pending || !owner || owner !== active) return 'blocked';
    pending = owner;
    try {
      if ((await write(owner.edition)) === 'busy') return 'busy';
      return 'copied';
    } catch {
      return 'manual';
    } finally {
      pending = null;
    }
  }
  return {
    get active() {
      return active;
    },
    get pending() {
      return pending;
    },
    briefing,
    activate,
    clear,
    copy,
  };
}
if (typeof module !== 'undefined') module.exports = createOutingSession;
