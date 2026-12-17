// Close-up models share the terrain's local feet. Loose finds rest on
// the rendered surface and leave survey elevations unchanged.
globalThis.createHabitat = function createHabitat(T, scene, animals, grid) {
  const v = (...a) => new T.Vector3(...a),
    color = (n) => new T.Color(n);
  const { sin, cos, PI } = Math,
    tau = 2 * PI;
  const ground = grid.surface;
  const root = new T.Group();
  scene.add(root);
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const shellFinish = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 22,
    specular: 0x34312c,
    side: T.DoubleSide,
  });
  const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  function paint(geo, tint) {
    const a = geo.attributes.position,
      rgb = [];
    for (let i = 0; i < a.count; i++) {
      const c = typeof tint === 'function' ? tint(a.getX(i), a.getY(i), a.getZ(i), i) : color(tint);
      rgb.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    return geo;
  }
  // Bake rigid details in each moving part into a single indexed draw.
  function batch(parent, finish = shellFinish) {
    const points = [],
      rgb = [],
      indices = [],
      normals = [];
    function add(geo, tint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      paint(geo, tint);
      geo.rotateX(rx);
      geo.rotateY(ry);
      geo.rotateZ(rz);
      geo.translate(x, y, z);
      const offset = points.length / 3;
      const { position, normal, color } = geo.attributes;
      for (let i = 0; i < position.array.length; i++) {
        points.push(position.array[i]);
        rgb.push(color.array[i]);
        normals.push(normal.array[i]);
      }
      if (geo.index) for (const k of geo.index.array) indices.push(k + offset);
      else for (let k = 0; k < position.count; k++) indices.push(k + offset);
    }
    function oval(c, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0) {
      add(new T.SphereGeometry(1, 18, 12).scale(a, b, d), c, x, y, z, rx, ry, rz);
    }
    function rod(c, start, end, r, t = r, n = 9) {
      const from = v(...start),
        to = v(...end),
        delta = to.clone().sub(from);
      const shape = new T.CylinderGeometry(t, r, delta.length(), n);
      shape.applyMatrix4(
        new T.Matrix4().makeRotationFromQuaternion(
          new T.Quaternion().setFromUnitVectors(v(0, 1, 0), delta.normalize()),
        ),
      );
      add(shape, c, ...from.lerp(to, 0.5).toArray());
    }
    function thread(c, path, r) {
      add(new T.TubeGeometry(new T.CatmullRomCurve3(path.map((a) => v(...a))), 16, r, 6, false), c);
    }
    function ring(c, x, y, z, r, wire, rx = 0, ry = 0) {
      add(new T.TorusGeometry(r, wire, 6, 28), c, x, y, z, rx, ry);
    }
    function finishMesh(name) {
      const geo = new T.BufferGeometry();
      for (const [k, a] of [
        ['position', points],
        ['normal', normals],
        ['color', rgb],
      ])
        geo.setAttribute(k, new T.Float32BufferAttribute(a, 3));
      geo.setIndex(indices);
      const mesh = new T.Mesh(geo, finish);
      mesh.name = name;
      parent.add(mesh);
      return mesh;
    }
    return { add, oval, rod, thread, ring, finishMesh };
  }
  // Continuous rings give the fish its wide skull, narrowing wrist and
  // countershading. The outer fin rays can flex independently of the trunk.
  function skin(rows, segments, point) {
    const xyz = [],
      indices = [];
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k < segments; k++) {
        xyz.push(...point(j / rows, (tau * k) / segments));
        if (j === rows) continue;
        const a = j * segments + k,
          b = j * segments + ((k + 1) % segments);
        indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  // Fit feathered contact patches to the same triangles as the substrate.
  function shade(parent, x, z, rx, rz) {
    const geom = new T.PlaneGeometry(2, 2, 14, 14);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = x + rx * pos.getX(i),
        w = z - rz * pos.getY(i);
      pos.setXYZ(i, u, ground(u, w) + 0.006, w);
    }
    const mesh = new T.Mesh(
      geom,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 disk;void main(){disk=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 disk;void main(){gl_FragColor=vec4(.016,.041,.032,.59*(1.-smoothstep(.02,1.,dot(disk,disk))));}',
      }),
    );
    parent.add(mesh);
  }
  // JB-L2. A loose casing on the way home, separate from the pickup's wheels.
  // Cross-section in radial/axial feet. The axle points out from the wall.
  const rubber = batch(root, matte);
  const section = [
    [0.76, -0.28],
    [0.73, -0.33],
    [0.76, -0.38],
    [0.88, -0.41],
    [1.09, -0.43],
    [1.27, -0.38],
    [1.33, -0.32],
    [1.34, 0.32],
    [1.27, 0.38],
    [1.09, 0.43],
    [0.88, 0.41],
    [0.76, 0.38],
    [0.73, 0.33],
    [0.76, 0.28],
    [1.12, 0.3],
    [1.21, 0.23],
    [1.21, -0.23],
    [1.12, -0.3],
    [0.76, -0.28],
  ];
  rubber.add(
    new T.LatheGeometry(
      section.map(([r, y]) => new T.Vector2(r, y)),
      64,
    ),
    (x, y, z) =>
      color(Math.abs(y) < 0.31 ? 0x151b18 : 0x2d322d).lerp(
        color(0x645b43),
        Math.max(0, z - 0.65) * (0.62 + 0.31 * sin(21 * x)),
      ),
    0,
    0,
    0,
    PI / 2,
  );
  for (const s of [-1, 1]) {
    rubber.ring(0x49473b, 0, 0, s * 0.397, 0.84, 0.021);
    rubber.ring(0x222827, 0, 0, s * 0.414, 1.15, 0.016);
  }
  for (let k = 0; k < 44; k++) {
    for (let lane = -1; lane <= 1; lane++) {
      const a = (tau * (k + (lane ? 0.32 : 0))) / 44;
      rubber.add(
        new T.BoxGeometry(0.15, 0.093, 0.218),
        k % 5 ? 0x353b37 : 0x47493c,
        -sin(a) * 1.36,
        cos(a) * 1.36,
        lane * 0.232,
        0,
        lane * 0.24,
        a,
      );
    }
  }
  const casing = rubber.finishMesh('Loose tire');
  casing.rotation.x = (-25 * PI) / 180; // 65 degrees above horizontal
  casing.position.set(-45, 0, 22.2);
  const tread = casing.geometry.attributes.position;
  const vertex = new T.Vector3();
  let contact = -Infinity;
  for (let i = 0; i < tread.count; i++) {
    vertex.fromBufferAttribute(tread, i).applyEuler(casing.rotation).add(casing.position);
    contact = Math.max(contact, ground(vertex.x, vertex.z) - vertex.y);
  }
  casing.position.y = contact - 0.085;
  shade(root, casing.position.x, casing.position.z, 1.67, 1.39);
  const fish = group(animals);
  fish.name = 'Catfish';
  fish.scale.setScalar(0.64);
  const trunk = batch(fish);
  const profile = [
    [-1, 0.018, 0.038],
    [-0.91, 0.08, 0.11],
    [-0.7, 0.097, 0.127],
    [-0.38, 0.17, 0.193],
    [0, 0.226, 0.255],
    [0.39, 0.263, 0.246],
    [0.65, 0.29, 0.212],
    [0.84, 0.256, 0.159],
    [0.96, 0.175, 0.088],
    [1, 0, 0],
  ];
  const body = skin(90, 64, (u, a) => {
    const j = Math.min(8, Math.floor(u * 9));
    const [x, w, h] = profile[j].map((q, i) => q + (profile[j + 1][i] - q) * (u * 9 - j));
    return [x, h * cos(a) - Math.max(0, x - 0.55) * 0.107, w * sin(a)];
  });
  trunk.add(body, (x, y, z) => {
    const s = sin(79 * x + 21 * z) * sin(55 * z - 28 * y) + 0.48 * cos(201 * x + 46 * y);
    const side = color(0xcbb784).lerp(color(0x607e71), T.MathUtils.smoothstep(y, -0.15, -0.045));
    return side.lerp(color(0x1e363a), T.MathUtils.smoothstep(y, -0.025, 0.2)).multiplyScalar(1 + 0.13 * s);
  });
  function fin(b, outline, tint) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
    b.add(new T.ShapeGeometry(shape), tint);
    for (let j = 1; j < outline.length - 1; j++) {
      const [x, y] = outline[j];
      b.rod(0x819380, [0, 0, 0.004], [x, y, 0.004], 0.007, 0.002, 5);
    }
  }
  const blade = batch(fish, matte);
  fin(
    blade,
    [
      [0, 0.1],
      [-0.21, 0.18],
      [-0.48, 0.34],
      [-0.59, 0.35],
      [-0.55, 0.25],
      [-0.46, 0.14],
      [-0.37, 0],
      [-0.45, -0.12],
      [-0.52, -0.22],
      [-0.56, -0.31],
      [-0.44, -0.28],
      [-0.22, -0.16],
      [0, -0.095],
    ],
    0x415957,
  );
  const tail = blade.finishMesh('Forked tail');
  tail.position.x = -0.88;
  const dorsal = batch(fish, matte);
  fin(
    dorsal,
    [
      [0.08, 0],
      [0.04, 0.25],
      [-0.025, 0.205],
      [-0.1, 0.155],
      [-0.2, 0.1],
      [-0.34, 0.025],
      [-0.37, -0.05],
    ],
    0x415954,
  );
  dorsal.finishMesh('Dorsal').position.set(0.17, 0.224, 0);
  trunk.oval(0x394c45, -0.59, 0.14, 0, 0.16, 0.054, 0.022, 0, 0, 0.25);
  trunk.oval(0x4e5c4a, -0.44, -0.156, 0, 0.27, 0.065, 0.014, 0, 0, -0.36);
  trunk.oval(0x352827, 0.966, -0.055, 0, 0.047, 0.026, 0.159);
  trunk.oval(0xd8be88, 0.956, -0.088, 0, 0.053, 0.029, 0.168);
  // Hold the fine features until the close-up, beyond the silhouette.
  const details = group(fish),
    eyes = batch(details);
  const feelers = [],
    fins = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 29; i++) {
      const x = -0.55 + (1.03 * ((i * 13) % 29)) / 29,
        y = 0.028 + 0.111 * (0.5 + 0.5 * sin(i * 4));
      const z = (0.224 + 0.116 * x) * Math.sqrt(Math.max(0.02, 1 - (y / 0.25) ** 2));
      trunk.oval(0x23393c, x, y, s * z, 0.013 + (i % 3) * 0.004, 0.012, 0.008);
    }
    eyes.oval(0x263534, 0.685, 0.043, 0.257 * s, 0.071, 0.068, 0.039);
    eyes.oval(0xeab460, 0.691, 0.044, 0.275 * s, 0.056, 0.052, 0.033);
    eyes.oval(0x08181b, 0.698, 0.048, 0.295 * s, 0.036, 0.039, 0.022);
    eyes.oval(0xfffadc, 0.711, 0.067, 0.314 * s, 0.011, 0.012, 0.007);
    trunk.thread(
      0x263e38,
      [
        [0.46, 0.14, s * 0.214],
        [0.408, 0.021, s * 0.265],
        [0.444, -0.118, s * 0.224],
      ],
      0.011,
    );
    const flap = batch(fish, matte);
    flap.oval(0x556956, -0.157, -0.03, 0.13 * s, 0.264, 0.026, 0.105, 0, s * 0.61, 0.21);
    for (let i = 0; i < 6; i++)
      flap.rod(0x9e9c73, [0, 0, 0], [-0.32 + i * 0.034, -0.066, s * (0.105 + i * 0.036)], 0.009, 0.003);
    const flipper = flap.finishMesh('Pectoral');
    flipper.position.set(0.37, -0.061, s * 0.211);
    fins.push(flipper);
    // The long maxillary barbels sweep back beside the cheek.
    for (const [x, y, z, dx, dy, dz] of [
      [0.914, -0.026, 0.154, -0.55, -0.11, 0.55],
      [0.91, -0.103, 0.092, 0.08, -0.29, 0.24],
      [0.95, -0.099, 0.04, 0.21, -0.28, 0.07],
      [0.79, 0.094, 0.111, 0.16, 0.073, 0.24],
    ]) {
      const arc = new T.CatmullRomCurve3([
        v(),
        v(0.118, 0.012, dz * s * 0.32),
        v(0.097 + dx * 0.42, dy * 0.43, dz * s * 0.78),
        v(dx, dy, dz * s),
      ]);
      const mesh = new T.Mesh(paint(new T.TubeGeometry(arc, 22, 0.009, 6, false), 0xc9c59f), matte);
      mesh.position.set(x, y, z * s);
      details.add(mesh);
      feelers.push(mesh);
    }
  }
  eyes.finishMesh('Catfish eyes');
  trunk.finishMesh('Mottled catfish');
  // The near bank runs uphill toward -Z. Seat the cluster in that bank.
  const crab = group(root, -92, ground(-92, 35) + 0.088, 35);
  crab.rotation.set(0.555, 0, -0.05);
  const crawlShade = group(root);
  shade(crawlShade, -92, 35, 0.265, 0.44);
  const carapace = batch(crab);
  const rust = (x, y, z, i) =>
    color(0xa33d19).lerp(
      color(0xffac58),
      0.26 + 0.19 * sin(i * 117) + 0.09 * cos(x * 230 + y * 33 + z * 123),
    );
  carapace.oval(rust, 0, 0, 0, 0.073, 0.062, 0.126);
  carapace.oval(0x481f19, 0, 0.004, 0.039, 0.074, 0.058, 0.018);
  carapace.oval(rust, 0, 0.004, 0.081, 0.068, 0.054, 0.071);
  carapace.rod(0xda6528, [0, 0.031, 0.11], [0, 0.026, 0.184], 0.021, 0.002);
  for (let i = 0; i < 6; i++) {
    const z = -0.085 - i * 0.037;
    carapace.oval(rust, 0, -i * 0.005, z, 0.065 - i * 0.004, 0.055 - i * 0.003, 0.038);
    carapace.oval(0x66291b, 0, -i * 0.005, z - 0.015, 0.061 - i * 0.004, 0.053 - i * 0.003, 0.026);
  }
  for (let k = -2; k <= 2; k++)
    carapace.oval(rust, 0.027 * k, -0.024, -0.323 + 0.006 * k * k, 0.028, 0.009, 0.068, 0.13, -0.27 * k);
  const pincers = [];
  for (const s of [-1, 1]) {
    carapace.rod(0x923a19, [0.033 * s, 0.023, 0.114], [0.046 * s, 0.059, 0.14], 0.014);
    carapace.oval(0x150f0c, s * 0.046, 0.062, 0.14, 0.015, 0.016, 0.015);
    carapace.oval(0xffefc2, s * 0.046 - 0.004, 0.07, 0.152, 0.004, 0.004, 0.004);
    carapace.thread(
      0xffac58,
      [
        [s * 0.028, 0.012, 0.133],
        [s * 0.036, 0.052, 0.224],
        [s * 0.145, 0.092, 0.329],
        [s * 0.231, 0.075, 0.368],
      ],
      0.002,
    );
    carapace.thread(
      0xe27c38,
      [
        [s * 0.012, 0.018, 0.133],
        [s * 0.004, 0.052, 0.196],
        [s * 0.033, 0.062, 0.249],
      ],
      0.002,
    );
    for (let j = 0; j < 4; j++) {
      const z = 0.066 - j * 0.056;
      const knee = [0.116 * s, 0.012, z + 0.048 - j * 0.018],
        bend = [0.171 * s, -0.022, z + 0.083 - j * 0.04];
      carapace.rod(0x9e4219, [0.04 * s, -0.022, z], knee, 0.014, 0.01);
      carapace.rod(0xf69645, knee, bend, 0.011, 0.007);
      carapace.rod(0xf1ac6a, bend, [0.184 * s, -0.084, z + 0.076 - j * 0.051], 0.007, 0.001);
    }
    const claw = batch(crab);
    claw.rod(0x973518, [0, 0, 0], [s * 0.095, 0.012, 0.042], 0.018, 0.026);
    claw.rod(rust, [s * 0.095, 0.012, 0.042], [s * 0.117, 0.02, 0.116], 0.019, 0.027);
    claw.oval(rust, s * 0.117, 0.02, 0.148, 0.042, 0.031, 0.062, 0, -0.18 * s);
    claw.rod(0xec6526, [s * 0.146, 0.021, 0.162], [s * 0.129, 0.027, 0.262], 0.021, 0.006);
    claw.rod(0xffb368, [s * 0.129, 0.027, 0.262], [s * 0.121, 0.026, 0.276], 0.006, 0.001);
    claw.rod(0xd34317, [s * 0.094, 0.024, 0.176], [s * 0.064, 0.036, 0.246], 0.019, 0.005);
    claw.rod(0xffc675, [s * 0.064, 0.036, 0.246], [s * 0.07, 0.04, 0.26], 0.005, 0.001);
    for (let j = 0; j < 5; j++)
      claw.oval(0xffb563, s * (0.123 - 0.003 * j), 0.028, 0.19 + j * 0.012, 0.006, 0.005, 0.005);
    const arm = claw.finishMesh('Raised pincer');
    arm.position.set(s * 0.036, -0.009, 0.068);
    pincers.push(arm);
  }
  carapace.finishMesh('Crayfish');
  const bed = batch(root, matte);
  const shells = batch(root);
  for (let j = 0; j < 15; j++) {
    const x = -92.53 + 0.426 * sin(2.4 * j) * (0.29 + 0.05 * j),
      z = 35.11 + 0.299 * cos(j * 2.4) * (0.25 + 0.055 * j);
    const y = ground(x, z);
    const size = 0.084 + 0.017 * sin(54 * j);
    const shell = skin(42, 40, (t, a) => {
      const ring = t * (0.97 + 0.03 * sin(t * 45)),
        h = Math.sqrt(1 - t * t);
      return [
        size * (ring * cos(a) - 0.34 * h),
        size * 0.49 * h,
        size * 0.69 * ring * sin(a) * (1 + 0.22 * cos(a)),
      ];
    });
    shell.rotateY(j * 0.76);
    shells.add(
      shell,
      (x, y, z, i) =>
        color(0x080f14).lerp(
          color(0x51656c),
          0.24 + 0.18 * sin(Math.floor(i / 40) * 2.45) + 0.18 * cos((i % 40) * 0.16),
        ),
      x,
      y + 0.003,
      z,
      0.556,
      0,
      -0.05,
    );
    bed.oval(0x171f1f, x, y, z, size * 1.04, 0.008, size * 0.77, 0.556, 0, -0.05);
  }
  shells.finishMesh('Black freshwater clams');
  // Angular rock shelves and scattered gravel break the uniform slope.
  const ledge = batch(root, matte);
  function stone(x, z, r, h, d, seed, target = bed) {
    const rock = new T.IcosahedronGeometry(1, 2);
    const pos = rock.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const k = 1 + 0.08 * sin(7 * x + seed) * cos(y * 7 + z * 5) + 0.05 * sin(12 * z + seed);
      pos.setXYZ(i, x * r * k, h * (Math.min(y, 0.62) * k - 0.22 * z), z * d * k);
    }
    rock.computeVertexNormals();
    target.add(
      rock,
      (u, y, w) =>
        color(0x28312a).lerp(
          color(0x918367),
          0.38 + (0.26 * y) / h + 0.12 * cos((16 * y) / h + seed) + 0.075 * sin(78 * u + 21 * w),
        ),
      x,
      ground(x, z),
      z,
    );
  }
  for (let i = 0; i < 32; i++) {
    const a = i * 2.4,
      r = i < 2 ? 1.61 : 2.33 + i * 0.157,
      s = i < 2 ? 0.63 : 0.13 + 0.32 * Math.abs(sin(a * 8));
    if (r * sin(a) > 4 && Math.abs(r * cos(a)) < 1.6) continue;
    stone(-90 + r * cos(a), 34 + r * sin(a), s, s * 0.92, s * 0.83, i);
  }
  for (let i = 0; i < 16; i++) {
    const x = -112 + i * 1.57;
    stone(x, 11.7, 2.14, 3.24 + 1.12 * cos(i * 1.5), 1.68, i, ledge);
    stone(x + 0.42, 12.72, 0.78, 0.69, 0.82, 4 * i, ledge);
  }
  for (let i = 0; i < 560; i++) {
    const x = -91 + 3.7 * sin(i * 297),
      z = 36.5 + 3.2 * cos(i * 67.3),
      r = 0.01 + 0.043 * (sin(i * 67) + 1) * 0.5;
    if (Math.abs(x + 90) < 1.5 && Math.abs(z - 39) < 0.65) continue;
    bed.add(
      new T.IcosahedronGeometry(1, 0).scale(r, r * 0.51, r * 0.69),
      i % 3 === 0 ? 0x736c53 : 0x434738,
      x,
      ground(x, z),
      z,
      0.46,
      i,
    );
  }
  const { x: tx, z: tz } = casing.position;
  for (const [dx, dz, r] of [
    [-1.66, 0.3, 0.75],
    [0.48, -1.37, 0.72],
    [1.42, 0.4, 0.51],
    [-0.93, 0.8, 0.37],
    [0.61, 0.9, 0.28],
    [1.6, -1.3, 1.24],
    [-2.29, -1.2, 1.23],
  ])
    stone(tx + dx, tz + dz, r, r * 1.16, r * 0.85, dx);
  const rockFinish = matte.clone();
  rockFinish.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 slab;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nslab=position;');
    shader.fragmentShader =
      'varying vec3 slab;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float band=slab.y+.117*slab.x+.049*sin(slab.z*4.)+.012*sin(slab.x*32.);
      float grit=fract(sin(dot(floor(slab*104.),vec3(12.43,37.24,39.15)))*4157.);
      float seam=smoothstep(.16,.30,fract(band*3.14));
      diffuseColor.rgb*=.62+.32*seam+.22*grit+.12*sin(band*33.);
      `,
      );
  };
  bed.finishMesh('Shale and river gravel').material = rockFinish;
  const wall = ledge.finishMesh('Story wall');
  wall.visible = false;
  wall.material = rockFinish;
  // A cork grip, spinning reel and guides lead the eye across the return shot.
  const finds = group(root, -90, ground(-90, 39) + 0.078, 39);
  finds.rotation.set(0.535, 0.19, 0.079);
  const litterShade = group(root);
  shade(litterShade, -90, 39, 2.01, 0.24);
  shade(litterShade, -90.85, 38.98, 0.36, 0.49);
  shade(litterShade, -89.99, 39.52, 0.41, 0.28);
  const rod = batch(finds);
  rod.rod(0x44362d, [-1.45, 0, 0], [-0.61, 0, 0], 0.077, 0.047, 18);
  rod.rod(0xaa8052, [-1.4, 0, 0], [-0.67, 0, 0], 0.072, 0.054, 18);
  rod.rod(0xa45127, [-0.62, 0, 0], [3.2, 0, 0], 0.038, 0.006, 14);
  for (const x of [-1.4, -0.98, -0.88, -0.66, -0.61, -0.54, -0.46, 0.17, 0.88, 1.49, 2.1, 2.57, 3.16]) {
    const r = x < -0.62 ? 0.077 : 0.045 - 0.01 * x;
    rod.rod(0x1a292b, [x - 0.026, 0, 0], [x + 0.025, 0, 0], r, r);
    rod.rod(0xd9b572, [x - 0.024, 0, 0], [x - 0.013, 0, 0], r + 0.002);
    if (x > -0.45) {
      rod.ring(0xc4cdbe, x, 0.044, -r * 2.9, r * 1.66, 0.01, 0.6, 0.55);
      rod.rod(0x665e48, [x, 0, 0], [x, 0, -r * 1.6], 0.015);
    }
  }
  rod.rod(0x283632, [-0.92, 0, 0], [-0.87, 0.079, -0.24], 0.034);
  rod.oval(0x56564d, -0.88, 0.09, -0.28, 0.132, 0.081, 0.128);
  rod.rod(0xb9b7a0, [-0.8, 0.084, -0.28], [-0.61, 0.084, -0.28], 0.103);
  for (let i = 0; i < 9; i++)
    rod.ring(i % 8 ? 0x7b8e70 : 0xc4ac65, -0.79 + 0.022 * i, 0.084, -0.28, 0.104, 0.012, 0, PI / 2);
  rod.thread(
    0xc5bca0,
    [
      [-0.83, 0.08, -0.404],
      [-0.65, 0.172, -0.46],
      [-0.54, 0.193, -0.266],
      [-0.77, 0.09, -0.152],
    ],
    0.011,
  );
  rod.rod(0xb9ac7d, [-0.91, 0.15, -0.27], [-1.08, 0.2, -0.42], 0.014);
  rod.oval(0x151f20, -1.09, 0.21, -0.43, 0.041, 0.03, 0.062);
  rod.finishMesh('Lost fishing pole');
  const can = group(finds, -0.06, 0.12, 0.53);
  can.rotation.set(0.16, -0.81, 0.19);
  const metal = batch(can);
  const crushed = skin(44, 48, (t, a) => {
    const pinch = sin(t * PI) ** 2;
    const r = 0.158 * (1 - 0.39 * pinch + 0.34 * pinch * cos(a * 3 + 8 * t));
    return [
      (t - 0.5) * 0.387 + pinch * 0.028 * sin(a * 5),
      r * cos(a) * (1 - 0.38 * pinch),
      r * sin(a) + 0.065 * pinch,
    ];
  });
  metal.add(crushed, (x, y, z) =>
    color(
      Math.abs(x) > 0.169
        ? 0xc7cac2
        : Math.abs(x + 0.54 * z + 0.04 * sin(18 * y)) < 0.035
          ? 0xffefc9
          : 0xc83b24,
    ),
  );
  for (const s of [-1, 1]) {
    metal.rod(0x9caaa9, [s * 0.19, 0, 0], [s * 0.202, 0, 0], 0.15, 0.15, 36);
    metal.ring(0xdfe0d5, s * 0.204, 0, 0, 0.146, 0.01, 0, PI / 2);
  }
  metal.oval(0x112020, 0.205, 0.003, 0.064, 0.008, 0.044, 0.048);
  metal.ring(0xe7e5d9, 0.215, 0, -0.024, 0.036, 0.009, 0, PI / 2);
  metal.finishMesh('Crushed can');
  // The upturned chair echoes the folding seats that blow into the cove.
  const chair = group(finds, 0.3, 0.18, -1.01);
  chair.rotation.set(0.14, -0.84, -0.08);
  chair.scale.setScalar(0.63);
  const fabric = batch(chair);
  for (const s of [-1, 1]) {
    const a = 0.73 * s;
    fabric.rod(0x8c9491, [a, 0, 0.54], [a, 0.94, -0.53], 0.027);
    fabric.rod(0x555f61, [a, 0, -0.5], [a, 0.94, 0.48], 0.027);
    fabric.rod(0x9ca9a0, [a, 0.08, 0.54], [a, 0.08, -1.29], 0.027);
    fabric.rod(0x1a2f29, [a, 0.91, -0.52], [a, 0.91, -0.43], 0.053);
    fabric.rod(0x1a2f29, [a, 0.91, 0.49], [a, 0.91, 0.4], 0.053);
    fabric.oval(0xaead8c, a, 0.46, 0, 0.055, 0.053, 0.051);
    fabric.rod(0xbebfb3, [-0.73, 0.94, 0.51 * s], [0.73, 0.94, 0.51 * s], 0.022);
  }
  fabric.add(new T.BoxGeometry(1.4, 0.036, 1.02), 0x1c7776, 0, 0.075, -0.03);
  fabric.add(new T.BoxGeometry(1.45, 0.04, 0.89), 0x247d78, 0, 0.105, -0.944);
  for (const s of [-1, 1]) {
    fabric.rod(0xa8996d, [s * 0.73, 0.21, 0.43], [-s * 0.73, 0.94, 0.5], 0.024);
    fabric.rod(0xdcc89b, [s * 0.73, 0.21, -0.46], [-s * 0.73, 0.94, -0.51], 0.024);
  }
  for (const u of [-0.67, 0.67]) fabric.rod(0xe2b967, [u, 0.138, -1.37], [u, 0.138, 0.48], 0.018);
  fabric.finishMesh('Overturned camp chair');
  shade(litterShade, -89.89, 37.85, 1.03, 0.73);
  // Rig motion is a pure function of the current beat and its elapsed seconds.
  // Returning to the map restores the shared wildlife and removes story props.
  return function update(time, action, elapsed, swimming) {
    root.visible = animals.visible;
    wall.visible = action === 'wall';
    litterShade.visible = finds.visible = swimming || action === 'return';
    crawlShade.visible = crab.visible = !action || action === 'claws' || action === 'friend';
    const raise = action === 'claws' ? T.MathUtils.smoothstep(elapsed, 0, 0.68) : 1;
    pincers.forEach((arm, i) => {
      arm.rotation.x = -0.15 - 0.45 * raise - 0.102 * sin(time * 3 + i);
      arm.rotation.y = (i ? 1 : -1) * 0.09 * sin(time * 4 + i);
    });
    const away = action === 'away' ? T.MathUtils.smoothstep(elapsed, 0.3, 3.25) : 0;
    details.visible = action !== 'shadow';
    fish.visible = !action || ['shadow', 'fish', 'away'].includes(action);
    fish.position.set(
      -90 + away * 1.36,
      ground(-90, 34) + 0.28 + away * 0.81 + 0.017 * sin(time * 3),
      34 - away * 1.05,
    );
    fish.rotation.y = -0.23 + 0.04 * sin(time * 2) + away * 1.38;
    tail.rotation.y = 0.37 * sin(time * 3.8) + 0.21 * sin(away * 18);
    feelers.forEach((f, i) => (f.rotation.z = 0.165 * sin(time * 3 + i)));
    fins.forEach((f, i) => (f.rotation.x = 0.25 * sin(time * 4 + i)));
  };
};
