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
