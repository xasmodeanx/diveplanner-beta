// JB-201–203. Private guide prompts, based on the SSI briefing and guiding
// evaluation forms used in the course. Only the selected validated edition enters.
function createPresenter($, el) {
  'use strict';
  const dialog = $('cards'), article = dialog.querySelector('article');
  const saved = new Map();
  const say = text => ['say', 'Say', text];
  const doNow = text => ['think', 'Check', text];
  const full = text => ['plan', '3 points each', text];
  const critical = text => ['hype', 'Critical · A score of 0 or 1 fails the evaluation', text];
  function sequence(e, post) {
    const example = e === Juniper.standard;
    const v = Outing.guestValues(e.profile, e.system, e.swim);
    for (const key of ['depth','start','turn','reserve'])
      if (v[key].startsWith('≈')) v[key] = e.profile[key].join(' ') + ' (' + v[key] + ')';
    const turn = (e.swim ? Itinerary.describe(e.swim).stages[3].min : +e.profile.duration[0] / 2) + ' min';
    const goal = e.goal;
    const night = DiveGuide.dark(Juniper, e);
    const gas = 'Start ' + v.start + ' · Turn ' + v.turn + ' · Reserve ' + v.reserve;
    const bounds = v.depth + ' · ' + v.duration + ' · O₂ ' + v.oxygen;
    const guiding = ['plan', 'SSI guiding · 15 criteria × 3', '30/45 minimum across the whole outing.'];
    if (post) return [
      ['Everyone back',
        doNow('Count divers by name and buddy pair. Check that everyone is out, warm and feeling well. Resolve concerns before packing up.'),
        say('How did you feel on the dive? Did anything make you uncomfortable?'),
        guiding,
        critical('Losing group control, missing diver or buddy checks, missing gas checks or failing to recognize and resolve problems.'),
        full('Stay professional, address every concern and keep the group involved through the finish.')],
      ['Talk through the dive',
        say('We planned for ' + goal + '. What did you notice? What worked well with your buddy?'),
        doNow('Compare actual computer readings and remaining gas with the plan. Ask what you would change together.'),
        full('Give specific, encouraging feedback. Offer two concrete reasons to keep diving over the outing, such as another wall dive to work on trim and a wildlife dive to practice slow approaches.')],
      ['Verify every log',
        say('Let’s log Juniper Breaks together. Use your own depth and time.'),
        doNow('MySSI · Site ' + Juniper.siteCode + '. Check each diver’s entry and answer questions.'),
        full('Supervise and verify every log by signature, stamp or QR code.')]
    ];
    const interest = {
      'Truck & trailer': 'Look for the wheels of the upside-down truck. We’ll stay outside the wreck.',
      'East wall': 'Watch the gaps between the rocks for crayfish.',
      Wildlife: 'Watch for crayfish and clam shells. Leave them where you find them.',
    };
    const cards = [
      ['Welcome the group',
        say('Welcome to Juniper Breaks. I’m your guide. Stay with your buddy, keep me in sight and tell me if anything feels off. Anyone can end the dive.'),
        doNow((example ? Juniper.crew + '. ' : '') + 'Introduce yourself and the team. Ask about experience, qualifications, recent dives, equipment and concerns.'),
        full('SSI briefing · 16 criteria × 3 · Pass at 32/48. State your role and expectations. A 0 or 1 on any critical criterion fails the briefing regardless of total.')],
      ['Read the cove',
        say('That V below the pullout is our inlet. The East Wall leads toward the truck and trailer. ' + interest[goal]),
        doNow('Point out the actual landmarks. Check visibility, temperature, wind, boat traffic and access. Explain how today’s conditions affect the route or the decision to dive.'),
        critical('Conditions and dive plan. Match the plan to today’s water and this group.'),
        full('Identify the site’s defining features and give everyone something specific to look for.')],
      ['Entry, route and exit',
        say('This is a ' + (night ? 'night ' : '') + 'shore dive in freshwater at altitude. ' + Juniper.route[goal] + ' We’ll exit at the V and regroup at the pullout.'),
        say((e.system === 'SI' ? Juniper.safety.replace('100 feet','30.48 metres') : Juniper.safety) +
          ' Watch for cold layers and low visibility.' + (night ? ' We’ll check lights and practice light signals.' : '')),
        full('Show the footing, entry and exit. Explain dive type, route in order and precautions for every local hazard.')],
      ['Depth and time',
        say('Our maximum depth is ' + v.depth + '. Total time is ' + v.duration + ' from descent until we surface, including the stop.'),
        doNow('Elevation ' + v.altitude + ' · O₂ ' + v.oxygen + '. Verify gas, computers, altitude settings and prior dives. Agree on the ascent and stop.'),
        full('Set limits everyone can meet. Check qualifications, comfort and the most restrictive computer.')],
      ['Gas and signals',
        say(gas + '. Turn at ' + turn + ' or turn pressure, whichever comes first. Show me your pressure signal. Tell me when you reach turn pressure or need to go back sooner. We’ll surface with reserve intact.'),
        doNow('Check fills. Demonstrate pressure reports, turn, low gas and out of gas. Have everyone respond.'),
        critical('Gas management. Give a clear, workable policy.'),
        full('Explain start, turn and reserve and review the gas signals together.')],
      ['Buddies and control',
        say('Keep your buddy close. Watch my pace and pass signals back. Show me how you’ll signal OK, stop, trouble, up, down and end the dive.'),
        doNow('Approve each pair by experience, gas use and preferences. Assign order, positions, spacing, flag and regroup points.'),
        full('Explain how you will control the group, confirm every buddy team and verify responses to every signal you’ll use.')],
      ['Separation and recall',
        say('Let’s go over what to do if you lose your buddy and how we’ll call everyone back.'),
        doNow('Explain the agreed search, time limit, reunion and notification procedure. Demonstrate today’s recall signal, response and meeting point.'),
        full('Ask each pair to repeat both procedures and show how they’ll respond.')],
      ['Emergency response',
        say('The emergency action plan and oxygen are in our vehicle at the pullout. Let me show you which vehicle and who’s leading the response.'),
        doNow('No entry without the plan and working O₂. Show first aid and working communications. Name the lead, caller, equipment runner and person meeting EMS.'),
        critical('Emergency procedures. A missing, inaccurate or unsafe emergency plan fails.'),
        critical('Emergency equipment. Missing equipment or incorrect locations can fail the briefing.'),
        full('Name the response lead. Explain how to raise the alarm, call 911 and what each diver does. Have the group repeat their roles. Answer questions, check buddies and count in.')]
    ];
    if (e.swim) cards.splice(4, 0, ['Timed swim', ...Outing.timeline(e.swim, e.system).map(say)]);
    cards.push(['In the water',
      ['plan', goal, bounds + ' · Turn by ' + turn + ' or ' + v.turn + ' · Reserve ' + v.reserve],
      critical('Control the group. Locate every diver and check buddy contact. Check all gauges often. Spot and solve problems.'),
      doNow('Lead by example. Use two control aids. Calm stress early. Show everyone a highlight.'),
      guiding]);
    return cards;
  }
  function overflow() {
    const more = article.scrollHeight - article.clientHeight - article.scrollTop >= 3;
    $('cue-more').hidden = !more;
    $('cue-next').hidden = more;
  }
  article.onscroll = overflow;
  new ResizeObserver(overflow).observe(article);
  $('cue-more').onclick = () => {
    article.scrollTop += article.clientHeight * 0.8;
    overflow();
    article.focus({preventScroll:true});
  };
  function open(edition, post) {
    const cards = sequence(edition, post);
    const key = post ? 'Post-Dive' : 'Pre-Dive';
    let index = saved.get(key)?.index ?? 0;
    $('cue-source').textContent = edition === Juniper.standard ? 'Example dive · ' + edition.goal :
      'Proposed · ' + DiveGuide.when(edition) + ' · ' + edition.meet;
    // JB-111. A fixed offset is precise until a font or viewport reflows.
    // Keep the first fully visible word as an anchor across those changes.
    function remember() {
      const mark = {index, offset:article.scrollTop, width:article.clientWidth, height:article.scrollHeight};
      const top = article.getBoundingClientRect().top;
      const text = document.createTreeWalker($('cue-lines'), NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let count = 0;
      for (let node = text.nextNode(); node; node = text.nextNode(), count++) {
        for (const word of node.data.matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + 1);
          if (range.getBoundingClientRect().top >= top) {
            saved.set(key, {...mark, count, start: word.index});
            return;
          }
        }
      }
      saved.set(key, mark);
    }
    function paint(mark) {
      const [title, ...lines] = cards[index];
      $('cue-step').textContent = key + ' · ' + (index + 1) + ' of ' + cards.length;
      $('cue-heading').textContent = title;
      $('cue-lines').replaceChildren();
      for (const [tone, label, text] of lines) {
        const line = el('p', '', $('cue-lines'), 'script-' + tone);
        el('strong', label, line);
        line.append(text);
      }
      $('cue-back').disabled = index === 0;
      $('cue-next').textContent = index === cards.length - 1 ? 'Finish' : 'Next';
      (mark?.offset ? article : $('cue-heading')).focus({preventScroll:true});
      article.scrollTop = mark?.offset || 0;
      if (mark?.offset && mark.start !== undefined &&
          (mark.width !== article.clientWidth || mark.height !== article.scrollHeight)) {
        const text = document.createTreeWalker($('cue-lines'), NodeFilter.SHOW_TEXT);
        for (let i = 0; i <= mark.count; i++) text.nextNode();
        const range = document.createRange();
        range.setStart(text.currentNode, mark.start);
        range.setEnd(text.currentNode, mark.start + 1);
        article.scrollTop += range.getBoundingClientRect().top - article.getBoundingClientRect().top - 6;
      }
      overflow();
    }
    dialog.oncancel = remember;
    $('end-cards').onclick = () => {
      remember();
      dialog.close();
    };
    $('cue-back').onclick = () => { if (index) { index--; paint(); } };
    $('cue-next').onclick = () => {
      if (index === cards.length - 1) {
        saved.delete(key);
        dialog.close();
      } else { index++; paint(); }
    };
    dialog.showModal();
    paint(saved.get(key));
  }
  $('size-cards').onclick = () => {
    $('size-cards').setAttribute('aria-pressed', dialog.classList.toggle('large'));
    overflow();
  };
  return {open, reset: () => saved.clear()};
}
