// Independent of Three and the worksheet. Elevations here are feet above 4800 NGVD 29.
globalThis.readJuniperTerrain = function readJuniperTerrain(data, wreck) {
  const { nx, nz, x: x0, z: z0, heights } = data;
  if (
    nx !== 221 ||
    nz !== 185 ||
    !Number.isFinite(x0) ||
    !Number.isFinite(z0) ||
    x0 !== -760.5776082612574 ||
    z0 !== -637.3850753536681 ||
    typeof heights !== 'string' ||
    heights.length !== 4 * Math.ceil((nx * nz * 2) / 3)
  )
    throw Error('Invalid survey header');
  const bytes = Uint8Array.from(atob(heights), (c) => c.charCodeAt(0));
  if (bytes.length !== 2 * nx * nz) throw Error('Truncated survey');
  // Reject same-length damage too. FNV-1a detects accidental changes to this edition.
  let hash = 2166136261;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  if (hash !== 0x772d3544) throw Error('Unexpected survey edition');
  const view = new DataView(bytes.buffer);
  const grid = Float64Array.from({ length: nx * nz }, (_, i) => view.getInt16(2 * i, true) / 100);
  if (Math.min(...grid) !== -28.99 || Math.max(...grid) !== 102.5)
    throw Error('Unexpected survey elevations');
  const x1 = x0 + 5 * (nx - 1),
    z1 = z0 + 5 * (nz - 1);
  const clamp = (v, hi) => Math.max(0, Math.min(v, hi));
  // Boundary extension is for shading samples beyond the tile.
  function survey(x, z) {
    const col = clamp((x - x0) / 5, nx - 1),
      row = clamp((z - z0) / 5, nz - 1);
    const i = Math.min(nx - 2, Math.floor(col)),
      j = Math.min(nz - 2, Math.floor(row));
    const a = col - i,
      b = row - j,
      k = i + nx * j;
    return (
      (1 - b) * ((1 - a) * grid[k] + a * grid[k + 1]) + b * ((1 - a) * grid[k + nx] + a * grid[k + nx + 1])
    );
  }
  // Hypothetical substrate under the vehicle. Avoid stacking a model on
  // top of relief that may already contain it. Never mutate survey data.
  function bed(x, z) {
    const a = x - wreck.x,
      b = z - wreck.z,
      r = Math.hypot(a, b);
    if (r >= 21) return survey(x, z);
    const local = 5.514 - 0.2693 * a - 0.6913 * b - 0.00155 * a * a + 0.008 * a * b + 0.0001 * b * b;
    const blend = clamp((r - 12) / 9, 1);
    return local + blend * (survey(x, z) - local);
  }
  // Same diagonal and 2.5 ft subdivision as the rendered triangles.
  function surface(x, z, withWreck = true) {
    const col = (x - x0) / 2.5,
      row = (z - z0) / 2.5,
      i = Math.floor(col),
      j = Math.floor(row);
    const left = x0 + 2.5 * i,
      top = z0 + 2.5 * j,
      a = col - i,
      b = row - j;
    const pick = withWreck ? bed : survey;
    const p = pick(left + 2.5, top),
      q = pick(left, top + 2.5);
    if (a + b <= 1) return (1 - a - b) * pick(left, top) + a * p + b * q;
    return (a + b - 1) * pick(left + 2.5, top + 2.5) + (1 - b) * p + (1 - a) * q;
  }
  return { nx, nz, x0, z0, x1, z1, survey, bed, surface };
};

// A 20 ft display mesh surrounds the original cove. The atlas, measurements,
// camera contacts and wreck still use only the detailed survey above.
globalThis.readJuniperBasin = function readJuniperBasin(encoded, grid) {
  const nx = 286,
    nz = 222,
    spacing = 20;
  const x0 = grid.x0 - 2300,
    z0 = grid.z0 - 1500;
  const x1 = x0 + spacing * (nx - 1),
    z1 = z0 + spacing * (nz - 1);
  if (typeof encoded !== 'string' || encoded.length !== 4 * Math.ceil((nx * nz * 2) / 3))
    throw Error('Invalid basin header');
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  let hash = 2166136261;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  if (bytes.length !== nx * nz * 2 || hash !== 0x5cceeeca) throw Error('Unexpected basin edition');
  const data = new DataView(bytes.buffer);
  const height = (i, j) => data.getInt16(2 * (i + j * nx), true) / 100;
  const west = 115,
    north = 75;
  const east = west + (grid.x1 - grid.x0) / spacing;
  const south = north + (grid.z1 - grid.z0) / spacing;
  const inside = (i, j) => i >= west && i <= east && j >= north && j <= south;
  const ratio = spacing / 2.5;

  // Address the cove's row-major vertices directly. A coarse cell sharing a
  // fine edge fans out to every sample on that edge, leaving no T-junctions.
  function extend(xyz, indices, relief, cols) {
    const lookup = new Uint32Array(nx * nz);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (inside(i, j)) {
          lookup[k] = ratio * ((j - north) * cols + i - west);
          continue;
        }
        lookup[k] = xyz.length / 3;
        const y = height(i, j);
        xyz.push(x0 + spacing * i, y, z0 + spacing * j);
        let sum = 0;
        for (const p of [
          height(Math.max(i - 1, 0), j),
          height(Math.min(i + 1, nx - 1), j),
          height(i, Math.max(j - 1, 0)),
          height(i, Math.min(j + 1, nz - 1)),
        ])
          sum += Math.atan(Math.max(0, (p - y) / spacing));
        relief.push(0.97 - (0.91 * sum) / 4);
      }
    }
    function fan(a, b, tip) {
      const step = (b - a) / ratio;
      for (let k = 0; k < ratio; k++) indices.push(a + k * step, a + (k + 1) * step, tip);
    }
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        if (i >= west && i < east && j >= north && j < south) continue;
        const k = i + j * nx;
        const a = lookup[k],
          b = lookup[k + 1],
          c = lookup[k + nx],
          d = lookup[k + nx + 1];
        const alongX = i >= west && i < east;
        const alongZ = j >= north && j < south;
        if (alongX && j === south) fan(b, a, c);
        else if (alongZ && i === east) fan(a, c, b);
        else indices.push(a, c, b);
        if (alongX && j === north - 1) fan(c, d, b);
        else if (alongZ && i === west - 1) fan(d, b, c);
        else indices.push(b, c, d);
      }
    }
  }

  // Sample the same triangles for the road. In each fan, intersect the
  // ray from its tip through the query point with the fine boundary.
  function surface(x, z) {
    const u = (x - x0) / spacing,
      v = (z - z0) / spacing;
    if (u < 0 || v < 0 || u > nx - 1 || v > nz - 1) throw Error('Outside basin');
    if (inside(u, v)) return grid.surface(x, z);
    const i = Math.min(nx - 2, Math.floor(u)),
      j = Math.min(nz - 2, Math.floor(v)),
      a = u - i,
      b = v - j;
    const alongX = i >= west && i < east;
    const alongZ = j >= north && j < south;
    if (a + b <= 1) {
      if (alongX && j === south && b < 1)
        return b * height(i, j + 1) + (1 - b) * grid.surface(x0 + spacing * (i + a / (1 - b)), grid.z1);
      if (alongZ && i === east && a < 1)
        return a * height(i + 1, j) + (1 - a) * grid.surface(grid.x1, z0 + spacing * (j + b / (1 - a)));
      return (1 - a - b) * height(i, j) + a * height(i + 1, j) + b * height(i, j + 1);
    }
    if (alongX && j === north - 1)
      return (1 - b) * height(i + 1, j) + b * grid.surface(x0 + spacing * (i + 1 - (1 - a) / b), grid.z0);
    if (alongZ && i === west - 1)
      return (1 - a) * height(i, j + 1) + a * grid.surface(grid.x0, z0 + spacing * (j + 1 - (1 - b) / a));
    return (a + b - 1) * height(i + 1, j + 1) + (1 - a) * height(i, j + 1) + (1 - b) * height(i + 1, j);
  }
  return { nx, nz, x0, z0, x1, z1, spacing, height, extend, surface };
};
