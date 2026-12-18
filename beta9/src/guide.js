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
    let repaint;
    function refreshMap() {
      repaint?.();
    }
    function shortcut(id, target) {
      target.tabIndex = -1;
      $(id).onclick = () => {
        target.scrollIntoView({ block: 'start' });
        target.focus({ preventScroll: true });
      };
    }
    function link(parent, title, url) {
      Object.assign(el('a', title + ' ↗', parent), {
        href: url,
        target: '_blank',
        rel: 'noopener noreferrer',
      });
    }
    // JB-060. Keep every section readable in order. Hashes belong to the outing.
    function display(received, source) {
      const e = received || site.standard;
      const canceled = e.status === 'Canceled';
      root.replaceChildren();
      repaint = null;
      for (const id of ['to-meet', 'to-gear', 'to-dive']) $(id).onclick = null;
      $('plan-jumps').hidden = canceled;
      $('codes').hidden = canceled;
      if (canceled) {
        el('small', 'Canceled · ' + when(e), root);
        el('h1', 'This dive was canceled', root);
        if (e.host) el('strong', e.host, root);
        el('p', Outing.cancellation, root);
        return;
      }
      const night = dark(site, e);
      const cover = el('div', '', root, 'plan-cover');
      Object.assign(el('img', '', cover), {
        src: 'assets/lake.svg?v=9.16' + (night ? '#moon' : ''),
        alt: '',
      });
      el(
        'small',
        !received
          ? 'Example dive'
          : (source === 'Your preview' ? 'Preview · ' : '') + (e.time ? 'Meet · ' : '') + when(e),
        cover,
      );
      el(
        'h1',
        night
          ? 'Our night at the lake'
          : received && !e.time
            ? 'Our dive at the lake'
            : 'Our day at the lake',
        cover,
      );
      shortcut('to-meet', cover);
      function chapter(label, title, copy) {
        const block = el('article', '', root, 'stop-card');
        el('small', label, block);
        el('h2', title, block);
        if (copy) el('p', copy, block);
        return block;
      }
      const meet = chapter(
        'Meet the group',
        received ? e.meet || 'Check with your guide for the meeting point.' : site.meeting,
      );
      if (received && !e.time) el('p', 'Check with your guide for the meeting time.', meet);
      if (!received) {
        el('p', site.crew, meet);
        link(meet, 'Directions to lake parking', pin);
      }
      if (e.host || e.message) {
        const welcome = el('blockquote', '', meet);
        if (e.host) el('strong', e.host, welcome);
        if (e.message) el('p', e.message, welcome);
      }
      const kit = chapter(
        'Need gear or tanks?',
        site.shop,
        'Call ahead to reserve your gear. Pick it up before you head to the lake.',
      );
      shortcut('to-gear', kit);
      el('p', site.address, kit);
      link(kit, 'Directions to the shop', directions(site.shop + ', ' + site.address));
      el('a', site.phone, kit).href = 'tel:+1' + site.phone.replaceAll('-', '');
      const park = chapter('At the park', 'Passes & parking', site.access);
      if (received) link(park, 'Lake parking · ' + site.meeting, pin);
      link(park, site.passLabel, site.park);
      const route = chapter(
        'At the water',
        e.goal === 'To discuss' ? 'Choosing a route' : e.goal,
        site.route[e.goal],
      );
      shortcut('to-dive', route);
      const goal = e.goal;
      if (goal !== 'Shore orientation') el('p', night ? site.afterDark : site.conditions, route);
      const values = chapter(
        'At the briefing',
        'Proposed dive',
        'We’ll review conditions and agree on our limits together at the lake.',
      );
      let units = e.system;
      const conflict = Outing.issue(e.profile);
      if (conflict) el('p', conflict + ' Ask your guide for a corrected link.', values, 'notice');
      // JB-112. Let guests choose their units before reading any limits.
      const toggle = el('button', '', values, 'outline');
      toggle.id = 'guest-units';
      const feedback = el('span', '', values, 'unit-status');
      feedback.setAttribute('role', 'status');
      const grid = el('dl', '', values);
      grid.hidden = !!conflict || !Object.keys(e.profile).length;
      const timing = e.swim ? el('div', '', values, 'swim-card') : null;
      function redraw() {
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
            for (const { elapsed, stage, depth } of Itinerary.schedule(e.swim, units)) {
              const row = el('li', '', list, 'swim-time');
              el('strong', elapsed + ' · ', row);
              el('span', stage, row);
              if (depth) el('div', depth, row);
            }
        }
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
      toggle.hidden = grid.hidden;
      if (!grid.hidden) redraw();
      toggle.onclick = () => {
        if (conflict) return;
        units = units === 'US' ? 'SI' : 'US';
        redraw();
        feedback.textContent =
          units === 'SI' ? 'Depths in metres. Pressures in bar.' : 'Depths in feet. Pressures in psi.';
      };
      const landmarks = chapter('Around the cove', 'Get your bearings', site.landmarks);
      const chart = el('div', '', landmarks, 'atlas');
      repaint = globalThis.CoveAtlas?.tour(chart, goal, level());
      const team = chapter(
        'Buddy check',
        'Before we get wet',
        'We’ll pair up, check our gear and practice signals. Speak up if anything feels off. Anyone can call the dive.',
      );
      el('p', site.safety, team);
      link(team, site.rulesLabel, site.rules);
      const after = chapter(
        'After the dive',
        'Back on shore',
        'Back at the cars, we’ll count everyone in and get warm. Open MySSI to log the site' +
          (received && e.leader ? ' and add ' + Outing.buddyName(e) + ' as a buddy.' : '.'),
      );
      if (!received && e.leader) el('p', 'Example buddy · ' + Outing.buddyName(e), after, 'fine');
      const log = el('button', 'MySSI codes', after, 'primary wide');
      log.onclick = () => $('codes').click();
    }
    return { display, refreshMap };
  }

  // Prompts for the guide only. Never interpolate a guest message into spoken copy.
  function script(site, plan, team) {
    const conditions = dark(site, plan) ? site.afterDark : site.conditions;
    const conflict = Outing.issue(plan.profile);
    const values = Object.entries(Outing.fields)
      .map(([key, [label]]) => {
        const value = plan.profile[key];
        const unit = plan.system ? Outing.unit(key, plan.system) : value?.[1];
        return label + ' · ' + (value ? Outing.display(value, unit) + ' ' + unit : 'Confirm with team');
      })
      .concat(plan.swim ? Outing.timeline(plan.swim, plan.system) : [])
      .join('\n');
    return [
      {
        title: 'Welcome',
        think: 'Smile. Breathe. Introduce yourself and your team.',
        say:
          'Hey everyone, welcome to ' +
          site.name +
          '! Let’s go around. What’s your name, and what would make this a great dive for you?',
        hype:
          plan.goal === 'Truck & trailer'
            ? 'If you see four wheels pointing up, you’ve beaten me to it!'
            : 'Look closely between the rocks. Sometimes the first thing you see is a pair of whiskers.',
      },
      {
        title: 'Get our bearings',
        think: 'Point out the entry and exit. Tap Show group before turning the phone.',
        say:
          site.landmarks +
          ' ' +
          site.route[plan.goal] +
          (plan.swim
            ? ' We’ve penciled in ' +
              plan.profile.duration[0] +
              ' minutes from descent to surface. That includes our stop.'
            : '') +
          ' Can somebody trace our way back on the map?',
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
              'Resolve every blank. Check altitude settings, gas analysis and computers. Confirm each buddy pair’s turn pressure and reserve. Ask who needs to turn first.',
            say: 'Let’s compare the proposal with what each of us is carrying. I’ll read through the numbers. If one of yours is different, stop me there. What might make us turn sooner?',
            plan: values,
          },
      {
        title: 'Buddy teams',
        think:
          team === 'With a sweep'
            ? 'Introduce the sweep. Check their position and handoff.'
            : team === 'No sweep'
              ? 'Identify the last pair and who will account for them.'
              : 'Decide whether to assign a sweep. Confirm who will account for the last pair.',
        say: 'Let’s name each buddy pair and walk through our order in the water. Who’s beside you? Who’s ahead of you? Anyone can call the dive at any time.',
      },
      {
        title: 'Check in',
        think: 'Pause. Look around the group. Give people a chance to speak to you privately.',
        say: 'Before we gear up, is there anything you’d like to go over one on one? I’ll stick around after the briefing.',
        hype: 'You know what I like about limited visibility? You slow down enough to notice the little stuff.',
      },
      {
        title: 'Signals & separation',
        think:
          'Demonstrate signals and wait for each person to repeat them. Explain the agreed separation procedure and rally point.',
        say: 'Show me OK, stop, turn and up. How will you tell your buddy how much gas you have? Now walk me through our separation plan. If you lose sight of your buddy, what will you do first? Where will we meet?',
      },
      {
        title: 'The turn',
        think: 'Confirm light signals, dive flag coverage, gas checks and the plan for an early return.',
        say: 'When we turn, how will we let everyone know? If one pair heads back early, who stays with each part of the group?',
        visual: 'objective',
      },
      {
        title: 'Coming back up',
        think: 'Agree on the ascent, stop and exit for this dive. Check the plan with each buddy pair.',
        say: 'Let’s talk through the trip back up. Where are we stopping, for how long, and how will we stay together? Who can point out our way out and the backup exit?',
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
  function cueLabel(key) {
    return { say: 'SAY', think: 'THINK / DO', plan: 'CHECK TOGETHER', hype: 'OPTIONAL · SAY' }[key];
  }
  return { when, dark, mount, script, cueLabel };
})();
