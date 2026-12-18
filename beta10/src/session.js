// Per-document state. JB-054. Each opened link is a snapshot. A private
// worksheet and the organizer's in-progress fields do not belong to it.
function createOutingSession() {
  'use strict';
  let active = null,
    personal = false,
    pending = null;
  const initial = () => ({ outcome: 'Preparing', team: 'To discuss' });
  const rehearsal = initial();
  let group = initial();
  function activate(edition, source) {
    // The caller has validated the URL or preview. Clone even nested input
    // so a subsequent form edit cannot change a pending clipboard operation.
    const copy = structuredClone(edition);
    if (copy.swim) Object.freeze(copy.swim);
    if (copy.leader) Object.freeze(copy.leader);
    for (const pair of Object.values(copy.profile)) Object.freeze(pair);
    Object.freeze(copy.profile);
    const same = active?.source === source && JSON.stringify(active.edition) === JSON.stringify(copy);
    active = Object.freeze({ edition: Object.freeze(copy), source });
    personal = false;
    if (same) return;
    group = initial();
    if (copy.status === 'Canceled') group.outcome = copy.status;
  }
  function clear() {
    active = null;
    personal = false;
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
    get personal() {
      return !active || personal;
    },
    get briefing() {
      return !active || personal ? rehearsal : group;
    },
    rehearsal,
    activate,
    clear,
    copy,
    switchSource() {
      if (active) personal = !personal;
    },
  };
}
if (typeof module !== 'undefined') module.exports = createOutingSession;
