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
      text: 'Look for the round tire against the rocks. The wheels face up, with the trailer folded over the pickup.',
    },
    {
      stop: 3,
      art: 1,
      title: 'Catfish',
      text: 'Look for the long whiskers on either side of the mouth. The catfish rests between boulders.',
    },
    {
      stop: 3,
      art: 2,
      title: 'Two fins on a walleye',
      text: 'A walleye has two fins along its back. The front fin has stiff spines. The second is soft and fan-shaped.',
    },
    {
      stop: 3,
      art: 3,
      title: 'A crayfish close-up',
      text: 'Look for long antennae in the gaps under rocks. A crayfish has a pair of claws and a broad, segmented tail.',
    },
    {
      stop: 1,
      art: 4,
      title: 'The moving V',
      text: 'The banks meet in a V. As the water rises, the tip of the V moves toward Picnic Road.',
    },
    {
      stop: 0,
      art: 5,
      title: 'The bend in Picnic Road',
      text: 'Picnic Road curves around the parking bays northwest of the inlet. The parking bays sit between the road and the lake.',
    },
    {
      stop: 1,
      art: 6,
      title: 'A marker on the surface',
      text: 'The red flag with a white stripe marks divers in the water.',
    },
  ];
  const stories = [
    {
      stop: 2,
      art: 4,
      title: 'An older sea',
      text: 'A sea once covered this part of Colorado. Its sediment became layers of rock. Pick a pale band on the bluff and follow it to the water.',
      source: ['layers of rock', park],
    },
    {
      stop: 1,
      art: 4,
      title: 'Water from two slopes',
      text: 'Pueblo Reservoir stores Arkansas River water. The Fryingpan–Arkansas Project also brings water here from across the Continental Divide.',
      source: ['Fryingpan–Arkansas Project', reservoir],
    },
    {
      stop: 2,
      art: 5,
      title: 'Before the lake',
      text: 'In January 1974 the reservoir began filling. The town of Swallows once stood in this valley. Trains ran along the Arkansas River long before boats crossed the lake.',
      source: ['Swallows', 'https://www.pueblowestmetro.us/322/History'],
    },
    {
      stop: 4,
      art: 0,
      title: 'The mystery of the pickup',
      text: 'An upside-down pickup and a folded trailer lie together on the slope below the point. When did they end up here, and how? Both questions remain open.',
    },
  ];
  const buddies = [
    {
      stop: 0, portrait: 'offer', title: 'An invitation in October',
      text: 'Bubbles here. I was brand new to diving when my instructor Wink invited me to Pueblo. I was worried about the cold. I didn’t have a drysuit. Wink said, “If you wear a wetsuit, I’ll wear a wetsuit.”',
    },
    {
      stop: 1, portrait: 'laugh', title: 'What I found out later',
      text: 'He always wears a wetsuit. He just wanted me to come diving.',
    },
    {
      stop: 4, art: 6, title: 'Farther out than I thought',
      text: 'A buddy marked the pickup with a buoy. I was already floating when I spotted it. I lined it up with the point on the bluff. Even from the water, it looked a long way out. Some days I miss the truck completely.',
    },
    {
      stop: 3, light: true, title: 'A night dive in broad daylight',
      text: 'On murky days at Pueblo, I’ve seen twilight at 45 feet. Too dark to read. By 60 feet it was pitch black. I joke that I got a day dive and a night dive in one.',
    },
  ];
  return { spots, stories, buddies };
})();
if (typeof module !== 'undefined') module.exports = FieldBook;

// JB-180, JB-182. Each book shares the same manual controls and place focus.
// Only authored links are inserted, and the complete caption survives missing art.
function createFieldGuide(byId, visit, leave) {
  const books = {
    spot: ['Spotter’s guide', FieldBook.spots],
    tales: ['Cove history', FieldBook.stories],
    'dive-log': ['Meet Wink and Bubbles', FieldBook.buddies],
  };
  const panel = byId('journal');
  let book, index;
  function wording(entry) {
    return entry.light && CoveSettings.metric()
      ? entry.text.replace('45 feet', '13.7 metres').replace('60 feet', '18.3 metres')
      : entry.text;
  }
  function display(position) {
    index = position;
    const [title, pages] = books[book];
    const entry = pages[index];
    byId('folio').textContent = (book === 'dive-log' ? 'Bubbles’ dive log · ' : '') +
      (index + 1) + ' / ' + pages.length;
    byId('subject').textContent = entry.title;
    const caption = byId('caption');
    caption.textContent = wording(entry);
    if (entry.source) {
      const [phrase, url] = entry.source;
      const at = entry.text.indexOf(phrase);
      const link = document.createElement('a');
      link.textContent = phrase;
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      caption.replaceChildren(entry.text.slice(0, at), link, entry.text.slice(at + phrase.length));
    }
    const plate = panel.querySelector('.plate');
    plate.hidden = entry.art === undefined;
    if (!plate.hidden) plate.style.backgroundPositionY = (entry.art * 100) / 6 + '%';
    byId('memory').hidden = !entry.portrait;
    byId('memory').className = entry.portrait || '';
    byId('twilight').hidden = !entry.light;
    byId('earlier').disabled = index === 0;
    byId('later').textContent = index === pages.length - 1 ? 'Back to Cove guide' : 'Next';
    visit(entry.stop, title);
    byId('subject').focus({ preventScroll: true });
  }
  function close() {
    leave();
    byId(book).focus();
  }
  for (const id of Object.keys(books)) {
    byId(id).onclick = () => {
      book = id;
      display(0);
    };
  }
  byId('shelf').onclick = close;
  byId('earlier').onclick = () => { if (index > 0) display(index - 1); };
  byId('later').onclick = () => index + 1 === books[book][1].length ? close() : display(index + 1);
  byId('books').hidden = false;
  return {
    refreshUnits() {
      if (!panel.hidden && books[book]?.[1][index].light) {
        byId('caption').textContent = wording(books[book][1][index]);
      }
    },
  };
}
