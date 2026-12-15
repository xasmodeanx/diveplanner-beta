// A private, local JSON backup has its own schema. It can hold unfinished
// values but never supplies a public invitation, identity or issued date.
const Worksheet = (() => {
  const format = 'Juniper Breaks private draft 1';
  const teams = ['To discuss', 'With a sweep', 'No sweep'];
  const outcomes = ['Preparing', 'Changed', 'Ended early', 'Returned', 'Canceled'];
  const stages = ['before', 'during', 'after'];
  const limit = 1024 * 1024;
  function validate(data, rules, checks) {
    const fail = () => {
      throw Error('Choose a Juniper Breaks private draft. Nothing was replaced.');
    };
    const record = (v, keys) => {
      if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some((k) => !keys.includes(k)))
        fail();
    };
    record(data, ['format', 'system', 'profile', 'goal', 'team', 'outcome', 'kit', 'notes']);
    const { system, profile, goal, team, outcome, kit, notes } = data;
    if (
      data.format !== format ||
      !['US', 'SI'].includes(system) ||
      !rules.goals.includes(goal) ||
      !teams.includes(team) ||
      !outcomes.includes(outcome) ||
      !Array.isArray(kit) ||
      kit.length !== checks ||
      kit.some((x) => typeof x !== 'boolean')
    )
      fail();
    record(notes, stages);
    if (stages.some((k) => typeof notes[k] !== 'string' || notes[k].includes('\r'))) fail();
    record(profile, Object.keys(rules.fields));
    for (const [key, pair] of Object.entries(profile)) {
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        typeof pair[0] !== 'string' ||
        !pair[0] ||
        /[\r\n]/.test(pair[0]) ||
        !['US', 'SI'].some((s) => rules.unit(key, s) === pair[1])
      )
        fail();
      // Unfinished text must remain directly editable in its original unit.
      if (pair[1] !== rules.unit(key, system) && rules.issue({ [key]: pair })) fail();
    }
    return data;
  }
  function encode(data, rules) {
    const backup = validate({ ...data, format }, rules, data.kit.length);
    const text = JSON.stringify(backup, null, 2);
    if (new TextEncoder().encode(text).length > limit)
      throw Error('This draft exceeds 1 MB. Save a text worksheet instead.');
    return text;
  }
  function decode(text, rules, checks) {
    if (new TextEncoder().encode(text).length > limit) throw Error('This file exceeds 1 MB.');
    return validate(JSON.parse(text), rules, checks);
  }
  return { stages, limit, encode, decode };
})();
if (typeof module !== 'undefined') module.exports = Worksheet;
