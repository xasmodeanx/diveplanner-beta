// JB-B6-1. The public site template stays separate from received and edited plans.
const Juniper = (() => {
  const standard = {
    goal: 'Truck & trailer',
    system: 'US',
    profile: {
      altitude: ['4858', 'ft'],
      depth: ['45', 'ft'],
      duration: ['20', 'min'],
      oxygen: ['21', '%'],
      start: ['3000', 'psi'],
      turn: ['1500', 'psi'],
      reserve: ['500', 'psi'],
    },
    leader: { first: 'Jason', last: 'Barnett', id: '4567668', email: 'jason.lynn.barnett@gmail.com' },
  };
  return {
    standard,
    name: 'Juniper Breaks',
    siteCode: '916052',
    crew: 'Guide · Jason Barnett / Sweep · Rick Whitcomb',
    meeting: 'Picnic Road pullout',
    timezone: 'America/Denver',
    latitude: 38.2714019,
    longitude: -104.758087,
    access:
      'Each vehicle needs a valid park pass. If yours isn’t covered, pick up a day pass. Check for closures before you leave.',
    passLabel: 'Lake Pueblo passes & alerts',
    safety:
      'Look out for boats and fishing line. Stay within 100 feet of our dive flag. Cliff jumping is prohibited here.',
    rulesLabel: 'Colorado water rules',
    shop: 'Diventures Colorado Springs',
    address: '4940 Rusina Road, Colorado Springs, CO 80907',
    phone: '719-599-3483',
    park: 'https://cpw.state.co.us/state-parks/lake-pueblo-state-park',
    rules: 'https://cpw.state.co.us/activities/water-activities',
    route: {
      'Truck & trailer':
        'We’ll enter at the V and follow the East Wall out toward the pickup. If we find it, we’ll take a close look and follow the wall back.',
      'East wall': 'We’ll start at the V, follow the East Wall and retrace our path to the inlet.',
      Wildlife:
        'We’ll take our time among the rocks. Look for crayfish in the gaps and dark clam shells on the bottom.',
      'Shore orientation': 'We’ll get our bearings at the pullout and walk down to the inlet together.',
      'To discuss': 'We’ll choose our route together at the lake.',
    },
    landmarks: 'Look downhill from the pullout. That little V in the shore is our inlet.',
    afterDark:
      'We’ll compare lights and practice light signals before we get in. Watch for the glint of a crayfish between the rocks.',
    conditions:
      'Pueblo can go from sunshine to twilight in a few kicks. We’ll slow down and stay close so we can see each other.',
  };
})();
