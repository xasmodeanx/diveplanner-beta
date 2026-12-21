// JB-B6-1/2/3. Read-only views of one edition. Never consult form fields or local storage.
const DiveGuide = (() => {
  function when(e) {
    const date = new Date(e.date + 'T12:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    if (!e.time) return date;
    const [hour, minute] = e.time.split(':');
    return date + ' · ' + (+hour % 12 || 12) + ':' + minute + (+hour >= 12 ? ' PM' : ' AM') + ' MT';
  }

  // Approximate solar elevation for scene lighting only. Resolve civil time at
  // the site, independent of the viewer's timezone. Missing times use daylight.
  function dark(site, e) {
    if (!e?.time || e.status === 'Canceled') return false;
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: site.timezone,
      hour: '2-digit',
      minute: '2-digit',
    });
    const noon = Date.parse(e.date + 'T12:00Z');
    const [hh, mm] = clock.format(noon).split(':').map(Number);
    const [h, m] = e.time.split(':').map(Number);
    const minutes = h * 60 + m + (12 - hh) * 60 - mm;
    const day = 1 + (noon - Date.parse(e.date.slice(0, 4) + '-01-01T12:00Z')) / 86400000;
    const rad = Math.PI / 180;
    const declination = 23.44 * rad * Math.sin(((day - 81) * 2 * Math.PI) / 365.25);
    const phase = ((day - 81) * 2 * Math.PI) / 364;
    const correction = 9.87 * Math.sin(2 * phase) - 7.53 * Math.cos(phase) - 1.5 * Math.sin(phase);
    const angle = ((minutes + correction) / 4 + site.longitude - 180) * rad;
    return (
      Math.sin(site.latitude * rad) * Math.sin(declination) +
        Math.cos(site.latitude * rad) * Math.cos(declination) * Math.cos(angle) <
      0
    );
  }

  const directions = (to) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(to);
  function mount(site, $, el, level, setUnits, showCodes) {
    const root = $('itinerary');
    const pin = directions(site.latitude + ',' + site.longitude);
    $('meet-pin').href = pin;
    let repaint, updateValues;
    function refreshUnits() {
      updateValues?.();
      const rule = $('flag-distance');
      if (rule) rule.textContent = CoveSettings.metric()
        ? site.safety.replace('100 feet', '30.48 metres') : site.safety;
      refreshMap();
    }
    function refreshMap() {
      repaint?.();
    }
    function link(parent, title, url, inline = false) {
      Object.assign(el('a', inline ? title : title + ' ↗', parent), {
        href: url,
        target: '_blank',
        rel: 'noopener noreferrer',
      });
    }
    // JB-060. Keep every section readable in order. Hashes belong to the outing.
    function display(received, source, proof = false) {
      const e = received || site.standard;
      const canceled = e.status === 'Canceled';
      root.replaceChildren();
      repaint = updateValues = null;
      if (canceled) {
        el('small', 'Canceled · ' + when(e), root);
        el('h1', 'Outing canceled', root);
        if (e.host) el('strong', e.host, root);
        el('p', Outing.cancellation, root);
        return;
      }
      const night = dark(site, e);
      const cover = el('div', '', root, 'plan-cover');
      Object.assign(el('img', '', cover), {
        src: 'assets/lake.svg?v=Shore1' + (night ? '#moon' : ''),
        alt: '',
      });
      cover.dataset.step = '0';
      const badge = el(
        'small',
        !received
          ? 'Example dive'
          : (source === 'Your preview' ? 'Preview · ' : '') + (e.time ? 'Meet · ' : '') + when(e),
        cover,
      );
      if (!received) badge.id = 'sample-label';
      el(
        'h1',
        e.goal === 'Shore orientation'
          ? 'Our walk along the shore'
          : e.goal === 'To discuss'
            ? 'Our visit to the lake'
            : night
              ? 'Our night at the lake'
              : received && !e.time
                ? 'Our dive at the lake'
                : 'Our day at the lake',
        cover,
      );
      function chapter(label, title, copy) {
        const block = el('article', '', root, 'stop-card');
        el('small', label, block);
        el('h2', title, block);
        if (copy) el('p', copy, block);
        return block;
      }
      function logButton(parent) {
        const button = el('button', 'MySSI QR codes', parent, 'primary wide');
        button.id = 'codes';
        button.onclick = showCodes;
      }
      // JB-189. Getting ready and entering the park are separate from
      // the meeting the organizer actually chose.
      const shore = e.goal === 'Shore orientation';
      if (!shore) {
        const kit = chapter('Before you leave', 'Need gear or tanks?');
        const rental = el('p', 'Reserve rentals and tanks with ', kit);
        link(rental, site.shop, site.shopUrl, true);
        rental.append(' and pick them up before heading to the lake.');
        const list = el('ul', '', kit, 'packing');
        for (const [label, items] of [
          ['Scuba kit', 'Mask, snorkel, fins, boots, regulators, BCD, weights, a full tank and a surface marker buoy (SMB).'],
          ['Light and cutting tool', 'Bring a dive torch and a line cutter for fishing line.'],
          ['Exposure protection', 'Plan on a 7 mm wetsuit or a drysuit. In midsummer, a 5 mm wetsuit may work depending on the water temperature at your dive depth. In winter and spring, pack a hood and gloves.'],
        ]) {
          const item = el('li', '', list);
          el('strong', label, item);
          item.append(items);
        }
        link(kit, 'Directions to the shop', directions(site.shop + ', ' + site.address));
      }
      const park = chapter('At the park', 'Passes & parking');
      const access = el('p', 'If your vehicle has a ', park);
      link(access, 'Keep Colorado Wild Pass', site.wildPass, true);
      access.append(' linked to its plate, show your registration with the CPW logo or your digital pass. If you don’t have a valid park pass, pick up a day pass at the entrance.');
      link(park, site.passLabel, site.park);
      const meet = chapter(
        'Meet the group',
        received ? e.meet || 'Check with your guide for the meeting point.' : site.meeting,
      );
      meet.dataset.step = '0';
      if (received && !e.time) el('p', 'Check with your guide for the meeting time.', meet);
      if (!received) {
        el('p', site.crew, meet);
      }
      if (e.host || e.message) {
        const welcome = el('blockquote', '', meet);
        if (e.host) el('strong', e.host, welcome);
        if (e.message) el('p', e.message, welcome);
      }
      link(meet, 'Lake parking · ' + site.meeting, pin);
      const route = chapter(
        'At the water',
        e.goal === 'To discuss' ? 'Choosing a route' : e.goal,
        site.route[e.goal],
      );
      route.dataset.step = '1';
      const goal = e.goal;
      if (goal !== 'Shore orientation') el('p', night ? site.afterDark : site.conditions, route);
      if (!shore) {
        const values = chapter(
          'At the briefing',
          'Proposed dive',
          'We’ll review conditions and agree on our limits together at the lake.',
        );
      values.dataset.step = '2';
        if (e.profile.duration && e.profile.turn && !Outing.issue(e.profile) && !e.swim)
          el('p', 'Turn at ' + (+e.profile.duration[0] / 2) + ' min or turn pressure, whichever comes first.', values);
        const tags = el('div', '', values, 'dive-types');
        tags.setAttribute('role', 'group');
        tags.setAttribute('aria-label', 'Dive types');
        el('strong', 'Type', tags);
        const types = [['altitude', 'Altitude'], ['visibility', 'Limited Vis'],
          ['freshwater', 'Freshwater'], ['wreck', 'Wreck']];
        if (night) types.push(['night', 'Night']);
        for (const [term, text] of types) {
          const tag = el('button', text, tags);
          tag.dataset.term = term;
          tag.setAttribute('aria-haspopup', 'dialog');
        }
        let units = $('display-units').value;
        const conflict = Outing.issue(e.profile);
        if (conflict) el('p', conflict + ' Ask your guide for a corrected link.', values, 'notice');
        // JB-112. Let guests choose their units before reading any limits.
        const toggle = $('display-units').cloneNode(true);
        toggle.id = 'guest-units';
        values.append(toggle);
        const feedback = el('span', '', values, 'unit-status');
        feedback.setAttribute('role', 'status');
        const grid = el('dl', '', values);
        grid.hidden = !!conflict || !Object.keys(e.profile).length;
        const timing = e.swim ? el('div', '', values, 'swim-card') : null;
        function redraw() {
          const labels = Outing.guestValues(e.profile, units, e.swim);
          grid.replaceChildren();
          if (timing) {
            timing.replaceChildren();
            el('h3', 'From the V and back', timing);
            el('p', 'Our planned swim, starting at descent. Read the clock in minutes and seconds.', timing);
            const list = el('ol', '', timing);
            list.setAttribute('role', 'list');
            // Older cached readers provide only plain timeline lines.
            if (typeof Itinerary === 'undefined' || typeof Itinerary.schedule !== 'function') {
              for (const line of Outing.timeline(e.swim, units)) el('li', line, list, 'swim-time');
            } else
              for (const { elapsed, stage, depth } of Itinerary.schedule(e.swim, units, undefined, {
                maximum: labels.depth, format: Outing.guestNumber,
              })) {
                const row = el('li', '', list, 'swim-time');
                el('strong', elapsed + ' · ', row);
                el('span', stage, row);
                if (depth) el('div', depth, row);
              }
          }
          for (const [key, [label]] of Object.entries(Outing.fields)) {
            el('dt', label, grid);
            const item = el('dd', labels[key] ?? 'To discuss', grid);
            if (['depth','start','turn','reserve'].includes(key) && labels[key]?.startsWith('≈'))
              el('span', ' (' + e.profile[key].join(' ') + ')', item, 'source-limit');
          }
          toggle.value = units;
          toggle.setAttribute('aria-checked', units === 'SI');
        }
        toggle.hidden = grid.hidden;
        updateValues = () => {
          units = $('display-units').value;
          if (!grid.hidden) redraw();
          feedback.textContent = '';
        };
        if (proof && !grid.hidden) {
          units = e.system;
          redraw();
        } else updateValues();
        toggle.onclick = () => {
          if (conflict) return;
          setUnits(units === 'US' ? 'SI' : 'US');
          feedback.textContent =
            units === 'SI' ? 'Depths in metres. Pressures in bar.' : 'Depths in feet. Pressures in psi.';
        };
      }
      const landmarks = chapter('Around the cove', 'Get your bearings', site.landmarks);
      const chart = el('div', '', landmarks, 'atlas');
      repaint = globalThis.CoveAtlas?.tour(chart, goal, level());
      if (goal === 'Shore orientation') {
        const end = chapter(
          'On foot',
          'Back to the pullout',
          'Let’s pick our way back together. Which landmarks can you still see from the shore?',
        );
        logButton(end);
        return;
      }
      const team = chapter(
        'Buddy check',
        'Before we get wet',
        'We’ll pair up, check our gear and practice signals. Speak up if anything feels off. Anyone can call the dive.',
      );
      el('p', (proof ? e.system === 'SI' : CoveSettings.metric())
        ? site.safety.replace('100 feet', '30.48 metres') : site.safety, team).id = 'flag-distance';
      link(team, site.rulesLabel, site.rules);
      const after = chapter(
        'After the dive',
        'Back on shore',
        'Back at the cars, we’ll count everyone in and get warm. Open MySSI to log the site' +
          (received && e.leader ? ' and add ' + Outing.buddyName(e) + ' as a buddy.' : '.'),
      );
      after.dataset.step = '3';
      logButton(after);
    }
    return { display, refreshMap, refreshUnits };
  }

  return { when, dark, mount };
})();
