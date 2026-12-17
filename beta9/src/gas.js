// JB-068. Fixed examples only. All calculations use absolute bar and metres.
// Cylinder gauge pressures are relative to the surface at both endpoints.
const GasExample = (() => {
  'use strict';
  const atm = 1.01325;
  const fresh = (1000 * 9.80665) / 100000;
  function pressure(metres, stationBar, oxygenFraction) {
    const ambientBar = stationBar + metres * fresh;
    const oxygenBar = ambientBar * oxygenFraction;
    return { metres, ambientBar, oxygenBar, oxygenAta: oxygenBar / atm };
  }

  // The marker is a comparison line only. Subtract before display rounding.
  function cylinder(waterL, start, marker, usedL, surfaceBar, ventilation) {
    const finish = start - (usedL * atm) / waterL;
    return { waterL, finish, difference: finish - marker, sac: (ventilation * surfaceBar) / waterL };
  }

  // JB-071. Linear depth leg, ambient litres/min, equivalent litres at 1 atm.
  // Callers validate the leg and absolute pressure before integration.
  function volume(fromM, toM, minutes, stationBar, ventilation) {
    return (ventilation * minutes * (stationBar + (fresh * (fromM + toM)) / 2)) / atm;
  }

  // A volume breathed at ambient pressure is expanded to one standard
  // atmosphere at the same temperature. Pressure varies linearly on each leg.
  function example(options) {
    const { feet, stationBar, oxygen } = options;
    if (
      Object.keys(options).length !== 3 ||
      ![45, 60].includes(feet) ||
      ![0.85, atm].includes(stationBar) ||
      ![21, 32].includes(oxygen)
    )
      throw RangeError('Unknown example');
    const depth = feet * 0.3048,
      stop = 15 * 0.3048;
    const start = 200,
      marker = 50,
      ventilation = 18;
    function leg(from, to, minutes) {
      return { minutes, litres: volume(from, to, minutes, stationBar, ventilation) };
    }
    const phases = [
      leg(0, depth, depth / 15),
      leg(depth, depth, 20),
      leg(depth, stop, (depth - stop) / 9),
      leg(stop, stop, 3),
      leg(stop, 0, stop / 9),
    ];
    const usedL = phases.reduce((v, p) => v + p.litres, 0);
    return {
      phases,
      usedL,
      minutes: phases.reduce((v, p) => v + p.minutes, 0),
      bottom: pressure(depth, stationBar, oxygen / 100),
      start,
      marker,
      ventilation,
      stop,
      cylinders: [12, 10].map((size) => cylinder(size, start, marker, usedL, stationBar, ventilation)),
    };
  }
  return { example, pressure, cylinder, volume, atm };
})();
if (typeof module !== 'undefined') module.exports = GasExample;
