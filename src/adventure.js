// One reader-paced script. Each row names a shot, a map landmark, the speaker,
// the line, the next action, an optional sound and a description for text mode.
const CoveStory = [
  [
    'meet',
    0,
    'Wink',
    'Who’s ready to go diving?!',
    'Meet Wink',
    'cheer',
    'Wink arrives at the bend in Picnic Road.',
  ],
  [
    'pair',
    0,
    'Bubbles',
    'This is Wink. He’s the reason I’m still diving.',
    'Next',
    'hm',
    'The two buddies get ready at the pullout.',
  ],
  [
    'october',
    0,
    'Bubbles',
    'He invited me out here one October. I was brand new to diving and didn’t own a drysuit.',
    'Next',
  ],
  ['deal', 0, 'Wink', 'I told him, “If you wear a wetsuit, I’ll wear a wetsuit!”', 'Next'],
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
    'See the folks waving up there? That’s the cliff just east of the V.',
    'Into the V',
    null,
    'The bluff rises above the water.',
  ],
  [
    'float',
    1,
    'Bubbles',
    'Ready to see what’s under those ripples?',
    'Dive in',
    null,
    'At the surface, Bubbles gives the thumbs-down signal to descend.',
  ],
  [
    'sink',
    1,
    'Bubbles',
    'There go those red fins.',
    'Follow Wink',
    'dive',
    'You follow Wink’s red fins into the green.',
  ],
  ['check', 5, 'Wink', 'All good?', 'I’m OK', null, 'Wink turns and gives you the OK signal.'],
  [
    'okay',
    5,
    'Bubbles',
    'We’re good!',
    'Along the wall',
    'ok',
    'You return the signal with a black-gloved hand.',
  ],
  [
    'wall',
    5,
    'Bubbles',
    'On my first dive out here I could barely see a thing.',
    'Closer to the rocks',
    null,
    'The submerged wall beside the inlet fades into green water.',
  ],
  [
    'shells',
    3,
    'Bubbles',
    'Seashells in Colorado. That still gets me.',
    'Look between them',
    null,
    'Pale freshwater clam shells rest on the bottom.',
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
    'The catfish slips into the green.',
  ],
  [
    'dim',
    5,
    'Bubbles',
    'Gets dark pretty quick down here, doesn’t it?',
    'Light it up',
    null,
    'The slope drops into twilight.',
  ],
  [
    'beam',
    5,
    '',
    'Something catches the edge of your light.',
    'What’s that?',
    'lamp',
    'A curved shape breaks the outline of the rocks.',
  ],
  ['tire', 4, 'Bubbles', 'Is that a tire?', 'Follow the axle', null, 'You point at the wheel.'],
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
    'The truck comes into view from the other side.',
  ],
  [
    'return',
    3,
    'Bubbles',
    'Same rocks. Where’d the whiskers go?',
    'Past the shells',
    null,
    'The gap between the rocks is empty.',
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
  [
    'rise',
    5,
    'Wink',
    'All good back there?',
    'I’m OK',
    null,
    'Wink gives the OK signal as the water gets lighter.',
  ],
  [
    'sun',
    1,
    'Bubbles',
    'Look how bright it’s getting.',
    'Surface',
    'ok',
    'You signal OK as the ripples come into view.',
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
    if (/^#place-[0-5]$/.test(hash)) return { place: Number(hash.at(-1)) };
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

function createAdventure($, reduced, onLeave) {
  const neutral = {
    meet: 'The parking bays are on the lake side of the bend in Picnic Road.',
    wall: 'The east wall of the inlet slopes away beneath the surface.',
    shadow: 'Something stirs between two stones.',
    check: 'Two divers check in underwater.',
    okay: 'An OK signal.',
    float: 'At the surface of the V.',
    sun: 'Light filters through the surface.',
    sink: 'The water turns green beneath the surface.',
    rise: 'The shoreline is getting closer.',
    dim: 'The light fades with depth.',
    beam: 'Something catches the edge of your light.',
    tire: 'A tire rests on the slope.',
    oct: 'Back in the inlet.',
    end: 'The cove from above.',
  };
  const dialog = $('cinema'),
    sound = typeof createCoveSound === 'function' ? createCoveSound($) : null;
  let driver,
    scene,
    index = 0,
    free = false,
    plain = false,
    saved = null;
  const canceled = () => !dialog.open;
  function advance(n, restore) {
    if (n < 0) return;
    if (n === CoveStory.length) return exit(true);
    if (plain) {
      const step = n < index ? -1 : 1;
      while ([1, 2, 3, 4, 5, 10, 11, 22, 27, 30].includes(n)) n += step;
    }
    index = n;
    const [key, , speaker, line, action, sfx, alt] = CoveStory[index];
    const voice = plain ? '' : speaker;
    $('talker').textContent = voice;
    $('face').hidden = !voice || !globalThis.CoveCels?.portrait($('face'), voice === 'Wink', key);
    // Let the guest see the wreck in silence. Keep the description for audio
    // and reading. Let Bubbles make the discovery before the fish is named.
    $('lines').classList.toggle('quiet', !!driver && key === 'circle');
    const describe = !driver || !globalThis.CoveCels?.ready;
    const spoken = describe && alt ? (key === 'fish' ? line + ' ' + alt : alt + ' ' + line) : line;
    $('speech').textContent = plain ? neutral[key] || alt || line : spoken;
    $('visual-cue').textContent = !describe && alt && !plain ? alt : '';
    const next =
      (reduced.matches || !driver) && key === 'fish'
        ? 'Next'
        : (reduced.matches || !driver) && key === 'trailer'
          ? 'Another angle'
          : action;
    $('advance').textContent = (plain && index < CoveStory.length - 1 ? 'Next' : next) + ' ›';
    $('prev-beat').disabled = !index;
    if (!index && document.activeElement === $('prev-beat')) $('advance').focus();
    driver?.go(key, restore);
    sound?.cue(index, plain && index < 6 ? null : sfx);
  }
  // A late sheet should refresh this line without replaying sound or resetting the camera.
  $('diver-cels').addEventListener('load', () => {
    if (!dialog.open || free || plain || !driver || !globalThis.CoveCels?.ready) return;
    const [key, , speaker, line, , , alt] = CoveStory[index];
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
    $('fins').hidden = !free;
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
