// JB-L1. A local scene sample, independent of the dive plan and link format.
// Rows give illustrative °F at 5, 15, ... 65 freshwater feet. Hold the ends.
// Haze and tint are art direction. A temperature never predicts visibility.
globalThis.CoveWater = (() => {
  const spring = ['Spring', [59, 58, 57, 56, 55, 52, 52], 0x21544d, 0.11];
  const summer = ['Summer', [76, 76, 74, 69, 68, 66, 64], 0x25523c, 0.123];
  const early = ['Early fall', [66, 66, 66, 66, 66, 66, 66], 0x345340, 0.14];
  const mixed = ['Late fall', [61, 61, 61, 61, 61, 61, 61], 0x394e39, 0.22];
  // JB-175. Winter artwork uses a flat profile two degrees below late fall.
  const winter = ['Winter', mixed[1].map((f) => f - 2), 0x23576c, 0.058];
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
  // JB-179. Compare three fixed targets in one sightline. Input is local to
  // this panel, in feet. The same distance controls contrast and the text alternative.
  function visibility(host, metric) {
    const add = (tag, text = '') => {
      const node = document.createElement(tag);
      node.textContent = text;
      return host.appendChild(node);
    };
    const length = (ft) => metric ? (ft * 0.3048).toFixed(1) + ' m' : ft + ' ft';
    const canvas = add('canvas');
    canvas.width = 680;
    canvas.height = 370;
    canvas.id = 'visibility-scene';
    canvas.setAttribute('role', 'img');
    const label = add('label', 'Visibility');
    label.htmlFor = 'sight-range';
    const output = label.appendChild(document.createElement('output'));
    const range = add('input');
    Object.assign(range, { id: 'sight-range', type: 'range', min: 2, max: 20, value: 10 });
    const text = add('p');
    text.setAttribute('role', 'status');
    add('p', 'When the lake mixes in fall, suspended sediment can cloud the water. Local divers often find clearer water in the cold months.');
    const ctx = canvas.getContext('2d');
    function paint() {
      const feet = range.valueAsNumber;
      const conditions = (feet - 2) / 18;
      output.textContent = length(feet);
      range.setAttribute('aria-valuetext', length(feet));
      const targets = [[3, 'fish'], [8, 'buddy'], [16, 'wheel']];
      const visible = targets.filter(([d]) => feet >= d).map(([, name]) => name);
      text.textContent = visible.length ? 'In view · ' + visible.join(', ') : 'The fish is just out of sight.';
      canvas.setAttribute('aria-label', targets.map(([d, name]) => name + ' at ' + length(d)).join(', ') + '. ' + text.textContent);
      if (!ctx) return;
      const fog = (d) => Math.max(0, Math.min(1, (feet - d + 1) / 5));
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      const gradient = ctx.createLinearGradient(0, 0, 0, 185);
      gradient.addColorStop(0, 'hsl(' + (158 + 33 * conditions) + ',48%,43%)');
      gradient.addColorStop(1, '#052334');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 340, 185);
      const shape = (points, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
      };
      for (const x of [10, 85, 120, 245, 272, 320])
        shape([[x, 0], [x + 14, 0], [x - 26, 115], [x - 72, 135]], '#ccffe911');
      ctx.globalAlpha = 0.22 + 0.66 * conditions;
      shape([[0, 129], [45, 123], [95, 132], [184, 118], [253, 108], [340, 96], [340, 185], [0, 185]], '#29494a');
      ctx.globalAlpha = fog(16);
      ctx.fillStyle = '#101f2b';
      ctx.fillRect(246, 103, 78, 13);
      ctx.strokeStyle = '#101f2b';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(275, 91, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#86938a';
      ctx.beginPath();
      ctx.arc(275, 91, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fog(8);
      if (globalThis.CoveCels?.ready)
        CoveCels.frame(ctx, CoveCels.swim(false, 2), 124, 9, 116);
      else {
        ctx.fillStyle = '#061425';
        ctx.beginPath();
        ctx.arc(168, 52, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(155, 65, 26, 42);
        ctx.fillStyle = '#a3f3ff';
        ctx.fillRect(157, 48, 22, 8);
      }
      ctx.globalAlpha = fog(3);
      shape([[23, 85], [51, 97], [23, 116], [28, 101]], '#bed8b6');
      shape([[49, 89], [74, 74], [80, 92]], '#719692');
      ctx.fillStyle = '#a9cfba';
      ctx.beginPath();
      ctx.ellipse(69, 100, 31, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d2b3b';
      ctx.beginPath();
      ctx.arc(88, 97, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#cefff56b';
      for (let i = 0; i < 90 + 300 * (1 - conditions); i++)
        ctx.fillRect((i * 57.37) % 340, (i * i * 7.53) % 149, i % 3 ? 1 : 2, 1);
      ctx.fillStyle = '#041927c9';
      ctx.fillRect(0, 149, 340, 36);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 16px system-ui';
      ctx.textAlign = 'center';
      targets.forEach(([d], i) => ctx.fillText(length(d), 60 + 108 * i, 172));
    }
    range.oninput = paint;
    paint();
  }
  return { month, sample, temperature, thermoclines, transition, visibility };
})();
