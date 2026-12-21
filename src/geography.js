// USGS NAIP Plus, 960 x 864 north-up crop. See docs/TERRAIN.md for extent,
// projection and limits. Pixels denote image edges. Positive x east, z south
// in the same local Colorado South grid feet as the bathymetry.
globalThis.JuniperGeography = (() => {
  function fromPhoto(u, v) {
    return {
      x: -630.073912 + 0.82134352 * u + 0.00648897 * v,
      z: -517.965827 - 0.00652792 * u + 0.81795664 * v,
    };
  }
  const trace = (points) => points.map(([u, v]) => fromPhoto(u, v));
  const north = Math.atan2(-0.00648897, 0.81795664);
  const road = trace([
    [-161, 293],
    [-125, 238],
    [-85, 185],
    [-51, 156],
    [0, 131],
    [48, 126],
    [90, 131],
    [145, 146],
    [189, 162],
    [235, 176],
    [273, 181],
    [305, 178],
    [333, 169],
    [358, 152],
    [381, 128],
    [400, 94],
    [419, 38],
    [438, 0],
    [464, -62],
    [479, -117],
    [483, -142],
  ]);
  // Wider NAIP crop. One pixel spans 2.5 of the original image pixels.
  // Keep the original drive curve for the moving vehicle and insets.
  const wider = (points) => trace(points.map(([x, z]) => [2.5 * x - 2200, 2.5 * z - 2200]));
  const loop = [
    ...road,
    ...wider([
      [1074, 794],
      [1060, 771],
      [1037, 754],
      [1008, 746],
      [966, 741],
      [934, 728],
      [911, 704],
      [898, 666],
      [879, 612],
      [851, 570],
      [809, 535],
      [758, 506],
      [715, 562],
      [680, 626],
      [642, 682],
      [610, 717],
      [569, 743],
      [550, 770],
      [542, 812],
      [547, 853],
      [564, 883],
      [586, 886],
      [619, 880],
      [660, 876],
      [690, 885],
      [710, 903],
      [721, 927],
      [724, 961],
      [730, 996],
      [748, 1018],
      [771, 1026],
      [793, 1018],
    ]),
  ];
  const approachRoad = wider([
    [755, 507],
    [764, 489],
    [780, 446],
    [792, 397],
    [797, 351],
    [800, 280],
    [806, 220],
    [812, 161],
    [828, 105],
    [833, 92],
  ]);
  // Pair road-facing and lake-facing edges at each stripe. Individual
  // markings and vehicle positions illustrate the photographed footprint.
  const bays = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12,
      u = 203 + 130 * t;
    const v = 184 + 8 * Math.sin(t * Math.PI) - t;
    const lean = 12 * t - 6;
    return [fromPhoto(u, v), fromPhoto(u + lean, v + 29)];
  });
  const paths = [
    [
      [323, 219],
      [349, 231],
      [385, 258],
      [411, 276],
      [433, 287],
    ],
    [
      [458, 312],
      [483, 340],
      [508, 370],
    ],
    [
      [241, 226],
      [249, 284],
      [231, 347],
      [226, 411],
      [224, 470],
      [211, 521],
      [181, 552],
    ],
    [
      [257, 392],
      [265, 435],
      [282, 475],
      [308, 515],
      [306, 547],
    ],
    [
      [468, 155],
      [498, 210],
      [542, 280],
      [581, 304],
      [615, 336],
      [650, 383],
    ],
  ].map(trace);
  const trees = trace([
    [-62, 235],
    [-43, 225],
    [-20, 202],
    [-24, -99],
    [342, -126],
    [80, 161],
    [143, 107],
    [176, 101],
    [290, 54],
    [368, 216],
    [416, 89],
    [440, 133],
    [200, 281],
    [160, 345],
    [191, 379],
    [95, 423],
    [112, 426],
    [196, 447],
    [112, 492],
    [261, 551],
    [154, 644],
    [174, 606],
    [129, 578],
    [517, 389],
    [534, 400],
    [473, 63],
    [515, 34],
    [554, 104],
  ]);
  const midpoint = ([a, b]) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  // West bend, small roof just off the loop in the closer aerial.
  const restroom = fromPhoto(274 / 2 - 1060, 412 / 2 - 315);
  const parking = midpoint(bays[6]);
  const bluff = { x: -46, z: -28 };
  const rocks = { x: -90, z: 34 };
  // Flood from open water across the draw. A straight northward probe
  // stops too early where the inlet bends behind the western spur.
  function inlet(grid, poolY) {
    const { x0, z0, nx } = grid;
    const seed = Math.round((85 - z0) / 5) * nx + Math.round((-173 - x0) / 5);
    const open = [seed],
      visited = new Set(open);
    let best = null;
    for (let k = 0; k < open.length; k++) {
      const id = open[k],
        x = x0 + 5 * (id % nx),
        z = z0 + 5 * Math.floor(id / nx);
      if (x < -260 || x > -120 || z < -190 || z > 90) continue;
      const here = grid.survey(x, z);
      if (here >= poolY) continue;
      const above = grid.survey(x, z - 5);
      if (above >= poolY) {
        const edge = z - (5 * (poolY - here)) / (above - here);
        if (!best || edge < best.z) best = { x, z: edge };
      }
      for (const next of [id - 1, id + 1, id - nx, id + nx]) {
        if (!visited.has(next)) {
          visited.add(next);
          open.push(next);
        }
      }
    }
    if (!best) throw Error('No inlet shoreline in survey');
    return best;
  }
  function landmarks(grid, site, level) {
    const y = level - site.level.origin;
    return {
      parking,
      restroom,
      bluff,
      wall: { x: -46, z: 15 },
      rocks,
      wreck: site.wreck,
      inlet: inlet(grid, y),
    };
  }
  // Follow the inlet from its moving shoreline to the bend. Find the
  // first five feet of water on this line, even if the bed rises again.
  // Coordinates and distances are local feet for the scenic cameras.
  function approach(grid, surface, head) {
    const dx = -144 - head.x,
      dz = -7 - head.z;
    const length = Math.hypot(dx, dz);
    const along = (d) => [head.x + (d * dx) / length, head.z + (d * dz) / length];
    let start = 0;
    while (start < length && surface - grid.surface(...along(start)) < 5) start += 0.25;
    const place = (d, y) => {
      const [x, z] = along(d);
      return [x, surface + y, z];
    };
    const eye = place(start, 1.4);
    const descent = start + (length - start) * 0.65;
    return {
      entry: [eye, place(length, 1.4)],
      descent: [place(descent, -5), place(descent + 15, -11)],
      glide: [(1.9 * dx) / length, -0.78, (1.9 * dz) / length],
      ascent: [place(descent, -3), place(descent - 10, 2)],
      back: [eye, place(0, 2)],
    };
  }
  // JB-032, JB-144, JB-205. Alternate Explore shots, in world feet. The
  // waterline follows the simulated pool. The ground and truck stay put.
  // No aspect scaling of the eye or changes to the swim or map cursor.
  function closeView(place, marks, grid, water) {
    const p = marks.parking;
    const eye = water + 1.4;
    if (place === 'parking') {
      // The last open bay frames the low rails, wheel stop, path and lake.
      const h = grid.surface(p.x + 43, p.z - 20);
      return [[p.x + 43, h + 5.65, p.z - 20], [p.x + 57.5, h - 1.5, p.z + 11]];
    }
    if (place === 'inlet') {
      // The head shifts east around the spur near Low. Follow the moving
      // water, allowing a little space for the fork on the upper bank.
      const { x, z } = marks.inlet;
      const across = x + .21 * (-189 - x);
      const near = Math.min(1, Math.max(0, (water - 45) / 16));
      const east = -175 - 16 * near, south = 6 - 37 * near;
      return [[east, eye, south], [across, eye + .088 * Math.hypot(across - east, z - south), z]];
    }
    if (place === 'bluff') return [[-88, eye, 46], [-53, 65.5, 1]];
    if (place === 'wall') return [[-32, 37, 22], [-53, 38.75, 11.8]];
    if (place === 'wreck') {
      const { x, z } = marks.wreck;
      return [[x, eye, z], [x + 58 * Math.sin(north), 65.1, z - 58 * Math.cos(north)]];
    }
    return null;
  }
  return { fromPhoto, restroom, road, loop, approachRoad, bays, trees, paths, north, landmarks, approach, closeView };
})();
