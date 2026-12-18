// JB-108. Preserve original depths even if a converted label has fewer decimals.
function buildLegs(parent, el, si, update, initial = Itinerary.sample) {
  const form = el('div', '', parent, 'trial leg-editor');
  form.id = 'legs';
  el('h3', 'Shape the swim', form);
  el(
    'p',
    'Minutes for each leg, from descent to surface. The line follows the cove. You set the depths independently of the lakebed.',
    form,
    'fine',
  );
  const depths = initial.slice(7);
  const rows = Itinerary.describe(initial)
    .stages.slice(0, -1)
    .map((stage, i) => {
      const row = el('div', '', form, 'leg-input');
      const label = el('label', stage.name, row);
      const input = el('input', '', label);
      input.inputMode = 'decimal';
      input.value = initial[i] / 10;
      input.id = 'leg-' + i;
      return input;
    });
  const grid = el('div', '', form, 'trial-grid');
  const controls = ['Wall', 'Truck', 'Stop'].map((title, i) => {
    const label = el('label', '', grid),
      name = el('span', '', label),
      input = el('input', '', label);
    input.id = 'leg-depth-' + i;
    input.inputMode = 'decimal';
    input.oninput = () => {
      depths[i] = /^\d+(\.\d{1,4})?$/.test(input.value)
        ? Math.round(+input.value * (metric ? 1e6 : 304800))
        : NaN;
    };
    return { title, name, input };
  });
  let metric;
  function showUnits() {
    if (metric === si()) return;
    if (depths.some((d) => !Number.isFinite(d)))
      throw RangeError('Finish your depth entries before switching units.');
    metric = si();
    controls.forEach(({ title, name, input }, i) => {
      name.textContent = title + (metric ? ' · m' : ' · ft');
      input.value = Number.isFinite(depths[i])
        ? String(+(depths[i] / (metric ? 1e6 : 304800)).toFixed(4))
        : '';
    });
  }
  showUnits();
  const output = el('p', '', form, 'trial-result');
  output.setAttribute('role', 'status');
  const reset = el('button', 'Restore example legs', form, 'outline wide');
  reset.onclick = () => {
    rows.forEach((input, i) => (input.value = Itinerary.sample[i] / 10));
    depths.splice(0, 3, ...Itinerary.sample.slice(7));
    metric = undefined;
    update(true);
  };
  form.oninput = () => update(true);
  function read() {
    showUnits();
    const values = [
      ...rows.map((input) => (/^\d+(\.\d)?$/.test(input.value) ? Math.round(10 * +input.value) : NaN)),
      ...depths,
    ];
    const { minutes, stages } = Itinerary.describe(values);
    output.textContent =
      minutes + ' min total · ' + (minutes - values[6] / 10 - values[5] / 10).toFixed(1) + ' min to the stop';
    const rise = Math.max(...stages.slice(1).map((p, i) => (stages[i].m - p.m) / (p.min - stages[i].min)));
    output.textContent +=
      ' · Fastest ascent ' + (rise / (si() ? 1 : 0.3048)).toFixed(1) + (si() ? ' m' : ' ft') + '/min';
    return values;
  }
  return {
    form,
    read,
    incomplete: () => depths.some((d) => !Number.isFinite(d)),
    unit: () => (metric ? 'SI' : 'US'),
    error(message) {
      output.textContent = message;
    },
  };
}
