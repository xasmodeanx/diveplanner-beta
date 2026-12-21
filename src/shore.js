// Drape the photographed road, parking apron and visible paths in world
// feet. Parking and vehicle geometry use the same local units.
// Seamless aggregate, patches and repaired cracks. World-space UVs keep
// their scale and alignment as the road bends into the parking apron.
function asphaltTexture() {
  let seed = 17441;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const size = 512,
    pixels = new Uint8Array(size * size * 4);
  const values = Float32Array.from({ length: size * size }, noise);
  function mottling(x, z, scale) {
    const i = Math.floor(x / scale),
      j = Math.floor(z / scale);
    const a = x / scale - i,
      b = z / scale - j;
    const at = (u, v) => values[(u % (size / scale)) + size * (v % (size / scale))];
    return (
      (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) +
      b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1)) -
      0.5
    );
  }
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const k = 4 * (x + size * z);
      const gray =
        194 +
        58 * mottling(x, z, 64) +
        48 * mottling(x, z, 16) +
        36 * mottling(x, z, 4) +
        76 * (noise() - 0.5);
      pixels.fill(Math.min(255, gray), k, k + 3);
      pixels[k + 3] = 255;
    }
  // Fine cracks and four longer, darker repairs between the stripes.
  // Wrap the walk on both axes so the edges of the tile line up.
  for (let i = 0; i < 23; i++) {
    const long = i >= 19;
    let x = noise() * size,
      z = noise() * size;
    const angle = noise() * Math.PI * (long ? 1 : 2);
    const length = long ? 230 : 20 + noise() * 86;
    const jitter = () => (long ? 1.3 : 1) * (noise() - 0.5);
    for (let j = 0; j < length; j++) {
      const k = 4 * (Math.floor(x) + size * Math.floor(z));
      pixels.fill(pixels[k] * (long ? 0.42 : 0.67), k, k + 3);
      x = (x + size + Math.cos(angle) + jitter()) % size;
      z = (z + size + Math.sin(angle) + jitter()) % size;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
globalThis.createShore = function createShore(scene, grid, geography, basin) {
  const { road, bays, paths } = geography;
  const aggregate = asphaltTexture();
  const pavement = new THREE.MeshLambertMaterial({
    map: aggregate, aoMap: aggregate, aoMapIntensity: 1.25, vertexColors: true, fog: false,
  });
  const paint = new THREE.MeshLambertMaterial({ color: 0xf4c456, map: aggregate, fog: false });
  const dirt = new THREE.MeshLambertMaterial({ color: 0xf5ca92, map: aggregate });
  const verge = new THREE.MeshLambertMaterial({ color: 0xd8ad7f, map: aggregate, fog: false });
  const group = new THREE.Group();
  scene.add(group);
  const curve = (points) => new THREE.CatmullRomCurve3(points.map(({ x, z }) => new THREE.Vector3(x, 0, z)));
  const roadLine = curve(road);
  function at(line, t, offset) {
    const p = line.getPointAt(t),
      dir = line.getTangentAt(t);
    p.x -= dir.z * offset;
    p.z += dir.x * offset;
    return p;
  }
  function surface(name, steps, cols, sample, material, lift) {
    const mesh = new THREE.PlaneGeometry(1, 1, cols, steps);
    const points = mesh.attributes.position;
    const colors =
      material === pavement ? new THREE.BufferAttribute(new Float32Array(points.count * 3), 3) : null;
    // JB-L7. Retain the original registration along the roads. Resolve
    // smaller cracks in the bays, where a guest can stand beside the paint.
    const repeat = name === 'Parking bays' ? 36 : 128;
    if (colors) mesh.setAttribute('uv2', mesh.attributes.uv.clone());
    const tint = new THREE.Color(),
      dust = new THREE.Color(0xd2af85);
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= cols; j++) {
        const point = sample(i / steps, 1 - j / cols);
        const x = point.x,
          z = point.z,
          k = i * (cols + 1) + j;
        points.setXYZ(k, x, basin.surface(x, z) + lift, z);
        if (material.map) mesh.attributes.uv.setXY(k, x / repeat, z / repeat);
        if (colors) {
          mesh.attributes.uv2.setXY(k, x / 87, z / 87);
          const across = Math.abs(j / cols - 0.5) * 24;
          const track = Math.min(Math.abs(across - 3), Math.abs(across - 9));
          const wear = name === 'Parking bays' ? 0 : 0.13 * Math.max(0, 1 - track / 1.8);
          const inside = name === 'Parking bays' && j > cols / 2 ||
            name === 'North Picnic Road' && j < cols / 2 && x > -462 && x < -355 && z < -345;
          const shoulder = inside ? 0 : Math.max(0, (across - 9.5 + 0.34 * Math.sin(0.37 * x + 0.14 * z)) / 3);
          tint
            .setHex(0x817d77)
            .multiplyScalar(1 - wear)
            .lerp(dust, shoulder);
          colors.setXYZ(k, tint.r, tint.g, tint.b);
        }
      }
    if (colors) mesh.setAttribute('color', colors);
    mesh.computeVertexNormals();
    const feature = new THREE.Mesh(mesh, material);
    feature.name = name;
    group.add(feature);
  }
  function ribbon(line, width, mat, lift, name) {
    const steps = Math.ceil(line.getLength() / (width > 4 ? 2 : 1.25));
    surface(name, steps, Math.ceil(width / 1.5), (t, u) => at(line, t, (u - 0.5) * width), mat, lift);
  }
  // The public aerial shows a continuous unstriped loop. Keep stall paint at the pullout.
  const loop = curve(geography.loop);
  loop.closed = true;
  const access = curve(geography.approachRoad);
  ribbon(access, 28, verge, 0.13, 'Access shoulders');
  ribbon(loop, 28, verge, 0.15, 'Shoulders');
  ribbon(access, 24, pavement, 0.2, 'Access road');
  ribbon(loop, 24, pavement, 0.24, 'North Picnic Road');
  for (const points of paths) ribbon(curve(points), 3.3, dirt, 0.18, 'Visible trail');
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  function stripe(i, t) {
    return mix(...bays[i], t);
  }
  function bayPoint(t, u) {
    const position = t * (bays.length - 1),
      i = Math.min(bays.length - 2, Math.floor(position));
    return mix(stripe(i, u), stripe(i + 1, u), position - i);
  }
  surface('Parking bays', 108, 24, bayPoint, pavement, 0.21);
  bays.forEach((_, i) =>
    surface(
      'Stripe',
      20,
      1,
      (u, t) => {
        const p = stripe(i, 0.28 + u * 0.7);
        p.x -= (t - 0.5) * 0.27;
        return p;
      },
      paint,
      0.29,
    ),
  );
  // JB-030. The shore end of each illustrated stall has a faded stop.
  // Lay the chamfered concrete across the bay, following its local grade.
  const stop = new THREE.BoxGeometry(6, .56, .76, 1, 2, 1);
  const corners = stop.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    if (corners.getY(i) > 0) corners.setZ(i, corners.getZ(i) * .62);
  }
  stop.computeVertexNormals();
  const stops = new THREE.InstancedMesh(stop, new THREE.MeshLambertMaterial(), bays.length - 1);
  stops.name = 'Wheel stops';
  const timber = [], post = new THREE.Object3D();
  const ground = (x, z, lift = 0) => new THREE.Vector3(x, basin.surface(x, z) + lift, z);
  const span = (a, b) => {
    post.position.lerpVectors(a, b, .5);
    const along = b.clone().sub(a);
    post.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), along.normalize());
    post.updateMatrix();
    return post.matrix;
  };
  for (let i = 0; i < stops.count; i++) {
    const p = (offset) => {
      const { x, z } = bayPoint((i + .5 + offset) / stops.count, .96);
      return ground(x, z, .46);
    };
    stops.setMatrixAt(i, span(p(-.31), p(.31)));
    stops.setColorAt(i, new THREE.Color([0xd3a141, 0xe7af3b, 0xb89551][i % 3]));
  }
  group.add(stops);
  // Two rails follow the bend and finish at the ends of the apron.
  // Neither of the two visible paths out of the lot is fenced off.
  function fence(points) {
    let last;
    for (const [x, z] of points) {
      const foot = ground(x, z);
      const atHeight = (p, h) => p.clone().setY(p.y + h);
      timber.push([atHeight(foot, -.48), atHeight(foot, 3.13), .46, 0x755339]);
      if (last) {
        for (const h of [1.28, 2.63]) timber.push([atHeight(last, h), atHeight(foot, h), .32, 0x916e4a]);
      }
      last = foot;
    }
  }
  fence([[-471,-344],[-469,-353],[-467,-362],[-465,-368],[-475,-371],[-486,-375],[-497,-379],[-508,-383]]);
  fence([[-346,-345],[-348,-355],[-350,-365],[-341,-371],[-333,-377],[-325,-384],[-318,-392]]);
  const shoulder = curve(road.slice(6, 15));
  const posts = Math.ceil(shoulder.getLength() / 10);
  fence(Array.from({ length: posts + 1 }, (_, i) => {
    const { x, z } = at(shoulder, i / posts, -16);
    return [x, z];
  }));
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), timber.length);
  rails.name = 'Timber rails';
  timber.forEach(([a, b, width, tint], i) => {
    post.scale.set(a.distanceTo(b) + .1, width, width);
    rails.setMatrixAt(i, span(a, b));
    rails.setColorAt(i, new THREE.Color(tint));
  });
  group.add(rails);
  // Build in feet. Each vehicle shares one draw across its body, glass,
  // trim and running gear. Positive Z points into the bay.
  // Approximate vault building. The roof marks the photographed footprint.
  const hut = new THREE.Group();
  hut.name = 'Restroom';
  const { x, z } = geography.restroom;
  hut.position.set(x, basin.surface(x, z), z);
  group.add(hut);
  function panel(color, width, height, depth, x, y, z) {
    const part = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshLambertMaterial({ color }),
    );
    part.position.set(x, y, z);
    hut.add(part);
  }
  panel(0xd9ba90, 9, 12, 12, 0, 2.5, 0);
  panel(0x8b412c, 10, 0.8, 13, 0, 8.6, 0);
  panel(0x394739, 3.3, 7, 0.25, 0, 3.5, 6);
  panel(0x225b8e, 1.6, 1.6, 0.3, 0, 5.6, 6.05);
  panel(0x33302a, 1, 3.5, 1, -3, 9.6, -4);

  const enamel = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 28, specular: 0x262833 });
  const umbra = new THREE.MeshBasicMaterial({
    color: 0x10151f,
    opacity: 0.23,
    transparent: true,
    depthWrite: false,
  });
  function vehicle(body, pickup = false) {
    const steel = 0xa6b3bb,
      rubber = 0x141824,
      trim = 0x262f37,
      glass = 0x27455b;
    const positions = [],
      normals = [],
      colors = [];
    const car = new THREE.Group();
    car.name = pickup ? 'Pickup' : 'Wagon';
    function add(shape, color, x, y, z, rx = 0, ry = 0, rz = 0) {
      const geo = shape.index ? shape.toNonIndexed() : shape;
      geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
      const { position, normal } = geo.attributes,
        c = new THREE.Color(color);
      positions.push(...position.array);
      normals.push(...normal.array);
      for (let i = 0; i < position.count; i++) colors.push(c.r, c.g, c.b);
    }
    function box(color, x, y, z, w, h, d, rx, ry, rz) {
      add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
    }
    const rear = pickup ? -8.6 : -7.35,
      front = 7.76,
      length = front - rear,
      center = (front + rear) / 2;
    box(trim, 0, 1.34, center, 5.74, 1.04, length - 0.33);
    box(body, 0, 2.48, center, 6.12, 1.96, length);
    box(body, 0, 3.47, 5.6, 6.03, 0.31, 4.22);
    const back = pickup ? -2.51 : -6.54;
    // Sloped windscreens and a glasshouse with painted pillars.
    const roof = pickup ? 5.97 : 5.57;
    box(glass, 0, (3.47 + roof) / 2, (back + 2.51) / 2, 5.77, roof - 3.47, 2.51 - back);
    box(glass, 0, (3.47 + roof) / 2, 3.04, 5.8, roof - 3.07, 0.24, -0.48);
    box(glass, 0, (3.47 + roof) / 2, back - 0.24, 5.78, roof - 3.33, 0.22, 0.21);
    box(body, 0, roof, (back + 2.66) / 2, 6.01, 0.26, 2.66 - back);
    box(trim, 0, roof - 0.1, back - 0.05, 5.91, 0.14, 0.33);
    box(0xfe5351, 0, roof - 0.04, back - 0.23, 1.38, 0.14, 0.08);
    for (const s of [-1, 1]) {
      const side = s * 2.9;
      box(body, side, roof - 1.15, 3.03, 0.18, 2.84, 0.24, -0.48);
      box(body, side, roof - 1.13, back - 0.25, 0.24, 2.54, 0.38, 0.21);
      box(trim, side, 4.46, 0.01, 0.14, 2.56, 0.31);
      if (!pickup) {
        box(body, side, 4.48, -3.58, 0.15, 2.18, 0.41);
        box(trim, s * 2.42, roof + 0.22, -2.03, 0.17, 0.21, 7.7);
      }
      box(steel, s * 2.92, 3.55, (back + 2.46) / 2, 0.09, 0.09, 2.5 - back);
      box(trim, s * 3.32, 3.93, 2.85, 0.85, 0.55, 0.59);
      box(steel, s * 3.36, 3.94, 2.54, 0.55, 0.35, 0.035);
      box(trim, s * 3.067, 2.39, 0.02, 0.024, 1.86, 0.054);
      for (const z of [0.53, -1.97]) box(trim, s * 3.1, 3.07, z, 0.1, 0.15, 0.64);
      box(trim, s * 3.03, 1.29, 0, 0.27, 0.28, 6.47);
      box(steel, s * 3.04, 1.41, 0, 0.29, 0.07, 6.4);
      for (const axle of [rear + 2.82, front - 2.65]) {
        const wheel = (x, r, h, c) =>
          add(new THREE.CylinderGeometry(r, r, h, 20), c, s * x, 1.16, axle, 0, 0, Math.PI / 2);
        wheel(3, 1.16, 0.81, rubber);
        wheel(3.43, 0.73, 0.085, steel);
        wheel(3.49, 0.52, 0.066, trim);
        wheel(3.54, 0.25, 0.052, steel);
        for (let j = 0; j < 6; j++) box(steel, s * 3.54, 1.16, axle, 0.045, 0.12, 1.21, (j * Math.PI) / 6);
      }
      box(0xa21c28, s * 2.71, 2.68, rear - 0.055, 0.69, 1.58, 0.19);
      box(0xff5940, s * 2.71, 2.95, rear - 0.16, 0.58, 0.61, 0.04);
      box(0xffecce, s * 2.71, 2.33, rear - 0.16, 0.58, 0.32, 0.04);
      box(0xfff5da, s * 2.27, 2.86, front + 0.06, 1.37, 0.7, 0.17);
      box(0xfcb64f, s * 2.82, 2.47, front + 0.06, 0.36, 0.24, 0.18);
    }
    if (pickup) {
      box(trim, 0, 3.48, -5.79, 5.72, 0.09, 5.34);
      for (const s of [-1, 1]) box(body, s * 2.87, 3.76, -5.75, 0.38, 0.69, 5.7);
      box(body, 0, 3.75, rear + 0.12, 6.08, 0.68, 0.33);
      box(trim, 0, 4.11, rear + 0.12, 6.13, 0.07, 0.37);
    } else {
      box(glass, 0, 4.42, -7.04, 5.64, 2.02, 0.18, 0.26);
      box(trim, 0, 3.72, -7.34, 3.05, 0.083, 0.07);
    }
    box(trim, 0, pickup ? 3.48 : 3.19, rear - 0.08, 1.36, 0.24, 0.11);
    box(trim, 0, 2.72, front + 0.02, 3.3, 1.27, 0.18);
    for (let j = 0; j < 4; j++) box(steel, 0, 2.32 + j * 0.25, front + 0.14, 3.12, 0.066, 0.12);
    for (const end of [rear, front]) {
      box(steel, 0, 1.47, end, 6.29, 0.57, 0.47);
      box(trim, 0, 1.15, end, 6.11, 0.16, 0.42);
      box(0xede7ce, 0, 1.62, end + Math.sign(end) * 0.26, 1.21, 0.6, 0.04);
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, values] of [
      ['position', positions],
      ['normal', normals],
      ['color', colors],
    ])
      geo.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    car.add(new THREE.Mesh(geo, enamel));
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(7.19, length + 0.49), umbra);
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(0, 0.026, center);
    car.add(shade);
    return car;
  }
  function park(car, a, b) {
    const y = grid.surface(a.x, a.z);
    car.position.set(a.x, y + 0.32, a.z);
    car.rotation.order = 'YXZ';
    car.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    car.rotation.x = -Math.atan2(grid.surface(b.x, b.z) - y, Math.hypot(b.x - a.x, b.z - a.z));
    const rightX = Math.cos(car.rotation.y),
      rightZ = -Math.sin(car.rotation.y);
    car.rotation.z = Math.atan2(
      grid.surface(a.x + 3 * rightX, a.z + 3 * rightZ) - grid.surface(a.x - 3 * rightX, a.z - 3 * rightZ),
      6,
    );
  }
  for (const [index, color] of [
    [1, 0xeee9de],
    [4, 0xde4e29],
    [7, 0x407385],
    [10, 0xd1d7dd],
  ]) {
    const car = vehicle(color, index === 4);
    const t = (index + 0.5) / (bays.length - 1);
    park(car, bayPoint(t, 0.61), bayPoint(t, 0.95));
    group.add(car);
  }
  const cruiser = vehicle(0xf1b54a);
  group.add(cruiser);
  function drive(time) {
    const t = 0.025 + (((time * 14) / roadLine.getLength() + 0.25) % 0.95);
    park(cruiser, at(roadLine, t, 5.7), at(roadLine, t + 0.01, 5.7));
  }
  drive.vehicles = group.children.filter((child) => child.isGroup && child !== hut);
  return drive;
};
