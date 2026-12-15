// Drape the photographed road, parking apron and visible paths in world
// feet. Only the miniature vehicles need a local-to-world scale factor.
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
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x111111 }),
    glassMat = new THREE.MeshPhongMaterial({ color: 0x1d3557, shininess: 90 });
  const createVehicleMesh = (col, isDiveTruck = false) => {
    const car = new THREE.Group(),
      paintMat = new THREE.MeshPhongMaterial({ color: col, shininess: 65 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 3.6), paintMat);
    chassis.position.y = 0.45;
    car.add(chassis);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, isDiveTruck ? 1.8 : 2.1), paintMat);
    cabin.position.set(0, 0.92, isDiveTruck ? -0.35 : -0.1);
    car.add(cabin);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.42, 1.9), glassMat);
    wind.position.set(0, 0.92, isDiveTruck ? -0.35 : -0.1);
    car.add(wind);
    [
      [-0.85, -1.1],
      [0.85, -1.1],
      [-0.85, 1.1],
      [0.85, 1.1],
    ].forEach((w) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(w[0], 0.28, w[1]);
      car.add(wheel);
    });
    return car;
  };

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
    const car = createVehicleMesh(color, index === 4);
    car.scale.setScalar(3.7);
    const t = (index + 0.5) / (bays.length - 1);
    park(car, bayPoint(t, 0.61), bayPoint(t, 0.95));
    group.add(car);
  }
  const cruiser = createVehicleMesh(0xf1b54a);
  cruiser.scale.setScalar(3.7);
  group.add(cruiser);
  return function drive(time) {
    const t = 0.025 + (((time * 14) / roadLine.getLength() + 0.25) % 0.95);
    park(cruiser, at(roadLine, t, 5.7), at(roadLine, t + 0.01, 5.7));
  };
};
