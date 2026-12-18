// JB-071. Pure, seekable, one-gas freshwater profiles. No browser or outing state.
// Pressure and volume reference conditions are part of the input contract.
const DiveProfile = ((gas) => {
  'use strict';
  const psiBar = 0.06894757293168,
    cubicFoot = 28.316846592;
  function number(v, min, max) {
    if (!Number.isFinite(v) || v < min || v > max) throw new RangeError('Outside profile domain');
    return v;
  }
  function shape(obj, keys) {
    if (!obj || Object.keys(obj).length !== keys.length || !keys.every((k) => Object.hasOwn(obj, k)))
      throw new TypeError('Incomplete or unsupported profile');
  }
  // Cylinder coefficient in litres of free gas at 1 atm per bar of pressure
  // difference. Rated capacity is a linear approximation at its rated fill.
  function capacity(tank) {
    if (Object.hasOwn(tank, 'waterL')) {
      shape(tank, ['waterL']);
      return number(tank.waterL, 1, 40) / gas.atm;
    }
    shape(tank, ['ratedFt3', 'ratedPsi']);
    return (number(tank.ratedFt3, 1, 300) * cubicFoot) / (number(tank.ratedPsi, 100, 6000) * psiBar);
  }
  // Convert a pressure SAC using the actual source cylinder and reference
  // pressure even when the example is played on a different cylinder.
  function breathing(rate) {
    if (Object.hasOwn(rate, 'litresMin')) {
      shape(rate, ['litresMin']);
      return number(rate.litresMin, 1, 150);
    }
    if (Object.hasOwn(rate, 'ft3Min')) {
      shape(rate, ['ft3Min']);
      return number(number(rate.ft3Min, 0, 6) * cubicFoot, 1, 150);
    }
    shape(rate, ['source', 'referenceBar', 'barMin']);
    return number(
      (number(rate.barMin, 0.001, 100) * capacity(rate.source) * gas.atm) /
        number(rate.referenceBar, 0.65, 1.1),
      1,
      150,
    );
  }
  // Each segment is [absolute elapsed minutes, depth in declared units].
  // Copy and normalize once so a later caller edit cannot change a replay.
  function path(knots, unit) {
    if (!Array.isArray(knots) || knots.length < 3 || knots.length > 512 || !['m', 'ft'].includes(unit))
      throw new RangeError('Expected a timed depth profile');
    let prior = -1;
    const points = Array.from(knots, (p) => {
      if (!Array.isArray(p) || p.length !== 2) throw new TypeError('Expected time and depth');
      const min = number(p[0], 0, 240),
        m = number(p[1], 0, unit === 'ft' ? 40 / 0.3048 : 40) * (unit === 'ft' ? 0.3048 : 1);
      if (min < prior + 1e-6) throw new RangeError('Time must increase by at least a millionth of a minute');
      prior = min;
      return Object.freeze({ min, m });
    });
    if (points[0].min || points[0].m || points.at(-1).m || !points.some((p) => p.m > 0))
      throw new RangeError('Expected a surface-to-surface dive');
    return Object.freeze(points);
  }
  // Build a prefix integral in equivalent litres per L/min for O(1) leg
  // arithmetic. at(min) uses elapsed minutes including descent and stops.
  function compile(input) {
    shape(input, ['knots', 'unit', 'stationBar', 'oxygen', 'divers']);
    const points = path(input.knots, input.unit);
    const station = number(input.stationBar, 0.65, 1.1),
      o2 = number(input.oxygen, 21, 40) / 100;
    if (!Array.isArray(input.divers) || !input.divers.length || input.divers.length > 12)
      throw new RangeError('Expected a team');
    const team = Array.from(input.divers, (d) => {
      shape(d, ['tank', 'startBar', 'rate']);
      return { factor: capacity(d.tank), start: number(d.startBar, 1, 420), rate: breathing(d.rate) };
    });
    const end = points.at(-1).min,
      prefix = [0];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      prefix.push(prefix[i - 1] + gas.volume(a.m, b.m, b.min - a.min, station, 1));
    }
    function at(min) {
      number(min, 0, end);
      let index = 0;
      while (index < points.length - 2 && points[index + 1].min <= min) index++;
      const a = points[index],
        b = points[index + 1],
        dt = min - a.min;
      const depth = min === end ? 0 : a.m + ((b.m - a.m) * dt) / (b.min - a.min);
      const load = prefix[index] + gas.volume(a.m, depth, dt, station, 1);
      const divers = team.map(({ factor, start, rate }) => {
        const usedL = rate * load;
        // Compare once in litres. Cancel only roundoff at exact depletion.
        const available = start * factor;
        const difference = available - usedL;
        const balance = Math.abs(difference) <= 16 * Number.EPSILON * available ? 0 : difference;
        // Exhaustion is a deficit, never an impossible negative gauge reading.
        return {
          usedL,
          remainingBar: balance > 0 ? (usedL ? balance / factor : start) : 0,
          shortfallL: Math.max(0, -balance),
        };
      });
      return { min, index, ...gas.pressure(depth, station, o2), divers };
    }
    return Object.freeze({ points, end, at });
  }
  // Closed presets keep the public replay independent of all draft inputs.
  function examplePair() {
    return [12, 10].map((waterL) => ({ tank: { waterL }, startBar: 200, rate: { litresMin: 18 } }));
  }
  function example(route, oxygen, stationBar) {
    return onRoute(route, oxygen, stationBar, examplePair());
  }
  // JB-075. Same three time/depth paths, optionally with validated private rows.
  function onRoute(route, oxygen, stationBar, divers) {
    if (
      !['wall', '45', '60'].includes(route) ||
      ![21, 32].includes(oxygen) ||
      ![0.85, gas.atm].includes(stationBar)
    )
      throw new RangeError('Unknown replay');
    const feet = Number(route),
      bottom = feet * 0.3048,
      arrival = bottom / 15,
      ascent = arrival + 20;
    const stop = ascent + (bottom - 4.572) / 9;
    const knots =
      route === 'wall'
        ? [
            [0, 0],
            [1, 30],
            [5, 30],
            [6, 45],
            [12, 45],
            [14, 30],
            [18, 30],
            [19, 15],
            [22, 15],
            [23, 0],
          ]
        : [
            [0, 0],
            [arrival, feet],
            [ascent, feet],
            [stop, 15],
            [stop + 3, 15],
            [stop + 3 + 4.572 / 9, 0],
          ];
    return compile({ knots, unit: 'ft', stationBar, oxygen, divers });
  }
  return { compile, examplePair, example, onRoute, breathing, capacity, path, psiBar, cubicFoot };
})(
  typeof module !== 'undefined' ? require('./gas.js') : typeof GasExample === 'undefined' ? null : GasExample,
);
if (typeof module !== 'undefined') module.exports = DiveProfile;
