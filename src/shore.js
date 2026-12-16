// Drape the photographed road, parking apron and visible paths in world
// feet. Parking and vehicle geometry use the same local units.
globalThis.createShore = function createShore(scene, grid, geography) {
  const { road, bays, paths } = geography;
  const pavement = new THREE.MeshLambertMaterial({ color: 0x55575c });
  const paint = new THREE.MeshBasicMaterial({ color: 0xeee7ca });
  const dirt = new THREE.MeshLambertMaterial({ color: 0xe9bd85 });
  const verge = new THREE.MeshLambertMaterial({ color: 0x967358 });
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
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= cols; j++) {
        const point = sample(i / steps, 1 - j / cols);
        const x = Math.max(grid.x0, point.x),
          z = Math.max(grid.z0, point.z);
        points.setXYZ(i * (cols + 1) + j, x, grid.surface(x, z) + lift, z);
      }
    mesh.computeVertexNormals();
    const feature = new THREE.Mesh(mesh, material);
    feature.name = name;
    group.add(feature);
  }
  function ribbon(line, width, mat, lift, name, start = 0, end = 1) {
    const steps = Math.ceil((line.getLength() * (end - start)) / 1.25);
    surface(
      name,
      steps,
      Math.ceil(width / 1.25),
      (t, u) => at(line, start + (end - start) * t, (u - 0.5) * width),
      mat,
      lift,
    );
  }
  ribbon(roadLine, 28, verge, 0.15, 'Shoulders');
  ribbon(roadLine, 24, pavement, 0.24, 'North Picnic Road');
  for (let i = 0; i < roadLine.getLength() - 10; i += 35)
    ribbon(
      roadLine,
      0.38,
      paint,
      0.31,
      'Lane mark',
      i / roadLine.getLength(),
      (i + 10) / roadLine.getLength(),
    );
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
  // Build in feet. Each vehicle shares one draw across its body, glass,
  // trim and running gear. Positive Z points into the bay.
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
  return function drive(time) {
    const t = 0.025 + (((time * 14) / roadLine.getLength() + 0.25) % 0.95);
    park(cruiser, at(roadLine, t, 5.7), at(roadLine, t + 0.01, 5.7));
  };
};
