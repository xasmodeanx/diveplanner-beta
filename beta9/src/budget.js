// JB-107. A private what-if over one compiled swim, independent of playback.
// The event clock is in minutes. Demand and shortages are free litres at 1 atm.
const GasBudget = ((profile, gas) => {
  'use strict';
  function review(swim, divers, { markerBar, when, delay, person, donor, factor }) {
    const member = (i) => Number.isInteger(i) && i >= 0 && i < divers.length;
    const check = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
    if (
      !check(markerBar, 0, 420) ||
      !check(when, 0, swim.end) ||
      when === swim.end ||
      !check(delay, 0, 30) ||
      !member(person) ||
      !(donor === null || (member(donor) && donor !== person)) ||
      !check(factor, 1, 5)
    )
      throw RangeError('Check the event, divers and reserve.');
    divers = structuredClone(divers);
    const event = swim.at(when);
    const rates = divers.map((d) => profile.breathing(d.rate));
    const unit = event.ambientBar / gas.atm;
    const end = swim.end + delay;
    // The recipient loses access to the whole cylinder. Its remaining gas
    // never offsets a donor shortfall. Delay comes before resuming the route.
    function at(min) {
      if (!check(min, 0, end)) throw RangeError('Invalid time');
      const after = min >= when;
      const current = after ? swim.at(Math.min(swim.end, Math.max(when, min - delay))) : swim.at(min);
      return divers.map((d, i) => {
        const capacity = profile.capacity(d.tank);
        const prior = event.divers[i].usedL;
        const stranded = after && donor !== null && i === person;
        let usedL = current.divers[i].usedL;
        if (after) {
          const load = (usedL - prior) / rates[i] + Math.min(delay, min - when) * unit;
          const rate = stranded
            ? 0
            : rates[i] * (i === person ? factor : 1) + (i === donor ? rates[person] * factor : 0);
          usedL = prior + rate * load;
        }
        const left = d.startBar * capacity - usedL;
        const diff = left - markerBar * capacity;
        const clean = (n) => (Math.abs(n) < 1e-9 ? 0 : n);
        return {
          usedL,
          stranded,
          remainingBar: stranded ? null : Math.max(0, clean(left) / capacity),
          shortfallL: Math.max(0, clean(-left)),
          marginL: stranded ? null : clean(diff),
        };
      });
    }
    const finish = at(end);
    const rows = finish.map((r, i) => {
      const lost = r.stranded;
      const limit = lost ? when : end;
      const target = (divers[i].startBar - markerBar) * profile.capacity(divers[i].tank);
      let crossing = null;
      if (target <= 0) crossing = 0;
      else if (r.usedL >= target - 1e-9) {
        let lo = 0,
          hi = limit;
        for (let n = 0; n < 40; n++) {
          const mid = (lo + hi) / 2;
          if (at(mid)[i].usedL >= target - 1e-9) hi = mid;
          else lo = mid;
        }
        crossing = hi;
      }
      return { ...r, crossing };
    });
    const first = Math.min(...rows.map((r) => r.crossing ?? Infinity));
    return { end, rows, first: Number.isFinite(first) ? first : null, at };
  }
  return { review };
})(
  typeof module !== 'undefined'
    ? require('./profile.js')
    : typeof DiveProfile === 'undefined'
      ? null
      : DiveProfile,
  typeof module !== 'undefined' ? require('./gas.js') : typeof GasExample === 'undefined' ? null : GasExample,
);
if (typeof module !== 'undefined') module.exports = GasBudget;
