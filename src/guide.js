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
  function mount(site, $, el, level) {
    const root = $('itinerary');
    const pin = directions(site.latitude + ',' + site.longitude);
    $('meet-pin').href = pin;
    let units;
    function link(parent, title, url) {
      Object.assign(el('a', title + ' ↗', parent), {
        href: url,
        target: '_blank',
        rel: 'noopener noreferrer',
      });
    }
    function chapter(title, copy) {
      const block = el('article', '', root, 'stop-card');
      el('h2', title, block);
      if (copy) el('p', copy, block);
      return block;
    }
    function display(received, source) {
      const e = received || site.standard;
      const canceled = e.status === 'Canceled';
      root.replaceChildren();
      $('codes').hidden = canceled;
      el(
        'small',
        canceled
          ? 'Canceled · ' + when(e)
          : !received
            ? 'Example dive'
            : (source === 'Your preview' ? 'Preview · ' : '') + when(e),
        root,
      );
      el(
        'h1',
        canceled ? 'This dive was canceled' : dark(site, e) ? 'Our night at the lake' : 'Our day at the lake',
        root,
      );
      if (canceled) {
        if (e.host) el('strong', e.host, root);
        el('p', Outing.cancellation, root);
        return;
      }
      if (e.host || e.message) {
        const welcome = el('blockquote', '', root);
        if (e.host) el('strong', e.host, welcome);
        if (e.message) el('p', e.message, welcome);
      }
      const meet = chapter(
        'Meet the group',
        received ? e.meet || 'Check with your guide for the meeting point.' : site.meeting,
      );
      if (!received) el('p', site.crew, meet);
      if (!received || !e.meet) link(meet, 'Directions to lake parking', pin);
      const kit = chapter(
        'Pick up gear & tanks',
        'Stop at ' +
          site.shop +
          ' before heading to the lake. Call ahead to reserve rentals and confirm pickup.',
      );
      el('p', site.address, kit);
      link(kit, 'Directions to the shop', directions(site.shop + ', ' + site.address));
      el('a', site.phone, kit).href = 'tel:+1' + site.phone.replaceAll('-', '');
      const park = chapter('At the park', site.access);
      link(park, site.passLabel, site.park);
      if (received && e.meet) link(park, 'Parking · ' + site.meeting, pin);
      const route = chapter(e.goal === 'To discuss' ? 'At the water' : e.goal, site.route[e.goal]);
      el('p', dark(site, e) ? site.afterDark : site.conditions, route);
      const chart = el('div', '', route, 'atlas');
      globalThis.CoveAtlas?.tour(chart, e.goal, level());
      const values = chapter(
        'Proposed dive',
        'We’ll review conditions and agree on our limits together at the lake.',
      );
      units = e.system;
      const conflict = Outing.issue(e.profile);
      if (conflict) el('p', conflict + ' Ask your guide for a corrected link.', values, 'notice');
      const grid = el('dl', '', values);
      grid.hidden = !!conflict;
      const toggle = el('button', '', values, 'outline');
      function redraw() {
        grid.replaceChildren();
        for (const [key, [label]] of Object.entries(Outing.fields)) {
          const qty = e.profile[key];
          const unit = Outing.unit(key, units);
          el('dt', label, grid);
          el(
            'dd',
            qty
              ? qty[1] === unit
                ? qty.join(' ')
                : '≈ ' + Outing.display(qty, unit) + ' ' + unit
              : 'To discuss',
            grid,
          );
        }
        toggle.textContent = units === 'US' ? 'Show m / bar' : 'Show ft / psi';
      }
      toggle.hidden = !!conflict;
      if (!conflict) redraw();
      toggle.onclick = () => {
        if (conflict) return;
        units = units === 'US' ? 'SI' : 'US';
        redraw();
      };
      const team = chapter(
        'Before we get wet',
        'We’ll pair up, check our gear and practice signals. Speak up if anything feels off. Anyone can call the dive.',
      );
      el('p', site.safety, team);
      link(team, site.rulesLabel, site.rules);
      chapter(
        'After the dive',
        'Back at the cars, we’ll count everyone in and get warm. Open MySSI to log the site' +
          (e.leader ? ' and add ' + Outing.buddyName(e) + ' as a buddy.' : '.'),
      );
    }
    return { display };
  }

  // Prompts for the guide only. Never interpolate a guest message into spoken copy.
  function script(site, plan, team) {
    const conditions = dark(site, plan) ? site.afterDark : site.conditions;
    const conflict = Outing.issue(plan.profile);
    const values = Object.entries(Outing.fields)
      .map(([key, [label]]) => label + ' · ' + (plan.profile[key]?.join(' ') || 'Confirm with team'))
      .join('\n');
    return [
      {
        title: 'Welcome',
        think: 'Smile. Take a breath. Look up and give everyone a moment.',
        say:
          'Hey everyone, welcome to ' +
          site.name +
          '! I’m your guide today. Let’s go around the group. What’s your name, and what are you hoping to see?',
        hype: 'Look closely between the rocks. Sometimes the first thing you see is a pair of whiskers.',
      },
      {
        title: 'Get our bearings',
        think:
          'Point out the entry and exit. Turn the screen toward the group only after tapping Show group.',
        say: site.landmarks + ' ' + site.route[plan.goal],
        visual: 'objective',
      },
      {
        title: 'Conditions today',
        think:
          'Check actual water temperature, visibility, wind and boat traffic. Describe what changed. Agree on an alternate exit.',
        say:
          conditions +
          ' Let’s look at our entry and exit together. Where do you see loose footing or fishing line?',
        visual: 'entry',
      },
      conflict
        ? {
            title: 'Check the plan',
            think: conflict + ' Get a corrected copy before discussing limits.',
            say: 'We need to resolve a discrepancy in the proposal. Let’s check the numbers together.',
          }
        : {
            title: 'Our limits',
            think:
              'Confirm the proposal with the team. Resolve every blank. Check altitude settings, gas analysis, computers and the team’s limits before continuing.',
            say: 'Let’s compare our plan with what each of us is carrying. What could make us turn sooner?',
            plan: values,
          },
      {
        title: 'Buddy teams',
        think:
          team === 'With a sweep'
            ? 'Introduce the sweep. Check their position and handoff.'
            : 'Identify the last pair and who will account for them.',
        say: 'Let’s name each buddy pair and walk through our order in the water. Who’s beside you? Who’s ahead of you? Anyone can call the dive at any time.',
      },
      {
        title: 'Signals & separation',
        think:
          'Demonstrate signals and wait for each person to repeat them. Explain the agreed separation procedure and rally point.',
        say: 'Show me OK, stop, turn and up. How will you tell your buddy how much gas you have? Let’s talk through what we’ll do if we lose sight of each other.',
      },
      {
        title: 'The turn',
        think: 'Confirm light signals, dive flag coverage, gas checks and the plan for an early return.',
        say: 'When we turn, how will we let everyone know? If one pair heads back early, who stays with each part of the group?',
        visual: 'objective',
      },
      {
        title: 'Recall & emergency plan',
        think:
          'Confirm the actual recall, shore contact, location, communications, oxygen, first aid and access for responders. Assign roles.',
        say: 'Let’s walk through our recall and emergency plan. Who will call for help? Who will meet responders? Point out the emergency equipment with me.',
      },
      {
        title: 'Ready together',
        think: 'Pause for questions. Check every pair, count divers and confirm the flag. Smile.',
        say: 'Before we head down, what would you like to go over again? We’ll do our buddy checks together and meet back here after the dive.',
        hype: 'Keep an eye out for whiskers between the rocks.',
      },
    ];
  }
  return { when, dark, mount, script };
})();
