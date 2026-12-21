// The outing and the worksheet can run before the first graphics request.
(() => {
  'use strict';
  if (
    typeof createOutingSession === 'undefined' ||
    typeof shapes === 'undefined' ||
    typeof Outing === 'undefined' ||
    typeof Juniper === 'undefined' ||
    typeof CoveSettings === 'undefined' ||
    typeof DiveGuide === 'undefined' ||
    typeof Site === 'undefined'
  )
    return;
  const $ = (id) => document.getElementById(id);
  // JB-053, JB-054. Pages can serve an older document alongside a
  // newly fetched controller. Recover before consuming the fragment,
  // opening a session or touching the visitor's settings.
  if (
    !$('photo-level') ||
    !$('near-view') ||
    !$('angle-note') ||
    typeof Outing.pressureLabels !== 'function'
  ) {
    if ($('welcome').open && !location.search && /^https?:$/.test(location.protocol) && navigator.onLine) {
      const next = new URL(location.href);
      next.search = '?v=Shore1';
      location.replace(next.href);
      return;
    }
    // A repeated mismatch, an existing query or an open static guide
    // stays put. Never put the invitation in a request or a saved draft.
    $('edition-label').textContent = 'Update needed';
    const message = 'Some files are out of date. No invitation has opened. When connected, reopen the original link.';
    $('hello').hidden = true;
    $('pending').setAttribute('role', 'status');
    $('pending').textContent = message;
    $('static-guide').querySelector('p').textContent = message;
    $('loading').hidden = true;
    $('load-label').textContent = 'Open the guide';
    $('enter').disabled = false;
    if (location.search === '?v=Shore1') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'outline wide';
      retry.textContent = 'Reload this page';
      retry.onclick = () => location.reload();
      $('pending').append(retry);
    }
    return;
  }
  const pool = $('pool');
  const decemberLevel = 4861.07; // Feet NGVD 29. Provisional comparison in docs/TERRAIN.md.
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
  const settings = $('settings');
  function closeSettings() {
    settings.open = false;
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#settings') || e.target.closest('#pro')) closeSettings();
  });
  settings.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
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
  let editorUnitsChosen = false;
  let receivedHash = '';
  let system = standard.system,
    profile = structuredClone(standard.profile),
    selected = -1;
  // Retain the shared alert even if a diver is removed while it is active.
  const editorError = $('editor-error');
  function clearEditorError() {
    const field = document.querySelector('#divers [aria-describedby="editor-error"]');
    field?.removeAttribute('aria-describedby');
    field?.removeAttribute('aria-invalid');
    editorError.hidden = true;
    if (editorError.parentElement !== $('compose-state').parentElement)
      $('compose-state').after(editorError);
  }
  function changed() {
    dirty = true;
    reviewed = null;
    if (presenter) presenter.reset();
    required();
  }
  window.addEventListener('beforeunload', (event) => {
    if (dirty || session.pending) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  document.addEventListener('input', (e) => {
    if (!e.target.closest('#plan') || e.target.closest('#dossier')) return;
    changed();
    clearEditorError();
    if (e.target.closest('.limits-card,#gas-panel') && e.target.id !== 'units') origin('Edited plan');
    if (step === 2 && e.target.closest('#divers')) gasSummary();
  });
  function top() {
    document.querySelector('aside').scrollTop = 0;
    document.querySelector('main').scrollTop = 0;
    window.scrollTo(0, 0);
  }
  const preferences = CoveSettings.mount($, refreshUnits, (enabled) => {
    show('status', false);
    closeSettings();
    mode(enabled ? 'plan' : 'dossier');
    if (enabled) $('plan').querySelector('h1').focus({ preventScroll: true });
    else document.querySelector('nav [data-tab=dossier]').focus();
  });
  // The header always opens this tab’s Plan. Only the explicit switch enables editing.
  function mode(tab, proof = false) {
    if (!preferences.pro && ['plan','brief','tools'].includes(tab)) tab = 'dossier';
    const briefing = tab === 'brief' && briefingPlan();
    if (tab === 'brief' && !briefing) return;
    buddyScan?.cancel();
    restoreGuest();
    show('proof', proof);
    const editing = ['plan','brief','tools'].includes(tab);
    show('pro-actions', editing || proof);
    show('dive-tools', tab === 'tools');
    for (const button of all('#pro-actions [data-tab]'))
      button.setAttribute('aria-pressed', button.dataset.tab === tab);
    $('share').setAttribute('aria-pressed', proof);
    if (document.body.classList.contains('full')) expand(false);
    scene?.resetMeasure?.();
    drawer(false);
    options(false);
    document.body.dataset.mode = tab;
    if (tab === 'dossier') guide.display(session.active?.edition, proof ? 'Received' : session.active?.source, proof);

    for (const id of ['explore', 'plan', 'brief', 'dossier']) show(id, tab === id);
    all('header nav button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === (editing ? 'dossier' : tab)));
    if (tab === 'plan') {
      measuredLimit();
      renderStep();
    }
    if (briefing) $('brief-source').textContent = briefing === standard ? 'Example dive' :
      DiveGuide.when(briefing) + ' · ' + briefing.goal;
    updateStoryteller();
    top();
  }
  all('button[data-tab]').forEach((b) => (b.onclick = () =>
    mode(b.dataset.tab === 'dossier' && preferences.pro ? 'plan' : b.dataset.tab)));
  document.querySelector('nav').onkeydown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const buttons = all('header nav button').filter((button) => !button.hidden);
    const b = buttons[(buttons.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
    b.click();
    b.focus();
  };
  // JB-119. Each object has the same reading in the keyboard and map views.
  const finds = {
    road: [0, 'Path to the water', 'From the parking bays, the path slopes down to the V. The return walk is uphill.'],
    trees: [0, 'Junipers', 'The junipers grow along the bluff between the road and the shoreline.'],
    fork: [1, 'The forked tree', 'Look above the loose gravel at the head of the V. The tree was bare in December.'],
    boats: [1, 'Boat traffic', 'Boats cross the mouth of the cove. Their wakes can reach the entry.'],
    flag: [1, 'Dive flag', 'Look for the red flag with a white diagonal stripe above the divers.'],
    cliff: [2, 'The point', 'The shelf above the water is visible from the inlet. Cliff jumping is prohibited here.'],
    rocks: [3, 'Crayfish', 'Look for long antennae extending from gaps beneath the rocks.'],
    animals: [3, 'Fish and clams', 'Small fish school above the rocks. Look for dark clam shells on the bottom.'],
    wreck: [4, 'Pickup and trailer', 'The wheels face up. The trailer frame rests across the underside of the pickup.'],
  };
  // JB-119, JB-176. Keep each map observation with its landmark in the guide.
  function observations(index) {
    const host = $('finds');
    host.replaceChildren();
    for (const [stop, title, text] of Object.values(finds)) {
      // The wreck page already describes both vehicles in its main caption.
      if (stop !== index || Site.stops[index][3] === 'wreck') continue;
      el('h3', title, host);
      el('p', text, host);
    }
    // JB-205. Keep the field observation in the text guide. It stays
    // available before entering the view, after orbiting and without 3D.
    if (Site.stops[index][3] === 'wreck') {
      el('h3', 'Looking ashore', host);
      const note = el('p', 'From the surface above the pickup, a diver saw a vertical split in the pale slabs to the north. Its position in the model is approximate. High water can hide it.', host);
      note.id = 'split-note';
      $('near-view').setAttribute('aria-describedby', note.id);
    } else $('near-view').removeAttribute('aria-describedby');
  }
  $('stage').addEventListener('discovery', ({ detail }) => {
    if (!Object.hasOwn(finds, detail)) return;
    const [, title, text] = finds[detail];
    el('p', text, modal(title));
  });
  let disposeReplay;
  function stopReplay() {
    disposeReplay?.();
    disposeReplay = null;
  }
  $('modal').addEventListener('close', () => {
    if (!$('modal').open) {
      stopReplay();
      resetManual();
      $('copy-state').textContent = '';
    }
  });
  function modal(title) {
    stopReplay();
    const box = $('modal');
    $('title').textContent = title;
    $('modal-status').textContent = '';
    $('content').replaceChildren();
    $('qr-preview').replaceChildren();
    $('copyLink').onclick = null;
    $('copy-state').textContent = '';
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
      if (document.activeElement === document.body && !$('dive-tools').hidden) $('quick-tools').focus();
    });
  }
  function help() {
    CoveSettings.about(modal('About Juniper Breaks'), el);
  }
  // JB-161. Native buttons give the same contextual help by touch and keyboard.
  const definitions = {
    altitude: 'The lake sits high above sea level. Air pressure at the surface is lower here than it is at the coast.',
    visibility: 'Suspended silt and plankton can make it hard to see your buddy, even in daylight.',
    freshwater: 'Lake Pueblo is fresh water. With the same gear, you’ll be less buoyant here than in salt water.',
    wreck: 'A wreck dive takes you to a sunken vehicle or vessel. At Juniper Breaks, there’s a pickup and trailer.',
    night: 'After dark, your dive light illuminates a small part of the cove at a time.',
    thermocline: 'A layer of water where the temperature drops quickly as you go deeper.',
    ndl: 'No-decompression limit. Time left at this depth on the dive computer before a direct ascent would require decompression stops.',
    inlet: 'The little V where the lake reaches into the shore.',
    pullout: 'The parking area beside Picnic Road.',
    ledge: 'A shelf in the rock wall.',
  };
  document.addEventListener('click', (event) => {
    const term = event.target.closest('button[data-term]');
    if (!term) return;
    $('term-title').textContent = term.textContent;
    $('meaning').textContent = definitions[term.dataset.term];
    $('definition').showModal();
  });
  function markTerms(node) {
    const parts = node.textContent.split(/\b(inlet|pullout|ledge|thermoclines?)\b/i);
    if (parts.length === 1) return;
    node.replaceChildren();
    parts.forEach((word, i) => {
      if (i % 2) el('button', word, node, 'term').dataset.term = word.toLowerCase().replace(/s$/, '');
      else node.append(word);
    });
  }
  click('help', help);

  // Plan edits update exactly one source quantity. A unit change redraws only.
  fill('goal', Outing.goals.slice(1, 4));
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
        const candidate = {
          ...profile,
          depth: [String(maxM), 'm'],
          duration: [String(minutes), 'min'],
          oxygen: [String(oxygen), '%'],
        };
        const result = limits(candidate, swim);
        if (result.message) return result.message;
        profile = candidate;
        attached = Object.freeze([...swim]);
        $('goal').value = 'Truck & trailer';
        changed();
        stopReplay();
        $('modal').close();
        move(2);
        origin('Timed swim in your plan');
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
      disposeReplay = showDiveReplay(modal('Replay a dive'), el, system, null, undefined);
    });
  }
  // Comparison tools use separate example data.
  if (typeof GasExample !== 'undefined' && typeof showGasExamples === 'function') {
    show('gas-examples', true);
    click('gas-examples', () => {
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
      const pressure = Outing.fields[key][1] === 'pressure';
      const shown = pressure && (Outing.pressureLabels(profile, system)?.[key] ??
        Outing.display(profile[key], Outing.unit(key, system)));
      if (!raw) delete profile[key];
      else if (shown !== raw)
        profile[key] = Outing.quantity(key, raw, system, pressure ? undefined : sources[key]);
      if (pressure) {
        // A new adjacent limit can require more places on a converted peer.
        const labels = Outing.pressureLabels(profile, system);
        for (const peer of ['start', 'turn', 'reserve']) {
          const target = Outing.unit(peer, system);
          if (peer !== key && profile[peer] && profile[peer][1] !== target)
            inputs[peer].input.value = labels?.[peer] ?? Outing.display(profile[peer], target);
        }
      }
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
  const timedLines = () => (attached ? Outing.timeline(attached, system) : []);
  function detach() {
    if (!attached) return;
    attached = undefined;
    $('draft-swim').hidden = false;
    $('draft-swim').textContent = 'Timing removed after the edit. The proposed values stay in your plan.';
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
    compare();
    if (step === 2) gasSummary();
    show('issue', !!message);
    return message;
  }
  function goalLink() {
    $('route-copy').textContent = Juniper.route[$('goal').value];
  }
  $('goal').addEventListener('change', detach);
  $('goal').addEventListener('change', goalLink);
  $('goal').addEventListener('change', validate);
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
            'Choose a point outside the wreck to transfer a bed depth.',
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
          if (preferences.pro) el('p', 'Open Plan to use this depth.', notes, 'fine');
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
    if (!action.hidden && bedPick.feet > 60) action.hidden = true;
    if (action.hidden) return;
    const pick = bedPick;
    const value =
      system === 'SI'
        ? [String(+(pick.feet * 0.3048).toFixed(6)), 'm']
        : [String(+pick.feet.toFixed(1)), 'ft'];
    const label = Outing.display(value, Outing.unit('depth', system)) + (system === 'SI' ? ' m' : ' ft');
    action.textContent = pick.source + ' · Set depth limit to ≈' + label;
    action.onclick = () => {
      if (
        bedPick !== pick ||
        !confirm(
          'Replace your plan depth limit with the estimated bed depth of ' +
            label +
            ' at lake level ' +
            CoveSettings.length(pick.level) +
            '?' +
            (attached ? ' This removes the timed swim.' : '') +
            ' Your invitation stays the same.',
        )
      )
        return;
      detach();
      profile.depth = value;
      origin('Estimated bed depth · ' + CoveSettings.length(pick.level) + ' lake level');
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
    const pressures = Outing.pressureLabels(profile, system);
    for (const [key, { caption, input, name }] of Object.entries(inputs)) {
      const unit = Outing.unit(key, system);
      caption.textContent =
        (key === 'altitude' ? ($('restore-height').hidden ? 'Site elevation' : 'Copied elevation') : name) +
        ' (' +
        unit +
        ')';
      input.value = pressures?.[key] ?? Outing.display(profile[key], unit);
    }
    validate();
  }
  click('restore-height', () => {
    origin('Edited plan');
    profile.altitude = [...standard.profile.altitude];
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
    editorUnitsChosen = true;
    system = $('units').value;
    drawPlan();
  };
  click('reset', () => {
    if (
      !confirm(
        'Clear the proposed limits, cylinders and rates?',
      )
    )
      return;
    clearEditorError();
    changed();
    planner?.reset();
    attached = undefined;
    show('draft-swim', false);
    origin('Current plan');
    profile = { altitude: [...standard.profile.altitude] };
    drawPlan();
    required();
  });
  const activeHeading = ({ source, edition }) => source + ' · ' + DiveGuide.when(edition);
  // JB-196–202. Exactly one editable plan. A section view never owns a link.
  const steps = ['Meet the group', 'Route', 'Proposed dive', 'MySSI QR codes'];
  const parts = [['composer','clearInvite'], ['route-step'],
    ['limits-step','gas-panel','prep-panel'], ['logbook-card']];
  let step = 0, section = null, reviewed = null;
  function required() {
    for (const id of ['host','message']) $(id).required = $('personalize').checked;
    for (const id of ['first-name','last-name','member','mail']) $(id).required = $('add-leader').checked;
    for (const key of ['depth','duration','oxygen','start','turn','reserve']) $(key).required = true;
    for (const field of all('#plan input,#plan select')) {
      const blank = field.required && !field.value.trim();
      field.closest('label')?.classList.toggle('missing', blank);
    }
  }
  function restoreGuest() {
    section = null;
    $('proof').after($('dossier'));
    show('emergency', true);
  }
  function renderStep(preview = null) {
    restoreGuest();
    show('dossier', !!preview);
    show('step-guest', !!preview);
    clearEditorError();
    $('step-title').textContent = steps[step];
    const index = step + 1;
    $('step-count').textContent = 'Step ' + index + ' of 4';
    $('step-edit').setAttribute('aria-pressed', !preview);
    $('step-view').setAttribute('aria-pressed', !!preview);
    $('step-back').disabled = !step;
    $('step-next').textContent = step === 3 ? 'Review' : 'Next';
    parts.forEach((ids, pos) => ids.forEach(id => show(id, !preview && pos === step)));
    required();
    if (preview) {
      section = { edition: preview, source: 'Guest view' };
      guide.display(preview, 'Received', true);
      for (const node of all('#itinerary > *')) node.hidden = node.dataset.step !== String(step);
      show('emergency', false);
      $('step-guest').append($('dossier'));
    } else if (step === 2) validate();
    top();
  }
  function move(to) {
    buddyScan?.cancel();
    step = to;
    if (document.body.dataset.mode !== 'plan') mode('plan');
    else renderStep();
    $('step-title').focus({preventScroll:true});
  }
  function fail(pos, field, message) {
    move(pos);
    $('editor-error').textContent = message;
    show('editor-error', true);
    const target = typeof field === 'string' ? $(field) : field;
    const focus = target?.getClientRects().length ? target : $('editor-error');
    const label = focus.closest('label');
    if (label?.closest('#divers')) {
      label.after(editorError);
      focus.setAttribute('aria-invalid', 'true');
      focus.setAttribute('aria-describedby', editorError.id);
    } else if (label && label.closest('#plan')) label.after(editorError);
    else $('compose-state').after($('editor-error'));
    focus.focus({preventScroll:true});
    focus.scrollIntoView({block:'center'});
    return null;
  }
  function limits(candidate = profile, swim = attached) {
    if (typeof PlanLimits === 'undefined' || !planner?.team)
      return {key: 'depth', message: 'Dive checks unavailable. Reload to check this dive.'};
    const team = planner.team();
    const bad = team.findIndex(row => row.field);
    if (bad >= 0) {
      const {field, message} = team[bad];
      const result = PlanLimits.check(candidate, swim, []);
      if (result.key !== 'add-diver') return result;
      return {key: all('#divers fieldset')[bad].querySelector('[data-gear="' + field + '"]'),
        message};
    }
    const result = PlanLimits.check(candidate, swim, team);
    return { ...result, team };
  }
  function gasSummary() {
    const result = limits();
    const box = $('gas-check');
    box.classList.toggle('notice', !!result.message);
    $('divers-caption').textContent = attached ? 'Gas check follows the timed swim.' :
      'Gas check uses the full time at maximum depth, turning halfway.';
    if (result.message) {
      box.textContent = result.message;
      return;
    }
    const unit = system === 'SI' ? 'bar' : 'psi';
    // Keep the conservative tenth unless it would contradict a passing check.
    function pressure(bar, key) {
      const value = bar / (unit === 'psi' ? DiveProfile.psiBar : 1);
      const limit = inputs[key].input.value;
      for (let places = 1; places <= 8; places++) {
        const scale = 10 ** places;
        const lower = Math.floor(value * scale) / scale;
        if (lower >= +limit) return lower + ' ' + unit;
      }
      // Conversion can place the displayed boundary just above the raw value.
      return '≥ ' + profile[key].join(' ');
    }
    box.replaceChildren();
    el('strong', 'Within the depth, NDL and gas limits', box);
    for (const [i, end] of result.ends.entries()) {
      const label = result.team[i].serial;
      el('div', label + ' · Turn ' + pressure(result.turns[i], 'turn') +
        ' · Surface ' + pressure(end, 'reserve'), box);
    }
  }
  function snapshot(last) {
    required();
    for (let pos = 0; pos <= last; pos++) {
      if (pos === 3 && $('add-leader').checked && buddyScan?.blocked)
        return fail(3, 'buddy-photo', 'Check the buddy photo or enter the details by hand.');
      for (const part of parts[pos]) {
        for (const field of $(part).querySelectorAll('[required]')) {
          // TeamPrep supplies the row identity and focuses the first bad field.
          if (field.closest('#divers')) continue;
          if (!field.value.trim() || !field.validity.valid) {
            const label = field.closest('label').firstChild.textContent.trim() || field.id;
            return fail(pos, field, 'Check the required field · ' + label);
          }
        }
      }
      if (pos === 1 && !$('goal').value) return fail(1, 'goal', 'Choose a route.');
      if (pos === 2) {
        const result = limits();
        if (result.message) return fail(2, result.key, result.message);
      }
    }
    const opt = $('personalize').checked;
    if (opt && priorWelcome && $('message').value.trim() === priorWelcome && contextKey() !== welcomeContext)
      return fail(0, 'message', 'The meeting changed. Update or remove the old welcome.');
    const dive = last >= 2;
    const buddy = last === 3 && $('add-leader').checked;
    const outgoing = {
      date: $('date').value, time: $('time').value, meet: $('meet').value.trim(),
      host: opt ? $('host').value.trim() : '', message: opt ? $('message').value.trim() : '',
      goal: $('goal').value || standard.goal, system,
      profile: dive ? profile : {}, swim: dive ? attached : undefined,
    };
    try {
      Outing.edition(outgoing);
    } catch (err) {
      return fail(/clock|time|date/i.test(err.message) ? 0 : last, 'time', err.message);
    }
    if (buddy) outgoing.leader = {
      first: $('first-name').value.trim(), last: $('last-name').value.trim(),
      id: $('member').value.trim(), email: $('mail').value.trim(),
      pro: $('professional').value.trim() || undefined,
    };
    try {
      return Outing.decode(Outing.encode(Outing.edition(outgoing)));
    } catch (err) {
      return fail(last, buddy ? 'first-name' : 'editor-error', err.message);
    }
  }
  function complete() {
    const result = snapshot(step);
    if (!result) return null;
    return step === 3 ? result : fail(step, 'step-next', 'Complete this step and continue through MySSI QR codes.');
  }
  function previewGuest() {
    if (!preferences.pro) return;
    const proof = complete();
    if (!proof) return;
    if (proof.message) {
      priorWelcome = '';
      welcomeContext = contextKey();
    }
    session.activate(proof, 'Your preview');
    reviewed = session.active;
    activeBanner();
    mode('dossier', true);
    $('edit-proof').focus({preventScroll:true});
  }
  function canShare() {
    if (!preferences.pro || $('proof').hidden || !reviewed || session.active !== reviewed) return false;
    const proof = complete();
    if (proof && Outing.encode(proof) === Outing.encode(reviewed.edition)) return true;
    if (proof) fail(0, 'date', 'The plan changed. Review it again.');
    return false;
  }
  click('step-edit', () => move(step));
  click('step-view', () => {
    const preview = snapshot(step);
    if (preview) renderStep(preview);
  });
  click('step-back', () => move(Math.max(0, step - 1)));
  click('step-next', () => {
    if (step === 3) return previewGuest();
    if (snapshot(step)) move(step + 1);
  });
  click('share', previewGuest);
  const presenter = typeof createPresenter === 'function' && createPresenter($, el);
  function briefingPlan() {
    if (!presenter) return fail(step, 'editor-error', 'Briefing cards could not load.');
    if (!dirty && !session.active && !$('date').value && !$('time').value && !$('meet').value)
      return standard;
    const plan = complete();
    return plan;
  }
  for (const id of ['pre-dive', 'post-dive']) click(id, () => {
    const plan = briefingPlan();
    if (plan) presenter.open(plan, id === 'post-dive');
  });

  function editPlan() {
    if ($('modal').open) $('modal').close();
    move(step);
  }
  click('edit-proof', editPlan);
  click('send-proof', () => {
    if (canShare()) viewEdition(true);
  });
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
    buddyScan?.reset();
    $('add-leader').checked = false;
    show('leader-fields', false);
    for (const input of all('#leader-fields input')) input.value = '';
  }
  function resetConsent() {
    $('add-leader').checked = false;
    show('leader-fields', false);
    $('personalize').checked = false;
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
    if (!confirm('Clear the invitation form? Your plan will stay.')) return;
    priorWelcome = '';
    for (const k of ['date', 'time', 'host', 'message', 'meet']) $(k).value = '';
    welcomeContext = contextKey();
    clearLeader();
    resetConsent();
    changed();
    if (session.active?.source === 'Your preview') {
      session.clear();
      activeBanner();
    }
    editPlan();
  });
  function resetManual() {
    show('manual', false);
    $('url').value = '';
  }
  function copyNotice(message = earlierNotice) {
    const pending = session.pending;
    $('copyLink').disabled = !!pending;
    // Selection and confirmation belong to the current dialog alone.
    for (const id of ['copy-state', 'compose-state']) {
      const text = pending ? 'Copy in progress. Wait before copying another link.'
        : id === 'compose-state' ? earlierNotice : message;
      $(id).textContent = id === 'copy-state' && !$('copyLink').onclick ? '' : text;
      show(id, !!$(id).textContent);
    }
  }
  // JB-056. Without cross-tab exclusion, offer selection in this preview.
  // Never start an automatic write that could finish after another tab’s copy.
  async function writeLink(link, current) {
    if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
    const write = () => navigator.clipboard.writeText(link);
    if (!navigator.locks?.request) throw Error('Clipboard coordination unavailable');
    return navigator.locks.request('juniper-copy', { ifAvailable: true }, (lock) => {
      if (!lock) return 'busy';
      if (!current()) throw Error('Preview closed');
      return write();
    });
  }
  // Render locally with a four-module quiet zone. Never send QR fields to a service.
  function codeCard(parent, label, value, miniature = false) {
    if (!miniature) el('h3', label, parent);
    try {
      const code = qrcode(0, 'M');
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      code.addData(value, 'Byte');
      code.make();
      const size = code.getModuleCount();
      const canvas = document.createElement('canvas');
      canvas.className = 'scan';
      canvas.width = canvas.height = (size + 8) * 6;
      canvas.setAttribute('aria-label', label);
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.fillStyle = '#000';
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) if (code.isDark(y, x)) c.fillRect(6 * (x + 4), 6 * (y + 4), 6, 6);
      parent.append(canvas);
      if (miniature) parent.hidden = false;
      return canvas;
    } catch {
      if (!miniature) el('p', 'QR image unavailable. Reopen the guide to try again.', parent);
    }
  }
  const buddyScan = globalThis.BuddyPhoto?.mount($, person =>
    codeCard(document.createElement('div'), '', Outing.buddyPayload(person)), changed);
  if (!buddyScan) show('scan-label', false);
  // JB-190. The welcome never reads the guest's outing or buddy details.
  function siteCode(parent, miniature = false) {
    codeCard(parent, Juniper.name + ' · Site ID ' + Juniper.siteCode, 'site;' + Juniper.siteCode, miniature);
  }
  for (const id of ['site-qr', 'header-qr']) {
    siteCode($(id), true);
    click(id, () => siteCode(modal('Dive site QR code')));
  }
  click('emergency-info', () => {
    const host = modal('Emergency Information');
    const contacts = el('div', '', host, 'emergency-calls');
    for (const [label, number] of [
      ['Call 911', '911'],
      ['DAN · +1 919-684-9111', '+19196849111'],
      ['Park office · 719-561-9320', '+17195619320'],
    ]) el('a', label, contacts, number === '911' ? 'primary' : 'outline').href = 'tel:' + number;
  });
  function showLeader(dest, e) {
    if (!e?.leader) return;
    const { first, last, email, id, pro } = e.leader;
    const details = el('details', '', dest);
    el('summary', 'MySSI logbook · ' + Outing.buddyName(e) + ' · Show ID, email and QR', details);
    el('p', 'Diver ID · ' + id + (pro ? ' · SSI Pro ' + pro : '') + '\n' + email, details, 'paper');
    codeCard(details, first + ' ' + last + ' · Diver ID ' + id, Outing.buddyPayload(e.leader));
  }
  function showCodes() {
    const dest = modal('MySSI QR codes');

    const owner = section || session.active;
    if (owner) el('div', activeHeading(owner), dest, 'paper');
    if (owner?.edition.status === 'Canceled') {
      el('p', 'This outing was canceled. No codes to show.', dest);
      return;
    }
    const edition = owner?.edition ?? standard;
    if (!owner) el('small', 'Example dive', dest);
    const tabs = el('div', '', dest, 'code-tabs');
    const panel = el('div', '', dest);
    const site = el('button', 'Dive site', tabs);
    const buddy = el('button', 'Dive buddy', tabs);
    buddy.hidden = !edition.leader;
    function select(person) {
      panel.replaceChildren();
      site.setAttribute('aria-pressed', !person);
      buddy.setAttribute('aria-pressed', person);
      if (!person) return siteCode(panel);
      // JB-137. Only the built-in buddy carries the author's professional number.
      const pro = owner ? edition.leader.pro : Juniper.authorProId;
      const label = Outing.buddyName(edition) + ' · Diver ID ' + edition.leader.id;
      const payload = Outing.buddyPayload({ ...edition.leader, pro });
      codeCard(panel, pro ? label + ' · SSI Pro ' + pro : label, payload);
    }
    site.onclick = () => select(false);
    buddy.onclick = () => select(true);
    select(false);
  }
  // JB-042. Label the snapshot independently of the editable plan.
  function editionTitle({ edition, source }) {
    if (edition.status === 'Canceled') return 'Outing canceled';
    if (source === 'Your preview') return 'Your preview';
    if (edition.goal === 'Shore orientation') return 'Your shore walk';
    return edition.goal === Outing.goals[0] ? 'Outing details' : 'Your dive';
  }
  function viewEdition(pro = false) {
    const owner = session.active;
    const e = owner.edition;
    modal(pro ? 'Share guest plan' : editionTitle(owner));
    show('edition-view', true);
    $('edition-text').textContent = Outing.describe(e);
    if (e.leader) {
      if (pro) el('strong', 'The link includes the buddy’s name, diver ID, email and any SSI Pro ID.', $('qr-preview'));
      showLeader($('qr-preview'), e);
    }
    const online = location.protocol !== 'file:';
    const advice = pro
      ? online
        ? 'Anyone with the link can read and forward it. It may stay in browser history.'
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
    // Current invitations always open at the site root.
    const link = location.origin + location.pathname.replace(/index\.html$/, '') + Outing.encode(e);
    $('copyLink').onclick = async function copyFromPreview() {
      if (session.pending || session.active !== owner || !canShare()) return;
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
        // Feedback stays with this organizer in the editor or a new sharing dialog.
        return;
      }
      if (result === 'busy') {
        copyNotice('Another tab is copying a link. Try again in a moment.');
        return;
      }
      if (result === 'copied') {
        copyNotice('Link copied. Check the outing after pasting.');
      } else {
        copyNotice('Copy the selected link, then check the outing after pasting.');
        show('manual', true);
        $('url').value = link;
        $('url').focus();
        $('url').select();
      }
    };
    copyNotice();
  }
  click('editInvite', editPlan);
  click('received', () => viewEdition());
  click('copyGroup', () => useProposal(session.active?.edition));
  function useProposal(group) {
    if (!group || group.status === 'Canceled' || Outing.issue(group.profile)) return;
    if (
      !confirm(
        'Replace the route, limits and timing? Check your cylinders and rates again before continuing.',
      )
    )
      return;
    if (!Outing.goals.slice(1, 4).includes(group.goal)) return fail(1, 'goal', 'Choose a dive route.');
    if (group.profile.depth && +Outing.display(group.profile.depth, 'm') > 18.288)
      return fail(1, 'goal', 'This dive is deeper than 60 ft. Choose a shallower plan.');
    origin(group === standard ? 'Copied from the example dive' : 'Copied from ' + DiveGuide.when(group));
    system = group.system;
    profile = structuredClone(group.profile);
    attached = group.swim;
    show('draft-swim', false);
    $('goal').value = group.goal;
    drawPlan();
    changed();
  }
  // A cancellation always takes precedence over the story.
  function updateStoryteller() {
    const canceled = session.active?.edition.status === 'Canceled';
    const enabled = !canceled;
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
    $('tour-label').textContent = enabled ? 'Adventure with Bubbles' : 'Adventure';
    show('walk', readyToEnter && canTour && !canceled && !direct);
    show('visit', readyToEnter && !canceled && !direct);
    $('adventure-tab').setAttribute('aria-label', bookmark ? 'Resume adventure' : finished ? 'Replay adventure' : 'Adventure');
    show('adventure-tab', canTour && !canceled);
    show('next', canTour && !canceled);
    const hasComputer = typeof BuddyInstrument !== 'undefined' && typeof BuddyInstrument?.freeSwim === 'function';
    show('dive', canTour && !!scene?.cinematic && !canceled && hasComputer);
    if (canceled) {
      bookmark = null;
      finished = false;
      adventure.exit();
    }
    if (!$('story').hidden) paintGuide();
    show('dive-log', enabled && !!journal);
    flags.characters = enabled && document.body.dataset.mode === 'explore';
    show('trip-open', !!journey && !!scene?.hasCrew && flags.characters);
    if (!flags.characters) journey?.exit();
    scene?.layers();
  }
  const memoryDepth = $('memory-depth');
  function rememberedLight() {
    const feet = memoryDepth.valueAsNumber;
    const label = CoveSettings.length(feet, CoveSettings.metric() ? 1 : 0);
    $('memory-feet').textContent = label;
    memoryDepth.setAttribute('aria-valuetext', label);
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
  // JB-057. Original public divePlan and buddy code from 9f97cca. No date,
  // current conditions or implied assignment to a visiting guide's group.
  click('standard-plan', () => useProposal(standard));
  const guide = DiveGuide.mount(Juniper, $, el, () => pool.valueAsNumber, preferences.display, showCodes);
  click('home', () => {
    if (session.pending) return report('Wait for the link to finish copying before reloading.');
    if (dirty) {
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
  click('open-world', openOverview);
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
      const label = bands.length === 1 ? 'Thermocline' : 'Thermoclines';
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
    } else if (name === 'Spring') {
      line = 'Gradual cooling from ' + temp(5) + ' to ' + temp(55) + '.';
    } else line = 'About ' + temp(5) + ' from the shallows to the bottom.';
    for (const id of ['layer-band', 'swim-band']) {
      $(id).textContent = line;
      markTerms($(id));
    }
  }
  // JB-175, JB-179. Use the same depth inputs and display units as the dive computer.
  show('thermal', !!globalThis.CoveWater);
  click('thermal', () => {
    const host = modal('Thermocline');
    const metric = $('display-units').value === 'SI';
    const [{ top, bottom }] = CoveWater.thermoclines(6);
    const depth = (ft) => Math.round(ft * (metric ? 0.3048 : 1));
    el('p', 'A thermocline is a layer where the water cools quickly with depth. In summer, look for the biggest drop between ' +
      depth(top) + ' and ' + depth(bottom) + (metric ? ' metres.' : ' feet.'), host);
    const table = el('table', '', host, 'temperatures');
    el('caption', 'Water temperature · ' + (metric ? '°C' : '°F'), table);
    const heading = table.createTHead().insertRow();
    const seasons = [3, 6, 9, 10, 0];
    el('th', metric ? 'm' : 'ft', heading).scope = 'col';
    for (const month of seasons)
      el('th', CoveWater.sample(0, month).name, heading).scope = 'col';
    const body = table.createTBody();
    for (let ft = 5; ft <= 65; ft += 10) {
      const row = body.insertRow();
      el('th', depth(ft), row).scope = 'row';
      for (const month of seasons) {
        const cell = el('td', CoveWater.temperature(ft, month, metric), row);
        if (month === 6 && (ft === top || ft === bottom)) cell.className = 'transition-band';
      }
    }
  });
  show('visibility', typeof globalThis.CoveWater?.visibility === 'function');
  click('visibility', () => CoveWater.visibility(modal('Visibility'), $('display-units').value === 'SI'));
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
    $('adventure-tab').disabled = !canTour || owner?.edition.status === 'Canceled';
    if (night !== DiveGuide.dark(Juniper, owner?.edition)) $('night').click();
    document.body.dataset.month = owner?.edition.date?.slice(5, 7) || '';
    seasonOptions();
    const received = owner?.source === 'Received' && owner.edition.status !== 'Canceled';
    show('standard-plan', !received);
    show('received', !!owner);
    show('copyGroup', received && Object.keys(owner.edition.profile).length > 0);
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

  }
  function incoming(event) {
    buddyScan?.cancel();
    show('proof', false);
    $('definition').close();
    adventure.exit();
    direct = null;
    if (readyToEnter) loaded(100);
    journey?.exit();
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
      if (session.active?.edition.status === 'Canceled' || $('cards').open || $('modal').open) return;
      direct = view;
      show('link-error', false);
      if (readyToEnter) loaded(100);
      if (!welcome.open) openView();
      return;
    }
    if ($('cards').open) $('cards').close();
    if (presenter) presenter.reset();
    reviewed = null;
    step = 0;
    if (event) {
      if (preferences.pro) $('pro').click();
      else mode('dossier');
    }
    reviewLink(raw, legacy);
  }
  function reviewLink(raw, legacy) {
    const panel = $('arrival');
    panel.replaceChildren();
    show('arrival', false);
    show('hello', true);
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
      next = Outing.decode(raw);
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
    if (welcome.open) preferences.display(next.system, false);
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
      el('div', next.meet || 'Meeting details to come', panel);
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
    panel.className = canceled ? 'notice' : 'paper';
    show('arrival', true);
    show('hello', false);
    if (readyToEnter) loaded(100);
    welcome.scrollTop = 0;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let night = false;
  const flags = {};
  const pins = [];
  Object.assign(pool, { min: Site.level.min, max: Site.level.max, step: 0.01, value: Site.level.reference });
  function changePool(value) {
    bedPick = null;
    scene?.clearMeasure?.();
    pool.value = value;
    const elevation = pool.valueAsNumber;
    poolLabel(elevation);
    scene?.level(elevation);
  }
  function poolLabel(elevation) {
    const label = CoveSettings.length(elevation);
    $('pool-note').textContent = (CoveSettings.metric() ? 'Metres' : 'Feet') + ' · NGVD 29';
    $('pool-value').textContent = label;
    pool.setAttribute('aria-valuetext', label + ' NGVD 29');
    const source = elevation === decemberLevel ? 'Dec 20, 2026' : 'Lake';
    $('pool-badge').textContent = source + ' preview · ' + label;
    show('pool-badge', elevation !== Site.level.reference);
  }
  // This selection affects the local scene only. No proposal or invitation
  // is edited. The film strip uses the same range and reset as the 3D view.
  click('levels', () => {
    const host = modal('Lake level');
    const panel = el('div', '', host, 'atlas shore-study');
    const label = el('label', 'Lake elevation', panel);
    label.htmlFor = 'shore-level';
    const value = el('output', '', label);
    const map = el('canvas', '', panel);
    const controls = el('div', '', panel, 'atlas-bar');
    const detail = el('div', '', panel, 'shore-detail');
    const slider = el('input', '', detail);
    slider.id = 'shore-level';
    slider.setAttribute('aria-orientation', 'vertical');
    Object.assign(slider, {
      type: 'range',
      min: pool.min,
      max: pool.max,
      step: pool.step,
      value: pool.value,
    });
    const note = el('div', '', detail);
    const caption = el('p', '', note, 'tideline');
    el('p', 'The white line follows the water. Watch the V move along the shore.', note, 'fine');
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
      value.textContent = ' · ' + CoveSettings.length(level);
      slider.setAttribute('aria-valuetext', CoveSettings.length(level) + ' NGVD 29');
      const diff = level - Site.level.reference;
      caption.textContent = diff
        ? 'Gold marks the original shore. Water is ' +
          CoveSettings.length(Math.abs(diff)) +
          ' ' +
          (diff > 0 ? 'higher.' : 'lower.')
        : 'Try High or Low, or slide to change the level.';
      try {
        CoveAtlas.draw(map, level, { compare: true, places: ['inlet', 'bluff', 'rocks', 'wreck'] });
      } catch {
        map.hidden = true;
        caption.textContent = 'The shoreline view is unavailable.';
      }
    }
    slider.oninput = () => {
      changePool(slider.valueAsNumber);
      paint();
    };
    paint();
  });
  pool.oninput = () => changePool(pool.valueAsNumber);
  click('pool-reset', () => changePool(Site.level.reference));
  // JB-025. Provisional gauge median during the December visit. This
  // comparison follows the existing level control, outside the planner.
  click('photo-level', () => changePool(decemberLevel));
  changePool(Site.level.reference);
  let journal, journey;
  let finished = false;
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
  // Closing a panel preserves the camera. The house button restores the overview.
  // JB-159. Places and discoveries share one list and one return path.
  function guidePage(page = 'home', title = 'Cove guide') {
    $('explore').dataset.page = page;
    $('guide-heading').textContent = title;
    show('back', page === 'stop');
    show('shelf', page === 'journal');
    top();
  }
  function guideFocus(node) {
    if (document.body.classList.contains('reading')) node.focus({ preventScroll: true });
  }
  // JB-159, JB-171. Fresh entry and exits share the same map framing.
  // A bookmark belongs to Resume only.
  function openOverview() {
    options(false);
    explore(-1, true);
    const button = scene ? $('book') : $('guide-heading');
    if (!button.hidden) button.focus({ preventScroll: true });
  }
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
    if (!$('story').hidden && selected >= 0) describeStop();
    drawer(true);
    guideFocus($('guide-heading'));
  });
  $('measure').addEventListener('click', () => drawer(false));
  click('fold', () => {
    drawer(false);
    $('book').focus();
  });
  click('dive', () => {
    show('status', false);
    drawer(false);
    scene?.resetMeasure?.();
    startAdventure(true);
  });
  // Redraw without calling changePool, which would clear the current measurement.
  function refreshUnits() {
    poolLabel(pool.valueAsNumber);
    rememberedLight();
    journal?.refreshUnits();
    // A proposal with unfinished fields or explicit units owns its input scale.
    if (!editorUnitsChosen && $('proof').hidden && !section && !Outing.issue(profile)) {
      system = $('display-units').value;
      drawPlan();
    }
    guide.refreshUnits();
    $('gas-tip').textContent = CoveSettings.metric()
      ? 'Each swim starts with a full tank. At 34.5 bar you’ll get an alert. If you’re still underwater at 13.8 bar, you’ll return to the map.'
      : 'Each swim starts with a full tank. At 500 psi you’ll get an alert. If you’re still underwater at 200 psi, you’ll return to the map.';
    showWaterLayer();
    scene?.layers();
  }
  function freeMap() {
    document.body.classList.add('unlocked');
  }
  const canTour = typeof createAdventure === 'function' && typeof CoveLink !== 'undefined';
  const adventure = !canTour
    ? { exit() {}, loss() {} }
    : createAdventure($, reduced, (saved, done, free) => {
        bookmark = saved;
        if (!free) finished = done;
        openOverview();
        updateStoryteller();
      });
  function startAdventure(free = false) {
    if (!canTour) return;
    if (session.active?.edition.status === 'Canceled') return;
    journey?.exit();
    if (document.body.dataset.mode !== 'explore') mode('explore');
    scene?.resetMeasure?.();
    options(false);
    if (document.body.classList.contains('full')) expand(false);
    adventure.start(scene, bookmark, free === true, false, pool.valueAsNumber, selected);
  }
  function openView() {
    const view = direct;
    direct = null;
    if (!view || session.active?.edition.status === 'Canceled') return;
    startAdventure();
  }
  function focusStop(index, instant = false) {
    scene?.resetMeasure?.();
    selected = index;
    flags.closeup = false;
    show('angle-note', false);
    flags.reading = !$('journal').hidden;
    if (document.body.dataset.mode !== 'explore') mode('explore');
    pins.forEach((p, i) => p.classList.toggle('active', i === index));
    if (index >= 0) scene?.focus(index);
    else scene?.overview(instant);
  }
  const restroom = Site.stops.findIndex((stop) => stop[3] === 'restroom');
  function explore(index, instant = false) {
    freeMap();
    show('back', true);
    show('journal', false);
    focusStop(index, instant);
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
      observations(index);
      describeStop();
      show('previous', false);
      $('next').textContent = bookmark ? 'Resume adventure' : 'Start the adventure';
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
  // JB-032, JB-059, JB-205. A different angle is local to Explore. It
  // never becomes a swim, a route, a position fix or part of a link.
  const views = {
    parking: {
      action: 'Look across the lot', back: 'Back to the bend', subject: 'Picnic Road pullout',
      line: 'The yellow wheel stops line the lake side of the pullout.',
    },
    inlet: {
      action: 'Face the V from the water', back: 'Back above the V', subject: 'The V from the lake',
      line: 'The banks close in around a slope of loose gravel.',
    },
    bluff: {
      action: 'See the point from the water', back: 'Back above the point', subject: 'Cliff from the lake',
      line: 'Look at the flat slab sticking out over the layers below.',
    },
    wreck: {
      action: 'Look ashore from the surface', back: 'Back to the wreck', subject: 'Above the pickup',
      line: 'A dark crack separates a broad, pale ledge from a jumble of smaller slabs.',
    },
    wall: {
      action: 'Look along the wall', back: 'Back to the East wall', subject: 'Underwater wall',
      line: 'See the layers under the point? The shelves get smaller as you look down the slope.',
    },
  };
  function viewButton() {
    const stop = Site.stops[selected];
    const view = views[stop?.[3]];
    show('near-view', !!scene && !!view);
    show('angle-note', !!scene && !!view && !!flags.closeup);
    if (view && flags.closeup) {
      const note = stop[3] !== 'parking' && !flags.ledges ? 'Shelves hidden' : 'Model';
      $('angle-note').textContent = (flags.moved ? stop[0] : view.subject) + ' · ' + note;
    }
    if (view) $('near-view').textContent = flags.closeup ? view.back : view.action;
  }
  $('map').addEventListener('angle-change', () => {
    // A bed zoom leaves the preset while Measure hides the title. Refresh
    // on exit too, before Done can expose the previous viewpoint again.
    if (selected >= 0) describeStop();
    else viewButton();
  });
  click('near-view', () => {
    if (!scene || !views[Site.stops[selected]?.[3]]) return;
    flags.closeup = !flags.closeup;
    scene.focus(selected, true);
    describeStop();
    if (flags.closeup) $('fold').click();
  });
  function describeStop() {
    const stop = Site.stops[selected];
    const subject = subjects[selected];
    const view = flags.closeup && views[stop[3]];
    viewButton();
    const bare = view && stop[3] !== 'parking' && !flags.ledges;
    const hidden = !!(scene && !view && subject && !flags[subject[0]]);
    show('reveal-layer', hidden);
    if (hidden) $('reveal-layer').textContent = subject[2];
    const message = bare ? 'The rock shelves are hidden. Turn on Illustrated shelves in Map layers to see them.'
      : view && flags.moved ? 'You’ve moved the view. Use the button above to go back to the first angle.'
      : view ? view.line : hidden ? subject[1] : '';
    $('storytext').textContent = message || stop[2];
    tell(selected === 3 ? 'Wink' : 'Bubbles', message || stop[5]);
    markTerms($('storytext'));
    markTerms($('bubble-line'));
  }
  click('reveal-layer', () => {
    $('layer-' + subjects[selected][0]).click();
    guideFocus($('guide-heading'));
  });
  function returnToGuide() {
    if (flags.closeup) {
      flags.closeup = false;
      show('angle-note', false);
      scene?.focus(selected, true);
    }
    show('journal', false);
    show('story', false);
    show('places', true);
    document.querySelector('.hero').hidden = false;
    flags.reading = false;
    scene?.layers();
    drawer(true);
    guidePage();
  }
  // JB-176. Reuse the landmark row for every kind of guide entry.
  function guideEntry(button, symbol, name, description) {
    button.classList.add('guide-entry');
    button.replaceChildren();
    icon(el('span', '', button, 'medal'), symbol);
    const label = el('div', name, button);
    el('em', description, label);
    icon(el('span', '', button), 'ChevronRight');
  }
  for (const [id, symbol, description] of [
    ['thermal', 'Waves', 'Water temperature by depth'],
    ['visibility', 'Eye', 'Find your buddy in changing water'],
    ['levels', 'SlidersHorizontal', 'Compare shorelines'],
    ['spot', 'Fish', 'Fish, landmarks and the wreck'],
    ['tales', 'BookOpen', 'The reservoir and the mystery wreck'],
    ['trip-open', 'Search', 'Find the pickup with Bubbles'],
    ['dive-log', 'Users', 'How we became dive buddies'],
  ]) guideEntry($(id), symbol, $(id).textContent, description);
  // JB-178. List order follows arrival needs. Pins retain the terrain indices.
  const placeRows = [];
  Site.stops.forEach(([name, title, , , symbol], i) => {
    const b = el('button', '', $('stops'));
    placeRows[i] = b;
    b.dataset.place = Site.stops[i][3];
    b.onclick = () => explore(i);
    guideEntry(b, symbol, name, title);
    const pin = el('button', '', $('pins'));
    pin.onclick = () => explore(i);
    const marker = el('span', '', pin);
    marker.dataset.i = symbol;
    icon(marker, symbol);
    pin.append(name);
    pins.push(pin);
  });
  placeRows[0].after(placeRows[restroom]);
  click('walk', () => {
    welcome.close();
    startAdventure();
  });
  // Leave the modal first, then run the ordinary mode, home or Pro action.
  $('site-header').addEventListener('click', event => {
    if ($('swim-nav').contains($('site-header')) && event.target.closest('nav button,#home,#pro')) {
      adventure.exit();
    }
  }, true);
  if (globalThis.ResizeObserver) {
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.height) $('cinema').style.setProperty('--bar', entry.contentRect.height + 'px');
    }).observe($('swim-nav'));
  }
  // JB-173. Both shortcuts use the guest Plan tab and preserve the active outing.
  function visitPlan() {
    const plan = document.querySelector('header [data-tab="dossier"]');
    plan.click();
    plan.focus();
  }
  click('visit', () => {
    welcome.close();
    visitPlan();
  });
  $('cinema').addEventListener('model-return', () => {
    adventure.exit();
    report('The computer lost its reading. You’re back over the cove.');
  });
  $('cinema').addEventListener('gas-return', () => {
    adventure.exit();
    report('Your swim ended at low gas. You’re back over the cove.');
  });
  click('back', () => {
    returnToGuide();
    placeRows[selected].focus();
  });
  click('next', startAdventure);
  click('overview', () => {
    if (document.body.dataset.mode === 'explore') explore(-1);
  });
  click('north', () => {
    if (document.body.dataset.mode === 'explore') explore(-1);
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
  // JB-174. Choose a water treatment in View options.
  function setWater(index) {
    $('water').selectedIndex = index;
    scene?.water(index);
  }
  $('water').onchange = () => setWater($('water').selectedIndex);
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
    if (!$('options').hidden && !e.target.closest('.top-right, #definition')) options(false);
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
    ledges: 'Illustrated shelves',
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
      if (!$('story').hidden && (subjects[selected]?.[0] === k || k === 'ledges')) describeStop();
      scene?.layers();
    };
  }
  function loaded(percent) {
    if (!$('loading')) return;
    const firstReady = !readyToEnter;
    if (readyToEnter && percent < 100) return;
    readyToEnter = percent === 100;
    $('enter').disabled = !readyToEnter;
    const choose = readyToEnter && canTour && !direct && session.active?.edition.status !== 'Canceled';
    show('walk', choose);
    show('visit', readyToEnter && !direct && session.active?.edition.status !== 'Canceled');
    $('enter').className = choose ? 'outline wide' : 'primary wide';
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
        : direct ? 'Start adventure →' : 'Explore on my own'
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
    expand(false);
    document.body.classList.remove('ready');
    scene = null;
    flags.closeup = false;
    if (!$('story').hidden) describeStop();
    loaded(100);
    show('dive', false);
    $('scene-status').textContent = '3D is unavailable. Use the Cove guide or open Plan.';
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
  // Do not make the tour or invitation wait for optional reading.
  async function fieldGuide() {
    if (typeof createFieldGuide === 'undefined') await script('src/field.js?v=Shore1');
    journal = createFieldGuide(
      $,
      (index, title) => {
        document.querySelector('.hero').hidden = true;
        show('places', false);
        show('story', false);
        show('journal', true);
        guidePage('journal', title);
        focusStop(index);
        if (document.body.classList.contains('ready')) top();
        else $('drawer').scrollIntoView({ block: 'start' });
      },
      () => returnToGuide(),
    );
    show('dive-log', session.active?.edition.status !== 'Canceled');
  }
  // Start the survey independently so the pocket atlas also works when
  // a device cannot start WebGL.
  const terrainNames = ['grid', 'terrain', 'geography'];
  const moduleFile = (name) =>
    location.protocol === 'file:' ? script('src/' + name + '.js') : import('./' + name + '.js?v=Shore1');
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
      scene = createScene($('map'), pins, flags, unavailable, reduced.matches, () => {
        if (scene) updateStoryteller();
      });
      seasonOptions();
      if (typeof createJourney === 'function' && typeof visitShots === 'function')
        journey = createJourney($, scene, reduced);
      if (pool.valueAsNumber !== Site.level.reference) scene.level(pool.valueAsNumber);
      if (night) scene.lighting(true);
      pins.forEach((pin, i) => {
        const path = globalThis.CoveCompass?.symbols?.[Site.stops[i][3]];
        if (path) {
          const svg =
            '<svg class="glyph" viewBox="-11 -11 22 22" aria-hidden="true"><path d="' + path + '"/></svg>';
          pin.firstChild.innerHTML = svg;
          placeRows[i].firstChild.innerHTML = svg;
        }
      });
      document.body.classList.add('ready');
      $('map').addEventListener('painted', () => loaded(100), { once: true });
      updateStoryteller();
      {
        if (selected >= 0) {
          scene.focus(selected);
          if (!$('story').hidden) describeStop();
        }
      }
    } catch (e) {
      unavailable();
      console.warn('Scene unavailable', e);
    } finally {
      if (readyToEnter) clearTimeout(timer);
    }
  }
  drawPlan();
  document.body.classList.add('interactive');
  fieldGuide().catch(() => console.warn('Field guide unavailable'));
  const welcome = $('welcome');
  if (welcome.open) {
    welcome.close();
    welcome.showModal();
    $('welcome-title').focus({ preventScroll: true });
  }
  welcome.oncancel = (e) => {
    if (!readyToEnter) e.preventDefault();
  };
  welcome.addEventListener('close', () => {
    if (!welcome.open && direct) openView();
    else if (!welcome.open && !document.querySelector('dialog[open]') &&
      document.body.dataset.mode === 'explore') openOverview();
  });
  window.addEventListener('hashchange', incoming);
  mode('explore');
  activeBanner();
  incoming();
  welcome.scrollTop = 0;
  start();
})();
