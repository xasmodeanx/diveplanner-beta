// Domain rules shared by the editor, invitation reader and tests. No browser state.
const Outing = (() => {
  'use strict';
  const fields = {
    altitude: ['Elevation', 'length', true],
    depth: ['Depth limit', 'length'],
    duration: ['Duration', 'time'],
    oxygen: ['Oxygen', 'mix'],
    start: ['Start', 'pressure'],
    turn: ['Turn', 'pressure'],
    reserve: ['Reserve', 'pressure'],
  };
  const units = { US: { length: 'ft', pressure: 'psi' }, SI: { length: 'm', pressure: 'bar' } };
  const goals = ['To discuss', 'Truck & trailer', 'East wall', 'Wildlife', 'Shore orientation'];
  const pressureRatio = { psi: 6894757293168n, bar: 100000000000000n };
  const scale = {
    ft: 0.3048,
    m: 1,
    psi: Number(pressureRatio.psi) / Number(pressureRatio.bar),
    bar: 1,
    min: 1,
    '%': 1,
  };
  const unit = (key, system) => ({ time: 'min', mix: '%' })[fields[key][1]] || units[system][fields[key][1]];
  const magnitude = (q) => Number(q[0]) * scale[q[1]];
  // Quantities retain the entered decimal string and its unit. Round only for display.
  function display(q, target) {
    if (!q) return '';
    if (q[1] === target) return q[0];
    const v = magnitude(q) / scale[target];
    // Enough places to separate adjacent millionths in the source unit.
    // Keep fixed notation even for the smallest supported pressure.
    const places = target === 'bar' ? 8 : target === 'm' ? 7 : 6;
    return v.toFixed(places).replace(/\.?0+$/, '');
  }
  // JB-112. Guest labels only. Retain whole units for larger numbers and
  // restore precision if nearby pressure limits would become indistinguishable.
  function guestNumber(value, digits = 2) {
    if (!value) return '0';
    const places = Math.max(0, digits - 1 - Math.floor(Math.log10(value)));
    return places ? value.toFixed(places).replace(/\.?0+$/, '') : value.toFixed(0);
  }
  // Only expand converted pressures when fixed display precision collapses
  // an ordered pair. One tick is at least 10^-20 of either display unit.
  function pressureLabels(profile, system) {
    const target = units[system].pressure;
    const keys = ['start', 'turn', 'reserve'].filter(k => profile[k]);
    const labels = Object.fromEntries(keys.map(k => [k, display(profile[k], target)]));
    if (keys.every((k, i) => !i || +labels[keys[i - 1]] > +labels[k])) return null;
    if (issue(Object.fromEntries(keys.map(k => [k, profile[k]])))) return null;
    const close = new Set();
    for (let i = 1; i < keys.length; i++) {
      if (+labels[keys[i - 1]] <= +labels[keys[i]]) close.add(keys[i - 1]).add(keys[i]);
    }
    for (const key of close) {
      if (profile[key][1] === target) continue;
      const n = ticks(profile[key]) * (10n ** 14n) / pressureRatio[target];
      const digits = String(n).padStart(21, '0');
      labels[key] = (digits.slice(0, -20) + '.' + digits.slice(-20)).replace(/\.?0+$/, '');
    }
    return labels;
  }
  function guestValues(profile, system, swim) {
    const result = {};
    const pressures = ['start', 'turn', 'reserve'].filter(key => profile[key]);
    for (let digits = 2; digits <= 16; digits++) {
      for (const [key, qty] of Object.entries(profile)) {
        const target = unit(key, system);
        const count = fields[key][1] === 'pressure' ? digits : 2;
        result[key] = qty[1] === target ? qty[0] : guestNumber(magnitude(qty) / scale[target], count);
      }
      if (pressures.every((key, i) => !i || +result[key] < +result[pressures[i - 1]])) break;
    }
    Object.assign(result, pressureLabels(profile, system));
    if (swim && profile.depth) result.depth = display(profile.depth, unit('depth', system));
    for (const [key, qty] of Object.entries(profile)) {
      const target = unit(key, system);
      result[key] = (qty[1] === target ? '' : '≈ ') + result[key] + ' ' + target;
    }
    return result;
  }
  function quantity(key, raw, system, source) {
    const target = unit(key, system);
    if (source && display(source, target) === raw) return source;
    const entered = [raw, target];
    if (valid(key, entered) || !/^\d{1,9}\.?(?:\d{1,8})?$/.test(raw)) return entered;
    // A converted decimal can be wider than the original jb1 format.
    // Recover the six-place source only if it projects back exactly.
    const other = unit(key, system === 'US' ? 'SI' : 'US');
    const inverse = [(magnitude(entered) / scale[other]).toFixed(6), other];
    return valid(key, inverse) && display(inverse, target) === raw ? inverse : entered;
  }
  function valid(key, q) {
    if (!Object.hasOwn(fields, key) || !Array.isArray(q) || q.length !== 2) return false;
    const [n, u] = q;
    return (
      typeof n === 'string' &&
      /^(?:\d{1,7}(?:\.\d{1,6})?|\.\d{1,6})$/.test(n) &&
      (Number(n) > 0 || fields[key][2] === true) &&
      (key !== 'oxygen' || Number(n) <= 100) &&
      (unit(key, 'US') === u || unit(key, 'SI') === u)
    );
  }
  // Private calculations compare integer millionths in a shared scale.
  function ticks([text, u]) {
    const [whole, fraction = ''] = text.split('.');
    return BigInt(whole + fraction.padEnd(6, '0')) * pressureRatio[u];
  }
  function issue(profile) {
    const bad = Object.keys(profile).find((k) => !valid(k, profile[k]));
    if (bad !== undefined)
      return (
        (fields[bad]?.[0] || 'Value') +
        (bad === 'oxygen'
          ? ' must be above 0 and at most 100%.'
          : ' needs a valid decimal in the stated units.')
      );
    const keys = ['start', 'turn', 'reserve'].filter((k) => profile[k]);
    if (keys.some((key, i) => i && ticks(profile[key]) >= ticks(profile[keys[i - 1]])))
      return 'Check the pressures. Start must exceed turn, and turn must exceed reserve.';
    return '';
  }
  // Validated decimal pairs only. Preserve up to six source places as
  // integer millionths. Subtract in common units before rounding half up.
  function pressureGap(first, second, target) {
    const hundredths = (ticks(first) - ticks(second)) * 100n;
    const divisor = 1000000n * pressureRatio[target];
    if (hundredths < divisor) return '< 0.01';
    const rounded = (hundredths + divisor / 2n) / divisor;
    return (
      String(rounded / 100n) +
      ('.' + String(rounded % 100n).padStart(2, '0')).replace(/0+$/, '').replace(/\.$/, '')
    );
  }
  // Personal worksheet only. Work from the unrounded source pairs, in bar.
  // Never project a partial or invalid profile into a decision about gas.
  function comparePressures(profile, system) {
    const missing = Object.keys(fields).filter((key) => !Object.hasOwn(profile, key));
    const invalid = Boolean(issue(profile));
    const target = unit('start', system);
    const result = { missing: missing.map((k) => fields[k][0]), invalid, unit: target, rows: [] };
    if (invalid || missing.some((key) => fields[key][1] === 'pressure')) return result;
    for (const [a, b] of [
      ['start', 'turn'],
      ['turn', 'reserve'],
    ]) {
      const gap = pressureGap(profile[a], profile[b], target);
      result.rows.push({ label: fields[a][0] + ' − ' + fields[b][0].toLowerCase(), gap });
    }
    return result;
  }
  function rows(profile, system) {
    const pressures = pressureLabels(profile, system);
    return Object.entries(fields)
      .filter(([k]) => profile[k])
      .map(([k, [label]]) => {
        const u = unit(k, system);
        const q = profile[k];
        const original = q[1] === u ? '' : ' (stored as ' + q.join(' ') + ')';
        return label + ' · ' + (pressures?.[k] ?? display(q, u)) + ' ' + u + original;
      });
  }
  const plain = (s, max) =>
    typeof s === 'string' &&
    s.length <= max &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(s);
  const record = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  function validDate(s) {
    return (
      typeof s === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s
    );
  }
  // JB-110. Only the bounded itinerary tuple travels with a timed proposal.
  // Validate in both directions. Reconstruct all captions, never accept HTML.
  function timeline(values, system) {
    if (!values) return [];
    const route = typeof module !== 'undefined' ? require('./itinerary.js') : Itinerary;
    return route.timeline(values, system);
  }
  function edition(input) {
    if (input.status !== undefined) throw Error('Use the invitation form to create a link.');
    const { date, host, message, meet, goal, system, profile } = input;
    const result = { date, host, message, meet, goal, system, profile: structuredClone(profile) };
    if (input.time !== undefined) {
      if (typeof input.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time))
        throw Error('Check the meeting time.');
      // Denver changes between UTC−6 and UTC−7. A unique instant must
      // round-trip to this local minute even on the two transition days.
      const utc = Date.parse(date + 'T' + input.time + 'Z');
      const local = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Denver',
        hour: '2-digit',
        minute: '2-digit',
      });
      if (
        !validDate(date) ||
        [6, 7].filter((h) => local.format(utc + h * 3600000) === input.time).length !== 1
      )
        throw Error('Choose a time outside the Mountain clock change.');
      result.time = input.time;
    }
    if (
      !validDate(date) ||
      !plain(host, 40) ||
      !plain(message, 180) ||
      !plain(meet, 70) ||
      !goals.includes(goal) ||
      typeof system !== 'string' ||
      !Object.hasOwn(units, system) ||
      !record(profile) ||
      issue(profile)
    )
      throw Error('Check the date, invitation details and proposed values.');
    if (input.swim !== undefined) {
      if (goal !== 'Truck & trailer' || !['21', '32'].includes(profile.oxygen?.[0]))
        throw Error('Check the swim objective and mix.');
      const route = typeof module !== 'undefined' ? require('./itinerary.js') : Itinerary;
      if (typeof route.timeline !== 'function') throw Error('Timed swim unavailable.');
      const { minutes, maxM } = route.describe(input.swim);
      if (
        !profile.duration ||
        !profile.depth ||
        +profile.duration[0] !== minutes ||
        Math.abs(magnitude(profile.depth) - maxM) > 1e-10
      )
        throw Error('The timed swim and proposed limits differ.');
      result.swim = Object.freeze([...input.swim]);
    }
    if (input.leader !== undefined) {
      result.leader = validateLeader(input.leader);
    }
    return result;
  }
  function validateLeader(person) {
    const { first, last, id, email, pro } = person || {};
    if (
      ![first, last, id, email].every((s) => plain(s, 80) && s === s.trim() && s && !/[;:]/.test(s)) ||
      first.length > 32 ||
      last.length > 32 ||
      !/^[A-Za-z0-9-]{1,24}$/.test(id) ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
    )
      throw Error(
        'Check the leader’s first and last name, member ID and email. Leave out colons and semicolons.',
      );
    if (pro !== undefined && (typeof pro !== 'string' || !/^[0-9]{1,24}$/.test(pro)))
      throw Error('Enter the numeric SSI Pro ID or leave it blank.');
    return Object.freeze({ first, last, id, email, ...(pro === undefined ? {} : { pro }) });
  }
  function buddyPayload({ id, first, last, email, pro }) {
    return 'buddy;' + id + ';firstName:' + first + ';lastName:' + last + ';email:' + email +
      (pro ? ';leaderNr:' + pro : '');
  }
  // JB-194. Accept the two observed MySSI forms only. Never infer IDs from an image caption.
  function readBuddy(text) {
    const match = typeof text === 'string' && text.length <= 360 &&
      /^buddy;([^;]+);firstName:([^;]+);lastName:([^;]+);email:([^;]+)(?:;leaderNr:([0-9]+))?$/.exec(text);
    if (!match) throw Error('Choose a MySSI buddy QR code.');
    const [, id, first, last, email, pro] = match;
    const person = validateLeader({id, first, last, email, pro});
    if (buddyPayload(person) !== text) throw Error('Check the MySSI code.');
    return person;
  }
  // JB-054. A fixed tuple compresses field names and omits empty sections.
  // The prefix identifies the format independently of the site release.
  // The checksum catches damaged copies. Anyone can read or create a link.
  function pack(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    return btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
  }
  function unpack(body) {
    const bytes = Uint8Array.from(atob(body.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    );
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  }
  function checksum(body) {
    let value = 2166136261;
    for (const char of body) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
    return (value >>> 0).toString(36);
  }
  function encode(input) {
    const { date, host, message, meet, goal, system, profile, leader, time, swim } = edition(input);
    const data = [date, meet, host, message, goal, system, profile];
    if (leader) data.push([leader.first, leader.last, leader.id, leader.email, ...(leader.pro ? [leader.pro] : [])]);
    // JB-B6-2. Preserve the exact untimed v1 bytes. Timed links reserve the buddy slot.
    if (time) {
      if (!leader) data.push(null);
      data.push(time);
    }
    if (swim) {
      if (!leader && !time) data.push(null);
      if (!time) data.push(null);
      data.push(swim);
    }
    const body = pack(data);
    const hash = (swim ? '#invite=3.' : time ? '#invite=2.' : '#invite=1.') + body + '.' + checksum(body);
    if (hash.length > 4800) throw Error('Shorten the message and try again.');
    return hash;
  }
  function decode(hash) {
    if (typeof hash !== 'string' || hash.length > 4800) throw Error('Unknown invitation');
    const match = /^#invite=[123]\.([A-Za-z0-9_-]+)\.([a-z0-9]{1,7})$/.exec(hash);
    if (!match || checksum(match[1]) !== match[2]) throw Error('Damaged invitation');
    const [date, meet, host, message, goal, system, profile, buddy, time, swim] = unpack(match[1]);
    const e = { date, meet, host, message, goal, system, profile };
    if (swim !== undefined) e.swim = swim;
    if (time !== undefined && time !== null) e.time = time;
    if (buddy) {
      const [first, last, id, email, pro] = buddy;
      e.leader = { first, last, id, email, pro };
    }
    if (encode(e) !== hash) throw Error('Invalid invitation');
    return edition(e);
  }
  function buddyName(e) {
    return e?.leader ? e.leader.first + ' ' + e.leader.last : '';
  }
  const cancellation = 'This practice outing is canceled. Check your guide’s message.';
  function details(e) {
    if (!Object.keys(e.profile).length) return '';
    return [
      issue(e.profile) || 'Proposed dive',
      ...rows(e.profile, e.system),
      ...timeline(e.swim, e.system),
    ].join('\n');
  }
  function describe(e) {
    const time = e.time ? e.time + ' Mountain time' : 'No time listed';
    const lines = [e.date + ' · ' + time];
    if (e.host) lines.push('From ' + e.host);
    if (e.status === 'Canceled') lines.push(cancellation);
    else {
      if (e.message) lines.push(e.message);
      lines.push(e.meet ? 'Meet · ' + e.meet : 'Meeting details to come');
      if (e.goal !== goals[0]) lines.push('Objective · ' + e.goal);
      const proposal = details(e);
      if (proposal) lines.push(proposal);
    }
    return lines.join('\n');
  }
  return {
    fields,
    timeline,
    buddyPayload,
    readBuddy,
    buddyName,
    goals,
    unit,
    display,
    guestValues,
    pressureLabels,
    guestNumber,
    quantity,
    issue,
    comparePressures,
    rows,
    edition,
    encode,
    decode,
    details,
    describe,
    cancellation,
  };
})();
if (typeof module !== 'undefined') module.exports = Outing;
