// JB-061, JB-062. Read the existing personal proposal without owning a second
// copy. The editable equipment notes belong to the current document alone.
const ProPlanner = (() => {
  'use strict';

  // Units and source quantities follow Outing. Dashes mean no proposed value.
  // Convert only the compact chart labels, never a field, comparison or URL.
  function label(q, unit) {
    if (!q) return 'Open';
    if (q[1] === unit) return q.join(' ');
    const converted = Outing.display(q, unit);
    const rounded = Number(converted).toFixed(2);
    return '≈ ' + (Number(rounded) ? Number(rounded) : converted) + ' ' + unit;
  }

  // Independent limits, not a path through time. Scale grows in whole
  // divisions. Missing or invalid bounds do not leave a previous plot behind.
  function bounds(profile, system) {
    const { depth, duration } = profile;
    if (!depth || !duration || Outing.issue(profile)) return null;
    const unit = Outing.unit('depth', system);
    const d = Number(Outing.display(depth, unit));
    const minutes = Number(duration[0]);
    const step = system === 'SI' ? 10 : 30;
    const bottom = Math.max(2, Math.ceil(d / step)) * step;
    const right = Math.max(2, Math.ceil(minutes / 15)) * 15;
    return { width: (286 * minutes) / right, height: (76 * d) / bottom, bottom, unit, right };
  }

  // $ resolves stable document IDs, el appends text nodes. No HTML from input.
  function mount($, el) {
    const list = $('divers');
    const rates = ['RMV · L/min', 'RMV · ft³/min', 'SAC · psi/min', 'SAC · bar/min'];
    let serial = 0;
    function addDiver(focus = false) {
      const id = ++serial;
      const row = el('fieldset', '', list, 'tank-row');
      el('legend', 'Diver ' + id, row);
      function field(name, kind, choices) {
        const label = el('label', name, row);
        const control = el(kind, '', label);
        control.autocomplete = 'off';
        if (choices) for (const name of choices) control.add(new Option(name, name));
        return control;
      }
      const who = field('Diver', 'input');
      who.placeholder = id === 1 ? 'Me' : 'Name or role';
      const cylinder = field('Cylinder', 'select', ['Unknown', 'AL80', 'HP100', 'LP85', 'Other']);
      const custom = field('Cylinder label', 'input');
      custom.placeholder = 'Model or size';
      const reference = field('Surface rate', 'select', rates);
      const amount = field('Rate', 'input');
      amount.inputMode = 'decimal';
      amount.placeholder = '—';
      const note = el('p', '', row, 'fine');
      note.setAttribute('role', 'status');
      // Only an empty field releases the original SAC cylinder. An empty
      // cylinder label means an unknown source and also needs to persist.
      const tank = () =>
        cylinder.value === 'Other' ? custom.value.trim() : cylinder.value === 'Unknown' ? '' : cylinder.value;
      let source = null;
      function show() {
        custom.parentElement.hidden = cylinder.value !== 'Other';
        const value = amount.value.trim();
        const pressure = reference.value.startsWith('SAC');
        reference.disabled = !!value;
        amount.parentElement.firstChild.textContent = reference.value.split(' · ')[1];
        note.textContent = !value
          ? ''
          : !/^([0-9]+([.][0-9]+)?|[.][0-9]+)$/.test(value) || !Number.isFinite(+value) || +value <= 0
            ? 'Enter a positive decimal for the surface rate.'
            : pressure && (!source || source !== tank())
              ? (source ? 'SAC recorded on ' + source + '.' : 'SAC cylinder unknown.') +
                ' Clear the rate before entering one for this cylinder.'
              : (pressure ? 'SAC on ' + source + '. ' : '') + 'Clear the rate to change units.';
        note.hidden = !note.textContent;
      }
      amount.oninput = () => {
        source = amount.value.trim() ? (source ?? tank()) : null;
        show();
      };
      cylinder.onchange = custom.oninput = reference.onchange = show;
      const remove = el('button', 'Remove diver', row, 'text');
      remove.onclick = () => {
        if (
          (who.value || amount.value || cylinder.selectedIndex || custom.value) &&
          !confirm('Remove this diver’s cylinder and surface rate?')
        )
          return;
        row.remove();
        $('add-diver').focus();
      };
      show();
      if (focus) who.focus();
    }
    function reset() {
      list.replaceChildren();
      serial = 0;
      addDiver();
    }
    reset();
    $('add-diver').onclick = () => addDiver(true);

    function draw(profile, system) {
      const valid = (key) => (Outing.issue({ [key]: profile[key] }) ? null : profile[key]);
      const gas = valid('oxygen');
      $('limit-depth').textContent = label(valid('depth'), Outing.unit('depth', system));
      $('limit-duration').textContent = label(valid('duration'), 'min');
      $('limit-mix').textContent =
        gas?.[0] === '21' ? 'Air' : ['32', '36'].includes(gas?.[0]) ? 'EAN' + gas[0] : label(gas, '%');
      const chart = bounds(profile, system);
      $('plot-bounds').style.display = chart ? '' : 'none';
      $('plot-scale').textContent = chart
        ? 'Scale · 0–' + chart.bottom + ' ' + chart.unit + ' deep · 0–' + chart.right + ' min'
        : Outing.issue(profile)
          ? 'Check the proposed values below.'
          : 'Enter depth and duration to see both limits.';
      if (!chart) return;
      $('plot-area').setAttribute('width', chart.width);
      $('plot-area').setAttribute('height', chart.height);
      $('plot-line').setAttribute(
        'd',
        'M17 ' + (17 + chart.height) + 'h' + chart.width + 'v-' + chart.height,
      );
    }
    return { draw, reset };
  }
  return { mount, bounds };
})();
