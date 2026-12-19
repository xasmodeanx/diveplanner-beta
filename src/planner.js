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
  function mount($, el, runTeam) {
    const list = $('divers');
    const rates = ['RMV · L/min', 'RMV · ft³/min', 'SAC · psi/min', 'SAC · bar/min'];
    let serial = 0;
    const entries = new Map();
    const issue = $('team-issue');
    function refresh() {
      if (!runTeam) return;
      issue.hidden = true;
      issue.textContent = '';
      const count = entries.size;
      $('team-replay').textContent = 'Replay ' + count + (count === 1 ? ' diver' : ' divers');
      $('team-replay').disabled = !count;
    }
    if (runTeam) {
      $('team-actions').hidden = false;
      list.addEventListener('input', refresh);
      $('team-replay').onclick = () => {
        const team = [];
        for (const read of entries.values()) {
          const result = read();
          if (result.field) {
            return;
          }
          team.push(result);
        }
        if (team.length > 12) {
          issue.textContent = 'A replay fits up to 12 divers. Your notes are still here.';
          issue.hidden = false;
        } else if (team.length) runTeam(team);
      };
    }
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
      function numeric(title) {
        const input = field(title, 'input');
        input.inputMode = 'decimal';
        input.placeholder = '—';
        return input;
      }
      const water = runTeam && numeric('Water volume · L');
      const model = runTeam && el('p', '', row, 'fine cylinder-spec');
      const start = runTeam && numeric('Start pressure');
      const unit = runTeam && field('Pressure units', 'select', ['psi', 'bar']);
      if (unit) unit.value = $('units').value === 'SI' ? 'bar' : 'psi';
      if (unit) {
        const hint = el('span', 'Clear pressure to switch units.', unit.parentElement, 'fine');
        start.addEventListener('input', () => (hint.hidden = !start.value.trim()));
        hint.hidden = true;
      }
      const reference = field('Surface rate', 'select', rates);
      const amount = numeric('Rate');
      const ambient = runTeam && field('SAC reference · absolute', 'select');
      if (ambient) {
        ambient.add(new Option('Choose pressure', ''));
        ambient.add(new Option('1 atm · 1.01325 bar', '1.01325'));
        ambient.add(new Option('Altitude · 0.85 bar', '0.85'));
        ambient.parentElement.className = 'sac-source';
      }
      const fields = {
        kind: cylinder,
        label: custom,
        water,
        start,
        unit,
        basis: reference,
        amount,
        reference: ambient,
      };
      for (const [key, control] of Object.entries(fields)) if (control) control.dataset.gear = key;
      const note = el('p', '', row, 'fine');
      note.setAttribute('role', 'status');
      const error = el('p', '', row, 'notice');
      error.hidden = true;
      error.id = 'gear-error-' + id;
      cylinder.options[0].value = '';
      const tank = () =>
        cylinder.value === 'Other' ? custom.value.trim() : cylinder.value === 'Unknown' ? '' : cylinder.value;
      let source = null;
      function snapshot() {
        return {
          id,
          name: who.value,
          kind: cylinder.value,
          label: custom.value,
          water: water.value,
          start: start.value,
          unit: unit.value,
          basis: reference.value.split(' · ')[1],
          amount: amount.value,
          reference: ambient.value,
          source,
        };
      }
      function clearError() {
        error.hidden = true;
        error.textContent = '';
        for (const control of Object.values(fields))
          if (control) {
            control.removeAttribute('aria-invalid');
            control.removeAttribute('aria-describedby');
          }
      }
      if (runTeam)
        entries.set(id, (focus = true) => {
          const result = TeamPrep.read(snapshot());
          if (focus && result.field) {
            const input = fields[result.field];
            error.textContent = result.message;
            error.hidden = false;
            error.setAttribute('role', 'alert');
            input.parentElement.after(error);
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', error.id);
            input.focus();
            input.scrollIntoView({ block: 'center' });
          }
          return result;
        });
      function show() {
        clearError();
        const other = cylinder.value === 'Other';
        cylinder.required = amount.required = true;
        custom.required = other;
        if (runTeam) {
          water.required = other;
          start.required = true;
          ambient.required = reference.value.startsWith('SAC');
        }
        custom.parentElement.hidden = !other;
        const value = amount.value.trim();
        const pressure = reference.value.startsWith('SAC');
        reference.disabled = !!value;
        amount.parentElement.firstChild.textContent = reference.value.split(' · ')[1];
        if (runTeam) {
          water.parentElement.hidden = !other;
          model.textContent = TeamPrep.describe(cylinder.value);
          model.hidden = !model.textContent;
          unit.disabled = !!start.value.trim();
          ambient.parentElement.hidden = !pressure;
          ambient.disabled = !!(value && source?.reference);
        }
        const mismatch =
          pressure &&
          (!source?.name ||
            source.name !== tank() ||
            (runTeam && (!source.tank || source.tank !== TeamPrep.signature(snapshot()))));
        note.textContent = !value
          ? ''
          : !/^([0-9]+([.][0-9]+)?|[.][0-9]+)$/.test(value) || !Number.isFinite(+value) || +value <= 0
            ? 'Enter a positive decimal for the surface rate.'
            : mismatch
              ? (source?.name ? 'SAC recorded on ' + source.name + '.' : 'SAC cylinder unknown.') +
                ' Clear the rate before entering one for this cylinder.'
              : (pressure ? 'SAC on ' + source.name + '. ' : '') + 'Clear the rate to change units.';
        note.hidden = !note.textContent;
      }
      amount.oninput = () => {
        if (!amount.value.trim()) source = null;
        else if (!source)
          source = {
            name: tank(),
            tank: runTeam && TeamPrep.signature(snapshot()),
            basis: reference.value.split(' · ')[1],
            reference: ambient?.value,
          };
        show();
      };
      if (runTeam) {
        water.oninput = start.oninput = show;
        ambient.onchange = () => {
          if (source && !source.reference) source.reference = ambient.value;
          show();
        };
      }
      cylinder.onchange = custom.oninput = reference.onchange = show;
      const remove = el('button', 'Remove diver', row, 'text');
      remove.onclick = () => {
        if (
          (who.value ||
            amount.value ||
            cylinder.selectedIndex ||
            custom.value ||
            start?.value ||
            water?.value) &&
          !confirm('Remove this diver’s cylinder and surface rate?')
        )
          return;
        entries.delete(id);
        row.remove();
        list.dispatchEvent(new Event('input', { bubbles: true }));
        refresh();
        $('add-diver').focus();
      };
      show();
      refresh();
      if (focus) {
        list.dispatchEvent(new Event('input', { bubbles: true }));
        who.focus();
      }
    }
    function reset() {
      entries.clear();
      list.replaceChildren();
      serial = 0;
      addDiver();
    }
    reset();
    $('add-diver').onclick = () => addDiver(true);

    function draw(profile, system, swim) {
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
      if (swim) {
        const { stages, maxM, minutes } = Itinerary.describe(swim);
        $('plot-area').setAttribute('width', 0);
        $('plot-line').setAttribute(
          'd',
          'M' +
            stages
              .map((p) => 17 + (chart.width * p.min) / minutes + ' ' + (17 + (chart.height * p.m) / maxM))
              .join(' L'),
        );
        return;
      }
      $('plot-area').setAttribute('width', chart.width);
      $('plot-area').setAttribute('height', chart.height);
      $('plot-line').setAttribute(
        'd',
        'M17 ' + (17 + chart.height) + 'h' + chart.width + 'v-' + chart.height,
      );
    }
    function team() {
      return Array.from(entries.values(), read => read(false));
    }
    return { draw, reset, team };
  }
  return { mount, bounds };
})();
