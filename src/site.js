// Display coordinates in feet, east/up/south. No route or depth goes into a plan.
const Site = (() => {
  const level = Object.freeze({ min: 4845, max: 4870, reference: 4857.83, origin: 4800 });
  const wreck = Object.freeze({ x: -2.5, z: 37.5 });
  // Progress, x, y above local origin at reference pool, z. The camera
  // rises and falls near the surface and stays fixed over the deeper bed.
  const tilt = 0.395;
  const knots = [
    [0, -153, 53, -7],
    [0.065, -144, 48, 12],
    [0.14, -110, 37, 29],
    [0.245, -67, 30, 43],
    [0.312, -32, 24, 59],
    [0.36, wreck.x, 23.46 - 10 * Math.cos(tilt), wreck.z + 19.5],
  ];
  // Travel the exact same curve home. The tilted circle follows the model slope.
  const circuitExtrema = Object.freeze([0.36, 0.5].map((t) => t + (0.28 * tilt) / (2 * Math.PI)));
  function route(t) {
    if (t <= 0.36) return interpolate(t);
    if (t >= 0.64) return interpolate(1 - t);
    const a = Math.PI / 2 - (2 * Math.PI * (t - 0.36)) / 0.28;
    return [wreck.x + 19.5 * Math.cos(a), 23.46 - 10 * Math.sin(a + tilt), wreck.z + 19.5 * Math.sin(a)];
  }
  function facing(t, pool) {
    const start = position(Math.max(0, t - 0.009), pool);
    const end = position(Math.min(1, t + 0.009), pool);
    const dir = end.map((v, i) => v - start[i]);
    // Look inward through the circuit. Turn back toward the inlet on departure.
    const [x, y, z] = position(t, pool);
    const blend = Math.min(1, Math.max(0, Math.min((t - 0.31) / 0.05, (0.69 - t) / 0.05)));
    return dir.map((v, i) => v * (1 - blend) + [wreck.x - x, 10 - y, wreck.z - z][i] * 0.32 * blend);
  }
  function position(t, pool = level.reference) {
    const point = route(t);
    const submergence = level.reference - level.origin - point[1];
    point[1] += (pool - level.reference) * Math.max(0, Math.min(1, (30 - submergence) / 24));
    return point;
  }
  function interpolate(t) {
    if (t <= 0) return knots[0].slice(1);
    if (t >= 0.36) return knots.at(-1).slice(1);
    const end = knots.findIndex((p) => p[0] >= t);
    const a = knots[end - 1],
      b = knots[end],
      f = (t - a[0]) / (b[0] - a[0]);
    const prev = knots[end - 2] || a,
      next = knots[end + 1] || b;
    return [1, 2, 3].map((i) => {
      const m = ((b[i] - prev[i]) / (b[0] - prev[0])) * (b[0] - a[0]);
      const n = ((next[i] - a[i]) / (next[0] - a[0])) * (b[0] - a[0]);
      return (
        a[i] * (1 - 3 * f * f + 2 * f * f * f) +
        m * f * (1 - f) * (1 - f) +
        b[i] * f * f * (3 - 2 * f) +
        n * f * f * (f - 1)
      );
    });
  }
  const stops = [
    [
      'Picnic Road',
      'The pullout',
      'The parking bays are on the lake side of the bend.',
      'parking',
      'CarFront',
      'See the cars on the bend? Look downhill for the V.',
    ],
    [
      'The V',
      'Shore entry',
      'The V moves as the lake rises and falls.',
      'inlet',
      'Waves',
      'See where the two banks come together? I call that the V.',
    ],
    [
      'The cliff',
      'Rocky point east of the V',
      'The rocky point east of the V rises above the water.',
      'bluff',
      'Mountain',
      'See the folks waving on the point? That’s the landmark I remember from the water.',
    ],
    [
      'Rock garden',
      'Catfish and crayfish',
      'The shadow between the boulders is a catfish.',
      'rocks',
      'Fish',
      'Slow down a second. See those whiskers?',
    ],
    [
      'The wreck',
      'Pickup and trailer',
      'The pickup is upside down with the trailer folded over it.',
      'wreck',
      'Truck',
      'The truck’s upside down, with the trailer folded over the top!',
    ],
    [
      'East wall',
      'Submerged ledges',
      'The submerged rock face drops into the cove below the point.',
      'wall',
      'Waves',
      'See the ledges? We’re looking at the underwater side of the point.',
    ],
    [
      'Restroom',
      'West bend',
      'Follow Picnic Road west from the pullout. The restroom is on the lake side of the bend.',
      'restroom',
      'House',
      'From the pullout, follow the loop west. The restroom’s on the lake side of the bend.',
    ],
  ];
  // JB-067. Distances in feet, playback in seconds. Locate the final
  // ascent on the unchanged route so its tangent remains well defined.
  const safety = Object.freeze({ feet: 15, seconds: 180, speed: 30 });
  function stopAt(pool) {
    if (!Number.isFinite(pool) || pool < level.min || pool > level.max) return null;
    const depth = (t) => pool - level.origin - position(t, pool)[1];
    let a = 0.64,
      b = 1;
    if (!(depth(a) > safety.feet && depth(b) < safety.feet)) return null;
    for (let i = 0; i < 36; i++) {
      const mid = (a + b) / 2;
      if (depth(mid) > safety.feet) a = mid;
      else b = mid;
    }
    return b;
  }
  const travelSeconds = 55;
  function advanceSwim(t, elapsed, delta, stop) {
    // Bound camera travel on a slow frame. Once the stop is visible,
    // count all active playback time until the clock finishes.
    const maxTravel = 0.18;
    if (t !== stop) delta = Math.min(delta, maxTravel);
    if (stop !== null && t <= stop && elapsed < safety.seconds && t + delta / travelSeconds >= stop) {
      const seconds = elapsed + (delta - (stop - t) * travelSeconds) * safety.speed;
      if (seconds < safety.seconds) return { t: stop, elapsed: Math.max(0, seconds) };
      t = stop;
      delta = (seconds - safety.seconds) / safety.speed;
      elapsed = safety.seconds;
    }
    return { t: Math.min(1, t + Math.min(delta, maxTravel) / travelSeconds), elapsed };
  }
  const chapters = [
    [0, 'The V'],
    [0.085, 'Submerged ledges'],
    [0.166, 'Rock garden'],
    [0.235, 'East wall'],
    [0.335, 'The wreck'],
    [0.415, 'Around the pickup'],
    [0.641, 'Back along the wall'],
    [0.915, 'The shallows'],
    [1, 'Back at the V'],
  ];
  const chapter = (t) => chapters.filter((p) => p[0] <= t).at(-1)[1];
  // Artistic screen brightness for a murky day. Feet below the simulated
  // waterline in, unitless multiplier out. Never a visibility or dive limit.
  function daylight(feet) {
    if (!Number.isFinite(feet)) return 1;
    return Math.pow(1 - Math.min(60, Math.max(0, feet)) / 60, 1.25);
  }
  return {
    level,
    wreck,
    position,
    facing,
    stops,
    chapter,
    knots,
    circuitExtrema,
    daylight,
    safety,
    stopAt,
    advanceSwim,
    travelSeconds,
  };
})();
if (typeof module !== 'undefined') module.exports = Site;
