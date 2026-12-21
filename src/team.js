// JB-075, JB-076. Convert private preparation rows to engine inputs at
// explicit replay time. No invitation, storage or browser state here.
const TeamPrep = ((engine) => {
  'use strict';
  // Named examples, never inferred from a custom label. Free gas at 1 atm.
  const models = {
    AL80: { model: 'Catalina S80', ratedFt3: 77.4, ratedPsi: 3000 },
    HP100: { model: 'Faber X7-100', ratedFt3: 101.3, ratedPsi: 3442 },
    LP85: { model: 'Faber LP85', ratedFt3: 81.1, ratedPsi: 2640 },
  };
  const spec = (key) => (Object.hasOwn(models, key) ? models[key] : null);
  // JB-114. Fresh copy with only the two fields accepted by DiveProfile.
  function ratedTank(key) {
    const m = spec(key);
    return m ? { ratedFt3: m.ratedFt3, ratedPsi: m.ratedPsi } : null;
  }
  function describe(key) {
    const m = spec(key);
    return m ? m.model + ' · ' + m.ratedFt3 + ' ft³ at ' + m.ratedPsi + ' psi' : '';
  }
  const decimal = (s) =>
    typeof s === 'string' && /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s.trim()) && Number.isFinite(+s) && +s > 0;
  // Identity includes the equipment kind so a custom label cannot alias a preset.
  function signature({ kind, label, water }) {
    if (spec(kind)) return kind;
    if (kind === 'Other' && label.trim() && decimal(water) && +water >= 1 && +water <= 40)
      return JSON.stringify([kind, label.trim(), +water]);
    return null;
  }
  // Return one actionable field error or an independent, unit-tagged snapshot.
  function read(row) {
    const { id, name, kind, label, water, amount, basis, start, unit, reference, source } = row;
    const error = (field, reason) => ({ field, message: 'Diver ' + id + ' · ' + reason });
    const model = spec(kind);
    if (!model && kind !== 'Other') return error('kind', 'Choose a cylinder.');
    if (!model && !label.trim()) return error('label', 'Name the cylinder.');
    if (!model && !signature(row)) return error('water', 'Enter the internal volume in litres (1–40).');
    const tank = ratedTank(kind) ?? { waterL: +water };
    if (!['bar', 'psi'].includes(unit) || !decimal(start))
      return error('start', 'Enter a starting pressure.');
    const startBar = +start * (unit === 'psi' ? engine.psiBar : 1);
    if (startBar < 1 || startBar > 420)
      return error('start', 'Starting pressure is outside the replay range (1–420 bar).');
    if (model && startBar > model.ratedPsi * engine.psiBar)
      return error(
        'start',
        'This example goes up to ' +
          model.ratedPsi +
          ' psi (' +
          Math.floor(model.ratedPsi * engine.psiBar * 10) / 10 +
          ' bar).',
      );
    if (!decimal(amount)) return error('amount', 'Enter a positive surface rate.');
    const pressure = basis === 'psi/min' || basis === 'bar/min';
    if (!pressure && !['L/min', 'ft³/min'].includes(basis)) return error('basis', 'Choose the rate units.');
    if (pressure && (!source || source.tank !== signature(row) || source.basis !== basis))
      return error('amount', 'Clear the old SAC and enter a rate for this cylinder.');
    if (pressure && (!['1.01325', '0.85'].includes(reference) || source.reference !== reference))
      return error('reference', 'Choose the surface pressure used for this SAC.');
    const rate = pressure
      ? {
          source: { ...tank },
          referenceBar: +reference,
          barMin: +amount * (basis === 'psi/min' ? engine.psiBar : 1),
        }
      : basis === 'L/min'
        ? { litresMin: +amount }
        : { ft3Min: +amount };
    const diver = { tank, startBar, rate };
    try {
      engine.breathing(rate);
    } catch {
      return error('amount', 'Check the rate and units. The example supports 1–150 L/min.');
    }
    return {
      diver,
      serial: 'Diver ' + id,
      title: 'Diver ' + id + (name.trim() ? ' · ' + name.trim() : ''),
      tankName: model ? kind : label.trim() + ' · ' + +water + ' L',
      spec: describe(kind),
      rateText: amount.trim() + ' ' + basis + (pressure ? ' at ' + reference + ' bar absolute' : ''),
    };
  }
  return { read, signature, describe, ratedTank };
})(
  typeof module !== 'undefined'
    ? require('./profile.js')
    : typeof DiveProfile === 'undefined'
      ? null
      : DiveProfile,
);
if (typeof module !== 'undefined') module.exports = TeamPrep;
