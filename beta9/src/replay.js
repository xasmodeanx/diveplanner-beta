// JB-071–072, JB-075–076. Render fixed profiles into the shared Pro dialog. The returned
// disposer cancels the clock and document listener when its audience changes.
function showDiveReplay(host, el, system, team) {
  'use strict';
  const box = el('section', '', host, 'replay');
  const dialog = host.closest('dialog');
  el(
    'p',
    team
      ? 'Example swim · Each gauge starts at the pressure you entered. No gas sharing or reserve.'
      : 'Example dive · Two divers breathe at the same rate. Watch their pressure at the stop.',
    box,
    'fine',
  );
  const board = el('div', '', box, 'replay-board');
  const top = el('div', '', board, 'replay-line');
  const stage = el('strong', '', top);
  const clock = el('span', '', top);
  const depth = el('div', '', board, 'replay-line');
  const gauge = el('strong', '', depth);
  const temp = el('span', '', depth);
  const countdown = el('div', '', board, 'replay-stop');
  const plot = el('div', '', board, 'replay-plot');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 320 92');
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
  const tanks = el('div', '', board, 'gas-pair');
  const members = team || [12, 10].map((size) => ({ title: size + ' L cylinder', diver: { startBar: 200 } }));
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
  const play = el('button', '', box, 'primary wide');
  play.id = 'replay-play';
  const jumps = el('div', '', box, 'replay-jump');
  const pick = el('label', 'Jump to', jumps);
  const select = el('select', '', pick);
  select.id = 'replay-stage';
  const next = el('button', 'Next stage', jumps, 'outline');
  const summary = el('div', '', box, 'replay-summary');
  summary.setAttribute('role', 'status');
  el('h3', 'Change the example', box);
  const controls = el('div', '', box, 'gas-controls');
  function choose(name, id, items) {
    const field = el('label', name, controls),
      control = el('select', '', field);
    control.id = 'replay-' + id;
    for (const [value, label] of items) control.add(new Option(label, value));
    control.onchange = () => reset(control === route);
    return control;
  }
  const route = choose('Profile', 'route', [
    ['wall', 'Wall'],
    ['45', '45 ft'],
    ['60', '60 ft'],
  ]);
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
  const notes = el('details', '', box);
  el('summary', 'How this dive works', notes);
  const assumptions = el('div', '', notes, 'fine');
  let profile,
    names,
    now = 0,
    frame = null,
    origin,
    offset,
    closed = false;
  const si = () => units.value === 'SI';
  function length(m) {
    return si() ? Number(m.toFixed(2)) + ' m' : Math.round(m / 0.3048) + ' ft';
  }
  const psi = (bar) => (si() ? bar.toFixed(1) + ' bar' : Math.round(bar / DiveProfile.psiBar) + ' psi');
  const volume = (l) => (si() ? Math.round(l) + ' L' : (l / DiveProfile.cubicFoot).toFixed(1) + ' ft³');
  function time(min) {
    const s = Math.floor(min * 60 + 1e-8);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function reset(restart) {
    pause();
    if (restart) now = 0;
    profile = team
      ? DiveProfile.onRoute(
          route.value,
          +mix.value,
          +surface.value,
          team.map((m) => m.diver),
        )
      : DiveProfile.example(route.value, +mix.value, +surface.value);
    if (team)
      team.forEach((m, i) => {
        pair[i].start.textContent = m.tankName + ' · ' + psi(m.diver.startBar) + ' start';
      });
    names =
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
    select.replaceChildren();
    for (const i of profile.points.keys()) select.add(new Option(names[i], i));
    seek.max = profile.end;
    line.setAttribute('d', 'M' + profile.points.map((p) => position(p.min, p.m).join(',')).join(' L'));
    for (const opt of Array.from(route.options).slice(1))
      opt.textContent = length(Number(opt.value) * 0.3048);
    assumptions.replaceChildren();
    const hold = length(15 * 0.3048);
    for (const note of [
      team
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
        ? 'Pressure remaining is relative to the surface. Gas volumes are at one atmosphere. A shortfall shows demand after the cylinder runs out. The example sets no reserve.'
        : 'The numbers show pressure left relative to the surface. Cylinder sizes are internal volumes. Gas used is measured at one atmosphere.',
      'The example assumes fresh water, ideal gas and a steady breathing rate. It leaves out suit and wing inflation and gas sharing.',
      'Temperature follows the seasonal lake illustration. Changing the season leaves gas use alone.',
      'PO₂ is the oxygen partial pressure at your current depth. These examples are separate from your dive plan.',
    ])
      el('p', note, assumptions);
    if (team)
      for (const member of team) {
        el('strong', member.title, assumptions);
        el('p', (member.spec || member.tankName) + ' · ' + member.rateText, assumptions);
      }
    draw(true);
  }
  function position(min, m) {
    return [7 + (306 * min) / profile.end, 8 + (75 * m) / 18.288];
  }
  function draw(announce = false) {
    const data = profile.at(now);
    const index = now === profile.end ? names.length - 1 : data.index;
    stage.textContent = names[index];
    countdown.hidden = names[index] !== 'Safety stop';
    if (!countdown.hidden)
      countdown.textContent =
        time(Math.ceil((profile.points[index + 1].min - now) * 60 - 1e-8) / 60) + ' left at the stop';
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
    seek.setAttribute('aria-valuetext', time(now) + ' elapsed, ' + names[index] + ', ' + gauge.textContent);
    select.selectedIndex = index;
    next.textContent = index === names.length - 1 ? 'Start over' : 'Next stage';
    data.divers.forEach((d, i) => {
      const pct = (d.remainingBar / members[i].diver.startBar) * 100;
      const shortage = d.shortfallL > 0;
      const pressure =
        d.remainingBar > 0 && d.remainingBar < (si() ? 0.05 : DiveProfile.psiBar / 2)
          ? si()
            ? '< 0.1 bar'
            : '< 1 psi'
          : psi(d.remainingBar);
      pair[i].remaining.textContent = team && !d.remainingBar ? 'Empty' : pressure;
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
        names[index],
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
  select.onchange = () => jump(profile.points[select.selectedIndex].min);
  next.onclick = () => jump(profile.points[(select.selectedIndex + 1) % names.length].min);
  function hidden() {
    if (document.hidden && frame !== null) jump(now);
  }
  document.addEventListener('visibilitychange', hidden);
  function dispose() {
    closed = true;
    if (team) box.remove();
    pause();
    document.removeEventListener('visibilitychange', hidden);
  }
  reset(true);
  return dispose;
}
