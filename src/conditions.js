// JB-L1. A local scene sample, independent of the dive plan and link format.
// Rows give illustrative °F at 5, 15, ... 65 freshwater feet. Hold the ends.
// Haze and tint are art direction. A temperature never predicts visibility.
globalThis.CoveWater = (() => {
  const spring = ['Spring', [59, 58, 57, 56, 55, 52, 52], 0x21544d, 0.11];
  const summer = ['Summer', [76, 76, 74, 69, 68, 66, 64], 0x25523c, 0.123];
  const early = ['Early fall', [66, 66, 66, 66, 66, 66, 66], 0x345340, 0.14];
  const mixed = ['Late fall', [61, 61, 61, 61, 61, 61, 61], 0x394e39, 0.22];
  // JB-175. December through February use the November temperature profile.
  // Keep winter art independent. No winter transition has been observed here.
  const winter = ['Winter', mixed[1], 0x23576c, 0.058];
  const months = [
    winter,
    winter,
    spring,
    spring,
    spring,
    summer,
    summer,
    summer,
    early,
    early,
    mixed,
    winter,
  ];
  const today = new Date().getMonth();
  // Zero-based month for the current view. Only Explore and Free Swim can
  // opt in to previewing a different season. Form values are one-based.
  function month(exploring = false) {
    const outing = Number(globalThis.document?.body?.dataset.month);
    const preview = exploring && Number(globalThis.document?.getElementById('season')?.value);
    const valid = (n) => Number.isInteger(n) && n >= 1 && n <= 12;
    return valid(preview) ? preview - 1 : valid(outing) ? outing - 1 : today;
  }
  // Finite camera depth in feet and zero-based month in, rounded °F or °C out.
  function temperature(feet, index, metric = false) {
    const row = months[index][1];
    const position = Math.min(6, Math.max(0, (feet - 5) / 10));
    const i = Math.min(5, Math.floor(position));
    const f = row[i] + (row[i + 1] - row[i]) * (position - i);
    return Math.round(metric ? ((f - 32) * 5) / 9 : f);
  }
  // Authored depth bands in feet, shallow to deep. Only the summer example
  // has a supported estimate. Keep the temperatures on the common curve.
  const bands = new Map([[summer, Object.freeze([Object.freeze({ top: 25, bottom: 35 })])]]);
  const none = Object.freeze([]);
  function thermoclines(index) {
    return bands.get(months[index]) ?? none;
  }
  // Accumulate the visual transition across bands without filling gaps.
  function transition(depth, layers) {
    if (!layers.length) return 0;
    let amount = 0;
    for (const { top, bottom } of layers) amount += Math.min(1, Math.max(0, (depth - top) / (bottom - top)));
    return amount / layers.length;
  }
  // Local camera depth (ft) to display tint, fog density and relative light.
  function sample(feet, index, night = false) {
    const row = months[index];
    const depth = Math.max(0, feet);
    const layer = transition(depth, thermoclines(index));
    const light = night ? 0.06 : Math.max(0.025, 1 - (depth / 61) ** 1.5);
    return {
      name: row[0],
      color: night ? 0x16375d : row[2],
      haze: row[3] * (1 - layer * 0.31),
      light,
      layer,
    };
  }
  return { month, sample, temperature, thermoclines, transition };
})();
