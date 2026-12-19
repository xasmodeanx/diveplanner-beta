// JB-118. A fixed submerged swim for Follow. No personal or invitation inputs.
// Precompute one-second travel intervals once per water level. The stationary
// interval is split at the exact stop. Seeking only reads the preceding state.
const BuddyInstrument = ((site, gas, model, profile, team) => {
  if (!site || !gas || !model || !profile || !team) return null;
  const station = 0.85,
    rate = 18,
    oxygen = 21,
    high = 85;
  const tank = team.ratedTank('AL80');
  const capacity = profile.capacity(tank);
  const travel = site.travelSeconds * site.safety.speed;
  const elapsed = (t, stop, hold) => t * travel + (t > stop ? site.safety.seconds : t === stop ? hold : 0);
  const whole = (seconds) => Math.floor(seconds + 1e-9);
  const clock = (t, stop, hold) => whole(elapsed(t, stop, hold));
  function build(level) {
    const stop = site.stopAt(level);
    if (stop === null) throw RangeError('Missing stop');
    const depth = (t) => (level - site.level.origin - site.position(t, level)[1]) * 0.3048;
    // At the first submerged frame assume fresh air tissues at station pressure.
    let base = {
      at: 0,
      metres: depth(0),
      used: 0,
      state: model.halves.map(() => (station - model.vapour) * 0.79),
    };
    const rows = [base];
    function step(from, at, metres) {
      const minutes = (at - from.at) / 60;
      if (!minutes) return from;
      return {
        at,
        metres,
        used: from.used + gas.volume(from.metres, metres, minutes, station, rate),
        state: model.segment(from.state, from.metres, metres, minutes, station, oxygen),
      };
    }
    const duration = site.safety.seconds;
    let start;
    for (let i = 1; i <= travel; i++) {
      if (!start && i / travel >= stop) {
        start = step(base, stop * travel, depth(stop));
        base = step(start, start.at + duration, start.metres);
      }
      base = step(base, i + (i / travel >= stop ? duration : 0), depth(i / travel));
      rows.push(base);
    }
    // Cursor units are normalized travel and seconds into the hold.
    function sample(t, hold = 0) {
      if (!(Number.isFinite(t) && t >= 0 && t <= 1 && Number.isFinite(hold) && hold >= 0 && hold <= duration))
        throw RangeError('Invalid cursor');
      const seconds = elapsed(t, stop, hold);
      const i = Math.floor(t * travel);
      const prior =
        t === stop
          ? start
          : t > stop && i / travel < stop
            ? step(start, start.at + duration, start.metres)
            : rows[i];
      const metres = depth(t);
      const { state, used } = step(prior, seconds, metres);
      const remainingBar = tank.ratedPsi * profile.psiBar - used / capacity;
      const ndl = model.projection(state, station, metres, oxygen, high);
      const before = Math.max(0, t - 1 / travel);
      const rise = t === stop || !t ? 0 : (depth(Math.max(before, t > stop ? stop : 0)) - metres) * 60;
      return {
        seconds,
        metres,
        remainingBar,
        ndl,
        rise,
        ata: gas.pressure(metres, station, oxygen / 100).oxygenAta,
      };
    }
    return { sample };
  }
  function screen(s, metric) {
    const seconds = whole(s.seconds);
    const ndl =
      s.ndl.status === 'capped'
        ? '≥99 min'
        : s.ndl.status === 'boundary'
          ? s.ndl.minutes + ' min'
          : 'Limit exceeded';
    const gauge =
      s.remainingBar <= 0
        ? 'Empty'
        : Math.round(s.remainingBar / (metric ? 1 : profile.psiBar)) + (metric ? ' bar' : ' psi');
    return [
      Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
      gauge,
      'NDL ' + ndl,
      'ppO₂ ' + s.ata.toFixed(2) + ' ata',
      (s.rise < 0 ? '↓ ' : s.rise > 0 ? '↑ ' : '↔ ') +
        Math.round(Math.abs(s.rise) / (metric ? 1 : 0.3048)) +
        (metric ? ' m/min' : ' ft/min'),
    ];
  }
  // JB-166–169. One simulated air dive per lens. Depth in metres, active
  // elapsed seconds per step. A zero-time relocation preserves gas and tissues.
  // No draft, team or prior swim is a source. Reject unsupported samples.
  function freeSwim() {
    let metres = 0;
    let seconds = 0;
    let used = 0;
    let tissues = model.halves.map(() => (station - model.vapour) * (1 - oxygen / 100));
    function step(depth, elapsed) {
      if (!Number.isFinite(depth) || depth < 0 || depth > 40 ||
          !Number.isFinite(elapsed) || elapsed < 0 || elapsed > 14400)
        throw RangeError('Outside swim model');
      if (elapsed > 0) {
        const minutes = elapsed / 60;
        tissues = model.segment(tissues, metres, depth, minutes, station, oxygen);
        used += gas.volume(metres, depth, minutes, station, rate);
        seconds += elapsed;
      }
      metres = depth;
      // Ignore floating point noise at the two simulation boundaries only.
      let psi = Math.max(0, tank.ratedPsi - used / (capacity * profile.psiBar));
      for (const limit of [500, 200]) if (Math.abs(psi - limit) < 1e-8) psi = limit;
      return { seconds, metres, psi, low: psi <= 500, end: psi <= 200 && depth > 0 };
    }
    function projection() {
      return model.projection(tissues, station, metres, oxygen, high);
    }
    return { step, projection };
  }
  return { build, screen, clock, freeSwim };
})(
  ...(typeof module !== 'undefined'
    ? ['site', 'gas', 'nitrogen', 'profile', 'team'].map((name) => require('./' + name + '.js'))
    : [
        typeof Site !== 'undefined' && Site,
        typeof GasExample !== 'undefined' && GasExample,
        typeof Nitrogen !== 'undefined' && Nitrogen,
        typeof DiveProfile !== 'undefined' && DiveProfile,
        typeof TeamPrep !== 'undefined' && TeamPrep,
      ]),
);
if (typeof module !== 'undefined') module.exports = BuddyInstrument;
