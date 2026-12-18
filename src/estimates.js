// Private, stateless estimates. Range errors replace a previous answer.
const QuickEstimates = ((gas, profile) => {
  'use strict';
  function check(n, min, max, message) {
    if (!Number.isFinite(n) || n < min || n > max) throw RangeError(message);
  }
  // JB-114. One freshwater interval, time-mean depth, gauge readings in bar.
  // Pressure SAC at 1 atm, volume in free litres per minute at the same reference.
  function sac({ startBar, endBar, minutes, depthM, stationBar, tank }) {
    check(stationBar, 0.65, 1.1, 'Use local pressure from 0.65 to 1.1 bar absolute.');
    check(depthM, 0, 100, 'Use an average depth from 0 to 100 m (328 ft).');
    check(minutes, 0.01, 600, 'Use 0.01 to 600 minutes.');
    check(startBar, 0, 420, 'Check the starting pressure and units.');
    check(endBar, 0, 420, 'Check the ending pressure and units.');
    if (startBar <= endBar) throw RangeError('Start pressure must be higher than end pressure.');
    if (!tank) throw RangeError('Choose a cylinder.');
    const factor = profile.capacity(tank);
    const ambientBar = gas.pressure(depthM, stationBar, 0.21).ambientBar;
    const barMin = (((startBar - endBar) / minutes) * gas.atm) / ambientBar;
    return {
      barMin,
      psiMin: barMin / profile.psiBar,
      litresMin: barMin * factor,
      ft3Min: (barMin * factor) / profile.cubicFoot,
      referenceBar: gas.atm,
      aboveRating: tank.ratedPsi !== undefined && startBar > tank.ratedPsi * profile.psiBar + 1e-8,
    };
  }
  // JB-115. Freshwater AL80 starting estimates in pounds. Source table and
  // its limitations are recorded in docs/DESIGN.md. No equipment correction.
  const kgPerLb = 0.45359237;
  const rules = {
    wet3: [0.05, 0, 0],
    wet5: [0.1, 0, 0],
    wet6: [0.1, 0, 0],
    wet7: [0.1, 3, 5],
    neoprene: [0.1, 7, 10],
    light: [0.1, 3, 5],
    heavy: [0.1, 7, 14],
  };
  function ballast(bodyLb, suit) {
    check(bodyLb, 60, 550, 'Check body weight and units (60–550 lb or equivalent).');
    if (!Object.hasOwn(rules, suit)) throw RangeError('Choose your exposure suit.');
    const [rate, lo, hi] = rules[suit];
    return { lowLb: bodyLb * rate + lo, highLb: bodyLb * rate + hi };
  }
  return { sac, ballast, kgPerLb };
})(
  typeof module !== 'undefined' ? require('./gas.js') : typeof GasExample === 'undefined' ? null : GasExample,
  typeof module !== 'undefined'
    ? require('./profile.js')
    : typeof DiveProfile === 'undefined'
      ? null
      : DiveProfile,
);
if (typeof module !== 'undefined') module.exports = QuickEstimates;
