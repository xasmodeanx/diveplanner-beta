// One reader-paced script. Each row names a shot, a map landmark, the speaker,
// the line, the next action, an optional sound and a description for text mode.
const CoveStory = [
  ['meet', 0, 'Wink', 'Who’s ready to go diving?!', 'I’m in!', 'cheer', 'Wink waves from the parking lot.'],
  [
    'pair',
    0,
    'Bubbles',
    'This is Wink. He’s the reason I love diving Pueblo.',
    'Next',
    'hm',
    'The two buddies get ready at the pullout.',
  ],
  [
    'october',
    0,
    'Bubbles',
    'I was brand new when Wink invited me diving one cold October. I didn’t own a drysuit.',
    'Next',
  ],
  ['deal', 0, 'Wink', 'I said, “If you wear a wetsuit, I’ll wear a wetsuit!”', 'Next'],
  ['catch', 0, 'Bubbles', 'Took me a few months to find out he always wears a wetsuit.', 'Next', 'oh'],
  ['laugh', 0, 'Wink', 'Well, it worked, didn’t it?', 'To the water', 'chuckle'],
  [
    'inlet',
    1,
    'Bubbles',
    'See where the two banks come together? That’s the V.',
    'See the point',
    null,
    'The two banks of the inlet form a V.',
  ],
  [
    'point',
    2,
    'Wink',
    'See them waving? That’s the cliff just east of the V.',
    'Into the V',
    null,
    'Three people wave from the bluff.',
  ],
  [
    'float',
    1,
    'Bubbles',
    'Ready to see what’s under those ripples?',
    'Dive in',
    null,
    'Bubbles signals down. Wink gives the OK sign.',
  ],
  [
    'sink',
    1,
    'Bubbles',
    'The deeper we go, the darker it gets. See Wink’s red fins?',
    'Follow Wink',
    'dive',
    'You hold a flashlight in your black glove and follow Wink’s red fins.',
  ],
  ['check', 5, 'Wink', 'All good?', 'I’m OK', null, 'Wink gives you the OK sign. Bubbles waits beside him.'],
  [
    'okay',
    5,
    'Wink',
    'All three of us. Let’s go!',
    'Along the wall',
    'ok',
    'You return the signal with a black-gloved hand.',
  ],
  [
    'wall',
    5,
    'Bubbles',
    'On my first dive here I could barely see a thing. We had to go slow and stay close.',
    'Closer to the rocks',
    null,
    'Your beam lights the rock wall beside the inlet.',
  ],
  [
    'shells',
    3,
    'Bubbles',
    'Those little black shells? Freshwater clams.',
    'Look closer',
    null,
    'Black shells cluster in the silt.',
  ],
  [
    'claws',
    3,
    'Wink',
    'Look at this guy. He’s ready to take on all three of us!',
    'Keep swimming',
    null,
    'A crayfish raises its claws.',
  ],
  [
    'shadow',
    3,
    'Wink',
    'Stop. See that shadow between the rocks?',
    'Look closer',
    null,
    'Wink holds up an open palm. Something stirs between two stones.',
  ],
  [
    'fish',
    3,
    'Bubbles',
    'That shadow has whiskers!',
    'Watch it go',
    null,
    'A catfish stirs between the rocks.',
  ],
  [
    'away',
    3,
    'Wink',
    'That’s why I love limited visibility. You slow down and you start noticing things.',
    'Follow Wink',
    'fin',
    'The catfish turns away.',
  ],
  [
    'pass',
    5,
    'Wink',
    'See where the rock drops away?',
    'Follow the wall',
    null,
    'You pass a dark curve tucked against the rock on your left.',
  ],
  [
    'dim',
    5,
    'Bubbles',
    'It’s like twilight down here, isn’t it?',
    'Sweep the slope',
    null,
    'Your beam cuts through the twilight.',
  ],
  [
    'beam',
    5,
    '',
    'Something catches the edge of your light.',
    'What’s that?',
    null,
    'A curved shape breaks the outline of the rocks.',
  ],
  [
    'tire',
    4,
    'Bubbles',
    'Is that a tire?',
    'Follow the axle',
    null,
    'You point at the wheel. Bubbles looks over.',
  ],
  ['axle', 4, 'Bubbles', 'Wait a minute. That’s a whole truck!', 'Next', 'fanfare', 'Four wheels face up.'],
  ['joke', 4, 'Wink', 'Now THAT’S a parking job.', 'Take a closer look', null, 'The wheels are facing up.'],
  [
    'trailer',
    4,
    'Bubbles',
    'And a trailer! It’s folded right over the truck.',
    'Circle the wreck',
    null,
    'A second frame rests over the upside-down pickup.',
  ],
  [
    'circle',
    4,
    '',
    'In the beam of your light, you can see the cab and the bed of the pickup.',
    'Head back',
    null,
    'The light picks out the cab beneath the trailer.',
  ],
  ['sweep', 5, '', 'A second light crosses yours and circles twice on the wall.', 'Turn around'],
  [
    'loose',
    5,
    'Bubbles',
    'How did I swim right past that?!',
    'Next',
    null,
    'You and Bubbles dip back down. Wink shines his light on a loose tire leaning against the rock.',
  ],
  ['buddy', 5, 'Wink', 'Good thing you brought a buddy!', 'Look down the slope'],
  [
    'return',
    3,
    'Bubbles',
    'The wind’s blown half the picnic area down here.',
    'Visit our little friend',
    null,
    'A crushed can and an old fishing pole lie beside an overturned camp chair.',
  ],
  [
    'friend',
    3,
    'Wink',
    'This little guy still thinks he owns the place.',
    'Back to the V',
    null,
    'The crayfish is still there.',
  ],
  ['hover', 1, 'Wink', 'Best seat in the lake.', '3 minutes later', null, 'The three of you hover together.'],
  [
    'rise',
    1,
    'Bubbles',
    'All good back there?',
    'I’m OK',
    null,
    'Bubbles gives you the OK sign. Wink waits beside him.',
  ],
  [
    'sun',
    1,
    'Bubbles',
    'Look how bright it gets on the way back up!',
    'Surface',
    'ok',
    'You signal OK. Bubbles and Wink both give a thumbs-up as you head for the surface.',
  ],
  [
    'oct',
    1,
    'Bubbles',
    'You know, I almost didn’t come out here that first October.',
    'Next',
    'shore',
    'You surface with your buddies.',
  ],
  ['punch', 1, 'Wink', 'Good thing I brought my wetsuit.', 'Next', 'chuckle'],
  [
    'end',
    1,
    'Bubbles',
    'Yeah. Good thing you did.',
    'Explore the cove',
    null,
    'The cove comes into view from above.',
  ],
];
// Public links carry no outing state. Use only bounded named shots or a
// validated orbit (eye, aim, pool elevation in local feet, water and lighting).
const CoveLink = {
  parse(hash) {
    if (hash === '#adventure') return { adventure: true };
    if (/^#place-[0-6]$/.test(hash)) return { place: Number(hash.at(-1)) };
    if (!/^#view=(-?\d{1,4}(?:\.\d{1,2})?,){7}[012],[01](?:@[0-5])?$/.test(hash)) return null;
    const [orbit, focus] = hash.slice(6).split('@'),
      values = orbit.split(',').map(Number),
      [x, y, z, a, b, c, p] = values;
    if (
      p < Site.level.min ||
      p > Site.level.max ||
      Math.max(Math.abs(a), Math.abs(c)) > 800 ||
      Math.abs(b) > 360 ||
      Math.hypot(x - a, y - b, z - c) > 1901 ||
      Math.hypot(x - a, y - b, z - c) < 3.9 ||
      y < b - 65
    )
      return null;
    return { values, place: focus === undefined ? -1 : Number(focus) };
  },
};

// A landmark can appear on both legs of the dive. Use the current shot
// so Back, resume and the shorter tour all pick up the right phase.
const divePhase = {
  meet: 'Gearing up',
  pair: 'Gearing up',
  october: 'Gearing up',
  deal: 'Gearing up',
  catch: 'Gearing up',
  laugh: 'Gearing up',
  inlet: 'Entry',
  point: 'Entry',
  float: 'Entry',
  sink: 'Descent',
  check: 'Descent',
  okay: 'Descent',
  wall: 'Descent',
  shells: 'Bottom',
  claws: 'Bottom',
  shadow: 'Bottom',
  fish: 'Bottom',
  away: 'Bottom',
  pass: 'Bottom',
  dim: 'Bottom',
  beam: 'Bottom',
  tire: 'Bottom',
  axle: 'Bottom',
  joke: 'The truck',
  trailer: 'The truck',
  circle: 'The turn',
  sweep: 'Return',
  loose: 'Return',
  buddy: 'Return',
  return: 'Return',
  friend: 'Return',
  hover: 'Safety stop',
  rise: 'Ascent',
  sun: 'Ascent',
  oct: 'Surface',
  punch: 'Surface',
  end: 'Surface',
};

function createAdventure($, reduced, onLeave) {
  const neutral = {
    meet: 'The parking bays are on the lake side of the bend in Picnic Road.',
    wall: 'Your beam lights the east wall of the inlet.',
    shadow: 'Something stirs between two stones.',
    check: 'Two divers check in underwater.',
    okay: 'An OK signal.',
    float: 'At the surface of the V.',
    sun: 'Sunlight filters through the ripples as you swim up.',
    sink: 'Your light cuts through the green as the water gets darker.',
    rise: 'The shoreline is getting closer.',
    dim: 'The light fades with depth.',
    beam: 'Something catches the edge of your light.',
    loose: 'Back down the slope, a loose tire leans against the rock.',
    tire: 'A tire rests on the slope.',
    axle: 'An upside-down pickup comes into view.',
    oct: 'Back in the inlet.',
    end: 'The cove from above.',
  };
  const dialog = $('cinema'),
    sound = typeof createCoveSound === 'function' ? createCoveSound($) : null;
  const guideOnly = new Set([
    'pair',
    'october',
    'deal',
    'catch',
    'laugh',
    'check',
    'okay',
    'joke',
    'rise',
    'punch',
    'buddy',
  ]);
  let driver,
    scene,
    index = 0,
    free = false,
    plain = false,
    saved = null;
  const canceled = () => !dialog.open;
  function dialogue() {
    const [key, , speaker, line, , , alt] = CoveStory[index];
    if (key === 'hover') {
      const depth = $('display-units').value === 'SI' ? 'about 5 m' : Site.safety.feet + ' ft';
      const hold = 'We’ll stay at ' + depth + ' for ' + Site.safety.seconds / 60 + ' minutes.';
      return { key, speaker, line: plain ? hold : hold + ' ' + line, alt, moon: false };
    }
    const moon = key === 'sun' && document.body.classList.contains('moonlit');
    return { key, speaker, line: moon ? 'I can see moonlight again!' : line, alt, moon };
  }
  function advance(n, restore) {
    if (n < 0) return;
    if (n === CoveStory.length) return exit(true);
    if (plain) {
      const step = n < index ? -1 : 1;
      while (guideOnly.has(CoveStory[n][0])) n += step;
    }
    index = n;
    const { key, speaker, line, alt, moon } = dialogue();
    const [, , , , action, sfx] = CoveStory[index];
    const voice = plain ? '' : speaker;
    $('talker').textContent = voice;
    $('dive-phase').textContent = divePhase[key];
    $('face').hidden = !voice || !globalThis.CoveCels?.portrait($('face'), voice === 'Wink', key);
    // Let the guest see the wreck in silence. Keep the description for audio
    // and reading. Let Bubbles make the discovery before the fish is named.
    // The second lamp stops moving. Its unspeaking caption must still
    // explain the turn after resume or a change to reduced motion.
    $('lines').classList.toggle('quiet', !!driver && key === 'circle');
    const describe = !driver || !globalThis.CoveCels?.ready;
    const spoken = describe && alt ? (key === 'fish' ? line + ' ' + alt : alt + ' ' + line) : line;
    $('speech').textContent = plain
      ? moon
        ? 'Moonlight ripples overhead.'
        : key === 'hover'
          ? line
          : neutral[key] || alt || line
      : spoken;
    $('visual-cue').textContent = !describe && alt && !plain ? alt : '';
    const next =
      (reduced.matches || !driver) && key === 'fish'
        ? 'Next'
        : (reduced.matches || !driver) && key === 'trailer'
          ? 'Another angle'
          : action;
    $('advance').textContent =
      (plain && key !== 'sweep' && key !== 'hover' && index < CoveStory.length - 1 ? 'Next' : next) + ' ›';
    $('prev-beat').disabled = !index;
    if (!index && document.activeElement === $('prev-beat')) $('advance').focus();
    driver?.go(key, restore);
    sound?.cue(key, plain && key === 'meet' ? null : sfx);
  }
  // A late sheet should refresh this line without replaying sound or resetting the camera.
  $('diver-cels').addEventListener('load', () => {
    if (!dialog.open || free || plain || !driver || !globalThis.CoveCels?.ready) return;
    const { key, speaker, line, alt } = dialogue();
    $('face').hidden = !speaker || !CoveCels.portrait($('face'), speaker === 'Wink', key);
    $('speech').textContent = line;
    $('visual-cue').textContent = alt || '';
  });
  function start(world, bookmark, swimming, hide, water, anchor) {
    if (dialog.open) return;
    free = swimming;
    scene = world;
    plain = hide;
    saved = bookmark;
    $('swim-hud').hidden = !free;
    $('swim-nav').hidden = !free;
    $('rails').hidden = $('lines').hidden = free;
    $('audio-toggle').hidden = free || !sound;
    dialog.classList.toggle('roaming', free);
    dialog.showModal();
    driver = world?.cinematic?.($, free, reduced, plain, water, anchor);
    dialog.classList.toggle('reading', !driver);
    if (free) {
      if (!driver) return exit();
      $('leave-swim').focus();
    } else {
      const entry = bookmark?.index || 0;
      index = entry;
      advance(entry, plain ? null : bookmark?.shot);
      $('advance').focus();
    }
  }
  function exit(done = false) {
    if (canceled()) return;
    sound?.stop();
    const shot = driver?.end();
    driver = null;
    dialog.close();
    const place = free ? (shot?.place ?? -1) : done ? -1 : CoveStory[index][1];
    onLeave(place, free ? saved : done ? null : { index, shot }, done, shot, free);
  }
  $('prev-beat').onclick = () => advance(index - 1);
  $('advance').onclick = () => advance(index + 1);
  $('exit-beat').onclick = $('leave-swim').onclick = () => exit();
  dialog.oncancel = (e) => {
    e.preventDefault();
    exit();
  };
  dialog.onkeydown = (e) => {
    if (free) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (!e.repeat) advance(index + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  };
  return {
    start,
    exit,
    loss() {
      if (dialog.open) {
        driver?.end();
        driver = null;
        if (free) exit();
        else {
          scene = null;
          dialog.classList.add('reading');
          advance(index);
        }
      }
    },
  };
}
