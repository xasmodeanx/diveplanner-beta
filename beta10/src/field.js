// Each entry names an existing camera and an illustration on the local sheet.
// The caption is complete even when neither graphics path is available.
const FieldBook = (() => {
  const park = 'https://cpw.state.co.us/state-parks/lake-pueblo-state-park';
  const reservoir = 'https://www.usbr.gov/gp/ecao/pueblo/pueblo.html';
  const spots = [
    {
      stop: 4,
      art: 0,
      title: 'The upside-down pickup',
      text: 'A tire makes a perfect circle among all those jagged rocks. Look for the wheels pointing up. See the trailer folded over the top?',
      clue: 'What gives away the bluff?',
      reveal:
        'Look west of the pickup. A pointed shelf sticks out between the truck and the inlet. Find the same point from the East wall.',
    },
    {
      stop: 3,
      art: 1,
      title: 'Whiskers in the shadows',
      text: 'A catfish against dark rock looks a lot like a shadow. Then the shadow grows whiskers.',
      clue: 'Which shapes are boulders?',
      reveal:
        'The broken edges below the fish belong to the rocks. Follow the smooth curve of the belly to the tail.',
    },
    {
      stop: 3,
      art: 2,
      title: 'Two fins on a walleye',
      text: 'Two fins give it away. First comes a row of spines, then a soft fan. Try sketching that outline for your buddy.',
    },
    {
      stop: 3,
      art: 3,
      title: 'A crayfish close-up',
      text: 'The claws get all the attention. Look closer and you’ll see two fine antennae reaching out in front.',
    },
    {
      stop: 1,
      art: 4,
      title: 'The moving V',
      text: 'The two banks meet in a V. In 3D, raise the lake in View options and watch the tip of the V creep inland.',
      clue: 'Where do the junipers stop?',
      reveal:
        'Look for open ground beside the road. The draw is easier to recognize from one visit to the next than any tree we’ve drawn.',
    },
    {
      stop: 0,
      art: 5,
      title: 'The bend in Picnic Road',
      text: 'Picnic Road curves around the parking bays northwest of the inlet. Can you spot the V from the bend?',
      clue: 'Can you place the cars?',
      reveal: 'The cars sit on the lake side of the bend. Check your invitation for the meeting spot.',
    },
    {
      stop: 1,
      art: 6,
      title: 'A marker on the surface',
      text: 'One day a buddy marked the pickup with a buoy. That was for one dive. There may be no marker when you visit.',
      clue: 'What else shares the surface?',
      reveal:
        'The sketch shows a boat and a dive flag. Ask your guide how your group will account for boat traffic.',
    },
  ];
  const stories = [
    {
      stop: 2,
      art: 4,
      title: 'An older sea',
      text: 'A sea once covered this part of Colorado. Its sediment became layers of rock. Pick a pale band on the bluff and follow it to the water.',
      source: ['Park geology', park],
    },
    {
      stop: 1,
      art: 4,
      title: 'Water from two slopes',
      text: 'A drop of snowmelt from the western slope can wind up in this cove. The Fryingpan–Arkansas Project brings water across the Continental Divide.',
      source: ['Reservoir history', reservoir],
    },
    {
      stop: 2,
      art: 5,
      title: 'Before the lake',
      text: 'In January 1974 the reservoir began filling. The town of Swallows once stood in this valley. Trains ran along the Arkansas River long before boats crossed the lake.',
      source: ['Swallows · Pueblo West', 'https://www.pueblowestmetro.us/322/History'],
    },
    {
      stop: 4,
      art: 0,
      title: 'A wheel at a time',
      text: 'Even divers who know this cove can miss the truck. In murky water, a whole pickup can shrink to a single wheel.',
    },
    {
      stop: 1,
      art: 6,
      title: 'Above the bubbles',
      text: 'A boat passes overhead. A fishing line disappears into the water. Ask your guide about traffic, lines, the dive flag and keeping mussels off your gear.',
      source: ['Park activities', park + '/lake-pueblo-state-park-park-highlights'],
    },
    {
      stop: 0,
      art: 5,
      title: 'The road home',
      text: 'On the ride home, which story will you tell first? If you’re driving north toward Monument Hill or west over Monarch Pass, the road takes you higher after the dive. Talk through that climb with your guide before you get in the water.',
    },
  ];
  return { spots, stories };
})();
if (typeof module !== 'undefined') module.exports = FieldBook;

function createFieldGuide(byId, visit, leave) {
  const { spots, stories } = FieldBook;
  const turn = byId('story-play');
  const bonus = byId('bonus');
  let pages, index, timer;
  function pause() {
    clearTimeout(timer);
    timer = undefined;
    turn.textContent =
      pages === stories && index === stories.length - 1 ? 'Replay stories' : 'Play · 20s each';
  }
  function present() {
    turn.textContent = 'Pause stories';
    timer = setTimeout(() => {
      if (document.hidden || byId('journal').hidden || byId('explore').hidden) return pause();
      display(index + 1);
      if (index < pages.length - 1) present();
      else pause();
    }, 20000);
  }
  function display(position) {
    index = position;
    const entry = pages[index];
    const last = position === pages.length - 1;
    const tales = pages === stories;
    byId('folio').textContent =
      (tales ? 'Cove stories' : 'Spotter’s guide') + ' · ' + (index + 1) + ' / ' + pages.length;
    byId('subject').textContent = entry.title;
    byId('caption').textContent = entry.text;
    byId('journal').querySelector('.plate').style.backgroundPositionY = (entry.art * 100) / 6 + '%';
    byId('earlier').disabled = index === 0;
    byId('later').textContent = last ? 'Back to Discover' : tales ? 'Next story →' : 'Next sketch →';
    turn.hidden = !tales;
    if (timer === undefined) pause();
    bonus.hidden = !entry.clue;
    bonus.open = false;
    bonus.querySelector('summary').textContent = entry.clue || '';
    bonus.querySelector('p').textContent = entry.reveal || '';
    const link = byId('credit');
    link.hidden = !entry.source;
    if (entry.source) {
      link.href = entry.source[1];
      link.textContent = entry.source[0] + ' ↗';
    } else link.removeAttribute('href');
    visit(entry.stop);
    const panel = byId('journal');
    const rect = panel.getBoundingClientRect();
    const room = innerHeight - document.querySelector('header').getBoundingClientRect().bottom;
    if (rect.bottom > innerHeight && matchMedia('(max-width:800px)').matches)
      window.scrollBy(0, rect.top + Math.min(room, rect.height + 10) - innerHeight);
  }
  function open(book) {
    pause();
    pages = book;
    display(0);
    byId('subject').focus({ preventScroll: true });
  }
  function close() {
    pause();
    leave();
    byId(pages === stories ? 'tales' : 'spot').focus();
  }
  byId('spot').onclick = () => open(spots);
  byId('tales').onclick = () => open(stories);
  byId('shelf').onclick = close;
  byId('earlier').onclick = () => {
    if (index > 0) display(index - 1);
    if (!index) byId('later').focus({ preventScroll: true });
  };
  byId('later').onclick = () => (index === pages.length - 1 ? close() : display(index + 1));
  turn.onclick = () => {
    if (timer !== undefined) return pause();
    if (index === pages.length - 1) display(0);
    present();
  };
  // Any independent action takes control from the reader, including
  // orbiting the scene or moving keyboard focus away from Pause.
  for (const event of ['pointerdown', 'keydown', 'click', 'focusin', 'wheel', 'touchmove']) {
    document.addEventListener(
      event,
      (e) => {
        const activation =
          e.target === turn &&
          (['pointerdown', 'click', 'focusin'].includes(event) ||
            (event === 'keydown' && ['Enter', ' '].includes(e.key)));
        if (timer !== undefined && !activation) pause();
      },
      { capture: true, passive: true },
    );
  }
  window.addEventListener('blur', () => {
    if (timer !== undefined) pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  byId('books').hidden = false;
  return { pause };
}
