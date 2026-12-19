// JB-198–200. A private planning check. Never attach equipment or a pass flag to a URL.
const PlanLimits = ((outing, profile, gas, nitrogen, exposure, itinerary) => {
  'use strict';
  const station = 0.85, high = 85, cap = 18.288;
  const error = (key, message) => ({ key, message });
  function check(p, swim, team) {
    try {
      const issue = outing.issue(p);
      if (issue) return error(Object.keys(p).find(k => outing.issue({ [k]: p[k] })) || 'turn', issue);
      for (const [key, [label]] of Object.entries(outing.fields))
        if (!p[key]) return error(key, 'Enter ' + label.toLowerCase() + '.');
      const value = (key, unit) => +outing.display(p[key], unit);
      const m = value('depth', 'm'), minutes = +p.duration[0], oxygen = +p.oxygen[0];
      if (m > cap) return error('depth', 'Stay at or above 60 ft (18.288 m).');
      if (minutes > 240) return error('duration', 'Use a duration of 240 minutes or less.');
      if (oxygen < 21 || oxygen > 40) return error('oxygen', 'Use 21–40% oxygen.');
      if (value('altitude', 'm') !== 4858 * 0.3048)
        return error('restore-height', 'Use the Juniper Breaks site elevation.');
      let knots, turnAt, outside;
      if (swim) {
        const route = itinerary.describe(swim);
        if (route.maxM > cap || route.maxM !== m || route.minutes !== minutes)
          return error('depth', 'Match the timed swim to the depth and duration.');
        knots = route.stages.map(s => [s.min, s.m]);
        turnAt = route.stages[3].min;
        const { current } = exposure.inspect(knots, { station, oxygen, high, gap: null,
          depthM: cap, ata: 1.4, buffer: 0 });
        outside = current.breach || current.outside;
      } else {
        // Full elapsed time at maximum depth bounds inert gas uptake and demand.
        const initial = Array(16).fill(0.79 * (station - nitrogen.vapour));
        const end = nitrogen.segment(initial, m, m, minutes, station, oxygen);
        outside = nitrogen.projection(end, station, m, oxygen, high, 10).status === 'outside';
        turnAt = minutes / 2;
      }
      if (outside) return error('duration', 'Beyond the calculated no-decompression limit. Shorten the dive or go shallower.');
      if (!team?.length || team.length > 12)
        return error('add-diver', 'Enter the cylinder, starting pressure and rate for 1–12 divers.');
      const bar = key => +p[key][0] * (p[key][1] === 'psi' ? profile.psiBar : 1);
      const start = bar('start');
      if (!(start >= 1 && start <= 420)) return error('start', 'Use a starting pressure between 1 and 420 bar.');
      const divers = team.map(({ diver }) => ({ ...diver, startBar: start }));
      const path = swim && profile.compile({ knots, unit: 'm', stationBar: station, oxygen, divers });
      function remaining(t) {
        if (path) return path.at(t).divers.map(d => d.remainingBar);
        return divers.map(d => start - gas.volume(m, m, t, station, profile.breathing(d.rate)) / profile.capacity(d.tank));
      }
      const turns = remaining(turnAt), ends = remaining(minutes);
      for (const [i, row] of team.entries()) {
        const label = row.title + ' · ';
        if (!(row.diver.startBar >= start && row.diver.startBar <= 420))
          return error('start', label + 'The fill is below the planned start. Check both pressures.');
        if (!(ends[i] >= bar('reserve')))
          return error('reserve', label + 'The dive would use reserve gas. Shorten the dive or plan more gas.');
        if (!(turns[i] >= bar('turn')))
          return error('turn', label + 'Turn pressure comes before the planned return. Shorten the outbound swim.');
      }
      return { turns, ends, turnAt };
    } catch {
      return error('depth', 'The dive checks couldn’t run. Check the values and reload if needed.');
    }
  }
  return { check };
})(...(typeof module !== 'undefined'
  ? ['outing','profile','gas','nitrogen','limits','itinerary'].map(name => require('./' + name + '.js'))
  : [typeof Outing !== 'undefined' && Outing, typeof DiveProfile !== 'undefined' && DiveProfile,
     typeof GasExample !== 'undefined' && GasExample, typeof Nitrogen !== 'undefined' && Nitrogen,
     typeof Exposure !== 'undefined' && Exposure, typeof Itinerary !== 'undefined' && Itinerary]));
if (typeof module !== 'undefined') module.exports = PlanLimits;
