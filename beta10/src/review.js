// JB-109. Local thresholds never travel with the proposal.
function limitsPanel(box, el, si, time, length) {
  const panel = el('details', '', box, 'trial');
  panel.id = 'limits-lab';
  el('summary', 'What limits this swim?', panel);
  el(
    'p',
    'Research only. These estimates can give you more time than your computer. Compare the original swim here, without the gas-sharing changes.',
    panel,
    'fine',
  );
  const grid = el('div', '', panel, 'trial-grid');
  function field(text, id, value, options) {
    const label = el('label', text, grid),
      input = el(options ? 'select' : 'input', '', label);
    input.id = 'study-' + id;
    if (options) options.forEach(([v, t]) => input.add(new Option(t, v)));
    else input.inputMode = 'decimal';
    input.value = value;
    return input;
  }
  const high = field('GF high · %', 'high', '85');
  const prior = field('Previous exposure', 'prior', 'first', [
    ['first', 'Air equilibrium'],
    ['repeat', 'Repeat this swim'],
  ]);
  const gap = field('Air interval · min', 'gap', '60');
  const buffer = field('NDL margin · min', 'buffer', '');
  const limit = field('Depth limit', 'depth', '');
  const measure = field('Depth units', 'measure', si() ? 'm' : 'ft', [
    ['ft', 'ft'],
    ['m', 'm'],
  ]);
  const ata = field('PO₂ limit · ATA', 'ata', '');
  const info = el('p', '', panel, 'fine');
  const summary = el('div', '', panel, 'trial-result');
  summary.setAttribute('role', 'status');
  const rows = el('div', '', panel);
  el(
    'p',
    'ZH-L16C · nitrogen, 4 min first tissue. GF high stays fixed. No GF low or staged decompression. Extra whole minutes at each checkpoint assume a direct ascent at 10 m/min (32.8 ft/min). The route check follows your actual leg times, including arrival at the surface.',
    panel,
    'fine',
  );
  el(
    'p',
    'PO₂ time above your line covers this swim only. It does not estimate oxygen toxicity. A repeat starts with the same profile and an air interval at the same pressure.',
    panel,
    'fine',
  );
  let swim, station, oxygen;
  const value = (input) => (/^\d+(\.\d+)?$/.test(input.value.trim()) ? +input.value : NaN);
  function update() {
    rows.replaceChildren();
    summary.replaceChildren();
    const repeat = prior.value === 'repeat';
    gap.parentElement.hidden = !repeat;
    measure.disabled = !!limit.value;
    info.textContent =
      station + ' bar absolute at the surface · ' + oxygen + '% oxygen · ' + swim.end + ' min';
    let result;
    try {
      result = Exposure.inspect(
        swim.points.map((p) => [p.min, p.m]),
        {
          station,
          oxygen,
          high: value(high),
          gap: repeat ? value(gap) : null,
          buffer: value(buffer),
          depthM: value(limit) * (measure.value === 'ft' ? 0.3048 : 1),
          ata: value(ata),
        },
      );
    } catch {
      summary.textContent =
        'Set your comparison lines. Use whole numbers for GF high (1–100%) and NDL margin (0–99 min), depth from 1–40 m or equivalent, and PO₂ from 0.1–2 ATA.' +
        (repeat ? ' Air interval 1–240 min.' : '');
      return;
    }
    const { current, previous } = result;
    const flags = (s) =>
      [
        s.breach && 'Route exceeds the tissue limit',
        s.outside && 'Direct ascent exceeds the model limit at ' + time(s.firstOutside),
        s.low && !s.outside && 'Below your NDL margin',
        s.overDepth && 'Over your depth limit',
        s.overOxygen && 'Over your PO₂ limit',
      ].filter(Boolean);
    el(
      'p',
      'Direct ascent sampled every 15 seconds within each leg. NDL margins apply at leg ends only. A change between samples can go unseen.',
      summary,
      'fine',
    );
    if (previous) {
      el('strong', 'First swim', summary);
      el(
        'p',
        flags(previous).join(' · ') || 'No exceedance found in these checks.',
        summary,
        flags(previous).length ? 'trial-alert' : '',
      );
    }
    el('strong', previous ? 'Repeat swim' : 'Your swim', summary);
    el(
      'p',
      flags(current).join(' · ') || 'No exceedance found in these checks.',
      summary,
      flags(current).length ? 'trial-alert' : '',
    );
    el(
      'p',
      'Peak ' +
        length(current.maxM) +
        ' · PO₂ ' +
        current.peak.toFixed(3) +
        ' ATA · ' +
        (current.above > 0 && current.above < 1 / 60 ? '< 1 sec' : time(current.above)) +
        ' above your PO₂ line',
      summary,
    );
    el('h3', 'Modeled extra minutes before a direct ascent', rows);
    current.legs.forEach((leg, i) => {
      const row = el('div', '', rows, 'trial-row');
      el('strong', time(leg.min) + ' · ' + swim.stages[i + 1].name, row);
      const label =
        leg.status === 'surface'
          ? 'Surface'
          : leg.status === 'outside'
            ? 'Over limit'
            : leg.status === 'capped'
              ? '≥99 min'
              : leg.minutes + ' min';
      el(
        'p',
        length(leg.m) + ' · ' + label + (leg.insideBuffer ? ' · Below margin' : ''),
        row,
        leg.insideBuffer ? 'trial-alert' : '',
      );
      if (previous && leg.m) {
        const earlier = previous.legs[i];
        el(
          'small',
          'First swim · ' +
            (earlier.status === 'outside'
              ? 'Over limit'
              : earlier.status === 'capped'
                ? '≥99 min'
                : earlier.minutes + ' min'),
          row,
        );
      }
      if (leg.breach) el('p', 'Tissue limit exceeded on the leg into this point.', row, 'trial-alert');
    });
  }
  grid.oninput = update;
  return (profile, bar, percent) => {
    panel.hidden = !profile;
    if (!profile) {
      swim = null;
      rows.replaceChildren();
      summary.replaceChildren();
      return;
    }
    swim = profile;
    station = bar;
    oxygen = percent;
    update();
  };
}
