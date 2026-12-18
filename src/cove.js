// JB-078. Adapt the illustration to an elapsed profile. Coordinates are local
// feet east/south. The reference pool is independent of the Explore slider.
const CoveProfile = ((site, engine) => {
  'use strict';
  const pool = site.level.reference;
  const stop = site.stopAt(pool);
  const hold = site.safety.seconds / 60;
  const fits = (min) =>
    Number.isFinite(min) && min >= 20 && min <= 45 && Math.abs(min * 60 - Math.round(min * 60)) < 1e-8;
  function compile(total, oxygen, stationBar, divers) {
    if (!fits(total) || stop === null || !(stop > 0.86 && stop < 1))
      throw new RangeError('Expected 20–45 minutes in whole seconds and a return stop');
    // Keep the vertical entry, circuit, safety stop and two-minute exit fixed.
    // Scale only travel along the wall. The reference swim has 19 travel minutes.
    const circuit = 5,
      travel = total - 1 - circuit - hold - 2;
    const outbound = (n) => 1 + Math.round((n * travel * 60) / 19) / 60;
    const inbound = (n) => outbound(n) + circuit;
    const stages = [
      [0, 0, 'Descent at the V'],
      [1, 0, 'Into the cove'],
      [outbound(3), 0.14, 'Toward the wall'],
      [outbound(6), 0.245, 'Along the wall'],
      [outbound(9), 0.36, 'Circle the truck'],
      [inbound(9), 0.64, 'Turn for home'],
      [inbound(12), 0.755, 'Back along the wall'],
      [inbound(16), 0.86, 'Rise to stop'],
      [total - 2 - hold, stop, 'Safety stop', 'hold'],
      [total - 2, stop, 'Final ascent'],
      [total - 1, 1, 'Back at the V'],
      [total, 1, 'Surface'],
    ].map(([min, t, name, kind]) => Object.freeze({ min, t, name, kind }));
    const track = [];
    function sample(min, t, feet) {
      const [x, y, z] = site.position(t, pool);
      track.push(Object.freeze({ min, x, z, feet: feet ?? pool - site.level.origin - y }));
    }
    for (const [i, a] of stages.entries()) {
      const b = stages[i + 1];
      sample(a.min, a.t, i === 0 || !b ? 0 : a.t === stop ? site.safety.feet : undefined);
      if (!b || b.t === a.t) continue;
      // Preserve the bends, the far side and both depth extremes of the tilted loop.
      const splits = new Set(site.knots.flatMap(([t]) => [t, 1 - t]));
      if (a.t === 0.36) for (const t of site.circuitExtrema) splits.add(t);
      const count = Math.ceil((b.t - a.t) * 320);
      for (let j = 1; j < count; j++) splits.add(a.t + ((b.t - a.t) * j) / count);
      for (const t of [...splits].sort((l, r) => l - r)) {
        if (t <= a.t + 1e-6 || t >= b.t - 1e-6) continue;
        const min = a.min + ((b.min - a.min) * (t - a.t)) / (b.t - a.t);
        if (min - track.at(-1).min > 1e-6) sample(min, t);
      }
    }
    const profile = engine.compile({
      knots: track.map((p) => [p.min, p.feet]),
      unit: 'ft',
      oxygen,
      stationBar,
      divers,
    });
    // Read position on the very same linear segment used to integrate demand.
    function at(min) {
      const frame = profile.at(min);
      const a = track[frame.index],
        b = track[frame.index + 1],
        f = (min - a.min) / (b.min - a.min);
      return { ...frame, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
    }
    return Object.freeze({ ...profile, at, track: Object.freeze(track), stages: Object.freeze(stages) });
  }
  return { compile, fits };
})(
  typeof module !== 'undefined' ? require('./site.js') : Site,
  typeof module !== 'undefined'
    ? require('./profile.js')
    : typeof DiveProfile === 'undefined'
      ? null
      : DiveProfile,
);
if (typeof module !== 'undefined') module.exports = CoveProfile;
