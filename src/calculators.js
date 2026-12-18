// JB-114/115. A single dialog owns all inputs. Return its disposable root.
// Unit changes reformat canonical values without compounding display rounding.
function showCalculators(parent, el, system) {
  'use strict';
  const box = el('div', '', parent, 'quick'),
    metric = system === 'SI';
  const { kgPerLb, sac, ballast } = QuickEstimates;
  function select(parent, id, title, options, initial) {
    const node = el('select', '', el('label', title, parent));
    node.id = id;
    for (const [key, name] of options) node.add(new Option(name, key));
    if (initial) node.value = initial;
    return node;
  }
  function field(parent, id, title, value = '') {
    const node = el('input', '', el('label', '', parent));
    const label = el('span', title, node.parentElement);
    node.before(label);
    node.id = id;
    node.autocomplete = 'off';
    node.inputMode = 'decimal';
    node.value = value;
    let factor = 1,
      canonical;
    function read() {
      const raw = node.value.trim();
      canonical = /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) ? +raw * factor : NaN;
    }
    read();
    node.addEventListener('input', read);
    return {
      node,
      value: () => canonical,
      units(name, scale) {
        factor = scale;
        label.textContent = title + ' · ' + name;
        if (Number.isFinite(canonical)) node.value = String(+(canonical / factor).toFixed(6));
      },
      clear() {
        node.value = '';
        read();
      },
    };
  }
  function answer(parent, id) {
    const n = el('div', '', parent, 'trial-result');
    n.id = id;
    n.setAttribute('role', 'status');
    n.setAttribute('aria-atomic', 'true');
    return n;
  }
  function pair(n, main, other) {
    el('strong', main, n);
    el('div', other, n);
  }
  const tabs = el('div', '', box, 'quick-tabs');
  const gas = el('section', '', box),
    weight = el('section', '', box);
  const a = el('button', 'SAC & RMV', tabs, 'outline'),
    b = el('button', 'Weight check', tabs, 'outline');
  function choose(first) {
    gas.hidden = !first;
    weight.hidden = first;
    a.setAttribute('aria-pressed', String(first));
    b.setAttribute('aria-pressed', String(!first));
  }
  a.onclick = () => choose(true);
  b.onclick = () => choose(false);
  choose(true);
  el(
    'p',
    'Pick a steady stretch of a freshwater dive. Use its average depth, time and pressure readings.',
    gas,
  );
  const tank = select(gas, 'sac-tank', 'Cylinder', [
    ['AL80', 'AL80'],
    ['HP100', 'HP100'],
    ['LP85', 'LP85'],
    ['custom', 'Internal volume · L'],
    ['rated', 'Rated capacity · ft³'],
  ]);
  const spec = el('p', '', gas, 'fine');
  const dimensions = el('div', '', gas, 'quick-grid');
  const water = field(dimensions, 'sac-water', 'Internal volume · L');
  const rated = field(dimensions, 'sac-rated', 'Free gas · ft³');
  const fill = field(dimensions, 'sac-fill', 'Rated fill · psi');
  const units = select(
    gas,
    'sac-units',
    'Log units',
    [
      ['US', 'ft / psi'],
      ['SI', 'm / bar'],
    ],
    system,
  );
  const grid = el('div', '', gas, 'quick-grid');
  const start = field(grid, 'sac-start', 'Start'),
    end = field(grid, 'sac-end', 'End'),
    mean = field(grid, 'sac-mean', 'Avg depth'),
    time = field(grid, 'sac-time', 'Minutes');
  const station = field(gas, 'sac-station', 'Surface pressure · bar absolute', '0.85');
  el('p', '0.85 is a Pueblo estimate. Use local station pressure if you have it.', gas, 'fine');
  const result = answer(gas, 'sac-answer');
  el(
    'p',
    'Inflation, leaks and shared gas count toward tank use. In team replay choose 1.01325 bar for this SAC, or use RMV with another cylinder.',
    gas,
    'fine',
  );
  function displayUnits() {
    const si = units.value === 'SI';
    for (const n of [start, end]) n.units(si ? 'bar' : 'psi', si ? 1 : DiveProfile.psiBar);
    mean.units(si ? 'm' : 'ft', si ? 1 : 0.3048);
  }
  function format(n, d) {
    return n > 0 && n < 0.5 * 10 ** -d ? '< ' + 10 ** -d : n.toFixed(d);
  }
  function run() {
    const custom = tank.value === 'custom',
      named = tank.value === 'rated';
    dimensions.hidden = !(custom || named);
    water.node.parentElement.hidden = !custom;
    rated.node.parentElement.hidden = fill.node.parentElement.hidden = !named;
    spec.textContent = TeamPrep.describe(tank.value);
    spec.hidden = !spec.textContent;
    result.replaceChildren();
    units.disabled = [start, end, mean].some((n) => n.node.value && !Number.isFinite(n.value()));
    if (units.disabled) {
      result.textContent = 'Finish or clear the reading before switching units.';
      return;
    }
    const cylinder = custom
      ? { waterL: water.value() }
      : named
        ? { ratedFt3: rated.value(), ratedPsi: fill.value() }
        : TeamPrep.ratedTank(tank.value);
    try {
      if (custom && !(water.value() >= 1 && water.value() <= 40))
        throw RangeError('Enter the cylinder’s internal volume (1–40 L).');
      if (
        named &&
        !(rated.value() >= 1 && rated.value() <= 300 && fill.value() >= 100 && fill.value() <= 6000)
      )
        throw RangeError('Check rated capacity (1–300 ft³) and fill (100–6,000 psi).');
      if ([start, end, mean, time, station].some((n) => !n.node.value.trim()))
        throw RangeError('Fill in the readings to see your rates.');
      const r = sac({
        startBar: start.value(),
        endBar: end.value(),
        minutes: time.value(),
        depthM: mean.value(),
        stationBar: station.value(),
        tank: cylinder,
      });
      const si = units.value === 'SI';
      if (r.aboveRating)
        el(
          'p',
          'Start exceeds this cylinder’s rated fill. Check the cylinder and units before using the rates. Team replay checks rated fill for preset cylinders.',
          result,
          'trial-alert',
        );
      el('small', 'SAC · at 1 atm', result);
      const psi = format(r.psiMin, 1) + ' psi/min',
        bar = format(r.barMin, 2) + ' bar/min';
      pair(result, si ? bar : psi, si ? psi : bar);
      el('small', 'RMV', result);
      const l = format(r.litresMin, 1) + ' L/min',
        ft = format(r.ft3Min, 2) + ' ft³/min';
      pair(result, si ? l : ft, si ? ft : l);
    } catch (e) {
      result.textContent = e.message;
    }
  }
  units.oninput = displayUnits;
  gas.oninput = run;
  displayUnits();
  run();
  el('p', 'Fresh water · One AL80. For a different cylinder, use a check with that rig.', weight);
  const scale = select(
    weight,
    'weight-units',
    'Units',
    [
      ['lb', 'Pounds'],
      ['kg', 'Kilograms'],
    ],
    metric ? 'kg' : 'lb',
  );
  const body = field(weight, 'weight-body', 'Body weight without gear');
  const suit = select(weight, 'weight-suit', 'Exposure suit', [
    ['', 'Choose a suit'],
    ['wet3', '3 mm wetsuit'],
    ['wet5', '5 mm wetsuit'],
    ['wet6', '6 mm full wetsuit'],
    ['wet7', '7 mm + hood & gloves'],
    ['neoprene', 'Neoprene drysuit'],
    ['light', 'Shell drysuit · light layers'],
    ['heavy', 'Shell drysuit · heavy layers'],
  ]);
  const known = field(weight, 'weight-last', 'Lead on last check in this kit (optional)');
  known.node.parentElement.hidden = true;
  const outcome = answer(weight, 'weight-answer');
  el(
    'p',
    'Check with a dive pro in shallow water wearing your full kit. Account for the lighter cylinder at the end of the dive. Your build, backplate and layers all matter.',
    weight,
    'fine',
  );
  const notes = el('details', '', weight);
  el('summary', 'How we estimate', notes);
  el(
    'p',
    'We start with the Alberta Underwater Council’s chart. We adapt DAN’s 6 mm estimate and Scuba Diving’s light shell estimate to the same setup.',
    notes,
  );
  for (const [title, href] of [
    ['DAN · Weight Up!', 'https://dan.org/alert-diver/article/weight-up/'],
    ['Freshwater chart', 'https://www.albertaunderwatercouncil.com/diver-safety'],
    [
      'Scuba Diving guide',
      'https://www.scubadiving.com/training/basic-skills/buoyancy-calculator-how-figure-out-how-much-lead-you-need',
    ],
  ]) {
    Object.assign(el('a', title + ' ↗', notes), { href, rel: 'noopener noreferrer', target: '_blank' });
  }
  function massUnits() {
    for (const n of [body, known]) n.units(scale.value, scale.value === 'lb' ? 1 : 1 / kgPerLb);
  }
  function weigh() {
    outcome.replaceChildren();
    known.node.parentElement.hidden = !suit.value || !body.node.value;
    scale.disabled = [body, known].some((n) => n.node.value && !Number.isFinite(n.value()));
    if (scale.disabled) {
      outcome.textContent = 'Finish or clear the weight before switching units.';
      return;
    }
    try {
      if (!body.node.value.trim()) throw RangeError('Enter your body weight without gear.');
      const { lowLb, highLb } = ballast(body.value(), suit.value);
      const prior = known.node.value.trim() !== '';
      if (prior && !(known.value() >= 0 && known.value() <= 150))
        throw RangeError('Check the weight and units from your last dive.');
      const value = (lo, hi) => {
        const range = (f, u) =>
          [...new Set([lo, hi].map((x) => String(+(x * f).toFixed(1))))].join('–') + ' ' + u;
        const lb = range(1, 'lb'),
          kg = range(kgPerLb, 'kg');
        return scale.value === 'kg' ? [kg, lb] : [lb, kg];
      };
      el('small', prior ? 'Your last check · total ballast' : 'Starting estimate · total ballast', outcome);
      pair(outcome, ...(prior ? value(known.value(), known.value()) : value(lowLb, highLb)));
      if (prior) el('p', 'Chart estimate · ' + value(lowLb, highLb).join(' · '), outcome);
      el('div', 'Count the lead you’re already carrying.', outcome);
    } catch (e) {
      outcome.textContent = e.message;
    }
  }
  suit.oninput = body.node.oninput = () => known.clear();
  scale.oninput = massUnits;
  weight.oninput = weigh;
  massUnits();
  weigh();
  return box;
}
