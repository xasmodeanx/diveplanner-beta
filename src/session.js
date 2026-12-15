// Per-document state. A revision is an immutable dated copy. A private
// worksheet and the organizer's in-progress fields do not belong to it.
function createOutingSession(rules) {
  'use strict';
  let active = null,
    personal = false,
    pending = null,
    lastIssued = 0;
  const initial = () => ({ outcome: 'Preparing', team: 'To discuss' });
  const rehearsal = initial();
  let group = initial();
  function activate(edition, source) {
    const copy = rules.edition(edition);
    for (const pair of Object.values(copy.profile)) Object.freeze(pair);
    Object.freeze(copy.profile);
    const prior = active?.edition;
    const same =
      prior &&
      active.source === source &&
      rules.encode({ ...prior, issued: copy.issued }) === rules.encode(copy);
    active = Object.freeze({ edition: Object.freeze(copy), source });
    personal = false;
    if (same) return;
    group = initial();
    if (copy.status === 'Changed' || copy.status === 'Canceled') group.outcome = copy.status;
  }
  function clear() {
    active = null;
    personal = false;
  }
  function issueTime() {
    lastIssued = Math.max(Date.now(), lastIssued + 1);
    return new Date(lastIssued).toISOString();
  }
  // Do not queue a second write. It could lose its user gesture or become
  // obsolete before the first browser operation settles. No timeout can
  // revoke a write already handed to the browser.
  async function copy(owner, write) {
    if (pending || !owner || owner !== active) return 'blocked';
    pending = owner;
    try {
      await write(owner.edition);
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
    issueTime,
    switchSource() {
      if (active) personal = !personal;
    },
  };
}
if (typeof module !== 'undefined') module.exports = createOutingSession;
