// JB-071–072, JB-075–076. Render timed profiles into the shared Pro dialog. The returned
// disposer cancels the clock and document listener when its audience changes.
function showDiveReplay(host, el, system, team, draftMinutes, draft) {
  'use strict';
  const box = el('section', '', host, 'replay');
  const dialog = host.closest('dialog');
  el(
    'p',
    team
      ? 'Your team · Example swim without gas sharing or reserves.'
      : 'Same swim, same breathing rate. Two different tanks.',
    box,
    'fine',
  );
  const selectors = el('div', '', box, 'replay-selectors');
  const timing = el('p', '', box, 'fine replay-timing');
  timing.setAttribute('role', 'status');
  const board = el('div', '', box, 'replay-board');
  const top = el('div', '', board, 'replay-line');
  const stage = el('strong', '', top);
  const clock = el('span', '', top);
  const depth = el('div', '', board, 'replay-line');
  const gauge = el('strong', '', depth);
  const temp = el('span', '', depth);
  const countdown = el('div', '', board, 'replay-stop');
  const map = replayTrack(el, board);
  const refreshMap = () => {
    if (!closed && box.isConnected && dialog.open && profile?.track) map.set(profile.track);
  };
  document.addEventListener('cove-relief', refreshMap);
  const plot = el('div', '', board, 'replay-plot');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 320 92');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  plot.append(svg);
  function shape(name, attrs) {
    const n = document.createElementNS(svg.namespaceURI, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    svg.append(n);
    return n;
  }
  const line = shape('path', {
    fill: 'none',
    stroke: '#76e8e2',
    'stroke-width': 3,
    'stroke-linejoin': 'round',
  });
  const cursor = shape('path', { stroke: '#fff4c7', 'stroke-width': 1.5 });
  const dot = shape('circle', { r: 5, fill: '#ffdb90', stroke: '#10283c', 'stroke-width': 2 });
  const seek = el('input', '', board);
  Object.assign(seek, { id: 'replay-time', type: 'range', min: 0, step: 'any', value: 0 });
  seek.setAttribute('aria-label', 'Elapsed dive time');
  const play = el('button', '', board, 'primary wide');
  play.id = 'replay-play';
  const tanks = el('div', '', board, 'gas-pair');
  // A stale 9.1 dependency can still run its original examples.
  const examples = DiveProfile.examplePair?.();
  const members =
    team ||
    (examples || [12, 10].map((waterL) => ({ tank: { waterL }, startBar: 200 }))).map((diver) => ({
      title: diver.tank.waterL + ' L cylinder',
      diver,
    }));
  if (team) {
    tanks.classList.add('team-tanks');
    if (team.length > 2) {
      tanks.classList.add('team-scroll');
      tanks.tabIndex = 0;
      tanks.setAttribute('role', 'region');
      tanks.setAttribute('aria-label', team.length + ' divers. Scroll for more.');
    }
  }
  const pair = members.map((member) => {
    const slot = el('div', '', tanks);
    el('span', member.title, slot, 'team-title');
    const fill = team ? el('div', '', slot, 'team-fill') : null;
    const remaining = el('strong', '', slot);
    const bar = el('div', '', slot, 'gas-track');
    bar.setAttribute('aria-hidden', 'true');
    return { remaining, start: fill, fill: el('div', '', bar), used: el('span', '', slot) };
  });
  const info = el('div', '', board, 'replay-line');
  const po2 = el('span', '', info),
    water = el('span', '', info);
  const jumps = el('div', '', box, 'replay-jump');
  const pick = el('label', 'Jump to', jumps);
  const select = el('select', '', pick);
  select.id = 'replay-stage';
  const next = el('button', 'Next stage', jumps, 'outline');
  const summary = el('div', '', box, 'replay-summary');
  summary.setAttribute('role', 'status');
  el('h3', 'Change the example', box);
  const controls = el('div', '', box, 'gas-controls');
  function choose(name, id, items, parent = controls) {
    const field = el('label', name, parent),
      control = el('select', '', field);
    control.id = 'replay-' + id;
    for (const [value, label] of items) control.add(new Option(label, value));
    control.onchange = () => reset(control === route || control === runtime);
    return control;
  }
  // JB-080 and JB-110. Fixed swims never write to the draft.
  const hasCove = typeof CoveProfile !== 'undefined' && !!examples && Array.isArray(Site.circuitExtrema);
  const editable = hasCove && typeof Itinerary !== 'undefined' && typeof buildLegs === 'function';
  const fromDraft = team && hasCove && CoveProfile.fits(draftMinutes);
  const route = choose(
    'Profile',
    'route',
    [
      ...(hasCove ? [['cove', 'Cove']] : []),
      ...(editable ? [['custom', 'Edit swim']] : []),
      ['wall', 'Wall'],
      ['45', '45 ft'],
      ['60', '60 ft'],
    ],
    selectors,
  );
  const runtime = choose(
    'Total time',
    'runtime',
    [
      ...(fromDraft ? [['draft', 'Plan · ' + draftMinutes + ' min']] : []),
      ...Array.from({ length: 26 }, (_, i) => [20 + i, 20 + i + ' min']),
    ],
    selectors,
  );
  runtime.value = '30';
  runtime.setAttribute('aria-describedby', 'replay-timing');
  timing.id = 'replay-timing';
  const units = choose('Units', 'units', [
    ['US', 'ft / psi'],
    ['SI', 'm / bar'],
  ]);
  units.value = system;
  const mix = choose('Breathing gas', 'mix', [
    [21, 'Air'],
    [32, 'EAN32'],
  ]);
  const season = choose('Water', 'season', [
    [0, 'Winter'],
    [3, 'Spring'],
    [6, 'Summer'],
    [8, 'Early fall'],
    [10, 'Late fall'],
  ]);
  season.value = '6';
  const surface = choose('Surface pressure · bar absolute', 'station', [
    [0.85, '0.85 · Altitude'],
    [1.01325, '1.01325 · Sea level'],
  ]);
  surface.parentElement.style.gridColumn = '1 / -1';
  const editor = editable ? buildLegs(box, el, () => units.value === 'SI', reset, draft?.swim) : null;
  if (editor) selectors.after(editor.form);
  const notes = el('details', '', box);
  el('summary', 'How this dive works', notes);
  const assumptions = el('div', '', notes, 'fine');
  let profile,
    stages,
    now = 0,
    frame = null,
    origin,
    offset,
    closed = false;
  const si = () => units.value === 'SI';
  function length(m) {
    return si() ? Number(m.toFixed(2)) + ' m' : Math.round(m / 0.3048) + ' ft';
  }
  // JB-107. Keep small positive remainders distinct from zero on every gauge and scenario leg.
  function psi(bar) {
    if (bar > 0 && bar < (si() ? 0.05 : DiveProfile.psiBar / 2)) return si() ? '< 0.1 bar' : '< 1 psi';
    return si() ? bar.toFixed(1) + ' bar' : Math.round(bar / DiveProfile.psiBar) + ' psi';
  }
  const volume = (l) => (si() ? Math.round(l) + ' L' : (l / DiveProfile.cubicFoot).toFixed(1) + ' ft³');
  function time(min) {
    const s = Math.floor(min * 60 + 1e-8);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  const whatIf =
    typeof gasScenario === 'function' && typeof GasBudget !== 'undefined' && DiveProfile.capacity
      ? gasScenario(box, el, members, si, time, psi, volume)
      : null;
  const inspect =
    typeof limitsPanel === 'function' &&
    typeof Nitrogen !== 'undefined' &&
    Nitrogen &&
    typeof Exposure !== 'undefined'
      ? limitsPanel(box, el, si, time, length)
      : null;
  const transfer = editable && draft ? el('section', '', box, 'trial') : null;
  const details = transfer && el('div', '', transfer);
  const use = transfer && el('button', 'Apply to the plan', transfer, 'primary wide');
  if (use) use.id = 'apply-swim';
  function reset(restart) {
    pause();
    if (restart) now = 0;
    const cove = route.value === 'cove';
    const custom = route.value === 'custom';
    inspect?.(null);
    if (transfer) {
      transfer.hidden = true;
      use.onclick = null;
    }
    if (editor) editor.form.hidden = !custom;
    if (custom && editor.incomplete()) units.value = editor.unit();
    units.disabled = custom && editor.incomplete();
    const useDraft = runtime.value === 'draft';
    runtime.parentElement.hidden = !cove;
    timing.hidden = !cove;
    let note = 'Descent to surface · 5 min around the truck and a 3 min stop included.';
    if (team) {
      if (useDraft) note += ' Only time comes from your plan. Depth and mix follow the example.';
      else if (fromDraft) note += ' Choose Plan under Total time for ' + draftMinutes + ' min.';
      else note += ' Plan time needs 20–45 min with no fractions of a second.';
    }
    timing.textContent = cove ? note : '';
    const divers = members.map((m) => m.diver);
    let legs;
    if (custom) {
      try {
        legs = editor.read();
      } catch (e) {
        editor.error(e.message);
        profile = null;
        summary.textContent = '';
        for (const node of [board, jumps, notes, box.querySelector('#gas-scenario')])
          if (node) node.hidden = true;
        return;
      }
    }
    for (const node of [board, jumps, notes, box.querySelector('#gas-scenario')])
      if (node) node.hidden = false;
    profile = custom
      ? Itinerary.compile(legs, +mix.value, +surface.value, divers, Site, DiveProfile)
      : cove
        ? CoveProfile.compile(useDraft ? draftMinutes : +runtime.value, +mix.value, +surface.value, divers)
        : team
          ? DiveProfile.onRoute(route.value, +mix.value, +surface.value, divers)
          : DiveProfile.example(route.value, +mix.value, +surface.value);
    if (transfer && custom) {
      transfer.hidden = false;
      details.replaceChildren();
      el('h3', 'Truck & trailer', details);
      el(
        'p',
        'Use this swim, time, depth limit and mix in your plan. Your pressure entries stay the same.',
        details,
      );
      el(
        'strong',
        profile.end +
          ' min · ' +
          (si() ? profile.maxM + ' m' : Outing.display([String(profile.maxM), 'm'], 'ft') + ' ft') +
          ' · ' +
          mix.selectedOptions[0].textContent,
        details,
      );
      el(
        'p',
        'Check your pressures before sharing. What-if changes stay here. Links you’ve sent won’t change.',
        details,
        'fine',
      );
      const warning = el('p', '', details, 'notice');
      warning.hidden = true;
      warning.setAttribute('role', 'alert');
      use.onclick = () => {
        if (closed || !dialog.open || !box.isConnected) return;
        const issue = draft.apply(legs, +mix.value);
        if (issue) {
          warning.textContent = issue;
          warning.hidden = false;
          warning.scrollIntoView({ block: 'center' });
        }
      };
    }
    map.set(profile.track);
    if (team)
      team.forEach((m, i) => {
        pair[i].start.textContent = m.tankName + ' · ' + psi(m.diver.startBar) + ' start';
      });
    const names =
      route.value === 'wall'
        ? [
            'Descent',
            'Along the wall',
            'Down the slope',
            'At the bottom',
            'Up the slope',
            'Return along wall',
            'Rise to stop',
            'Safety stop',
            'Final ascent',
            'Surface',
          ]
        : ['Descent', 'At the bottom', 'Rise to stop', 'Safety stop', 'Final ascent', 'Surface'];
    stages =
      profile.stages ||
      profile.points.map(({ min }, i) => ({
        min,
        name: names[i],
        kind: i === names.length - 3 ? 'hold' : undefined,
      }));
    whatIf?.(profile, stages);
    if (custom) inspect?.(profile, +surface.value, +mix.value);
    select.replaceChildren();
    stages.forEach((s, i) => select.add(new Option((cove || custom ? time(s.min) + ' · ' : '') + s.name, i)));
    seek.max = profile.end;
    line.setAttribute('d', 'M' + profile.points.map((p) => position(p.min, p.m).join(',')).join(' L'));
    for (const opt of Array.from(route.options).filter((o) => Number(o.value)))
      opt.textContent = length(Number(opt.value) * 0.3048);
    assumptions.replaceChildren();
    const hold = length(custom ? legs[9] / 1e6 : 15 * 0.3048);
    for (const note of [
      custom
        ? 'Your edited swim includes ' +
          legs[5] / 10 +
          ' min at ' +
          hold +
          '. ' +
          (team
            ? 'The gauges use your private cylinders.'
            : 'Both example divers breathe 18 L/min at ambient pressure.')
        : team
          ? 'The example uses your team’s starting pressures and rates. It includes three minutes at ' +
            hold +
            '. The profile and mix here are separate from the proposal.'
          : 'Both divers start at ' +
            psi(200) +
            ' and breathe ' +
            (si() ? '18 L/min' : '18 L/min (about 0.636 ft³/min)') +
            ' at the surrounding pressure. They spend three minutes at ' +
            hold +
            '.',
      team
        ? 'Pressure remaining is relative to the surface. Gas volumes are at one atmosphere. A shortfall shows demand after the cylinder runs out.'
        : 'The numbers show pressure left relative to the surface. Cylinder sizes are internal volumes. Gas used is measured at one atmosphere.',
      'PO₂ is the oxygen partial pressure at your current depth. These examples are separate from your dive plan.',
    ])
      el('p', note, assumptions);
    if (cove)
      el(
        'p',
        'The swim follows the cove at the reference lake level. Five minutes take you around the truck. Changing total time changes the pace along the wall. Entry, the circuit, the stop and final ascent keep their timing.',
        assumptions,
      );
    if (team)
      for (const member of team) {
        el('strong', member.title, assumptions);
        el('p', (member.spec || member.tankName) + ' · ' + member.rateText, assumptions);
      }
    draw(true);
  }
  function position(min, m) {
    return [7 + (306 * min) / profile.end, 8 + (75 * m) / Math.max(18.288, profile.maxM || 0)];
  }
  function draw(announce = false) {
    if (!profile) return;
    const data = profile.at(now);
    const index = stages.findLastIndex((s) => now >= s.min);
    if (profile.track) map.move(data);

    stage.textContent = stages[index].name;
    countdown.hidden = stages[index].kind !== 'hold';
    if (!countdown.hidden)
      countdown.textContent =
        time(Math.ceil((stages[index + 1].min - now) * 60 - 1e-8) / 60) + ' left at the stop';
    clock.textContent = time(now) + ' / ' + time(profile.end);
    gauge.textContent = length(data.metres);
    const feet = data.metres / 0.3048;
    const layer = CoveWater.thermoclines(+season.value).some((b) => feet >= b.top && feet <= b.bottom);
    temp.textContent =
      (layer ? 'Thermocline · ' : '') +
      CoveWater.temperature(feet, +season.value, si()) +
      (si() ? '°C' : '°F');
    const [x, y] = position(now, data.metres);
    cursor.setAttribute('d', 'M' + x + ' 2V90');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    seek.value = now;
    seek.setAttribute(
      'aria-valuetext',
      time(now) + ' elapsed, ' + stages[index].name + ', ' + gauge.textContent,
    );
    select.selectedIndex = index;
    next.textContent = index === stages.length - 1 ? 'Start over' : 'Next stage';
    data.divers.forEach((d, i) => {
      const pct = (d.remainingBar / members[i].diver.startBar) * 100;
      const shortage = d.shortfallL > 0;
      pair[i].remaining.textContent = !d.remainingBar ? 'Empty' : psi(d.remainingBar);
      pair[i].fill.style.width = pct + '%';
      pair[i].used.classList.toggle('shortfall', shortage);
      pair[i].used.textContent = volume(d.usedL - d.shortfallL) + ' used';
      if (shortage)
        pair[i].used.textContent +=
          ' · ' +
          (d.shortfallL < (si() ? 0.5 : DiveProfile.cubicFoot * 0.05)
            ? si()
              ? '< 1 L'
              : '< 0.1 ft³'
            : volume(d.shortfallL)) +
          ' short';
    });
    po2.textContent = 'PO₂ ' + data.oxygenAta.toFixed(3) + ' ATA';
    water.textContent = season.selectedOptions[0].textContent + ' · ' + mix.selectedOptions[0].textContent;
    play.textContent = frame !== null ? 'Pause' : now === profile.end ? 'Play again · 30×' : 'Play · 30×';
    if (announce)
      summary.textContent = [
        stages[index].name,
        time(now) + ' elapsed',
        countdown.hidden ? '' : countdown.textContent,
        gauge.textContent,
        temp.textContent,
        ...pair.map((p, i) => members[i].title + ' ' + p.remaining.textContent + ' ' + p.used.textContent),
        po2.textContent,
      ]
        .filter(Boolean)
        .join(', ');
  }
  // Integrate from the time origin. Frame loss must not change the dive.
  function pause() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }
  function jump(min) {
    pause();
    now = min;
    draw(true);
  }
  function tick(stamp) {
    if (closed || !box.isConnected || !dialog.open) {
      dispose();
      return;
    }
    now = Math.min(profile.end, offset + Math.max(0, stamp - origin) / 2000);
    frame = now === profile.end ? null : requestAnimationFrame(tick);
    draw(frame === null);
  }
  play.onclick = () => {
    if (frame !== null) {
      jump(now);
      return;
    }
    if (now === profile.end) now = 0;
    origin = performance.now();
    offset = now;
    frame = requestAnimationFrame(tick);
    draw();
  };
  seek.oninput = () => jump(seek.valueAsNumber);
  select.onchange = () => jump(stages[select.selectedIndex].min);
  next.onclick = () => jump(stages[(select.selectedIndex + 1) % stages.length].min);
  function hidden() {
    if (document.hidden && frame !== null) jump(now);
  }
  document.addEventListener('visibilitychange', hidden);
  function dispose() {
    closed = true;
    document.removeEventListener('cove-relief', refreshMap);
    if (team) box.remove();
    pause();
    document.removeEventListener('visibilitychange', hidden);
  }
  if (editable && draft?.open) route.value = 'custom';
  if (editable && draft?.swim) mix.value = String(draft.oxygen);
  reset(true);
  return dispose;
}

// JB-079. The route and amber marker share local coordinates with the atlas.
// The backdrop is optional. A missing survey leaves the complete line drawing.
function replayTrack(el, board) {
  const frame = el('div', '', board, 'replay-map');
  frame.setAttribute('aria-hidden', 'true');
  const canvas = el('canvas', '', frame);
  canvas.width = 720;
  canvas.height = 320;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-190 -25 240 106.666667');
  frame.append(svg);
  function shape(tag, attrs, text = '') {
    const node = document.createElementNS(svg.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.textContent = text;
    svg.append(node);
    return node;
  }
  const border = shape('path', { stroke: '#062233', 'stroke-width': 4, fill: 'none' });
  const line = shape('path', {
    stroke: '#caf9ea',
    'stroke-width': 2,
    'stroke-dasharray': '4 2',
    fill: 'none',
  });
  const labels = shape('g', {});
  const marker = shape('circle', {
    id: 'replay-marker',
    r: 5,
    fill: '#ffdb90',
    stroke: '#061d32',
    'stroke-width': 2,
  });
  function set(track) {
    frame.hidden = !track;
    if (!track) return;
    const path = 'M' + track.map((p) => p.x + ',' + p.z).join(' L');
    for (const n of [line, border]) n.setAttribute('d', path);
    if (!labels.childElementCount) {
      for (const [x, y, title] of [
        [-145, -7, 'The V'],
        [-46, 15, 'East wall'],
        [Site.wreck.x, Site.wreck.z + 3, 'Truck'],
      ]) {
        const text = shape(
          'text',
          {
            x,
            y,
            fill: 'white',
            stroke: '#062233',
            'stroke-width': 3,
            'stroke-linejoin': 'round',
            'paint-order': 'stroke',
            'font-size': 9,
            'font-weight': 700,
            'text-anchor': title === 'The V' ? 'start' : 'middle',
          },
          title,
        );
        labels.append(text);
      }
    }
    if (globalThis.JuniperGeography) {
      // Rotate the two layers together around their common centre.
      const north = 'rotate(' + -JuniperGeography.north + 'rad) scale(1.02)';
      canvas.style.transform = svg.style.transform = north;
    }
    if (!canvas.dataset.ready && globalThis.CoveAtlas) {
      try {
        CoveAtlas.replayRelief(canvas);
        canvas.dataset.ready = 'true';
      } catch {
        /* The route also works before terrain arrives. */
      }
    }
  }
  function move({ x, z }) {
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', z);
  }
  return { set, move };
}
