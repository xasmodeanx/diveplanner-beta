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
  const statuses = ['Invitation', 'Proposed plan', 'Changed', 'Canceled'];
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
  // Only the existing jb1/jb2 reader and writer retain their historical
  // floating-point ordering so a previously issued copy can still open.
  function ticks([text, u]) {
    const [whole, fraction = ''] = text.split('.');
    return BigInt(whole + fraction.padEnd(6, '0')) * pressureRatio[u];
  }
  function issue(profile, wire = false) {
    const bad = Object.keys(profile).find((k) => !valid(k, profile[k]));
    if (bad !== undefined)
      return (
        (fields[bad]?.[0] || 'Value') +
        (bad === 'oxygen'
          ? ' must be above 0 and at most 100%.'
          : ' needs a valid decimal in the stated units.')
      );
    const keys = ['start', 'turn', 'reserve'].filter((k) => profile[k]);
    const rank = wire ? magnitude : ticks;
    if (keys.some((key, i) => i && rank(profile[key]) >= rank(profile[keys[i - 1]])))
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
  // Compare a validated group edition with an editable draft. A rounded
  // conversion cannot establish equality. Never convert unfinished text.
  function proposals(group, goal, profile, system) {
    if (
      !group ||
      group.status === 'Canceled' ||
      (group.goal === goals[0] && !Object.keys(group.profile).length)
    )
      return [];
    const result = [['Objective', group.goal, goal]];
    const problem = issue(profile);
    for (const [key, [name]] of Object.entries(fields)) {
      function cell(pair) {
        if (!pair) return 'Blank';
        const target = unit(key, system);
        return pair.join(' ') + (target === pair[1] ? '' : '\n≈ ' + display(pair, target) + ' ' + target);
      }
      result.push([
        name,
        cell(group.profile[key]),
        problem && profile[key] ? 'Check draft' : cell(profile[key]),
      ]);
    }
    return result;
  }
  function rows(profile, system) {
    return Object.entries(fields)
      .filter(([k]) => profile[k])
      .map(([k, [label]]) => {
        const u = unit(k, system);
        const q = profile[k];
        const original = q[1] === u ? '' : ' (stored as ' + q.join(' ') + ')';
        return label + ' · ' + display(q, u) + ' ' + u + original;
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
  // Explicit construction keeps profile fields, free text and private notes apart.
  function edition(input) {
    const { code, date, issued, status, host, message, meet, goal, system, profile } = input;
    const cancel = status === 'Canceled';
    const result = {
      code,
      date,
      issued,
      status,
      host,
      message: cancel ? '' : message,
      meet: cancel ? '' : meet,
      goal: cancel ? goals[0] : goal,
      system,
      profile: cancel ? {} : structuredClone(profile),
    };
    if (
      typeof code !== 'string' ||
      !/^[A-Z0-9]{6}$/.test(code) ||
      !validDate(date) ||
      typeof issued !== 'string' ||
      !Number.isFinite(Date.parse(issued)) ||
      new Date(issued).toISOString() !== issued ||
      !statuses.includes(status) ||
      !plain(host, 40) ||
      !plain(message, 180) ||
      !plain(meet, 70) ||
      !goals.includes(goal) ||
      !Object.hasOwn(units, system) ||
      typeof system !== 'string' ||
      !record(profile) ||
      issue(profile, true)
    )
      throw Error('Check the date, invitation details and proposed values.');
    if (!cancel && input.leader !== undefined) {
      const { first, last, id, email } = input.leader || {};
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
      result.leader = Object.freeze({ first, last, id, email });
    }
    return result;
  }
  function buddyPayload({ id, first, last, email }) {
    return 'buddy;' + id + ';firstName:' + first + ';lastName:' + last + ';email:' + email;
  }
  function encode(input) {
    const clean = edition(input);
    const bytes = new TextEncoder().encode(JSON.stringify(clean));
    return (
      (clean.leader ? '#jb2=' : '#jb1=') +
      btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replace(/=+$/, '')
    );
  }
  function decode(hash) {
    if (
      typeof hash !== 'string' ||
      hash.length > (hash.startsWith('#jb2=') ? 4800 : 2600) ||
      !/^#jb[12]=[A-Za-z0-9_-]+$/.test(hash)
    )
      throw Error('Unknown invitation');
    const bytes = Uint8Array.from(atob(hash.slice(5).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    );
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    const clean = edition(data);
    if (encode(clean) !== hash) throw Error('Invalid edition');
    return clean;
  }
  // Compare two validated editions at the point of switching. Never
  // reveal contact values in dialogs, public cue cards or plain exports.
  function buddyName(e) {
    return e?.leader ? e.leader.first + ' ' + e.leader.last : '';
  }
  function changes(before, next) {
    const old = before?.leader;
    const buddy = next.leader;
    const lines = [];
    if (before && before.code !== next.code)
      lines.push('Different outing · ' + before.code + ' → ' + next.code);
    if (old && !buddy) lines.push('The MySSI buddy code will be removed.');
    if (buddy) {
      if (!old) lines.push('Includes a MySSI buddy code for ' + buddyName(next) + '.');
      else if (old.first !== buddy.first || old.last !== buddy.last)
        lines.push('MySSI buddy code changed · ' + buddyName(before) + ' → ' + buddyName(next));
      else lines.push('MySSI buddy code · ' + buddyName(next));
      if (old && (old.id !== buddy.id || old.email !== buddy.email)) {
        const fields = [old.id !== buddy.id && 'member ID', old.email !== buddy.email && 'email'].filter(
          Boolean,
        );
        lines.push('Buddy ' + fields.join(' and ') + ' changed.');
      }
    }
    if (before?.code === next.code) {
      const changed = [];
      for (const [k, name] of [
        ['status', 'status'],
        ['date', 'date'],
        ['meet', 'meeting place'],
        ['host', 'sender'],
        ['message', 'welcome'],
        ['goal', 'objective'],
        ['system', 'units'],
      ]) {
        if (before[k] !== next[k]) changed.push(name);
      }
      for (const [k, [name]] of Object.entries(fields)) {
        if (JSON.stringify(before.profile[k]) !== JSON.stringify(next.profile[k]))
          changed.push(name.toLowerCase());
      }
      if (changed.length) lines.push('Changed · ' + changed.join(', '));
    }
    return lines.join('\n');
  }
  const cancellation = 'Only this practice outing is canceled. This notice has no effect on real trips.';
  const reminder = 'This copy won’t update. Check for changes in your conversation with your guide.';
  // Arrival already shows the sender and meeting. Only expand the remaining facts.
  function details(e) {
    const lines = ['Outing ' + e.code + ' · Issued ' + e.issued.slice(0, -1).replace('T', ' ') + ' UTC'];
    if (e.status !== 'Canceled' && Object.keys(e.profile).length)
      lines.push(
        issue(e.profile) || 'Proposed values only · no dive limits verified',
        ...rows(e.profile, e.system),
      );
    return lines.join('\n');
  }
  function describe(e) {
    const lines = [e.status + ' · ' + e.date + ' · Mountain time'];
    if (e.host) lines.push('From ' + e.host + ' (sender supplied)');
    if (e.status === 'Canceled') lines.push(cancellation);
    else {
      if (e.message) lines.push(e.message);
      lines.push(e.meet ? 'Meet · ' + e.meet : 'Meeting details to come', 'Objective · ' + e.goal);
    }
    lines.push(details(e), reminder);
    return lines.join('\n');
  }
  return {
    fields,
    buddyPayload,
    buddyName,
    changes,
    goals,
    statuses,
    unit,
    display,
    quantity,
    issue,
    comparePressures,
    proposals,
    rows,
    edition,
    encode,
    decode,
    details,
    describe,
    cancellation,
    reminder,
  };
})();
if (typeof module !== 'undefined') module.exports = Outing;
