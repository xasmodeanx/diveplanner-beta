// A guest-paced set of views, separate from the route and the worksheet.
// The scene owns the render loop. Only this dialog owns the sound.
globalThis.createJourney = function createJourney($, scene, pause, reduced) {
  const dialog = $('outing-trip'),
    picture = $('trip-frame'),
    sound = $('trip-sound');
  let page = 0,
    view = 0,
    skipped = false,
    trip,
    audio;
  const steps = [
    [
      'Picnic Road',
      'Bubbles',
      'Your guide picks the meeting spot. For this little tour, let’s start at the bend in Picnic Road.',
      'Find the inlet',
    ],
    [
      'The inlet',
      'Wink',
      'See that V in the shore? That’s the inlet. Ask your guide where you’ll get in on the day.',
      'Down to the water',
    ],
    [
      'At the surface',
      'Bubbles',
      'I remember looking back at that point from the water. It’s just east of the inlet.',
      'Slip underwater',
    ],
    [
      'Below the ripples',
      'Wink',
      'See those white fins? That’s Bubbles. I can pick him out anywhere.',
      'Look among the rocks',
    ],
    [
      'Among the rocks',
      'Bubbles',
      'Think that’s a shadow? Take a look at the whiskers.',
      'Take a closer look',
    ],
    [
      'A catfish up close',
      'Wink',
      'There’s our local! Want to hunt for the truck here, even if your group skips the wreck?',
      'Hunt for the truck',
    ],
    [
      'Find the wheels',
      'Bubbles',
      'Which view gives away the pickup? Look for a circle among the rocks.',
      'Next view',
    ],
    [
      'The upside-down pickup',
      'Wink',
      'There she is! See how the trailer folds over the upside-down pickup?',
      'Back to the surface',
    ],
    [
      'Daylight again',
      'Wink',
      'There’s the inlet again. I love that first look at shore after a swim.',
      'Back to the cars',
    ],
    [
      'Two buddies, two stories',
      'Bubbles',
      'I came for the truck. I’m still thinking about that catfish. What would you tell your buddy?',
      'Finish',
    ],
  ];
  function silence() {
    const active = audio;
    audio = null;
    sound.setAttribute('aria-pressed', 'false');
    sound.textContent = 'Sound off';
    if (active) {
      active.gain.disconnect();
      active.ctx.close().catch(() => {});
    }
  }
  // Filtered noise with a soft swell. Generate locally on an explicit gesture.
  async function listen() {
    if (audio) return silence();
    let ctx;
    try {
      ctx = new AudioContext();
      const gain = ctx.createGain();
      audio = { ctx, gain };
      sound.textContent = 'Starting sound…';
      await ctx.resume();
      if (audio?.ctx !== ctx) return;
      const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (0.6 - 0.39 * Math.cos((2 * Math.PI * i) / data.length));
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      audio.filter = filter;
      filter.frequency.value = page >= 3 && page <= 7 ? 360 : 1250;
      gain.gain.value = 0.085;
      src.buffer = noise;
      src.loop = true;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      sound.textContent = 'Sound on';
      sound.setAttribute('aria-pressed', 'true');
    } catch {
      if (ctx && audio?.ctx !== ctx) return;
      silence();
      sound.textContent = 'Sound unavailable';
    }
  }
  function exit() {
    if (!trip) return;
    silence();
    trip.end();
    trip = null;
    dialog.close();
  }
  function turn(index, answer = '') {
    page = index;
    if (page === steps.length) return exit();
    const [title, speaker, line, action] = steps[page];
    $('trip-count').textContent = page + 1 + ' / ' + steps.length;
    $('trip-title').textContent = title;
    $('trip-speaker').textContent = speaker + '   ';
    $('trip-line').textContent = line;
    $('trip-next').textContent = action;
    $('trip-back').disabled = page === 0;
    $('trip-home').hidden = page !== 6;
    if (page <= 7) skipped = false;
    $('trip-spot').hidden = page !== 6;
    $('trip-reveal').hidden = page !== 5 && page !== 6;
    $('trip-result').textContent = answer || (page === 6 ? 'View ' + (view + 1) + ' of 3' : '');
    if (audio?.filter)
      audio.filter.frequency.setTargetAtTime(
        page >= 3 && page <= 7 ? 360 : 1250,
        audio.ctx.currentTime,
        0.25,
      );
    trip.show(page, view, reduced.matches, speaker === 'Wink', $('trip-face'));
    if (page !== 6 || !answer) $('trip-title').focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }
  $('trip-next').onclick = () => {
    if (page === 6) {
      view = (view + 1) % 3;
      turn(6);
    } else turn(page + 1);
  };
  $('trip-back').onclick = () => turn(skipped && page === 8 ? 6 : page - 1);
  $('trip-home').onclick = () => {
    skipped = true;
    turn(8);
  };
  $('trip-spot').onclick = () => {
    if (view === 1) turn(7, 'You found it!');
    else turn(6, 'No wheels in view ' + (view + 1) + '. Try another angle.');
  };
  $('trip-reveal').onclick = () => turn(7);
  sound.hidden = typeof AudioContext === 'undefined';
  sound.onclick = listen;
  dialog.oncancel = (e) => {
    e.preventDefault();
    exit();
  };
  $('trip-exit').onclick = exit;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) exit();
  });
  window.addEventListener('pagehide', exit);
  reduced.addEventListener('change', exit);
  $('trip-open').onclick = () => {
    if (trip || $('trip-open').hidden) return;
    pause();
    view = 0;
    dialog.showModal();
    trip = scene.visit(picture);
    turn(0);
  };
  return { exit };
};

// World feet, x east and z south. These are camera compositions. No trail,
// entry point or underwater bearing is inferred from the connecting shots.
globalThis.visitShots = function visitShots(marks, grid, y) {
  const { parking: p, inlet: i, bluff: b } = marks;
  const h = grid.surface(p.x, p.z);
  const road = [
    [p.x - 65, h + 95, p.z - 94],
    [p.x + 13, h, p.z + 22],
  ];
  const truck = [
    [27, 18, 54],
    [-2, 9, 38],
  ];
  return [
    road,
    [
      [i.x - 80, y + 140, i.z - 91],
      [i.x + 12, y, i.z + 16],
    ],
    [
      [-153, y + 2, 10],
      [b.x, y + 4, b.z],
    ],
    [
      [-153, y - 2, 2],
      [-153, y - 5, -7],
    ],
    [
      [-87, grid.surface(-90, 34) + 4, 41],
      [-90, grid.surface(-90, 34) + 0.25, 34],
    ],
    [
      [-89, grid.surface(-90, 34) + 1.5, 37],
      [-90, grid.surface(-90, 34) + 0.25, 34],
    ],
    [
      [
        [-36, 25, 60],
        [-42, 21, 40],
      ],
      [
        [11, 16, 65],
        [-3, 11, 39],
      ],
      [
        [18, 17, 49],
        [31, 10, 36],
      ],
    ],
    truck,
    [
      [-154, y + 9, 13],
      [i.x, y + 5, i.z],
    ],
    [
      [p.x + 49, h + 73, p.z + 98],
      [p.x, h, p.z],
    ],
  ];
};
