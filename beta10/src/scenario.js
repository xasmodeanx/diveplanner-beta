// JB-107. Only a mounted Pro replay owns these controls. No draft writes.
function gasScenario(box, el, members, si, time, psi, volume) {
  const panel = el('details', '', box, 'trial');
  panel.id = 'gas-scenario';
  el('summary', 'What if we share gas?', panel);
  el(
    'p',
    'Try a delay or switch cylinders here. The gauges above and your proposed reserve stay the same.',
    panel,
    'fine',
  );
  const grid = el('div', '', panel, 'trial-grid');
  function field(label, id, items, initial) {
    const wrap = el('label', label, grid);
    const n = el(items ? 'select' : 'input', '', wrap);
    n.id = 'case-' + id;
    if (items) items.forEach(([key, text]) => n.add(new Option(text, key)));
    else n.inputMode = 'decimal';
    if (initial !== undefined) n.value = initial;
    return n;
  }
  const names = members.map(({ title }, i) => [i, title]);
  const start = field('Change starts at', 'when', []);
  const person = field('Whose breathing changes?', 'diver', names);
  const rate = field('Breathing rate ×', 'factor', null, 1);
  const donor = field('Supply for this diver', 'source', [['own', 'Own cylinder'], ...names]);
  const delay = field('Delay here · min', 'delay', null, 0);
  const marker = field('Reserve per cylinder', 'marker', null, '');
  const unit = field(
    'Reserve units',
    'units',
    [
      ['psi', 'psi'],
      ['bar', 'bar'],
    ],
    si() ? 'bar' : 'psi',
  );
  el(
    'p',
    'Clear the reserve to change its units. The delay applies to everyone. Sharing takes one cylinder out of service. The donor supplies both divers at their individual rates for the rest of this swim.',
    panel,
    'fine',
  );
  const answer = el('div', '', panel, 'trial-result');
  answer.setAttribute('role', 'status');
  const legs = el('details', '', panel);
  el('summary', 'Use by stage', legs);
  const table = el('div', '', legs);
  let swim, stages;
  let stageKey;
  function draw() {
    unit.disabled = !!marker.value.trim();
    answer.replaceChildren();
    table.replaceChildren();
    legs.hidden = true;
    for (const opt of donor.options) opt.disabled = opt.value === person.value;
    const numeric = (input) => (/^(?:\d+\.?\d*|\.\d+)$/.test(input.value.trim()) ? Number(input.value) : NaN);
    if (!marker.value.trim()) return void el('p', 'Add a reserve to compare the cylinders.', answer);
    const when = stages[+start.value].min;
    const lag = numeric(delay),
      mark = numeric(marker) * (unit.value === 'psi' ? DiveProfile.psiBar : 1);
    if (donor.value === person.value)
      return void el('p', 'Choose another diver’s cylinder or switch back to own cylinder.', answer);
    let result;
    try {
      result = GasBudget.review(
        swim,
        members.map((m) => m.diver),
        {
          markerBar: mark,
          when,
          delay: lag,
          person: +person.value,
          donor: donor.value === 'own' ? null : +donor.value,
          factor: numeric(rate),
        },
      );
    } catch {
      el(
        'p',
        'Use a multiplier from 1 to 5, a delay of 0–30 minutes and a reserve from 0 to 420 bar or its equivalent.',
        answer,
      );
      return;
    }
    const format = (n) =>
      n > 0 && n < (si() ? 0.5 : DiveProfile.cubicFoot * 0.05) ? (si() ? '< 1 L' : '< 0.1 ft³') : volume(n);
    el('strong', 'Surface · ' + time(result.end), answer);
    const first = result.first;
    const who = members.filter(
      (m, i) =>
        first !== null &&
        result.rows[i].crossing !== null &&
        Math.abs(result.rows[i].crossing - first) < 1e-6,
    );
    el(
      'p',
      who.length
        ? who.map((m) => m.title).join(' & ') +
            (first === 0 ? ' starts at or below reserve · ' : ' · First at reserve · ') +
            time(Math.round(first * 60) / 60)
        : 'No supply reaches the marker.',
      answer,
      who.length ? 'trial-alert' : '',
    );
    result.rows.forEach((r, i) => {
      const row = el('div', '', answer, 'trial-row');
      el('strong', members[i].title, row);
      el(
        'div',
        r.stranded
          ? 'Cylinder offline from ' + time(when)
          : psi(r.remainingBar) +
              ' · ' +
              (r.shortfallL
                ? 'reserve shortfall includes unmet demand · ' + format(-r.marginL)
                : r.marginL === 0
                  ? 'at reserve'
                  : format(Math.abs(r.marginL)) + (r.marginL < 0 ? ' below reserve' : ' above reserve')),
        row,
      );
      if (r.crossing !== null)
        el('small', 'At or below marker from ' + time(Math.round(r.crossing * 60) / 60), row);
      if (r.shortfallL) el('p', format(r.shortfallL) + ' unmet demand', row, 'trial-alert');
    });
    legs.hidden = false;
    let prior = result.at(0);
    let previous = 0;
    for (const [j, s] of stages.slice(1).entries()) {
      const t = s.min + (s.min > when ? lag : 0);
      const frame = result.at(t);
      const card = el('div', '', table, 'trial-row');
      el(
        'strong',
        time(previous) +
          '–' +
          time(t) +
          ' · ' +
          stages[j].name +
          (stages[j].min === when && lag ? ' incl. ' + lag + ' min delay' : ''),
        card,
      );
      frame.forEach((r, i) =>
        el(
          'p',
          members[i].title +
            ' · ' +
            format(r.usedL - prior[i].usedL) +
            ' cylinder demand · ' +
            (r.stranded ? 'offline' : psi(r.remainingBar)),
          card,
        ),
      );
      previous = t;
      prior = frame;
    }
  }
  grid.oninput = draw;
  return (profile, points) => {
    const key = JSON.stringify(points);
    if (key !== stageKey) {
      const event = stages?.[start.selectedIndex]?.name;
      stageKey = key;
      start.replaceChildren();
      points.slice(0, -1).forEach((s, i) => start.add(new Option(time(s.min) + ' · ' + s.name, i)));
      const index = points.slice(0, -1).findIndex((p) => p.name === event);
      start.value =
        index >= 0
          ? String(index)
          : String(
              Math.max(
                0,
                points.findIndex((p) => p.name === 'Turn for home'),
              ),
            );
    }
    swim = profile;
    stages = points;
    draw();
  };
}
