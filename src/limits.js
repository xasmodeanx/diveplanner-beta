// JB-109. Compare the original swim against explicit research assumptions.
// No device correction, gas contingency, dose limit or stop schedule.
const Exposure = ((gas, model, profile) => {
  'use strict';
  function inspect(knots, { station, oxygen, high, gap, depthM, ata, buffer }) {
    const points = profile.path(knots, 'm');
    const range = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
    if (
      !range(station, 0.65, 1.1) ||
      !range(oxygen, 21, 40) ||
      !range(high, 1, 100) ||
      !Number.isInteger(high) ||
      !(gap === null || range(gap, 1, 240)) ||
      !range(depthM, 1, 40) ||
      !range(ata, 0.1, 2) ||
      !Number.isInteger(buffer) ||
      !range(buffer, 0, 99)
    )
      throw RangeError('Check the research inputs.');
    let state = Array(16).fill(0.79 * (station - model.vapour));
    const pressure = (m) => gas.pressure(m, station, oxygen / 100);
    function dive() {
      const legs = [];
      let firstOutside = null;
      let peak = 0,
        above = 0;
      for (const [i, p] of points.slice(1).entries()) {
        const a = points[i],
          dt = p.min - a.min;
        const from = pressure(a.m),
          to = pressure(p.m);
        // Evaluate the pressure margin on the actual leg, including the
        // surface endpoint. The separate projection does not know future legs.
        const margin = model.ascent(
          state,
          to.ambientBar,
          from.ambientBar,
          1 - oxygen / 100,
          dt,
          high / 100,
          0,
        );
        // Direct ascent may fail between two passing endpoints. Probe at
        // 15-second intervals as well. Keep the analytic route test separate.
        for (let delta = 0.25; firstOutside === null && delta < dt - 1e-9; delta += 0.25) {
          const depth = a.m + ((p.m - a.m) * delta) / dt;
          const sample = model.segment(state, a.m, depth, delta, station, oxygen);
          if (
            model.ascent(
              sample,
              station,
              pressure(depth).ambientBar,
              1 - oxygen / 100,
              depth / 10,
              high / 100,
              0,
            ).bar < 0
          )
            firstOutside = a.min + delta;
        }
        state = model.segment(state, a.m, p.m, dt, station, oxygen);
        const lo = Math.min(from.oxygenAta, to.oxygenAta),
          hi = Math.max(from.oxygenAta, to.oxygenAta);
        peak = Math.max(peak, hi);
        above += hi <= ata ? 0 : lo >= ata ? dt : (dt * (hi - ata)) / (hi - lo);
        const q = model.predict(state, station, p.m, oxygen, high, 10, 4);
        if (q.status === 'outside' && firstOutside === null) firstOutside = p.min;
        legs.push({
          min: p.min,
          m: p.m,
          marginBar: margin.bar,
          breach: margin.bar < 0,
          minutes: q.minutes,
          status: q.status,
          insideBuffer: q.status === 'outside' || (q.status === 'boundary' && q.minutes < buffer),
        });
      }
      const maxM = Math.max(...points.map((p) => p.m));
      return {
        legs,
        peak,
        above,
        maxM,
        overDepth: Math.round(maxM * 1e6) > Math.round(depthM * 1e6),
        overOxygen: peak > ata,
        breach: legs.some((p) => p.breach),
        outside: firstOutside !== null,
        firstOutside,
        low: legs.some((p) => p.insideBuffer),
      };
    }
    let previous = null;
    if (gap !== null) {
      previous = dive();
      state = model.segment(state, 0, 0, gap, station, 21);
    }
    return { previous, current: dive() };
  }
  return { inspect };
})(
  typeof module !== 'undefined' ? require('./gas.js') : typeof GasExample === 'undefined' ? null : GasExample,
  typeof module !== 'undefined'
    ? require('./nitrogen.js')
    : typeof Nitrogen === 'undefined'
      ? null
      : Nitrogen,
  typeof module !== 'undefined'
    ? require('./profile.js')
    : typeof DiveProfile === 'undefined'
      ? null
      : DiveProfile,
);
if (typeof module !== 'undefined') module.exports = Exposure;
