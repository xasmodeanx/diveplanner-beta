// JB-108. One cove itinerary expressed as seven durations (tenths of
// minutes) then three depths (micrometres). Integer wire values keep unit
// switches lossless. Units on the public proposal are still explicit.
const Itinerary = (() => {
  'use strict';
  const names = [
    'Descend at the V',
    'Follow the wall',
    'Circle the truck',
    'Turn for home',
    'Begin rising to the stop',
    'Stop',
    'Final ascent',
    'Surface',
  ];
  const sample = Object.freeze([20, 80, 50, 80, 20, 30, 20, 9144000, 13716000, 4572000]);
  // JB-113. Optional trusted configuration for a seven-leg out-and-back.
  // Four progress fractions locate the ends of the moving legs before the
  // stop. The site supplies the stop itself. Invitations always use Juniper.
  const cove = { names, marks: [0.14, 0.36, 0.64, 0.86] };
  function describe(values, route = cove) {
    if (
      !Array.isArray(route?.names) ||
      route.names.length !== 8 ||
      !Array.from(route.names).every((n) => typeof n === 'string' && n.trim()) ||
      !Array.isArray(route.marks) ||
      route.marks.length !== 4 ||
      !Array.from(route.marks).every(
        (n, i) => Number.isFinite(n) && n > (i ? route.marks[i - 1] : 0) && n < 1,
      )
    )
      throw RangeError('Invalid route landmarks.');
    if (!Array.isArray(values) || values.length !== 10 || !Array.from(values).every(Number.isSafeInteger))
      throw RangeError('Complete all seven legs and three depths.');
    const durations = values.slice(0, 7);
    const total = durations.reduce((a, b) => a + b, 0);
    if (durations.some((v) => v < 1 || v > 600) || total > 1200)
      throw RangeError('Use 0.1–60 minutes per leg and up to 120 minutes total.');
    const [wall, truck, stop] = values.slice(7);
    if (stop < 1e6 || stop >= wall || wall > truck || truck > 4e7)
      throw RangeError(
        'Keep the stop at least 1 m deep and shallower than the wall. The truck must be at least as deep as the wall, up to 40 m.',
      );
    let elapsed = 0;
    const stages = [0, wall, truck, truck, wall, stop, stop, 0].map((micro, i) => {
      if (i) elapsed += durations[i - 1];
      return { name: route.names[i], min: elapsed / 10, m: micro / 1e6, kind: i === 5 ? 'hold' : undefined };
    });
    return { stages, minutes: total / 10, maxM: truck / 1e6 };
  }
  // Timing and horizontal progress follow the same legs. Depth comes from
  // the guide, independent of illustrated terrain. No bottom clearance model.
  function compile(values, oxygen, stationBar, divers, site, engine, route = cove) {
    const { stages, maxM } = describe(values, route);
    const pool = site.level.reference;
    const stop = site.stopAt(pool);
    const marks = [0, ...route.marks, stop, stop, 1];
    if (!Number.isFinite(pool) || !Number.isFinite(stop) || !(stop > marks[4] && stop < 1))
      throw RangeError('Cove route unavailable.');
    const track = [];
    stages.forEach((p, i) => {
      const last = stages[i + 1],
        count = last && marks[i] !== marks[i + 1] ? 32 : 1;
      for (let j = 0; j < count; j++) {
        const f = j / count,
          t = j ? marks[i] + f * (marks[i + 1] - marks[i]) : marks[i];
        const [x, , z] = site.position(t, pool);
        if (!Number.isFinite(x) || !Number.isFinite(z)) throw RangeError('Invalid route position.');
        track.push({ x, z, min: j ? p.min + (last.min - p.min) * f : p.min });
      }
    });
    const swim = engine.compile({
      knots: stages.map((p) => [p.min, p.m]),
      unit: 'm',
      oxygen,
      stationBar,
      divers,
    });
    function at(min) {
      const data = swim.at(min);
      const i = Math.min(
        track.length - 2,
        track.findLastIndex((p) => p.min <= min),
      );
      const p = track[i],
        q = track[i + 1],
        f = (min - p.min) / (q.min - p.min);
      return { ...data, x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f };
    }
    return { ...swim, at, stages, track, maxM };
  }
  // Public elapsed landmarks are derived from the same numeric input as the replay.
  function schedule(values, system, route = cove, guest) {
    const { stages, maxM } = describe(values, route);
    const value = m => system === 'SI' ? m : +(m / 0.3048).toFixed(6);
    const label = m => guest && m !== maxM ? guest.format(value(m)) : String(value(m));
    // Compare all distinct levels together. If a pair collapses or reverses,
    // keep stage precision for this schedule, including both visits to the wall.
    const levels = [...new Set(stages.map(s => s.m))].sort((a, b) => a - b);
    const compact = guest && levels.every((m, i) => !i || +label(m) > +label(levels[i - 1]));
    return stages.map(({ min, m, name }, i) => {
      const seconds = Math.round(min * 60);
      const at = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      const raw = value(m);
      const text = compact ? label(m) : String(raw);
      const depth = guest && m === maxM ? guest.maximum :
        (+text === raw ? '' : '≈ ') + text + (system === 'SI' ? ' m' : ' ft');
      return {
        elapsed: at,
        stage: name,
        depth: m ? depth + (i === 5 ? ' for ' + values[5] / 10 + ' min' : '') : '',
      };
    });
  }
  function timeline(values, system, route = cove) {
    return schedule(values, system, route).map(({ elapsed, stage, depth }) =>
      [elapsed, stage, depth].filter(Boolean).join(' · '),
    );
  }
  return { sample, describe, compile, timeline, schedule };
})();
if (typeof module !== 'undefined') module.exports = Itinerary;
