// JB-068, JB-069. The dialog owns its controls and never reads a proposal.
function showGasExamples(host, el, initialUnits) {
  'use strict';
  const box = el('div', '', host, 'gas-example');
  el('p', 'Same dive, two cylinders. Which gauge drops faster?', box, 'gas-question');
  el('p', 'Fixed examples only. Your plan and your gear stay separate.', box, 'fine');
  const controls = el('div', '', box, 'gas-controls');
  function choose(id, label, choices) {
    const field = el('label', label, controls);
    const select = el('select', '', field);
    select.id = 'example-' + id;
    for (const [value, title] of choices) select.add(new Option(title, value));
    select.onchange = draw;
    return select;
  }
  const units = choose('units', 'Units', [
    ['US', 'ft / psi'],
    ['SI', 'm / bar'],
  ]);
  units.value = initialUnits;
  const depth = choose('depth', 'Depth', [
    [45, '45 ft'],
    [60, '60 ft'],
  ]);
  const surface = choose('surface', 'Air pressure', [
    [0.85, 'Altitude'],
    [1.01325, 'Sea level'],
  ]);
  const mix = choose('mix', 'Breathing gas', [
    [21, 'Air'],
    [32, 'EAN32'],
  ]);
  const result = el('div', '', box, 'gas-results');
  result.setAttribute('aria-live', 'polite');
  result.setAttribute('aria-atomic', 'true');
  const details = el('details', '', box);
  el('summary', 'Where the gas goes', details);
  const breakdown = el('div', '', details);
  const notes = el('details', '', box);
  el('summary', 'How the examples work', notes);
  const basis = el('div', '', notes, 'fine');
  function draw() {
    const si = units.value === 'SI';
    const length = (m) => (si ? Number(m.toFixed(3)) + ' m' : Math.round(m / 0.3048) + ' ft');
    const volume = (l) => (si ? l.toFixed(1) + ' L' : (l / 28.316846592).toFixed(2) + ' ft³');
    const gauge = (bar, digits = 0) =>
      si ? bar.toFixed(digits || 1) + ' bar' : (bar / 0.06894757293168).toFixed(digits) + ' psi';
    for (const option of depth.options) option.textContent = length(+option.value * 0.3048);
    const stationBar = +surface.value;
    const data = GasExample.example({ feet: +depth.value, stationBar, oxygen: +mix.value });
    const { bottom, phases, usedL, minutes, start, marker, stop, ventilation } = data;
    result.replaceChildren();
    const intro = el('p', '20 min at depth · ' + minutes.toFixed(2) + ' min total', result);
    el('strong', volume(usedL) + ' used per diver', intro);
    el('p', 'Remaining at the surface', result, 'gas-caption');
    const pair = el('div', '', result, 'gas-pair');
    for (const tank of data.cylinders) {
      const cell = el('div', '', pair);
      el('span', tank.waterL + ' L cylinder', cell);
      el('strong', gauge(tank.finish), cell);
      const track = el('div', '', cell, 'gas-track');
      track.setAttribute('aria-hidden', 'true');
      el('div', '', track).style.width = (tank.finish / start) * 100 + '%';
      el('i', '', track).style.left = (marker / start) * 100 + '%';
      el('span', gauge(tank.difference) + ' above line', cell);
    }
    el(
      'p',
      'Both start at ' + gauge(start) + '. The line marks ' + gauge(marker) + ' for comparison only.',
      result,
      'fine',
    );
    el(
      'p',
      'Surface ' + stationBar + ' → depth ' + bottom.ambientBar.toFixed(3) + ' bar absolute',
      result,
      'fine',
    );
    el(
      'strong',
      'PO₂ ' + bottom.oxygenAta.toFixed(3) + ' ATA · ' + bottom.oxygenBar.toFixed(3) + ' bar',
      result,
    );
    breakdown.replaceChildren();
    el(
      'p',
      length(bottom.metres) +
        ' · ' +
        mix.selectedOptions[0].textContent +
        ' · ' +
        stationBar +
        ' bar at the surface',
      breakdown,
      'gas-caption',
    );
    const names = ['Descent', 'At depth', 'Rise to stop', 'Stop at ' + length(stop), 'Final rise'];
    for (const [i, phase] of phases.entries()) {
      const line = el('div', '', breakdown, 'gas-leg');
      el('span', names[i] + ' · ' + Number(phase.minutes.toFixed(2)) + ' min', line);
      el('strong', volume(phase.litres), line);
    }
    el('p', 'Total · ' + volume(usedL) + ' in ' + minutes.toFixed(2) + ' min', breakdown, 'gas-caption');
    el(
      'p',
      'Totals use unrounded values. Each diver breathes ' +
        volume(ventilation) +
        '/min at the surrounding pressure. Deeper down, each breath takes more gas from the cylinder.',
      breakdown,
    );
    el('p', 'Surface pressure drop (SAC) at ' + stationBar + ' bar absolute', breakdown);
    for (const tank of data.cylinders)
      el('div', tank.waterL + ' L cylinder · ' + gauge(tank.sac, 3) + '/min', breakdown);
    basis.replaceChildren();
    for (const text of [
      'Surface air pressure is set to ' +
        stationBar +
        ' bar absolute. Both examples use fresh water. Actual pressure at the lake varies.',
      'Descent at ' +
        (si ? '' : 'about ') +
        length(15) +
        '/min. Ascent at ' +
        (si ? '' : 'about ') +
        length(9) +
        '/min with three minutes at ' +
        length(stop) +
        '.',
      'Cylinder sizes are internal water volumes. The gauges show pressure back at the surface. The line illustrates a reserve. Your team sets its own gas plan.',
      'Gas use is shown at one atmosphere (1.01325 bar). We assume ideal gas at constant temperature and ignore inflation and gas sharing.',
      'Air is 21% oxygen. EAN32 is 32%. The mix changes dry oxygen pressure at depth. The breathing rate stays the same.',
    ])
      el('p', text, basis);
  }
  draw();
  units.focus({ preventScroll: true });
}
