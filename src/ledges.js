// JB-021, JB-025, JB-032, JB-144, JB-205. The survey resolves a slope, while the boat
// views show undercuts. Build a separate, fixed skin in east/up/south feet.
// It has no authority over the bed, contours, ruler, route or wreck placement.
// Inputs are Three, the decoded local grid and the lake's rock material.
// Return one mesh and a camera collision query. No images or network access.
globalThis.createLedges = function createLedges(T, grid, material) {
  const xyz = [],
    shades = [];
  let seed = 20261220;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const jitter = (r) => r * (random() * 2 - 1);
  const face = (a, b, c) => {
    for (const p of [a, b, c]) {
      xyz.push(p[0], p[1], p[2]);
      shades.push(p[3]);
    }
  };

  // Intersect a horizontal course with a short bank transect. On the west
  // bank the outward axis is east and the long axis points north. The top
  // of each course runs back into the ground, including at low water.
  function bank(u, y, west) {
    const at = (d) => (west ? grid.surface(d, -u) : grid.surface(u, d));
    // Start inside the draw. A constant x can already be on the opposite
    // bank above the course, producing a false ledge across open water.
    let d = west ? -170 - Math.max(0, u - 40) * 0.94 : u < -150 ? -25 : u < -75 ? -6 : 30;
    const limit = west ? -285 : -180;
    if (at(d) >= y) throw Error('Expected the inner end of a bank transect below the course');
    while (d > limit && at(d) < y) d -= 2;
    const low = at(d + 2),
      high = at(d);
    if (high < y || low >= y) throw Error('Missing bank crossing');
    return d + (2 * (high - y)) / (high - low);
  }

  // Horizontal beds are broken into irregular wedges. The darker backs,
  // inset toes and slanted fractures remain legible edge-on as the eye moves.
  // Each section winds from the underside up the face to the cap.
  function block(a, b, lo, hi, front, west = false, lip = 0) {
    const h = hi - lo,
      n = Math.max(3, Math.ceil((b - a) / 2.36));
    const cut = Math.min(h, 1.6);
    const pale = lo >= 63 && lo < 64 && a < -3 && b > -17;
    const tint = 0.94 + jitter(0.18),
      skew = jitter(0.44) * cut;
    const shift = jitter(0.29) + lip;
    const split = -2.95;
    let prev;
    for (let k = 0; k <= n; k++) {
      const end = k === 0 || k === n;
      const s = (k + (end ? 0 : jitter(0.25))) / n;
      const u = a + (b - a) * s;
      const joint = !west && Math.abs(u - split) < 0.65;
      const chipped = end ? (joint ? 0.12 : 0.21 + random() * 0.98) : 0;
      // End each course in a standing face at the fracture. The little
      // alcoves beside it must not expose the backing ahead of the lip.
      const cheek = !west && Math.abs(u - split) < 3.8 ? -20.35 + 0.45 * Math.sin(lo * 2.8) : -Infinity;
      const toe = Math.max(cheek, front(u) + shift - chipped);
      const f = toe + jitter(pale ? 0.11 : 0.31);
      // Adjacent wedges share the long, uneven edge of a bed. Fractures
      // shorten and widen independently of the bedding planes.
      const edge = (y) => {
        const dip = !west && u > -2.95 && u < 6 ? 0.56 * Math.sin((u + 2.95) * 0.35) : 0;
        return y + dip + 0.105 * Math.sin(0.38 * u + y) + 0.083 * Math.sin(0.09 * u - 1.12 * y);
      };
      const top = edge(hi) + jitter(0.083 * cut);
      const bottom = edge(lo) + jitter(0.094 * cut);
      const rear = Math.min(f - 1.6, bank(u, top + 0.32, west) - 1.4);
      const side = (joint ? 0.18 : 0.52) * (k === 0 ? 1 : -1);
      const move = joint ? jitter(0.055) : skew;
      const point = (v, y, d, value) => (west ? [d, y, -v, value] : [v, y, d, value]);
      const p = (v, y, d, shade) => point(u + v, y, d, tint * shade);
      const section = [
        p(0, bottom, rear, 0.34),
        p(move, bottom, f - 0.23 - 0.72 * random(), 0.34),
        p(
          move + side * random(),
          bottom + (0.03 + (pale ? 0.06 : 0.21) * random()) * cut,
          f + jitter(pale ? 0.09 : 0.46),
          1.06,
        ),
        p(
          -move + side * random(),
          top - (0.02 + (pale ? 0.07 : 0.28) * random()) * cut,
          f + jitter(pale ? 0.08 : 0.54),
          0.96,
        ),
        p(-move + side * random(), top, f - 0.13 - 0.61 * random(), 0.81),
      ];
      // The top of the point can run a long way inland. Short, weathered
      // facets close the joints behind the lip. A single stretched quad
      // used to leave straight, water-bright slots all the way to the hill.
      if (hi === crown) {
        const lipZ = section.at(-1)[2];
        for (let i = 1; i < 8; i++) {
          const t = i / 8;
          const z = lipZ + (rear - lipZ) * t;
          const roll = 0.19 * Math.sin(u * 0.83 + z) + 0.12 * Math.cos(u - 0.37 * z);
          const spread = (end ? (k ? 1 : -1) * 0.28 : 0) + 0.26 * Math.sin(u * 0.5 + z * 0.7);
          section.push(p(spread, top + roll + 0.22 * Math.sin(t * Math.PI), z, 0.74 + roll * 0.34));
        }
      }
      section.push(p(0, top - 0.08, rear, 0.68));
      if (prev) {
        for (let j = 0; j < section.length; j++) {
          const m = (j + 1) % section.length;
          face(prev[j], section[j], prev[m]);
          face(prev[m], section[j], section[m]);
        }
      }
      if (end) {
        for (let j = 1; j + 1 < section.length; j++) {
          const cap = (p) => [...p.slice(0, 3), p[3] * (joint ? 0.24 : 0.72)];
          const left = cap(section[j]),
            right = cap(section[j + 1]);
          face(cap(section[0]), k ? right : left, k ? left : right);
        }
      }
      prev = section;
    }
  }
  // A low ledge, two broad slabs, a recessed belt and a projecting crown.
  // The west nose and the northward split are distinct. The front trace and
  // course heights are illustration choices fitted to the December views.
  const outline = [
    [-78, -24],
    [-72, -11],
    [-65, -2],
    [-59, 2],
    [-54, 3],
    [-49, 0.6],
    [-40, -5.8],
    [-28, -9],
    [-19, -11.4],
    [-12, -16.5],
    [-3, -20.8],
    [3, -21.1],
    [9, -31],
    [16, -37.5],
    [25, -45],
  ];
  function trace(u) {
    const i = outline.findIndex(([x]) => x >= u);
    if (i <= 0) return outline[i === 0 ? 0 : outline.length - 1][1];
    const [x, z] = outline[i - 1],
      [x1, z1] = outline[i];
    return z + ((z1 - z) * (u - x)) / (x1 - x);
  }
  const seams = [
    55.4, 57.6, 58.6, 60.3, 61.05, 61.87, 62.47, 63.21, 64.73, 65.48, 67, 68.62, 69.24, 70.03, 70.67,
  ];
  const crown = seams.at(-1);
  for (let i = 1; i < seams.length; i++) {
    const y = seams[i],
      base = seams[i - 1];
    const front = (u) => {
      // Return both shoulders into the bank. A constant depth out to the
      // last block leaves a long, perfectly flat end wall on each flank.
      const taper = T.MathUtils.smoothstep(u, -72, -53) * (1 - T.MathUtils.smoothstep(u, 3, 22));
      const brow = bank(u, y, false) + 1.6 + 49 * taper;
      return Math.min(
        brow,
        Math.max(trace(u) + 0.45 * Math.sin(u * 0.29 + base), bank(u, base, false) - 0.66),
      );
    };
    const gap = 0.095 + 0.12 * random();
    const nose = -56 + jitter(2.8);
    const spans = [
      [-77 + random() * 4, nose - 5 + jitter(1.4), nose + 3, -40 + jitter(4)],
      [-40, -31 + jitter(4), -20 + jitter(4), -11 + jitter(2), -2.95 - gap],
      [-2.95 + gap, 3 + jitter(1), 8 + jitter(2), 14 + jitter(1.5), 21 + jitter(3)],
    ];
    spans[1][0] = spans[0].at(-1);
    // The west shoulder curves away from the viewer. Break along its
    // actual length, since a few feet east can run far back into the bank.
    const shoulder = spans[0];
    for (let k = 2; k > 0; k--) {
      const a = shoulder[k - 1],
        b = shoulder[k];
      const pieces = Math.ceil(Math.hypot(b - a, front(b) - front(a)) / 8);
      for (let n = pieces - 1; n > 0; n--) shoulder.splice(k, 0, a + ((b - a) * (n + jitter(0.24))) / pieces);
    }
    // The distinctive long, unbroken pale shelf ends squarely at the split.
    if (i === 8) spans[1].splice(3, 1);
    for (const cuts of spans) {
      for (let j = 1; j < cuts.length; j++) {
        const a = cuts[j - 1],
          b = cuts[j];
        const overhang = a < -50 && b > -59 && (i === 11 || i === 14);
        const recess = i === 7 || i === 12 || i === 13;
        const projection = overhang ? 2.36 : recess ? -1.26 : jitter(1.12);
        block(a, b, base, y, front, false, projection);
      }
    }
  }
  // Recessed back of the narrow fracture. Without it the sunlit DEM
  // shows through the gap and the joint disappears at grazing angles.
  for (const [bottom, top, toe, brow] of [
    [55.5, 60, -18.9, -21.4],
    [60, 70.12, -21.4, -22.9],
  ]) {
    const a = [-3.68, bottom, toe, 0.08],
      b = [-2.24, bottom, toe, 0.08];
    const c = [-3.68, top, brow, 0.08],
      d = [-2.24, top, brow, 0.08];
    face(a, b, c);
    face(b, d, c);
  }

  // JB-032. Below the exposed point the same rock breaks into shelves on
  // the steep wall. These courses follow the bed and thin out downslope.
  // Their relief is illustrative and ends short of the truck patch.
  for (let base = 27.4; base < 55.4; ) {
    const next = base + 0.54 + random() ** 1.35 * 2.33;
    const y = next > 54.9 ? 55.4 : next;
    const end = -26 - random() * 6;
    const front = (u) => bank(u, base, false) + 0.39;
    for (let a = -73 + random() * 7; a < end - 2; ) {
      const b = Math.min(end, a + 3.4 + random() * 8.3);
      if (random() > (base < 31 ? 0.42 : 0.095)) block(a, b, base, y, front, false, jitter(0.59));
      a = b;
    }
    base = y;
  }
  // Smaller, discontinuous steps frame the loose fan at the head of the V.
  // Leave the draw itself open. These shelves follow the fixed bank, never
  // the slider or the moving inlet label.
  for (const west of [false, true]) {
    for (let y = 54; y < 72; ) {
      const next = y + (y < 65 ? 1.45 : 0.72) + jitter(0.41);
      let u = (west ? -9 : -184) + jitter(3);
      const end = west ? 61 : -91;
      while (u < end - 2) {
        const width = Math.min(4 + 11 * random(), end - u);
        const front = (s) => bank(s, y, west) + 0.37;
        // A crossing on a flat bench can jump landward by tens of feet.
        // Leave those benches on the original slope, without a stretched cap.
        const depths = Array.from({ length: Math.ceil(width) + 1 }, (_, j) => {
          const s = u + Math.min(width, j);
          return [front(s), bank(s, next + 0.55, west)];
        }).flat();
        if (random() > 0.13 && Math.max(...depths) - Math.min(...depths) < 10) {
          block(u, u + width, y, next, front, west);
        }
        u += width;
      }
      y = next;
    }
  }
  // Water cuts a short, steep face into the left bank at the edge of
  // the gravel fan. The channel narrows toward its head. End each course
  // before the dry crossing on the far side of the draw.
  for (let i = 0; i < 8; i++) {
    const base = 59 + i;
    const end = Math.min(90, 77 + 2 * i);
    let u = 56 + jitter(3);
    while (u < end - 1) {
      const next = Math.min(end, u + 4 + 5 * random());
      block(u, next, base, base + 1, (s) => bank(s, base, true) + 1.8, true, jitter(0.68));
      u = next;
    }
  }
  // Opposite the shaded steps, a few broader lips project from the
  // light side of the draw just below the forked tree.
  for (let base = 58; base < 67; base++) {
    for (let x = -190 + jitter(2); x < -150; ) {
      const end = x + 5 + 5 * random();
      block(x, end, base, base + 1, (s) => bank(s, base, false) + 1.3, false, jitter(0.88));
      x = end;
    }
  }
  // Small, angular flakes sit on the slope. Vary scale and aspect together
  // to retain pockets of fines between the larger broken plates.
  for (let i = 0; i < 2900; i++) {
    const x = -205 + jitter(24),
      z = -95 + jitter(29);
    const y = grid.surface(x, z);
    if (y < 55.5 || y > 73.8) continue;
    const r = 0.13 + 0.67 * random() ** 3;
    const top = [x + jitter(0.32) * r, y + (0.31 + random() * 0.38) * r, z, 0.65 + 0.4 * random()];
    const edge = [];
    const turn = random() * 6;
    for (let j = 0; j < 5; j++) {
      const t = turn - j * Math.PI * 0.4;
      const u = x + r * Math.cos(t),
        v = z + r * 0.73 * Math.sin(t);
      edge.push([u, grid.surface(u, v) - 0.04, v, 0.45 + random() * 0.5]);
    }
    for (let j = 0; j < 5; j++) face(top, edge[j], edge[(j + 1) % 5]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('relief', new T.Float32BufferAttribute(shades, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Illustrated shoreline';
  // Project the static rock onto a small sunlight depth map once. This
  // lets projecting lips shade the slabs below without a new shadow pass
  // on every frame. Only the illustrated material reads this texture.
  if (material.uniforms?.rockShade) {
    const width = 1024,
      height = 512;
    const data = new Uint8Array(width * height * 4);
    const project = (i) => {
      const y = xyz[i + 1];
      return [
        ((xyz[i] + 0.5 * y + 224) * width) / 300 - 0.5,
        ((xyz[i + 2] - (26 / 60) * y + 166) * height) / 192 - 0.5,
        y,
      ];
    };
    for (let i = 0; i < xyz.length; i += 9) {
      const [x, z, y] = project(i),
        [bx, bz, by] = project(i + 3),
        [cx, cz, cy] = project(i + 6);
      const area = (bx - x) * (cz - z) - (bz - z) * (cx - x);
      if (Math.abs(area) < 0.0001) continue;
      const left = Math.max(0, Math.ceil(Math.min(x, bx, cx)));
      const right = Math.min(width - 1, Math.floor(Math.max(x, bx, cx)));
      const end = Math.min(height - 1, Math.floor(Math.max(z, bz, cz)));
      for (let row = Math.max(0, Math.ceil(Math.min(z, bz, cz))); row <= end; row++)
        for (let col = left; col <= right; col++) {
          const u = ((col - x) * (cz - z) - (row - z) * (cx - x)) / area;
          const v = ((row - z) * (bx - x) - (col - x) * (bz - z)) / area;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const index = 4 * (col + width * row);
          const sunHeight = y + u * (by - y) + v * (cy - y);
          data[index] = Math.max(data[index], Math.round((sunHeight - 25) * 5));
        }
    }
    const shade = new T.DataTexture(data, width, height, T.RGBAFormat);
    shade.minFilter = shade.magFilter = T.LinearFilter;
    shade.needsUpdate = true;
    material.uniforms.rockShade.value = shade;
  }

  // JB-155. A downward ray finds the visible roof, including the overhang.
  // Only the camera uses this clearance. No intersections means no extra
  // constraint; the original terrain still supplies the swimmer's floor.
  // Index projected triangles in four-foot cells once so movement never
  // traverses every triangle in the cove. Use the same float vertices as
  // the draw call. A cell can contain multiple beds and empty space.
  const probe = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const { min, max } = geometry.boundingBox;
  const col = (x) => Math.floor((x - min.x) / 4);
  const row = (z) => Math.floor((z - min.z) / 4);
  const columns = col(max.x) + 1,
    cells = [];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const pos = geometry.attributes.position;
  function triangle(i) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
  }
  for (let i = 0; i < pos.count; i += 3) {
    triangle(i);
    const endX = col(Math.max(a.x, b.x, c.x)),
      endZ = row(Math.max(a.z, b.z, c.z));
    for (let j = row(Math.min(a.z, b.z, c.z)); j <= endZ; j++)
      for (let k = col(Math.min(a.x, b.x, c.x)); k <= endX; k++) (cells[j * columns + k] ??= []).push(i);
  }
  function top(x, z) {
    if (x < min.x || x > max.x || z < min.z || z > max.z) return -Infinity;
    const candidates = cells[row(z) * columns + col(x)];
    if (!candidates) return -Infinity;
    probe.origin.set(x, max.y + 1, z);
    let roof = -Infinity;
    for (const i of candidates) {
      triangle(i);
      if (probe.intersectTriangle(a, b, c, false, hit)) roof = Math.max(roof, hit.y);
    }
    return roof;
  }
  return { mesh, top };
};
