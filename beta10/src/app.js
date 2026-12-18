// The outing and the worksheet can run before the first graphics request.
(() => {
  'use strict';
  if (
    typeof createOutingSession === 'undefined' ||
    typeof shapes === 'undefined' ||
    typeof Outing === 'undefined' ||
    typeof Juniper === 'undefined' ||
    typeof DiveGuide === 'undefined' ||
    typeof Site === 'undefined'
  )
    return;
  const $ = (id) => document.getElementById(id);
  const pool = $('pool');
  const all = (sel) => Array.from(document.querySelectorAll(sel));
  const click = (id, fn) => $(id).addEventListener('click', fn);
  const show = (id, visible) => ($(id).hidden = !visible);
  function el(tag, text, parent, cls = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  }
  function icon(node, key) {
    // Only statically bundled paths enter the SVG.
    node.innerHTML = '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24">' + shapes[key] + '</svg>';
  }
  all('[data-i]').forEach((n) => icon(n, n.dataset.i));
  click('theme', () => {
    const root = document.documentElement;
    const light = root.dataset.theme === 'night';
    root.dataset.theme = light ? 'day' : 'night';
    const button = $('theme');

    button.title = light ? 'Use dark theme' : 'Use light theme';
    button.setAttribute('aria-label', button.title);
    button.textContent = button.title;
  });
  const settings = $('settings');
  function closeSettings() {
    settings.open = false;
    $('pro').open = false;
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#settings') || e.target.closest('#settings button')) closeSettings();
  });
  settings.ontoggle = () => {
    if (settings.open) pause();
  };
  settings.onkeydown = (e) => {
    if (e.key === 'Escape') {
      closeSettings();
      settings.querySelector('summary').focus();
    }
  };
  function fill(id, options) {
    options.forEach((v) => $(id).add(new Option(v, v)));
  }
  function check(parent, key, label, checked = false) {
    const row = el('label', '', $(parent), 'check');
    const box = el('input', '', row);
    box.type = 'checkbox';
    box.id = key;
    box.checked = checked;
    row.append(label);
    return box;
  }
  function report(text) {
    if (document.body.classList.contains('full')) expand(false);
    $('status').firstElementChild.textContent = text;
    show('status', true);
  }
  $('status').querySelector('button').onclick = () => show('status', false);
  let dirty = false,
    scene = null;
  const session = createOutingSession();
  const standard = Juniper.standard;
  let attached;
  let receivedHash = '';
  let system = standard.system,
    profile = structuredClone(standard.profile),
    selected = -1;
  function changed() {
    dirty = true;
  }
  window.addEventListener('beforeunload', (event) => {
    if (dirty || session.pending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.closest('#plan,#brief,#composer')) changed();
    if (e.target.closest('#plan') && !e.target.closest('.prep-card')) {
      $('include').checked = false;
      if (e.target.id !== 'units') origin('Personal edits');
    }
  });
  function top() {
    document.querySelector('aside').scrollTop = 0;
    document.querySelector('main').scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function mode(tab) {
    if (document.body.classList.contains('full')) expand(false);
    scene?.resetMeasure?.();
    drawer(false);
    options(false);
    document.body.dataset.mode = tab;
    if (tab === 'dossier') guide.display(session.active?.edition, session.active?.source);
    for (const id of ['explore', 'plan', 'brief', 'dossier']) show(id, tab === id);
    all('nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    if (tab === 'plan') measuredLimit();
    if (tab === 'brief') briefing();
    if (tab !== 'explore') show('player', false);
    if (tab !== 'explore') {
      flags.wall = false;
      flags.detail = null;
      $('play').hidden = false;
      pause();
      if (diver) perspective(false);
    }
    updateStoryteller();
    top();
  }
  all('button[data-tab]').forEach((b) => (b.onclick = () => mode(b.dataset.tab)));
  document.querySelector('nav').onkeydown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const buttons = all('nav button');
    const b = buttons[(buttons.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
    b.click();
    b.focus();
  };
  const version = $('edition-label').textContent;
  // JB-119. Each object has the same reading in the keyboard and map views.
  const finds = {
    road: [
      'The last walk in fins',
      'Follow the yellow car around Picnic Road. From the pullout, trace the path to the V. Now imagine walking back up it in your fins. I carry mine. — Bubbles',
    ],
    trees: [
      'A forest in miniature',
      'Those dark green dots on the bluff are junipers. The trees give the cove its scale. Look at the little cars tucked between them.',
    ],
    boats: [
      'Crossing wakes',
      'Watch the boats pass each other. From just below the surface you might hear a motor long before you see the hull.',
    ],
    flag: [
      'A second view of the dive',
      'Find the red flag with the white stripe. Picture the swim from a boat. What could someone at the wheel see of our group?',
    ],
    cliff: [
      'Room at the point',
      'Look for the people above the water. That shelf is easier to spot from the inlet. Cliff jumping is prohibited here.',
    ],
    rocks: [
      'The gaps between rocks',
      'Look under the lip of a rock. A couple of thin feelers can give away a crayfish long before you see its claws.',
    ],
    animals: [
      'A flash of silver',
      'Watch a school turn. For a second all those little fish catch the light at once. Down on the bottom, look for black clam shells.',
    ],
    wreck: [
      'Two sets of wheels',
      'The pickup is upside down. The trailer folded over it. See if you can pick out where one frame ends and the other begins.',
    ],
  };
  for (const [title, text] of Object.values(finds)) {
    const row = el('details', '', $('finds'));
    el('summary', title, row);
    el('p', text, row);
  }
  $('stage').addEventListener('discovery', ({ detail }) => {
    if (!Object.hasOwn(finds, detail)) return;
    const [title, text] = finds[detail];
    el('p', text, modal(title));
  });
  let disposeReplay;
  function stopReplay() {
    disposeReplay?.();
    disposeReplay = null;
  }
  $('modal').addEventListener('close', () => {
    if (!$('modal').open) stopReplay();
  });
  function modal(title) {
    stopReplay();
    pause();
    const box = $('modal');
    $('title').textContent = title;
    $('modal-status').textContent = '';
    $('content').replaceChildren();
    $('qr-preview').replaceChildren();
    $('copyLink').onclick = null;
    $('copy-state').textContent = '';
    show('composer', false);
    show('edition-view', false);
    resetManual();
    if (!box.open) box.showModal();
    box.scrollTop = 0;
    return $('content');
  }
  click('close', () => {
    stopReplay();
    $('modal').close();
  });
  // JB-114/115. No plan or team objects enter this dialog.
  if (
    $('quick-tools') &&
    typeof showCalculators === 'function' &&
    typeof QuickEstimates !== 'undefined' &&
    typeof TeamPrep !== 'undefined' &&
    TeamPrep.ratedTank &&
    typeof DiveProfile !== 'undefined' &&
    typeof GasExample !== 'undefined'
  ) {
    show('quick-tools', true);
    click('quick-tools', () => showCalculators(modal('SAC & weights'), el, system));
    $('modal').addEventListener('close', () => {
      const tools = $('content').querySelector('.quick');
      if ($('modal').open || !tools) return;
      tools.remove();
      if (document.activeElement === document.body) settings.querySelector('summary').focus();
    });
  }
  function help() {
    const dest = modal('Site info · ' + version);
    el('h3', 'At the lake', dest);
    el(
      'p',
      'Juniper Breaks is on Picnic Road in Lake Pueblo State Park. Check the meeting spot, park access, fees, gear and conditions with your guide.',
      dest,
    );
    for (const [text, href] of [
      ['Park access & passes', 'https://cpw.state.co.us/state-parks/lake-pueblo-state-park'],
      ['Colorado water activities & diving rules', 'https://cpw.state.co.us/activities/water-activities'],
      [
        'USGS aerial imagery',
        'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer',
      ],
      ['2023 Pueblo Reservoir survey', 'https://data.usbr.gov/catalog/4596/item/133939'],
      ['USGS reservoir gauge', 'https://waterdata.usgs.gov/monitoring-location/USGS-07099350/'],
      ['Colorado Springs dive center', 'https://www.diventures.com/locations/colorado-springs/'],
      ['DAN emergency resources', 'https://dan.org/health-medicine/medical-services/emergency-assistance/'],
    ]) {
      const a = el('a', text + ' ↗', dest);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    el('h3', 'About the illustration', dest);
    el(
      'p',
      'The lakebed comes from the Bureau of Reclamation’s five-foot grid. The water starts at a past USGS reading. Change Lake elevation to see the inlet move. Each contour marks ten feet of elevation.',
      dest,
    );
    el(
      'p',
      'Drag to turn the view. Pinch or scroll to zoom. The curve under the swim shows relative depth along the sample route. Your plan stays separate.',
      dest,
    );
    el(
      'p',
      'Local divers helped place the pickup. Its position, direction and trailer shape are estimates. Hide it to see the surveyed slope. The road and parking bays follow USGS aerial photos. Only some trails appear. North is true north. We drew the wildlife, light and water clarity for the tour.',
      dest,
    );
    el(
      'p',
      'The compass follows your view. In Explore, the depth follows the buddies. In the water it follows you. The outing month sets the temperature. Without a date, we use this month. Try a different season in View options or the swim map. Summer cools off below the warm layer. In late fall it can feel the same all the way down. We’re still guessing about winter. Visibility varies on every dive. The ruler measures a straight line across the model.',
      dest,
    );
    el('h3', 'Before you leave', dest);
    el('p', 'Open your guide’s latest link while you have service. Keep the tab open at the lake.', dest);
  }
  click('help', help);
  click('resources', help);

  // Plan edits update exactly one source quantity. A unit change redraws only.
  fill('goal', Outing.goals);
  $('goal').value = standard.goal;
  // JB-110. Keep a public route snapshot separate from all private settings.
  const editableSwim =
    typeof Itinerary !== 'undefined' &&
    typeof Itinerary.timeline === 'function' &&
    typeof buildLegs === 'function' &&
    typeof CoveProfile !== 'undefined' &&
    typeof DiveProfile !== 'undefined' &&
    typeof showDiveReplay === 'function' &&
    !!DiveProfile.examplePair &&
    Array.isArray(Site.circuitExtrema) &&
    typeof Outing.timeline === 'function';
  function draftOptions(open = false) {
    if (!editableSwim) return;
    return {
      open,
      swim: attached,
      oxygen: profile.oxygen?.[0],
      apply(swim, oxygen) {
        const { maxM, minutes } = Itinerary.describe(swim);
        attached = Object.freeze([...swim]);
        profile = {
          ...profile,
          depth: [String(maxM), 'm'],
          duration: [String(minutes), 'min'],
          oxygen: [String(oxygen), '%'],
        };
        $('goal').value = 'Truck & trailer';
        $('include').checked = false;
        changed();
        stopReplay();
        $('modal').close();
        mode('plan');
        origin('Timed swim in your draft');
        drawPlan();
        $('build-swim').focus();
      },
    };
  }
  // JB-072. A replay owns only its open dialog and the initial unit preference.
  if (
    typeof GasExample !== 'undefined' &&
    typeof DiveProfile !== 'undefined' &&
    typeof showDiveReplay === 'function' &&
    globalThis.CoveWater
  ) {
    show('dive-replay', true);
    if (editableSwim) {
      show('build-swim', true);
      click('build-swim', () => {
        disposeReplay = showDiveReplay(
          modal('Edit a timed swim'),
          el,
          system,
          null,
          undefined,
          draftOptions(true),
        );
      });
    }
    click('dive-replay', () => {
      closeSettings();
      settings.querySelector('summary').focus();
      disposeReplay = showDiveReplay(modal('Replay a dive'), el, system, null, undefined, draftOptions());
    });
  }
  // JB-061–064. Limits and private equipment are optional enhancements.
  if (typeof GasExample !== 'undefined' && typeof showGasExamples === 'function') {
    show('gas-examples', true);
    click('gas-examples', () => {
      closeSettings();
      settings.querySelector('summary').focus();
      showGasExamples(modal('Compare cylinders'), el, system);
    });
  }
  // JB-076. Only a deliberate action in private prep can supply a team.
  const runTeam =
    !$('dive-replay').hidden && typeof TeamPrep !== 'undefined'
      ? (team) => {
          const duration = profile.duration;
          const minutes = duration && !Outing.issue({ duration }) ? Number(duration[0]) : undefined;
          disposeReplay = showDiveReplay(
            modal('Team replay'),
            el,
            system,
            team,
            minutes,
            draftOptions(!!attached),
          );
        }
      : null;
  const planner = typeof ProPlanner === 'undefined' ? null : ProPlanner.mount($, el, runTeam);
  show('limit-plot', !!planner);
  show('tank-notes', !!planner);
  for (const button of all('#work-jumps button'))
    button.onclick = () => {
      const target = $(button.dataset.part);
      target.tabIndex = -1;
      target.scrollIntoView({ block: 'start' });
      target.focus({ preventScroll: true });
    };
  function origin(label) {
    $('draft-origin').textContent = label;
  }
  origin('Starting with the example dive');
  const inputs = {};
  let sources = {};
  for (const [key, [name]] of Object.entries(Outing.fields)) {
    const parent =
      { altitude: 'site-reference', depth: 'numbers', duration: 'numbers', oxygen: 'mix-row' }[key] ||
      'pressures';
    const label = el('label', '', $(parent));
    const caption = el('span', name, label);
    const input = el('input', '', label);
    input.id = key;
    if (key === 'altitude') input.readOnly = true;
    if (key === 'oxygen') input.setAttribute('aria-describedby', 'percent-help');
    input.inputMode = 'decimal';
    input.placeholder = '—';
    input.autocomplete = 'off';
    input.addEventListener('input', () => {
      if (['duration', 'depth', 'oxygen'].includes(key)) detach();
      const raw = input.value;
      if (raw) profile[key] = Outing.quantity(key, raw, system, sources[key]);
      else delete profile[key];
      validate();
    });
    caption.id = key + '-label';
    input.setAttribute('aria-labelledby', caption.id);
    const error = el('span', '', label, 'field-error');
    error.id = key + '-error';
    error.hidden = true;
    inputs[key] = { caption, input, name, error };
  }
  function compare() {
    const { rows, missing, invalid, unit } = Outing.comparePressures(profile, system);
    const box = $('comparison');
    show('gap-note', rows.length > 0);
    box.replaceChildren();
    if (invalid) {
      el('p', 'Correct the values above to compare pressures.', box);
    } else if (!rows.length) el('p', 'Enter start, turn and reserve to see the two differences.', box);
    for (const { label, gap } of rows) {
      const line = el('div', '', box, 'row spaced');
      el('span', label, line);
      el('strong', gap + ' ' + unit, line);
    }
    if (missing.length) el('p', 'Still blank · ' + missing.join(', '), box, 'fine');
    return missing;
  }
  function compareDraft() {
    const group = session.active?.edition;
    const rows = Outing.proposals(group, $('goal').value, profile, system);
    if (rows.length && (attached || group.swim))
      rows.push([
        'Timed swim',
        group.swim ? Outing.timeline(group.swim, system).join('\n') : 'No times',
        attached ? timedLines().join('\n') : 'No times',
      ]);
    const table = $('proposals');
    const body = table.tBodies[0];
    body.replaceChildren();
    table.caption.textContent = rows.length ? activeHeading(session.active) : '';
    show('side-by-side', !!rows.length);
    const conflict = group && Outing.issue(group.profile);
    show('group-issue', !!conflict);
    $('group-issue').textContent = conflict
      ? 'Group proposal · ' + conflict + ' Ask for a corrected copy.'
      : '';
    show('copyGroup', !!rows.length && !conflict);
    if (!rows.length) $('side-by-side').open = false;
    for (const [name, groupValue, mine] of rows) {
      const row = el('tr', '', body);
      el('th', name, row).scope = 'row';
      el('td', groupValue, row);
      el('td', mine, row);
    }
  }
  const timedLines = () => (attached ? Outing.timeline(attached, system) : []);
  function detach() {
    if (!attached) return;
    attached = undefined;
    $('include').checked = false;
    $('draft-swim').hidden = false;
    $('draft-swim').textContent = 'Timing removed after the edit. The proposed values stay in your draft.';
  }
  function showTiming() {
    const box = $('draft-swim');
    if (!attached) return;
    box.hidden = false;
    box.replaceChildren();
    const lines = el('details', '', box, 'trial');
    el('summary', 'Proposed swim · ' + profile.duration[0] + ' min', lines);
    for (const line of timedLines()) el('p', line, lines);
    const remove = el('button', 'Remove timing', lines, 'text');
    remove.onclick = () => {
      detach();
      changed();
      validate();
      $('build-swim').focus();
    };
  }
  function validate() {
    showTiming();
    planner?.draw(profile, system, attached);
    const message = Outing.issue(profile);
    $('issue').textContent = message;
    // Check each field separately, then each adjacent pair in pressure order.
    // A unit switch must never strand a phone user away from the failing value.
    const pressures = ['start', 'turn', 'reserve'].filter((k) => profile[k]);
    for (const [key, { input, error }] of Object.entries(inputs)) {
      const index = pressures.indexOf(key);
      const prior = pressures[index - 1];
      const invalid = profile[key] && Outing.issue({ [key]: profile[key] });
      const conflict =
        prior &&
        !invalid &&
        !Outing.issue({ [prior]: profile[prior] }) &&
        Outing.issue({ [prior]: profile[prior], [key]: profile[key] });
      error.textContent =
        invalid || (conflict ? 'Must be below ' + Outing.fields[prior][0].toLowerCase() + '.' : '');
      error.hidden = !error.textContent;
      if (error.hidden) input.removeAttribute('aria-invalid');
      else input.setAttribute('aria-invalid', 'true');
      const ids = [key === 'oxygen' ? 'percent-help' : '', error.hidden ? '' : error.id].filter(Boolean);
      if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
      else input.removeAttribute('aria-describedby');
    }
    const blanks = compare();
    const summary = $('draft-values');
    summary.replaceChildren();
    el('strong', 'Personal draft', summary);
    const values = message ? [message] : [...Outing.rows(profile, system), ...timedLines()];
    el('div', [$('goal').value, ...values].join('\n'), summary, 'paper');

    if (blanks.length) el('p', 'Still open · ' + blanks.join(', '), summary, 'fine');
    compareDraft();
    show('issue', !!message);
    return message;
  }
  let paintPlaces;
  function previewPlaces() {
    paintPlaces = null;
    const host = $('plan-places');
    host.replaceChildren();
    if ($('preview-places').open)
      paintPlaces = globalThis.CoveAtlas?.tour(host, $('goal').value, pool.valueAsNumber);
  }
  $('preview-places').ontoggle = previewPlaces;
  show('preview-places', !!globalThis.CoveAtlas);
  function goalLink() {
    previewPlaces();
    show('findGoal', $('goal').selectedIndex > 0);
  }
  $('goal').addEventListener('change', detach);
  $('goal').addEventListener('change', goalLink);
  $('goal').addEventListener('change', validate);
  click('findGoal', () => explore([0, 4, 5, 3, 1][$('goal').selectedIndex]));
  // JB-116/117. Snapshot only. Transfer is a separate, confirmed Pro edit.
  let bedPick = null;
  $('stage').addEventListener('invalidate-pick', () => {
    bedPick = null;
  });
  $('stage').addEventListener('ruler', ({ detail: d }) => {
    const box = modal('Measured legs');
    const notes = el('div', '', box);
    const step = el('label', 'Distance per kick cycle (' + (d.metric ? 'm' : 'ft') + ')', box);
    const length = el('input', '', step);
    const shift = el('label', 'Add to true course (degrees)', box);
    const degrees = el('input', '', shift);
    Object.assign(length, { type: 'number', step: 'any', value: +d.stride.toFixed(5) });
    Object.assign(degrees, { type: 'number', step: 'any', min: -180, max: 180, value: d.offset });
    const apply = el('button', 'Update courses', box, 'outline');
    el(
      'p',
      'Read from the open circle to the solid one. Dashed lines are earlier measurements. Each leg is a separate straight span, including slope. Keep up to 24. New legs replace the oldest. Changing the lake level or wreck clears them. The compass stays on true north.',
      box,
      'fine',
    );
    const refresh = () => {
      notes.replaceChildren();
      if (d.missed) el('p', 'Try closer to the cove.', notes);
      else if (d.p) {
        const feet = pool.valueAsNumber - Site.level.origin - d.p.y;
        el('strong', 'Last point · ' + d.point(d.p), notes);
        el('button', 'Zoom to this point', notes, 'outline wide').onclick = () => {
          $('modal').close();
          d.zoom(d.p);
        };
        // Include boundary triangles touching the replacement patch.
        const rebuilt =
          flags.wreck && Math.hypot(d.p.x - Site.wreck.x, d.p.z - Site.wreck.z) < 21 + 2.5 * Math.SQRT2;
        if (rebuilt)
          el(
            'p',
            'This is the reconstructed slope under the truck. Choose a point outside the wreck to transfer a bed depth.',
            notes,
          );
        if (!rebuilt && feet >= 1) {
          const leg = d.saved.find((item) => item.b === d.p);
          bedPick = {
            feet,
            level: pool.valueAsNumber,
            wreck: flags.wreck,
            source: leg ? 'Leg ' + leg.number + ' end' : 'Map point',
          };
          el('p', 'In Settings → Pro, choose Edit dive plan to use this depth.', notes, 'fine');
        }
      }
      if (!d.saved.length) el('p', 'Tap two points on the map to compare them.', notes);
      for (const item of [...d.saved].reverse()) {
        const card = el('div', '', notes, 'paper');
        el('strong', 'Leg ' + item.number + ' · ' + d.format(item.a.distanceTo(item.b)), card);
        el('p', d.point(item.a) + ' → ' + d.point(item.b), card);
        el('p', d.course(item.a, item.b), card);
        el('button', 'Remove leg ' + item.number, card, 'text').onclick = () => {
          d.remove(item);
          bedPick = null;
          if (d.p === item.b) d.p = null;
          refresh();
          apply.focus();
        };
      }
      if (d.saved.length)
        el('button', 'Clear all legs', notes, 'outline').onclick = () => {
          d.erase();
          bedPick = d.p = null;
          refresh();
          apply.focus();
        };
    };
    apply.onclick = () => {
      const stride = length.valueAsNumber;
      const factor = d.metric ? 0.3048 : 1;
      if (!(stride >= factor * 0.5 && stride <= factor * 20) || !degrees.value || !degrees.validity.valid) {
        $('modal-status').textContent =
          'Use ' +
          (d.metric ? '0.1524–6.096 m' : '0.5–20 ft') +
          ' per cycle and a correction from −180 to +180°.';
        return;
      }
      d.update(degrees.valueAsNumber, +length.defaultValue === stride ? null : stride);
      length.defaultValue = length.value;
      refresh();
      $('modal-status').textContent = 'Courses updated for these legs.';
    };
    length.defaultValue = length.value;
    bedPick = null;
    refresh();
  });
  function measuredLimit() {
    const action = $('bed-limit');
    action.hidden = !bedPick || bedPick.level !== pool.valueAsNumber || bedPick.wreck !== flags.wreck;
    if (action.hidden) return;
    const pick = bedPick;
    const value =
      system === 'SI'
        ? [String(+(pick.feet * 0.3048).toFixed(1)), 'm']
        : [String(+pick.feet.toFixed(1)), 'ft'];
    const label = Outing.display(value, Outing.unit('depth', system)) + (system === 'SI' ? ' m' : ' ft');
    action.textContent = pick.source + ' · Set draft limit to ≈' + label;
    action.onclick = () => {
      if (
        bedPick !== pick ||
        !confirm(
          'Replace your draft depth limit with the estimated bed depth of ' +
            label +
            ' at lake level ' +
            pick.level +
            ' ft?' +
            (attached ? ' This removes the timed swim.' : '') +
            ' Your invitation stays the same.',
        )
      )
        return;
      detach();
      profile.depth = value;
      $('include').checked = false;
      origin('Estimated bed depth · ' + pick.level + ' ft lake level');
      changed();
      drawPlan();
      inputs.depth.input.focus();
    };
  }
  function drawPlan() {
    measuredLimit();
    goalLink();
    $('units').value = system;
    show('restore-height', JSON.stringify(profile.altitude) !== JSON.stringify(standard.profile.altitude));
    const mix = profile.oxygen?.[0];
    $('blend').value = ['21', '32', '36'].includes(mix) ? mix : 'custom';
    show('percent-help', $('blend').value === 'custom');
    inputs.oxygen.input.parentElement.hidden = $('blend').value !== 'custom';
    sources = { ...profile };
    for (const [key, { caption, input, name }] of Object.entries(inputs)) {
      const unit = Outing.unit(key, system);
      caption.textContent =
        (key === 'altitude' ? ($('restore-height').hidden ? 'Site elevation' : 'Copied elevation') : name) +
        ' (' +
        unit +
        ')';
      input.value = Outing.display(profile[key], unit);
    }
    validate();
  }
  click('restore-height', () => {
    origin('Personal edits');
    profile.altitude = [...standard.profile.altitude];
    $('include').checked = false;
    changed();
    drawPlan();
  });
  $('blend').onchange = () => {
    const input = inputs.oxygen.input;
    const custom = $('blend').value === 'custom';
    show('percent-help', custom);
    input.parentElement.hidden = !custom;
    if (custom) input.focus();
    else {
      input.value = $('blend').value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };
  $('units').onchange = () => {
    if (validate()) {
      $('units').value = system;
      const invalid = $('plan').querySelector('input[aria-invalid=true]');
      invalid?.focus();
      invalid?.parentElement.scrollIntoView({ block: 'center' });
      return;
    }
    system = $('units').value;
    drawPlan();
  };
  drawPlan();
  [
    'Confirm meeting details and park access',
    'Review conditions with the guide',
    'Arrange gear, rentals and fills',
    'Discuss dive flag and emergency roles',
    'Check cleaning and travel arrangements',
  ].forEach((s, i) => check('kit', 'kit' + i, s));
  click('reset', () => {
    if (
      !confirm(
        'Clear the objective, limits, cylinder and rate notes, and checklist? Your briefing notes and invitation will stay.',
      )
    )
      return;
    changed();
    planner?.reset();
    attached = undefined;
    show('draft-swim', false);
    origin('Personal draft');
    profile = { altitude: [...standard.profile.altitude] };
    $('include').checked = false;
    $('goal').selectedIndex = 0;
    all('#kit input').forEach((n) => (n.checked = false));
    drawPlan();
  });
  const activeHeading = ({ source, edition }) => source + ' · ' + DiveGuide.when(edition);
  const presenter =
    typeof createPresenter === 'function' ? createPresenter({ $, el, show, pool, site: Juniper }) : null;
  show('script-key', !!presenter);
  function briefing() {
    $('cue-map').replaceChildren();
    $('cards').close();
    const owner = session.active;
    const group = session.personal ? null : owner.edition;
    const { outcome: state, team } = session.briefing;
    const canceled = state === 'Canceled';
    const prep = state === 'Preparing' || state === 'Changed';
    const goal = group ? group.goal : $('goal').value;
    const shore = goal === 'Shore orientation';
    const copy = $('spoken');
    copy.replaceChildren();
    $('brief-source').textContent = group ? 'Group rehearsal' : 'Personal rehearsal';
    $('brief-context').replaceChildren();
    $('brief-intro').textContent = canceled
      ? 'Make sure everyone gets the update.'
      : group
        ? 'You’re rehearsing the group’s copy. Only the map and route appear when you tap Show group.'
        : 'Rehearse your draft. Your notes stay off the cards.';
    $('outcome').parentElement.hidden = group?.status === 'Canceled';
    for (const option of $('outcome').options) {
      option.disabled =
        !!group &&
        ['Canceled', 'Changed', 'Preparing'].includes(option.value) &&
        option.value !== 'Preparing';
    }
    $('outcome').value = state;
    $('sweep').value = team;
    if (owner) {
      el(
        'div',
        group ? activeHeading(owner) : 'Personal draft · Separate from the group',
        $('brief-context'),
        group?.status === 'Canceled' ? 'notice' : 'paper',
      );
      const change = el(
        'button',
        group ? 'Rehearse a separate personal dive' : 'Return to group briefing',
        $('brief-context'),
        'outline wide',
      );
      change.onclick = () => {
        session.switchSource();
        briefing();
        $('brief-context').querySelector('button').focus();
      };
    }
    show('sweep-label', prep);
    // Derive private questions from the active source each time. Never
    // compose guide cards or a group copy from a personal checklist.
    const questions = $('questions');
    questions.replaceChildren();
    $('open-items').open = false;
    show('open-items', prep);
    if (prep) {
      const pairs = group ? group.profile : profile;
      el(
        'strong',
        group ? 'Group · ' + (group.original ? DiveGuide.when(group) : group.date + ' MT') : 'Personal draft',
        questions,
      );
      const items = el('ul', '', questions);
      const ask = (text) => el('li', text, items);
      if (group) ask('Where and when will everyone meet?');
      if (goal === Outing.goals[0]) ask('What would everyone like to see?');
      if (team === 'To discuss') ask('Who will keep track of the back of the group?');
      if (shore) ask('Which path is open, and where can we stop for a head count?');
      else {
        const blanks = Outing.comparePressures(pairs, group ? group.system : system).missing;
        if (Outing.issue(pairs)) ask(Outing.issue(pairs));
        if (blanks.length) ask('Which values do we still need? ' + blanks.join(', ') + '.');
        if (!group) for (const box of all('#kit input')) if (!box.checked) ask(box.parentElement.textContent);
        ask('What might we change once we see the water?');
      }
    }
    const say = el('article', '', copy);
    el('small', 'Opening words', say);
    const intro = canceled
      ? '“Our outing is canceled. Let’s make sure everyone has the update.”'
      : state === 'Returned'
        ? shore
          ? '“Which part of the walk surprised you?”'
          : '“What surprised you? How did the dive compare with our plan?”'
        : state === 'Ended early'
          ? '“We finished early. Let’s talk about what changed and how everyone is doing.”'
          : state === 'Changed'
            ? '“Our plan has changed. Let’s walk through the differences together before we decide what comes next.”'
            : '“Welcome to Juniper Breaks! Let’s find the inlet together and take a look beneath the bluff.”';
    if (!prep || state === 'Changed') el('p', intro, say);
    const cards = [{ title: state, lines: [intro], role: 'say' }];
    if (prep && !shore) {
      const suggestion = [
        'Which part of the site would you most like to see?',
        'If we miss the truck, what else would you love to see?',
        'See the cliff above the V? Where does the wall continue underwater?',
        'Have a look among the rocks. Which animals would you like to spot?',
        'Can you point out the parking area and the V?',
      ][Outing.goals.indexOf(goal)];
      const question = '“' + suggestion + '”';
      if (state === 'Changed') el('p', question, say);
      cards[0].lines.push(question);
      const problem = group ? Outing.issue(group.profile) : validate();
      el('h3', group ? 'Group invitation' : 'Your proposal', copy);
      el(
        'div',
        group
          ? problem
            ? [DiveGuide.when(group), group.host, problem].filter(Boolean).join('\n')
            : Outing.describe(group)
          : problem || ['Objective · ' + goal, ...Outing.rows(profile, system), ...timedLines()].join('\n'),
        copy,
        problem ? 'notice' : 'paper',
      );
    }
    const prompts = (title, lines, visual, role = 'think') => {
      cards.push({ title, lines, visual, role });
      el('h3', title, copy);
      const ul = el('ul', '', copy);
      lines.forEach((t) => el('li', t, ul));
    };
    if (shore && !canceled) {
      if (state === 'Changed')
        prompts('What’s different?', ['Confirm the new walking route and meeting point.']);
      prompts('On shore', ['Check the group count and the route back. Leave time for questions.']);
    } else {
      if (prep) {
        prompts('Before entering', [
          'Introduce everyone. Ask about goals, experience, comfort and gear. Who’s paired up?',
          team === 'No sweep'
            ? 'Who will account for the back of the group without a sweep?'
            : team === 'With a sweep'
              ? 'Who accepts the sweep role and how will you communicate?'
              : 'Decide whether anyone will act as sweep.',
          'Which limits and gas plan has the team agreed on? What still needs a decision?',
        ]);
        if (state === 'Changed') {
          prompts('What’s different?', [
            'Put the two versions side by side. Ask one buddy pair to talk through the changes.',
          ]);
          cards.at(-1).say =
            'Which parts of our old plan can we set aside? Walk me through what we’re doing instead. Who else needs the update?';
          cards.at(-1).think = cards.at(-1).lines[0];
        }
        prompts(
          'At the water',
          [
            'Compare the entry, exit and alternatives with conditions here. Discuss visibility, temperature, boat traffic, lines and other hazards.',
            'Confirm the dive flag arrangement, signals, recalls and lost buddy plan. Include light signals if applicable.',
            'Ask someone to point out the exit and an alternative from here.',
          ],
          'entry',
        );
        prompts('Buddy check', [
          'Ask each pair to show the signals they’ll use. Which ones are hardest to see in this water?',
          'Who will call the group back? How will everyone recognize that signal?',
          'Have each pair talk through their plan if they lose sight of one another.',
        ]);
        prompts(
          'Rehearse the swim',
          [
            'How will you check in on comfort, spacing and gas? What would change or end the plan?',
            team === 'With a sweep'
              ? 'Ask the sweep to talk through a handoff if a buddy pair wants to return early.'
              : 'If one pair wants to return early, who stays with each part of the group?',
            [
              'What would each pair like to look for?',
              'What could we explore together if we never find the wheels?',
              'Where does the wall change shape? Ask a buddy to point it out.',
              'What shapes would give away a fish tucked among the rocks?',
              'Which two features would you use to describe this inlet to a friend?',
            ][Outing.goals.indexOf(goal)],
          ],
          'objective',
        );
      }
      if (prep)
        prompts('While guiding', [
          'At the entry, count pairs and look for a rushed breath or a buddy falling behind. Pause for a real answer.',
          'Keep the people at the back in sight. Check spacing, lights, gas, depth and time at each regroup.',
          'Before pointing out a find, check the group first. Make room for the last pair to see it too.',
          'At the turn, get an answer from every pair. Count everyone again at the surface and on shore.',
        ]);
      if (prep)
        prompts('Emergency roles', [
          'Who will make the call, and where does their phone work?',
          'Who has the oxygen and first aid kit? Who’s trained to use them?',
          'Who can describe our location and meet responders? What’s our backup?',
        ]);
      prompts(
        canceled ? 'Follow up' : 'Back on shore',
        canceled
          ? [
              'Contact each person directly. Check that everyone got the news.',
              'Keep any future outing separate from this cancellation.',
            ]
          : [
              'Account for the group. Invite each diver to describe their own experience.',
              'Compare times, depths and sightings. Review logs, cleanup and travel plans.',
            ],
      );
      const questionsForGroup = (title, lines) => prompts(title, lines, null, 'say');
      if (state === 'Ended early') {
        questionsForGroup('What changed?', [
          'What led us to turn back? What would you want to change before another visit?',
        ]);
      }
      if (state === 'Returned' || state === 'Ended early') {
        prompts('Close the loop', [
          'Count names against your roster. Check how everyone feels. Follow up privately on problems.',
          'Point out the MySSI codes. Check actual times and depths together. Never read them from the preview.',
          'Check for stray gear and line, clean the kit and review the drive home before the group leaves.',
        ]);
        questionsForGroup('Your own dive', [
          'Let’s count everyone back in. Who wants a hand logging the dive? Before we pack up, is anyone heading over a pass?',
          'Thanks for diving with me. Who saw something the rest of us swam right past?',
          'What do you want to remember in your own dive log?',
          'Where did you feel most at ease? Is there a skill you’d like to practice with an instructor?',
        ]);
        questionsForGroup('Compare sightings', [
          'What did each buddy notice? If the wreck stayed out of sight, what stood out instead?',
          'Which detail in the preview would you draw differently now?',
        ]);
      }
    }
    if (!canceled) {
      const questionsForGroup = (title, lines) => prompts(title, lines, null, 'say');
      questionsForGroup('Guide feedback', [
        'What helped you picture the dive? What could I show you another way?',
      ]);
    }
    // Keep the full checklist alongside a single read-aloud sequence.
    let sequence = cards;
    if (prep) {
      sequence = DiveGuide.script(Juniper, group || { goal, profile, swim: attached, system }, team);
      if (state === 'Changed')
        sequence.unshift(
          cards[0],
          cards.find((c) => c.title === 'What’s different?'),
        );
      const script = el('div', '', say, 'written-cues');
      for (const card of sequence) {
        if (!card.say) continue;
        el('h3', card.title, script);
        for (const key of ['think', 'say', 'plan', 'hype']) {
          if (card[key]) el('p', DiveGuide.cueLabel(key) + ' · ' + card[key], script, 'script-' + key);
        }
      }
    }
    const label = group
      ? 'Guide · ' + activeHeading(owner) + (group.host ? ' · ' + group.host : '')
      : 'Personal rehearsal';
    const scenario = 'Your rehearsal · ' + state + (prep && team !== 'To discuss' ? ' · ' + team : '');
    presenter?.prepare({
      owner,
      sequence,
      source: label + '\n' + scenario,
      objective: prep ? goal : null,
      check: () => {
        if (prep && !shore && !group && validate()) {
          report('Check your proposed values before rehearsing.');
          return false;
        }
        return true;
      },
    });
  }
  $('sweep').onchange = $('outcome').onchange = () => {
    session.briefing.team = $('sweep').value;
    session.briefing.outcome = $('outcome').value;
    briefing();
  };
  // JB-063. Open a specific source even when a different rehearsal was last used.
  function rehearse(personal) {
    if (!personal && !session.active) return;
    if (session.personal !== personal) session.switchSource();
    mode('brief');
    $('brief').querySelector('h1').focus();
  }
  click('rehearse-draft', () => rehearse(true));
  click('rehearse-group', () => rehearse(false));
  // JB-064. The opt-in summary uses the same source as the link, never the private notes.
  function proposalText() {
    const shore = $('goal').value === 'Shore orientation';
    $('proposal-label').textContent = shore
      ? 'Include the shore walk'
      : 'Include my objective and proposed values';
    const included = $('include').checked;
    show('include-swim', !!attached);
    show('outgoing-proposal', included);
    $('outgoing-proposal').textContent =
      included && shore
        ? 'Shore orientation · Dive limits stay in your draft.'
        : included
          ? Outing.issue(profile) ||
            [$('goal').value, ...Outing.rows(profile, system), ...timedLines()].join('\n')
          : '';
  }
  $('include').onchange = proposalText;
  // Outgoing and incoming copies never share the draft object.

  function compose() {
    modal('Invite your group');
    show('composer', true);
    proposalText();
    copyNotice();
    show('leader-fields', $('add-leader').checked);
    show('personal', $('personalize').checked);
  }
  // Pro workspace is a launcher, never a new source of outing state.
  click('guide-desk', () => {
    const box = modal('Prepare a group dive');
    const active = session.active;
    if (active) el('div', activeHeading(active), box, 'paper');
    function step(title, hint, open) {
      const row = el('button', '', box, 'guide-step');
      el('strong', title, row);
      el('span', hint, row);
      row.onclick = open;
    }
    if (active?.edition.status !== 'Canceled')
      step('Plan', 'Review your personal draft and gear.', () => {
        $('modal').close();
        mode('plan');
        $('plan').querySelector('h1').focus({ preventScroll: true });
      });
    step('Invite the group', 'Choose what to share, then copy one link.', compose);
    step(
      active ? 'Group briefing' : 'Briefing',
      active?.edition.status === 'Canceled'
        ? 'Rehearse the cancellation.'
        : 'Review open questions and practice with guide cards.',
      () => {
        $('modal').close();
        rehearse(!active);
      },
    );
    if (active?.edition.status !== 'Canceled')
      step(
        'MySSI codes',
        active?.edition.leader
          ? 'Site and buddy · ' + Outing.buddyName(active.edition)
          : active
            ? 'Show the site code.'
            : 'Site and example buddy · Jason Barnett',
        () => $('codes').click(),
      );
  });
  click('share', compose);
  let earlierNotice = '';
  let priorWelcome = '';
  const contextKey = () => JSON.stringify([$('date').value, $('time').value, $('meet').value.trim()]);
  let welcomeContext = contextKey();
  $('message').oninput = () => {
    if ($('message').value.trim() !== priorWelcome) {
      priorWelcome = '';
      welcomeContext = contextKey();
    }
  };
  $('add-leader').checked = false;
  $('add-leader').onchange = () => show('leader-fields', $('add-leader').checked);
  function clearLeader() {
    $('add-leader').checked = false;
    show('leader-fields', false);
    for (const input of all('#leader-fields input')) input.value = '';
  }
  function resetConsent() {
    $('add-leader').checked = false;
    show('leader-fields', false);
    $('personalize').checked = $('include').checked = false;
    proposalText();
    show('personal', false);
  }
  $('time').oninput =
    $('meet').oninput =
    $('date').oninput =
      () => {
        if (welcomeContext !== contextKey() && !priorWelcome) priorWelcome = $('message').value.trim();
        resetConsent();
      };
  $('personalize').onchange = () => show('personal', $('personalize').checked);
  click('clearInvite', () => {
    if (!confirm('Clear the invitation form? Your personal plan will stay.')) return;
    priorWelcome = '';
    for (const k of ['date', 'time', 'host', 'message', 'meet']) $(k).value = '';
    welcomeContext = contextKey();
    clearLeader();
    resetConsent();
    if (session.active?.source === 'Your preview') {
      session.clear();
      activeBanner();
    }
    compose();
  });
  function resetManual() {
    show('manual', false);
    $('url').value = '';
  }
  function copyNotice(message = earlierNotice) {
    const pending = session.pending;
    $('copyLink').disabled = !!pending;
    $('send-view').disabled = !!pending;
    $('send-view').textContent = 'Share a view';
    const visible = pending ? 'Copy in progress. Wait before copying another link.' : message;
    for (const [id, pro] of [
      ['copy-state', !!$('copyLink').onclick],
      ['compose-state', !$('composer').hidden],
    ]) {
      $(id).textContent = pro ? visible : '';
      show(id, pro && !!visible);
    }
  }
  // JB-056. Take a non-queuing lock across same-origin tabs when supported.
  // Only a real clipboard failure in the originating preview may select a URL.
  async function writeLink(link, current) {
    if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
    const write = () => navigator.clipboard.writeText(link);
    if (!navigator.locks) return write();
    return navigator.locks.request('juniper-copy', { ifAvailable: true }, (lock) => {
      if (!lock) return 'busy';
      if (!current()) throw Error('Preview closed');
      return write();
    });
  }
  // Render locally with a four-module quiet zone. Never send QR fields to a service.
  function codeCard(parent, label, value) {
    el('h3', label, parent);
    try {
      const code = qrcode(0, 'M');
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      code.addData(value, 'Byte');
      code.make();
      const size = code.getModuleCount();
      const canvas = el('canvas', '', parent, 'scan');
      canvas.width = canvas.height = (size + 8) * 6;
      canvas.setAttribute('aria-label', label);
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.fillStyle = '#000';
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) if (code.isDark(y, x)) c.fillRect(6 * (x + 4), 6 * (y + 4), 6, 6);
    } catch {
      el('p', 'QR image unavailable. Reopen the guide to try again.', parent);
    }
  }
  function showLeader(dest, e) {
    if (!e?.leader) return;
    const { first, last, email, id } = e.leader;
    const details = el('details', '', dest);
    el('summary', 'MySSI logbook · ' + Outing.buddyName(e) + ' · Show ID, email and QR', details);
    el('p', 'Member ID · ' + id + '\n' + email, details, 'paper');
    codeCard(details, 'Buddy · ' + first + ' ' + last, Outing.buddyPayload(e.leader));
  }
  click('codes', () => {
    const dest = modal('MySSI codes');

    const owner = session.active;
    if (owner) el('div', activeHeading(owner), dest, 'paper');
    if (owner?.edition.status === 'Canceled') {
      el('p', 'This outing was canceled. No codes to show.', dest);
      return;
    }
    const edition = owner?.edition ?? standard;
    if (!owner) el('small', 'Example dive', dest);
    if (edition.leader)
      el(
        'p',
        'The buddy code includes ' + Outing.buddyName(edition) + '’s member ID and email.',
        dest,
        'fine',
      );
    const tabs = el('div', '', dest, 'code-tabs');
    const panel = el('div', '', dest);
    const site = el('button', 'Dive site', tabs);
    const buddy = el('button', 'Dive buddy', tabs);
    buddy.hidden = !edition.leader;
    function select(person) {
      panel.replaceChildren();
      site.setAttribute('aria-pressed', !person);
      buddy.setAttribute('aria-pressed', person);
      if (person) codeCard(panel, Outing.buddyName(edition), Outing.buddyPayload(edition.leader));
      else codeCard(panel, Juniper.name, 'site;' + Juniper.siteCode);
    }
    site.onclick = () => select(false);
    buddy.onclick = () => select(true);
    select(false);
  });
  function viewEdition(pro = false) {
    const owner = session.active;
    const e = owner.edition;
    modal(pro ? 'Preview link' : 'Your dive');
    show('edition-view', true);
    $('edition-text').textContent = Outing.describe(e);
    if (e.leader) {
      if (pro) el('strong', 'The link includes this buddy’s ID and email.', $('qr-preview'));
      showLeader($('qr-preview'), e);
    }
    const online = location.protocol !== 'file:';
    const advice = pro
      ? online
        ? ''
        : 'Open the website to share a link.'
      : e.status === 'Canceled'
        ? ''
        : 'For changes, check your guide’s latest message.';
    $('copyAdvice').textContent = advice;
    show('copyAdvice', !!advice);
    show('editInvite', pro);
    show('copyLink', pro && online);
    copyNotice();
    if (!pro || !online) return;
    const link = location.origin + location.pathname + Outing.encode(e);
    $('copyLink').onclick = async function copyFromPreview() {
      if (session.pending || session.active !== owner) return;
      resetManual();
      $('modal-status').textContent = '';
      earlierNotice = '';
      if ($('status').firstElementChild.textContent.startsWith('Earlier ')) show('status', false);
      const current = () =>
        session.active === owner &&
        $('modal').open &&
        !$('edition-view').hidden &&
        $('copyLink').onclick === copyFromPreview;
      const operation = session.copy(owner, () => writeLink(link, current));
      copyNotice();
      const result = await operation;
      if (result === 'blocked') return;
      // The same outing may now be open in the guest view.
      if (!current()) {
        earlierNotice =
          result === 'copied'
            ? 'Earlier link copied. Check before pasting.'
            : 'Earlier copy failed. Copy the link you want to send.';
        copyNotice();
        // Keep this warning out of guest details and presentation cards.
        if (
          result === 'copied' &&
          session.active === owner &&
          !document.querySelector('#cards[open], #cinema[open]')
        ) {
          if (!$('modal').open) report(earlierNotice);
          else if ($('edition-view').hidden && $('composer').hidden)
            $('modal-status').textContent = earlierNotice;
        }
        return;
      }
      if (result === 'busy') {
        copyNotice('Another tab is copying a link. Try again in a moment.');
        return;
      }
      if (result === 'copied') {
        copyNotice('Link copied. Paste it into your email or message.');
      } else {
        copyNotice('Automatic copy failed. Copy the selected link manually.');
        show('manual', true);
        $('url').value = link;
        $('url').focus();
        $('url').select();
      }
    };
    copyNotice();
  }
  click('editInvite', compose);
  click('preview', () => {
    const opt = $('personalize').checked;
    const include = $('include').checked;
    try {
      if (!$('date').value || !$('date').validity.valid) throw Error('Choose an outing date.');
      const shareLimits = include && $('goal').value !== 'Shore orientation';
      if (shareLimits && validate()) throw Error($('issue').textContent);
      if (
        opt &&
        priorWelcome &&
        $('message').value.trim() === priorWelcome &&
        contextKey() !== welcomeContext
      ) {
        $('message').focus();
        throw Error('The date or meeting point changed. Update or remove the old welcome.');
      }
      const outgoing = Outing.edition({
        date: $('date').value,
        time: $('time').value || undefined,
        leader: $('add-leader').checked
          ? {
              first: $('first-name').value.trim(),
              last: $('last-name').value.trim(),
              id: $('member').value.trim(),
              email: $('mail').value.trim(),
            }
          : undefined,
        host: opt ? $('host').value.trim() : '',
        message: opt ? $('message').value.trim() : '',
        meet: $('meet').value.trim(),
        goal: include ? $('goal').value : Outing.goals[0],
        system: include ? system : 'US',
        profile: shareLimits ? structuredClone(profile) : {},
        swim: shareLimits ? attached : undefined,
      });
      Outing.decode(Outing.encode(outgoing));
      if (outgoing.message) {
        priorWelcome = '';
        welcomeContext = contextKey();
      }
      session.activate(outgoing, 'Your preview');
      activeBanner();
      viewEdition(true);
    } catch (error) {
      $('modal-status').textContent = error.message;
    }
  });
  click('received', () => viewEdition());
  click('readGroup', () => viewEdition());
  click('copyGroup', () => useProposal(session.active?.edition));
  function useProposal(group) {
    if (!group || group.status === 'Canceled' || Outing.issue(group.profile)) return;
    if (
      !confirm(
        'Replace your objective, proposed limits and swim timing? Cylinder notes, checklist and briefing notes will stay.',
      )
    )
      return;
    origin(group === standard ? 'Copied from the example dive' : 'Copied from ' + DiveGuide.when(group));
    system = group.system;
    profile = structuredClone(group.profile);
    attached = group.swim;
    show('draft-swim', false);
    $('include').checked = false;
    $('goal').value = group.goal;
    drawPlan();
    changed();
  }
  // The guest's display choice lasts only for this page. An active
  // cancellation takes precedence without overwriting that choice.
  let storyteller = true;
  function logOpen(open) {
    show('memory', open);
    $('memory').classList.toggle('offer', open);
    if (!open) for (const entry of all('#memory details')) entry.open = false;
    $('dive-log').setAttribute('aria-expanded', open);
  }
  function updateStoryteller() {
    const canceled = session.active?.edition.status === 'Canceled';
    const enabled = storyteller && !canceled;
    if (canceled) {
      show('story', false);
      show('journal', false);
      guidePage();
      document.querySelector('.hero').hidden = false;
      show('places', true);
    }
    document.body.classList.toggle('with-bubbles', enabled);
    for (const node of all('.teller')) node.hidden = !enabled;
    for (const node of all('.plain-guide')) node.hidden = enabled;
    $('tour-label').textContent =
      bookmark && !canceled
        ? 'Resume adventure'
        : finished
          ? 'Replay adventure'
          : enabled
            ? 'Explore with Bubbles'
            : 'Take the guided tour';
    if (!canTour) {
      $('intro').textContent = 'The adventure couldn’t load. You can still explore the map.';
      $('send-view').hidden = true;
    }

    show('walk', canTour && !canceled);
    show('next', canTour && !canceled);
    show('swim', canTour && !!scene?.cinematic && !canceled);
    if (canceled) {
      bookmark = null;
      finished = false;
      $('intro').textContent = greeting;
      adventure.exit();
      pause();
      show('player', false);
    }
    if (!$('story').hidden) paintGuide();
    show('dive-log', enabled);
    flags.characters = enabled && document.body.dataset.mode === 'explore';
    if (!flags.characters && following) {
      pause();
      perspective(false);
    }
    show('solo', !!scene);
    show('crew-view', !!scene?.hasCrew && flags.characters);
    show('follow', !!scene?.hasCrew && flags.characters && !canceled);
    show('dive', !$('swim').hidden);
    show('trip-open', !!journey && !!scene?.hasCrew && flags.characters);
    if (!flags.characters) journey?.exit();
    scene?.layers();
    if (!enabled) logOpen(false);
    for (const button of all('.storyteller-switch')) {
      button.hidden = canceled;
      button.textContent = enabled ? 'Hide Bubbles' : 'Show Bubbles';
    }
  }
  for (const button of all('.storyteller-switch'))
    button.onclick = () => {
      storyteller = !storyteller;
      updateStoryteller();
    };
  click('dive-log', () => {
    logOpen($('memory').hidden);
    if (!$('memory').hidden) $('memory').scrollIntoView({ block: 'start' });
  });
  const memoryDepth = $('memory-depth');
  function rememberedLight() {
    const feet = memoryDepth.valueAsNumber;
    $('memory-feet').textContent = feet + ' ft';
    memoryDepth.setAttribute('aria-valuetext', feet + ' feet');
    $('memory-light').style.filter = 'brightness(' + Site.daylight(feet) + ')';
  }
  memoryDepth.oninput = rememberedLight;
  rememberedLight();
  const portrait = $('buddies');
  function missingPortrait() {
    show('buddies', false);
    portrait.parentElement.append(document.createTextNode(portrait.alt));
  }
  function preparePortrait() {
    if (!portrait.naturalWidth || !globalThis.CoveCels?.ready) return;
    CoveCels.logPair($('log-pair'), $('log-wink'));
  }
  const sheet = $('diver-cels');
  if (!sheet.complete) sheet.addEventListener('load', preparePortrait, { once: true });
  if (portrait.complete) {
    if (portrait.naturalWidth) preparePortrait();
    else missingPortrait();
  } else {
    portrait.onload = preparePortrait;
    portrait.onerror = missingPortrait;
  }
  for (const entry of all('#memory details, #bonus'))
    entry.ontoggle = () => {
      if (!entry.open) return;
      // Returning to the setup should not replay the offer.
      if (entry === $('punchline')) $('memory').classList.remove('offer');
      entry.scrollIntoView({ block: 'nearest' });
    };
  // JB-057. Original public divePlan and buddy code from 9f97cca. No date,
  // current conditions or implied assignment to a visiting guide's group.
  for (const id of ['standard-plan', 'standard-brief']) {
    const box = $(id);
    el('p', Juniper.crew, box, 'paper');
    el('div', Outing.details(standard), box, 'paper');
    const use = el('button', 'Use example in my draft', box, 'text');
    use.onclick = () => {
      useProposal(standard);
      if (id === 'standard-brief') briefing();
    };
  }
  const guide = DiveGuide.mount(Juniper, $, el, () => pool.valueAsNumber);
  click('home', () => {
    if (session.pending) return report('Wait for the link to finish copying before reloading.');
    if (dirty || all('#notes textarea').some((n) => n.value)) {
      return report(
        session.active?.source === 'Received'
          ? 'Reopen the original message link in a new tab to keep your work here.'
          : 'Reloading would clear your work. Open the site in another tab to keep this one.',
      );
    }
    if (session.active?.source === 'Received' && receivedHash) {
      try {
        history.replaceState(null, '', location.pathname + receivedHash);
      } catch {
        return report('Open your original link to reload this outing.');
      }
    }
    location.reload();
  });
  click('adventure-tab', () => startAdventure());
  click('open-world', () => {
    // The workspace tab has already restored Explore. Keep a paused story in place.
    if (!$('journal').hidden) drawer(true);
    else explore(-1);
  });
  click('create-link', compose);
  // Scene-only preview. Rebuild both controls on an outing change so a
  // previous guest's selection cannot override the next outing's month.
  function showWaterLayer() {
    if (!globalThis.CoveWater) return;
    const month = CoveWater.month(true),
      bands = CoveWater.thermoclines(month);
    const metric = $('display-units').value === 'SI';
    const depth = (ft) => Math.round(ft * (metric ? 0.3048 : 1));
    const temp = (ft) => CoveWater.temperature(ft, month, metric) + (metric ? '°C' : '°F');
    const name = CoveWater.sample(0, month).name;
    let line;
    if (bands.length) {
      const label = bands.length === 1 ? 'Estimated thermocline' : 'Estimated thermoclines';
      line = [
        label,
        ...bands.map(
          ({ top, bottom }) =>
            depth(top) +
            '–' +
            depth(bottom) +
            (metric ? ' m' : ' ft') +
            ' · ' +
            temp(top) +
            ' to ' +
            temp(bottom),
        ),
      ].join('\n');
    } else if (name === 'Late fall') {
      line = 'About ' + temp(5) + ' all the way down. No distinct thermocline on those dives.';
    } else if (name === 'Early fall') {
      line = 'About ' + temp(5) + ' in the shallows. We haven’t pinned down a thermocline.';
    } else if (name === 'Spring') {
      line = 'Gradual cooling from ' + temp(5) + ' to ' + temp(55) + '. No clear break.';
    } else line = 'Winter is an estimate. We don’t have a winter thermocline reading yet.';
    for (const id of ['layer-band', 'swim-band']) $(id).textContent = line;
  }
  function seasonOptions() {
    if (!globalThis.CoveWater) return;
    const title = (month) => CoveWater.sample(0, month).name;
    const normal = title(CoveWater.month());
    for (const id of ['season', 'swim-season']) {
      const select = $(id);
      select.replaceChildren(new Option('Auto · ' + normal, ''));
      for (const month of [4, 7, 10, 11, 1]) {
        select.add(new Option(title(month - 1), month));
      }
      select.value = '';
      select.onchange = () => {
        $('season').value = $('swim-season').value = select.value;
        showWaterLayer();
        scene?.layers();
      };
    }
    showWaterLayer();
    scene?.layers();
  }
  function activeBanner() {
    updateStoryteller();
    const owner = session.active;
    guide.display(owner?.edition, owner?.source);
    $('meet-pin').hidden = owner?.edition.status === 'Canceled';
    $('meet-pin').textContent = owner
      ? '📍 Lake parking · Picnic Road ↗'
      : '📍 Meeting point · Picnic Road ↗';
    $('adventure-tab').disabled = !canTour || owner?.edition.status === 'Canceled';
    if (night !== DiveGuide.dark(Juniper, owner?.edition)) $('night').click();
    document.body.dataset.month = owner?.edition.date?.slice(5, 7) || '';
    seasonOptions();
    show('standard-plan', !owner);
    show('standard-brief', !owner);
    show('received', !!owner);
    show('group-tools', !!owner);
    show('to-outing', !!owner);
    $('active-context').textContent =
      owner && owner.edition.status !== 'Canceled'
        ? [owner.edition.meet, owner.edition.goal].filter(Boolean).join(' · ')
        : '';
    $('active-plan').textContent = owner ? activeHeading(owner) : '';
    $('rehearse-group').textContent =
      owner?.edition.status === 'Canceled' ? 'Review cancellation' : 'Rehearse this outing';
    $('received').textContent = '';
    if (owner) {
      const canceled = owner.edition.status === 'Canceled';
      $('received').textContent =
        (canceled ? 'Canceled · ' : owner.source === 'Your preview' ? 'Preview · ' : '') +
        DiveGuide.when(owner.edition);
      $('received').classList.toggle('canceled', canceled);
      // A historical notice can interrupt a story far below the header.
      if (canceled && document.body.dataset.mode === 'explore') top();
    }
    compareDraft();
    if (document.body.dataset.mode === 'brief') briefing();
  }
  function incoming(event) {
    adventure.exit();
    direct = null;
    if (readyToEnter) loaded(100);
    pause();
    journey?.exit();
    journal?.pause();
    const raw = location.hash;
    const legacy = Array.from(new URLSearchParams(location.search).keys()).some((k) =>
      /^(invite|first|last|email|id|sweep|alt|gas|depth|time|start|turn|res|pool|hdg|units|night|pro)$/i.test(
        k,
      ),
    );
    if (!raw && !legacy && !session.active) return;
    show('status', false);
    try {
      history.replaceState(null, '', location.pathname + (legacy ? '' : location.search));
    } catch {}
    const view = !legacy && canTour && CoveLink.parse(raw);
    if (view) {
      // A startup shortcut should never take over a note already being typed.
      if (!event && earlyNote) return;
      if (session.active?.edition.status === 'Canceled' || $('cards').open || $('modal').open) return;
      direct = view;
      show('link-error', false);
      if (readyToEnter) loaded(100);
      if (!welcome.open) openView();
      return;
    }
    if ($('cards').open) return presenter.interrupt(() => reviewLink(raw, legacy));
    reviewLink(raw, legacy);
  }
  function reviewLink(raw, legacy) {
    const panel = $('arrival');
    panel.replaceChildren();
    show('arrival', false);
    show('hello', true);
    show('limits', true);
    show('link-error', false);
    stopReplay();
    if ($('modal').open) $('modal').close();
    resetManual();
    $('copyLink').onclick = null;
    $('qr-preview').replaceChildren();
    $('content').replaceChildren();
    $('edition-text').textContent = '';
    copyNotice();
    let next;
    try {
      if (legacy) throw Error();
      next = raw.startsWith('#first=') ? Outing.original(raw) : Outing.decode(raw);
      // Older guides could attach retained dive numbers to a shore walk.
      if (next.goal === 'Shore orientation') next = { ...next, profile: {} };
    } catch {
      session.clear();
      activeBanner();
      if (!raw && !legacy) return;
      const message = 'This link didn’t open. You’re viewing the example dive.';
      if (welcome.open) {
        $('link-error').textContent = message;
        show('link-error', true);
      } else report(message);
      if (readyToEnter) loaded(100);
      return;
    }
    if (document.body.classList.contains('full')) expand(false);
    if (next.original && welcome.open) $('display-units').value = next.system;
    receivedHash = raw;
    session.activate(next, 'Received');
    activeBanner();
    if (!welcome.open) return viewEdition();
    const canceled = next.status === 'Canceled';
    el('small', DiveGuide.when(next), panel);
    if (next.host) el('div', 'From ' + next.host, panel);
    if (canceled) el('p', Outing.cancellation, panel);
    else {
      if (next.message) el('p', next.message, panel);
      if (!next.original) el('div', next.meet || 'Meeting details to come', panel);
      if (next.leader) el('div', 'MySSI buddy · ' + Outing.buddyName(next), panel);
      if (next.goal !== Outing.goals[0])
        el(
          'div',
          next.goal === 'Shore orientation'
            ? next.goal
            : next.goal === 'Truck & trailer'
              ? 'Dive goal · Explore the wreck'
              : 'Dive goal · ' + next.goal,
          panel,
        );
      if (Outing.issue(next.profile)) el('p', 'Ask for a corrected proposal.', panel);
      else if (Object.keys(next.profile).length) {
        const more = el('details', '', panel);
        el('summary', 'View proposal', more);
        el('div', Outing.details(next), more, 'fine');
      }
    }
    if (!canceled) el('div', 'For changes, check your guide’s latest message.', panel, 'fine');
    show('limits', !canceled);
    panel.className = canceled ? 'notice' : 'paper';
    show('arrival', true);
    show('hello', false);
    if (readyToEnter) loaded(100);
    welcome.scrollTop = 0;
  }
  // A single rehearsal cursor drives chart, phase label, camera and buddy positions.
  const mobile = matchMedia('(max-width:800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let t = 0,
    playing = false,
    diver = false,
    following = false,
    previousDiver = false,
    night = false,
    clarity = 0,
    frame,
    prior;
  let stopAt,
    holdSeconds = 0;
  const flags = {};
  const pins = [];
  Object.assign(pool, { min: Site.level.min, max: Site.level.max, step: 0.01, value: Site.level.reference });
  function changePool(value) {
    bedPick = null;
    scene?.clearMeasure?.();
    pool.value = value;
    const elevation = pool.valueAsNumber;
    stopAt = Site.stopAt(elevation);
    holdSeconds = 0;
    const label = elevation.toFixed(2) + ' ft';
    $('pool-value').textContent = label;
    pool.setAttribute('aria-valuetext', label + ' NGVD 29');
    $('pool-badge').textContent = 'Preview · ' + label;
    show('pool-badge', elevation !== Site.level.reference);
    // This strip depicts the camera only. It never reads worksheet quantities.
    const trace = Array.from({ length: 201 }, (_, i) => {
      const depth = elevation - Site.level.origin - Site.position(i / 200, elevation)[1];
      return [i * 2.5, 3 + depth * 0.65].join(',');
    }).join(' L');
    $('profile').setAttribute('d', 'M0,0 L' + trace + ' L500,0');
    scene?.level(elevation);
    if (diver) draw();
    previewPlaces();
  }
  // This selection affects the local scene only. No proposal or invitation
  // is edited. The film strip uses the same range and reset as the 3D view.
  click('levels', () => {
    const host = modal('Watch the shoreline move');
    const panel = el('div', '', host, 'atlas');
    const label = el('label', 'Lake elevation', panel);
    label.htmlFor = 'shore-level';
    const value = el('output', '', label);
    const map = el('canvas', '', panel);
    const controls = el('div', '', panel, 'atlas-bar');
    const slider = el('input', '', panel);
    slider.id = 'shore-level';
    Object.assign(slider, {
      type: 'range',
      min: pool.min,
      max: pool.max,
      step: pool.step,
      value: pool.value,
    });
    const caption = el('p', '', panel, 'fine');
    const buddy = el('p', '', panel, 'tideline');
    for (const [text, level] of [
      ['Low', Site.level.min],
      ['Reset', Site.level.reference],
      ['High', Site.level.max],
    ]) {
      const button = el('button', text, controls, 'outline');
      button.onclick = () => {
        slider.value = level;
        slider.oninput();
      };
    }
    function paint() {
      const level = slider.valueAsNumber;
      value.textContent = ' · ' + level.toFixed(2) + ' ft';
      slider.setAttribute('aria-valuetext', level.toFixed(2) + ' feet NGVD 29');
      const diff = level - Site.level.reference;
      caption.textContent = diff
        ? 'Gold marks the original shore. Water is ' +
          Math.abs(diff).toFixed(2) +
          ' ft ' +
          (diff > 0 ? 'higher.' : 'lower.')
        : 'The white edge follows the water. Try High or Low.';
      buddy.textContent =
        storyteller && session.active?.edition.status !== 'Canceled'
          ? diff > 6
            ? 'Wink · The walk back to the car just got shorter.'
            : diff < -6
              ? 'Bubbles · That’s a long walk in fins.'
              : 'Bubbles · I always look for the V first.'
          : '';
      try {
        CoveAtlas.draw(map, level, { compare: true, places: ['inlet', 'bluff', 'rocks', 'wreck'] });
      } catch {
        map.hidden = true;
        caption.textContent = 'The shoreline view is unavailable.';
        buddy.textContent = '';
      }
    }
    slider.oninput = () => {
      changePool(slider.valueAsNumber);
      paint();
    };
    paint();
    el(
      'p',
      'Model elevation in feet NGVD 29. Your selection carries into Explore and the local rehearsal.',
      panel,
      'fine',
    );
  });
  pool.oninput = () => changePool(pool.valueAsNumber);
  click('pool-reset', () => changePool(Site.level.reference));
  changePool(Site.level.reference);
  // JB-118. Follow and its stop share one cursor. Display at whole seconds.
  let instrument, lastSecond, lastLevel;
  function updateWatch() {
    const visible = following && diver && typeof BuddyInstrument !== 'undefined' && BuddyInstrument;
    show('buddy-watch', !!visible);
    if (!visible) return;
    const level = pool.valueAsNumber;
    const metric = $('display-units').value === 'SI';
    const second = [BuddyInstrument.clock(t, stopAt, holdSeconds), t === stopAt, t > stopAt, metric].join(
      '/',
    );
    if (lastLevel === level && lastSecond === second) return;
    try {
      if (lastLevel !== level) instrument = BuddyInstrument.build(level);
      const values = BuddyInstrument.screen(instrument.sample(t, holdSeconds), metric);
      $('buddy-data').textContent = values.slice(0, 3).join(' · ') + '\n' + values.slice(3).join(' · ');
      lastLevel = level;
      lastSecond = second;
    } catch {
      lastLevel = lastSecond = instrument = undefined;
      $('buddy-data').textContent = 'Readings unavailable';
    }
  }
  click('buddy-watch', () => {
    const box = modal('Buddy computer');
    el('strong', $('buddy-data').textContent, box, 'paper');
    el(
      'p',
      'Follow tracks one buddy on this 30:30 example, separate from your plan. The clock starts just below the surface. Travel plays at 30×. Jump past the stop and the clock includes all three minutes.',
      box,
    );
    el(
      'p',
      'Air · AL80 at 3,000 psi · 18 L/min at depth · freshwater · 0.85 bar at the surface. The arrow shows vertical speed.',
      box,
    );
    el(
      'p',
      'NDL estimates additional whole minutes at this depth before a direct ascent at 9 m/min. ZH-L16C, fixed GF 85%, starting in equilibrium at the lake. No earlier dives or personal settings are included.',
      box,
    );
  });
  function draw() {
    updateWatch();
    $('progress').value = Math.round(t * 1000);
    const holding = following && stopAt !== null && t === stopAt && holdSeconds < Site.safety.seconds;
    show('hold-strip', holding);
    show('swim-view', !holding);
    show('chapter', !holding);
    show('seek-stop', following && stopAt !== null);
    if (holding) {
      const left = Math.ceil(Site.safety.seconds - holdSeconds);
      $('hold-time').textContent =
        Math.floor(left / 60) +
        ':' +
        String(left % 60).padStart(2, '0') +
        ' left · ' +
        Site.safety.speed +
        '×';
    }
    const chapter = holding ? 'Safety stop' : Site.chapter(t);
    $('chapter').textContent = flags.detail === 'fish' ? 'Catfish' : chapter;
    $('progress').setAttribute('aria-valuetext', chapter + ' · ' + Math.round(t * 100) + '%');
    $('cursor').setAttribute('x1', 1 + 498 * t);
    $('cursor').setAttribute('x2', 1 + 498 * t);

    scene?.seek(t);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    icon($('play'), 'Play');
    $('play').setAttribute('aria-label', t === 1 ? 'Replay swim' : 'Play swim');
  }
  function tick(now) {
    if (!playing) return;
    const end = 1;
    const step = Site.advanceSwim(t, holdSeconds, Math.max(0, now - prior) / 1000, following ? stopAt : null);
    t = step.t;
    holdSeconds = step.elapsed;
    prior = now;
    draw();
    if (t >= end && following && flags.motion) {
      t = 0;
      holdSeconds = 0;
    }
    if (t >= end) pause();
    else frame = requestAnimationFrame(tick);
  }
  click('play', play);
  function play() {
    if (playing) return pause();
    if (t >= 1) {
      t = 0;
      holdSeconds = 0;
    }
    if (!diver) perspective(true, !!scene.hasCrew && flags.characters);
    playing = true;
    prior = performance.now();
    icon($('play'), 'Pause');
    $('play').setAttribute('aria-label', 'Pause swim');
    frame = requestAnimationFrame(tick);
  }
  function manualSwim(at) {
    pause();
    t = at;
    holdSeconds = 0;
    if (!diver) perspective(true, !!scene.hasCrew && flags.characters);
    draw();
  }
  all('#seekmarks button').forEach(
    (b) =>
      (b.onclick = () => {
        manualSwim(b.id === 'seek-stop' ? stopAt : Number(b.dataset.position) / 1000);
      }),
  );
  $('progress').oninput = () => manualSwim(Number($('progress').value) / 1000);
  function perspective(first, withCrew = false) {
    holdSeconds = 0;
    flags.follow = following = withCrew;
    $('follow').textContent = first ? 'Map' : 'Follow';
    $('swim-view').textContent = withCrew ? 'Buddy swim' : 'Diver’s view';
    if (!first) $('profile-toggle').open = false;
    $('measure').hidden = first;
    if (!first) show('player', false);
    $('layer-buddies').checked = following || flags.buddies;
    $('crew-view').setAttribute('aria-pressed', following);
    if (first) show('player', true);
    diver = first;
    $('perspective').lastElementChild.textContent = first ? 'Map' : 'Diver view';
    icon($('perspective').firstElementChild, first ? 'Map' : 'Eye');
    scene?.perspective(first, withCrew);
    draw();
  }
  click('perspective', () => {
    pause();
    perspective(!diver);
    if (!diver) $('book').focus({ preventScroll: true });
  });
  click('solo', () => {
    drawer(false);
    pause();
    perspective(true);
    top();
    $('play').focus({ preventScroll: true });
  });
  click('crew-view', () => {
    pause();
    if (following) perspective(previousDiver);
    else {
      previousDiver = diver;
      perspective(true, true);
    }
    top();
    $('play').focus({ preventScroll: true });
  });
  let journal, journey;
  let finished = false;
  const greeting = $('intro').textContent;
  let bookmark = null,
    direct = null,
    readyToEnter = false;
  function paintGuide() {
    const face = $('guide-face');
    face.hidden = !scene?.hasCrew;
    if (!face.hidden) scene.portrait(face, $('speaker').textContent === 'Wink');
  }
  function tell(speaker, line) {
    $('speaker').textContent = speaker;
    $('bubble-line').textContent = line;
    paintGuide();
  }
  // JB-059. Keep one branch of the guide open. Back changes the page,
  // Close exposes the map, and Overview alone resets the camera.
  const guideSections = { places: 'Map locations', extras: 'Discover', field: 'Field notes' };
  function guidePage(page = 'home') {
    const root = $('explore');
    root.dataset.page = page;
    for (const key of Object.keys(guideSections)) $(key).open = key === page;
    const heading = $('guide-heading');
    heading.textContent =
      guideSections[page] ||
      (page === 'stop' ? 'Map locations' : page === 'journal' ? 'Discover' : 'Cove guide');
    show('guide-up', page in guideSections);
    show('back', page === 'stop');
    show('shelf', page === 'journal');
    top();
  }
  function guideFocus(node) {
    if (document.body.classList.contains('reading')) node.focus({ preventScroll: true });
  }
  for (const key of Object.keys(guideSections)) {
    $(key)
      .querySelector('summary')
      .addEventListener('click', (event) => {
        if (!scene) return;
        event.preventDefault();
        guidePage(key);
        guideFocus($('guide-heading'));
      });
  }
  click('guide-up', () => {
    const section = $($('explore').dataset.page);
    guidePage();
    section.querySelector('summary').focus();
  });
  function drawer(open) {
    document.body.classList.toggle('reading', open);
    $('book').setAttribute('aria-expanded', open);
    if (!open) return;
    options(false);
    document.querySelector('aside').scrollTop = 0;
  }
  click('book', () => {
    if (document.body.classList.contains('reading')) return $('fold').click();
    scene?.resetMeasure?.();
    pause();
    drawer(true);
    guideFocus($('guide-heading'));
  });
  $('measure').addEventListener('click', () => drawer(false));
  click('fold', () => {
    drawer(false);
    $('book').focus();
  });
  click('follow', () => {
    scene?.resetMeasure?.();
    if (scene && !diver) t = scene.progress();
    drawer(false);
    if (diver) {
      pause();
      perspective(false);
      return;
    }
    previousDiver = false;
    perspective(true, true);
    play();
    $('play').focus({ preventScroll: true });
  });
  click('dive', () => {
    drawer(false);
    scene?.resetMeasure?.();
    startAdventure(true);
  });
  $('display-units').onchange = () => {
    updateWatch();
    showWaterLayer();
    scene?.layers();
  };
  function freeMap() {
    document.body.classList.add('unlocked');
    show('own', false);
    if (!scene) show('swim', false);
  }
  function daylight() {
    if (!scene) return;
    if (night !== DiveGuide.dark(Juniper, session.active?.edition)) $('night').click();
    if (clarity !== 0) {
      clarity = 2;
      $('water').click();
    }
  }
  const canTour = typeof createAdventure === 'function' && typeof CoveLink !== 'undefined';
  const adventure = !canTour
    ? { exit() {}, loss() {} }
    : createAdventure($, reduced, (index, saved, done, shot, free) => {
        bookmark = saved;
        finished = done || (free && finished);
        daylight();
        explore(index);
        if (shot?.eye && !done) scene?.returnHere(shot);
        updateStoryteller();
        if (done) $('intro').textContent = 'See anything you want to take another look at?';
        const button = scene ? (index >= 0 ? $('fold') : $('book')) : $('places').querySelector('summary');
        if (!button.hidden) button.focus({ preventScroll: true });
      });
  function startAdventure(free = false) {
    if (!canTour) return;
    if (session.active?.edition.status === 'Canceled') return;
    pause();
    journey?.exit();
    journal?.pause();
    if (document.body.dataset.mode !== 'explore') mode('explore');
    scene?.resetMeasure?.();
    if (diver) perspective(false);
    if (document.body.classList.contains('full')) expand(false);
    adventure.start(scene, bookmark, free === true, !storyteller, pool.valueAsNumber, selected);
  }
  click('own', () => {
    explore(-1);
    (scene ? $('book') : $('places').querySelector('summary')).focus({ preventScroll: true });
  });
  click('swim', () => startAdventure(true));
  function openView() {
    const view = direct;
    direct = null;
    if (!view || session.active?.edition.status === 'Canceled') return;
    if (view.adventure) return startAdventure();
    explore(view.place ?? -1);
    if (!view.values) return;
    if (!scene) return report('This view needs 3D. Choose a landmark below.');
    const values = view.values;
    daylight();
    changePool(values[6]);
    for (let i = 0; i < values[7]; i++) $('water').click();
    if (night !== !!values[8]) $('night').click();
    scene.restoreView(values);
  }
  click('send-view', () => {
    if (session.pending) return;
    const dest = modal('Share a view');
    el('p', 'Choose a link to copy. Your invitation and notes stay here.', dest);
    const choices = el('select', '', dest);
    choices.setAttribute('aria-label', 'View to share');
    choices.add(new Option('Adventure', '#adventure'));
    if (canTour && scene && !diver && document.body.dataset.mode === 'explore') {
      const view = scene.view();
      if (CoveLink.parse(view)) choices.add(new Option('Current map view', view));
    }
    Site.stops.forEach(([name], i) => choices.add(new Option(name, '#place-' + i)));
    const link = el('input', '', dest);
    link.readOnly = true;
    link.setAttribute('aria-label', 'Public view link');
    const base =
      location.protocol === 'https:'
        ? location.origin + location.pathname.replace(/index\.html$/, '')
        : 'https://xasmodeanx.github.io/diveplanner-beta/beta10/';
    choices.onchange = () => {
      link.value = base + choices.value;
      link.select();
    };
    link.onclick = () => link.select();
    choices.onchange();
  });
  function focusStop(index) {
    scene?.resetMeasure?.();
    flags.wall = false;
    flags.detail = null;
    pause();
    if (diver) perspective(false);
    show('player', false);
    selected = index;
    flags.reading = !$('journal').hidden;
    if (document.body.dataset.mode !== 'explore') mode('explore');
    pins.forEach((p, i) => p.classList.toggle('active', i === index));
    if (index >= 0) scene?.focus(index);
    else scene?.overview();
  }
  const restroom = Site.stops.findIndex((stop) => stop[3] === 'restroom');
  const swimStarts = [null, 0, 0.085, 0.2, 0.535, 0.14];
  click('across-loop', () => {
    explore(selected === 0 ? restroom : 0);
    $('across-loop').focus({ preventScroll: true });
  });
  function explore(index) {
    freeMap();
    $('play').hidden = false;
    show('back', true);
    journal?.pause();
    show('journal', false);
    focusStop(index);
    drawer(index >= 0);
    guidePage(index >= 0 ? 'stop' : 'home');
    show('story', index >= 0);
    show('places', index < 0);
    document.querySelector('.hero').hidden = index >= 0;
    if (index >= 0) {
      const [name, title] = Site.stops[index];
      $('step').textContent = name;
      $('place').hidden = false;
      $('place').textContent = title;

      show('directions', index === 0);
      show('across-loop', index === 0 || index === restroom);
      $('across-loop').textContent = index === 0 ? 'Show restroom' : 'Show parking';
      describeStop();
      show('previous', false);
      show('inspect', false);
      $('next').textContent = bookmark ? 'Resume adventure' : 'Start the adventure';
      show('jump', swimStarts[index] != null && !!scene);
    }
    top();
    if (index >= 0) guideFocus($('guide-heading'));
  }
  // A guest can deliberately hide the object a buddy would point to.
  const subjects = {
    2: ['cliff', 'The point sticks out just east of the V.', 'Show people on the bluff'],
    3: ['animals', 'Turn wildlife on and look between the boulders.', 'Show wildlife'],
    4: ['wreck', 'Here’s the bare slope. Want to see where the pickup sits?', 'Show wreck'],
  };
  function describeStop() {
    const stop = Site.stops[selected];
    const subject = subjects[selected];
    const hidden = !!(scene && subject && !flags[subject[0]]);
    show('reveal-layer', hidden);
    if (hidden) $('reveal-layer').textContent = subject[2];
    $('storytext').textContent = hidden ? subject[1] : stop[2];
    tell(selected === 3 ? 'Wink' : 'Bubbles', hidden ? subject[1] : stop[5]);
  }
  click('reveal-layer', () => {
    $('layer-' + subjects[selected][0]).click();
    guideFocus($('guide-heading'));
  });
  function returnToGuide(section) {
    show('journal', false);
    show('story', false);
    show('places', true);
    document.querySelector('.hero').hidden = false;
    flags.reading = false;
    scene?.layers();
    drawer(true);
    guidePage(section);
  }
  Site.stops.forEach(([name, title, , , symbol], i) => {
    function place(parent) {
      const b = el('button', '', $(parent));
      b.onclick = () => explore(i);
      icon(el('span', '', b, 'medal'), symbol);
      return b;
    }
    const b = place('stops');
    const label = el('div', name, b);
    el('em', title, label);
    icon(el('span', '', b), 'ChevronRight');

    const pin = place('pins');
    pin.firstChild.className = '';
    pin.firstChild.dataset.i = symbol;
    pin.append(name);
    pins.push(pin);
  });
  click('walk', startAdventure);
  click('back', () => {
    returnToGuide('places');
    $('stops').children[selected].focus();
  });
  click('jump', () => {
    const location = selected;
    explore(-1);
    t = swimStarts[location];
    perspective(true);
    $('play').focus({ preventScroll: true });
    top();
  });
  click('next', startAdventure);
  click('overview', () => {
    pause();
    if (document.body.dataset.mode === 'explore') explore(-1);
    else perspective(false);
  });
  click('north', () => {
    pause();
    if (document.body.dataset.mode === 'explore') explore(-1);
    else perspective(false);
    scene.northUp();
  });
  click('night', () => {
    night = !night;
    document.body.classList.toggle('moonlit', night);
    for (const art of all('.panorama, #fallback img')) {
      art.src = art.src.split('#')[0] + (night ? '#moon' : '');
    }
    scene?.lighting(night);
    $('night').setAttribute('aria-pressed', night);
    icon($('night'), night ? 'Sun' : 'Moon');
  });
  click('water', () => {
    clarity = (clarity + 1) % 3;
    $('water').lastElementChild.textContent = ['Clear water', 'Lake water', 'Cutaway'][clarity];
    scene?.water(clarity);
  });
  click('closer', () => scene.zoom(0.8));
  click('farther', () => scene.zoom(1.25));
  function expand(full) {
    document.body.classList.toggle('full', full);
    const btn = $('expand');
    icon(btn, full ? 'Minimize2' : 'Maximize2');
    btn.title = full ? 'Exit expanded view' : 'Expand view';
    btn.setAttribute('aria-label', btn.title);
    top();
  }
  click('expand', () => expand(!document.body.classList.contains('full')));
  // Both controls change the same live scene. Keep the lake visible while editing.
  function viewPage(map) {
    show('map-settings', map);
    show('water-settings', !map);
    $('water-tab').setAttribute('aria-pressed', !map);
    $('map-tab').setAttribute('aria-pressed', map);
    $('options').scrollTop = 0;
    scene?.layers();
  }
  click('water-tab', () => viewPage(false));
  click('map-tab', () => viewPage(true));
  click('close-options', () => {
    options(false);
    $('layers').focus({ preventScroll: true });
  });
  function options(active) {
    if (active) {
      drawer(false);
      viewPage(false);
    }
    show('options', active);
    $('layers').setAttribute('aria-expanded', active);
    scene?.layers();
    if (active) $('water-tab').focus({ preventScroll: true });
  }
  click('layers', () => options($('options').hidden));
  document.addEventListener('click', (e) => {
    if (!$('options').hidden && !e.target.closest('.top-right')) options(false);
  });
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      !e.target.closest('#settings') &&
      !e.defaultPrevented &&
      !document.querySelector('dialog[open]')
    ) {
      if (!$('options').hidden) {
        options(false);
        $('layers').focus({ preventScroll: true });
      } else if (document.body.matches('.ready.reading')) $('fold').click();
      else if ($('measure').getAttribute('aria-pressed') === 'true') $('measure').click();
      else if (document.body.classList.contains('full')) expand(false);
    }
  });
  for (const [k, name] of Object.entries({
    wreck: 'Truck & trailer',
    labels: 'Landmarks',
    route: 'Swim path',
    buddies: 'Divers',
    contours: 'Contours',
    soundings: 'Bed depths',
    trees: 'Trees',
    cliff: 'People on the bluff',
    rocks: 'Boulders',
    flag: 'Dive flag',
    boats: 'Boats',
    animals: 'Wildlife',
    motion: 'Ambient motion',
  })) {
    flags[k] = k !== 'motion' || !reduced.matches;
    const input = check('map-settings', 'layer-' + k, name, flags[k]);
    input.onchange = () => {
      flags[k] = input.checked;
      if (k === 'wreck') {
        bedPick = null;
        scene?.clearMeasure?.();
      }
      if (!$('story').hidden && subjects[selected]?.[0] === k) describeStop();
      if (k === 'buddies' && !flags.buddies && following) {
        pause();
        perspective(previousDiver);
      }
      scene?.layers();
    };
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  mobile.addEventListener('change', () => {
    if (document.body.dataset.mode !== 'explore') pause();
  });
  draw();
  function loaded(percent) {
    if (!$('loading')) return;
    const firstReady = !readyToEnter;
    if (readyToEnter && percent < 100) return;
    readyToEnter = percent === 100;
    $('enter').disabled = !readyToEnter;
    if (
      firstReady &&
      readyToEnter &&
      welcome.open &&
      [welcome, document.body].includes(document.activeElement)
    )
      $('enter').focus({ preventScroll: true });
    $('load-label').textContent = readyToEnter
      ? session.active?.edition.status === 'Canceled'
        ? 'Close notice'
        : direct?.adventure
          ? 'Start adventure →'
          : direct
            ? 'Open view →'
            : scene
              ? 'Explore the site →'
              : 'Open text guide →'
      : percent < 45
        ? 'Loading the lake…'
        : percent < 75
          ? 'Building the shoreline…'
          : 'Bringing the cove to life…';
    $('loading').style.width = percent + '%';
    $('loading').classList.toggle('complete', percent === 100);
  }
  function unavailable() {
    adventure.loss();
    journey?.exit();
    show('trip-open', false);
    pause();
    expand(false);
    document.body.classList.remove('ready');
    scene = null;
    loaded(100);
    show('swim', false);
    following = false;
    show('solo', false);
    show('crew-view', false);
    show('jump', false);
    show('inspect', false);
    show('player', false);
    diver = false;
    $('scene-status').textContent = '3D is unavailable. Explore the stops below or continue with your plan.';
    $('map').replaceChildren();
  }
  function script(path) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = path;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }
  // Do not make the tour, notes or invitation wait for optional reading.
  async function fieldGuide() {
    if (typeof createFieldGuide === 'undefined') await script('src/field.js?v=10.4');
    journal = createFieldGuide(
      $,
      (index) => {
        document.querySelector('.hero').hidden = true;
        show('places', false);
        show('story', false);
        show('journal', true);
        guidePage('journal');
        focusStop(index);
        top();
      },
      () => returnToGuide('extras'),
    );
  }
  // Start the survey independently so the pocket atlas also works when
  // a device cannot start WebGL.
  const terrainNames = ['grid', 'terrain', 'geography'];
  const moduleFile = (name) =>
    location.protocol === 'file:' ? script('src/' + name + '.js') : import('./' + name + '.js?v=10.4');
  const geography = (
    typeof createScene === 'undefined' ? Promise.all(terrainNames.map(moduleFile)) : Promise.resolve()
  ).then(
    () => {
      if (globalThis.CoveAtlas) {
        try {
          CoveAtlas.ready();
          document.dispatchEvent(new Event('cove-relief'));
          guide.refreshMap();
          show('levels', true);
          paintPlaces?.();
        } catch {}
      }
      return true;
    },
    () => false,
  );
  async function start() {
    const timer = setTimeout(() => {
      if (readyToEnter) return;
      loaded(100);
      if (!scene && !session.active) $('load-label').textContent = 'Open guide while 3D loads →';
    }, 6000);
    try {
      loaded(15);
      if (typeof THREE === 'undefined') await script('vendor/three.min.js');
      loaded(45);
      if (!THREE.OrbitControls) await script('vendor/OrbitControls.js');
      // Factories have no evaluation-time dependencies. Local file origins
      // block module imports, so load the same sources as classic scripts.
      const modules = JSON.parse($('scene-modules').textContent);
      if (typeof createScene === 'undefined') {
        await Promise.all(
          modules
            .filter(
              (name) => !terrainNames.includes(name) && !(name === 'conditions' && globalThis.CoveWater),
            )
            .map(async (name) => {
              try {
                await moduleFile(name);
              } catch (error) {
                if (!['crew', 'journey', 'compass', 'lens'].includes(name)) throw error;
                // The original plain swimmers still work without the character art.
              }
            }),
        );
      }
      if (!(await geography)) throw Error('Missing terrain');
      loaded(75);
      scene = createScene($('map'), pins, flags, pause, unavailable, reduced.matches, () => {
        if (scene) updateStoryteller();
      });
      seasonOptions();
      if (typeof createJourney === 'function' && typeof visitShots === 'function')
        journey = createJourney($, scene, pause, reduced);
      if (pool.valueAsNumber !== Site.level.reference) scene.level(pool.valueAsNumber);
      if (night) scene.lighting(true);
      pins.forEach((pin, i) => {
        const path = globalThis.CoveCompass?.symbols?.[Site.stops[i][3]];
        if (path) {
          const svg =
            '<svg class="glyph" viewBox="-11 -11 22 22" aria-hidden="true"><path d="' + path + '"/></svg>';
          pin.firstChild.innerHTML = svg;
          $('stops').children[i].firstChild.innerHTML = svg;
        }
      });
      document.body.classList.add('ready');
      $('map').addEventListener('painted', () => loaded(100), { once: true });
      updateStoryteller();
      {
        if (selected >= 0) scene.focus(selected);
        show('jump', swimStarts[selected] != null);
      }
    } catch (e) {
      unavailable();
      console.warn('Scene unavailable', e);
    } finally {
      if (readyToEnter) clearTimeout(timer);
    }
  }
  // Native notes can already have a selection when the last script arrives.
  const writing = document.querySelector('#notes textarea:focus');
  const earlyNote = writing || all('#notes textarea').find((n) => n.value);
  document.body.classList.add('interactive');
  fieldGuide().catch(() => console.warn('Field guide unavailable'));
  const welcome = $('welcome');
  if (welcome.open) {
    welcome.close();
    welcome.showModal();
    $('welcome-title').focus({ preventScroll: true });
  }
  if (earlyNote && all('#notes textarea').some((n) => n.value)) changed();
  welcome.oncancel = (e) => {
    if (!readyToEnter) e.preventDefault();
  };
  welcome.addEventListener('close', () => {
    if (!welcome.open && direct) openView();
    else if (!welcome.open && !document.querySelector('dialog[open]'))
      document.querySelector('nav button').focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', incoming);
  mode(earlyNote ? 'brief' : 'explore');
  activeBanner();
  incoming();
  if (earlyNote && !document.querySelector('dialog[open]')) earlyNote.focus();
  welcome.scrollTop = 0;
  start();
})();
