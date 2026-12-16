// Original miniature props use four feet per local unit. Transform once at
// each root and use the inverse mapping for all contact with the DEM.
globalThis.createScenery = function createScenery(scene, grid, geography) {
  const v = (...p) => new THREE.Vector3(...p),
    color = (n) => new THREE.Color(n);
  const siteGroup = new THREE.Group(),
    treesLayerGroup = new THREE.Group(),
    boats = new THREE.Group(),
    animals = new THREE.Group();
  scene.add(siteGroup, treesLayerGroup, boats, animals);
  let boat1Group, jetSkiGroup;
  const spectators = [];

  const ground = (x, z) => grid.surface(4 * x - 90, 4 * z - 20) / 4;
  for (const group of [siteGroup, boats]) {
    group.scale.setScalar(4);
    group.position.set(-90, 0, -20);
  }
  function buildBoatsAndBoulders() {
    boat1Group = new THREE.Group();
    const hullMat = new THREE.MeshPhongMaterial({ color: 0xf8f9fa, shininess: 70 }),
      gunwaleMat = new THREE.MeshPhongMaterial({ color: 0x1d3557 }),
      motorMat = new THREE.MeshPhongMaterial({ color: 0x111827, shininess: 90 }),
      glassMat = new THREE.MeshPhongMaterial({ color: 0x90e0ef, transparent: true, opacity: 0.65 });
    // Tapered runabout with a chine, a raised white rim and an inset deck.
    function hull(rings, material) {
      const pts = [],
        triangles = [];
      for (const [y, scale] of rings) {
        for (const [x, z] of [
          [-2.6, -0.93],
          [0.4, -1],
          [1.65, -0.85],
          [2.5, -0.53],
          [3.2, 0],
          [2.5, 0.53],
          [1.65, 0.85],
          [0.4, 1],
          [-2.6, 0.93],
        ])
          pts.push(x * scale, y, z * scale);
      }
      for (let row = 1; row < rings.length; row++)
        for (let i = 0; i < 9; i++) {
          const a = 9 * (row - 1) + i,
            b = 9 * (row - 1) + ((i + 1) % 9);
          triangles.push(a, b, a + 9, b, b + 9, a + 9);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.setIndex(triangles);
      g.computeVertexNormals();
      material.side = THREE.DoubleSide;
      boat1Group.add(new THREE.Mesh(g, material));
    }
    hull(
      [
        [-0.46, 0.61],
        [0.18, 0.93],
        [0.56, 1],
      ],
      gunwaleMat,
    );
    hull(
      [
        [0.56, 1],
        [0.73, 1.025],
        [0.76, 0.88],
        [0.51, 0.83],
        [0.51, 0],
      ],
      hullMat,
    );
    for (const x of [-1.18, 1.65]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.37, 1.24), gunwaleMat);
      seat.position.set(x, 0.72, 0);
      boat1Group.add(seat);
    }
    for (const x of [-0.65, 0.48])
      for (const z of [-0.51, 0.51]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.7, 6), motorMat);
        post.position.set(x, 1.35, z);
        boat1Group.add(post);
      }
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.1), hullMat);
    consoleBox.position.set(0.4, 1.1, 0);
    const windScreen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.65, 1.05), glassMat);
    windScreen.position.set(0.6, 1.75, 0);
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.0), gunwaleMat);
    tTop.position.set(0.2, 2.45, 0);
    const outboard = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.55), motorMat);
    outboard.position.set(-2.85, 0.65, 0);
    const wake1 = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 8.5, 3),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    wake1.rotation.z = Math.PI / 2;
    wake1.position.set(-6.8, 0.05, 0);
    boat1Group.add(consoleBox, windScreen, tTop, outboard, wake1);
    boat1Group.position.set(0, 0, 34);
    boats.add(boat1Group);

    // A second skiff with varnished rails, a low bench and an outboard.
    jetSkiGroup = boat1Group.clone();
    jetSkiGroup.scale.setScalar(0.8);
    jetSkiGroup.position.set(0, 0, 44);
    boats.add(jetSkiGroup);
    // A floating diver-down flag in the illustrated cove.
    const float = new THREE.Group();
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10), hullMat);
    buoy.scale.y = 0.72;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.22, 8), motorMat);
    mast.position.y = 0.6;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.03, 0.69),
      new THREE.MeshBasicMaterial({ color: 0xeb231b, side: THREE.DoubleSide }),
    );
    flag.position.set(0.52, 0.91, 0);
    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.13),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
    );
    stripe.rotation.z = -0.55;
    stripe.position.set(0.52, 0.91, 0.008);
    const reverse = stripe.clone();
    reverse.position.z = -0.008;
    float.add(buoy, mast, flag, stripe, reverse);
    float.name = 'Dive flag';
    float.position.set(-14.5, 0, 9.5);
    boats.add(float);
    // Point and boat bystanders use the same pixel grid at all scales.
    function visitor(parent, x, y, z, shirt, scale) {
      const map = new THREE.DataTexture(new Uint8Array(16 * 24 * 4), 16, 24);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, alphaTest: 0.45, transparent: false }));
      sprite.position.set(x, y + 2.8 * scale, z);
      sprite.scale.set(3.72 * scale, 5.6 * scale, 1);
      parent.add(sprite);
      let arm = -1;
      spectators.push((time, pool) => {
        sprite.visible = parent !== scene || y > pool;
        const wave = parent === scene ? Math.floor(1.5 + 1.46 * Math.sin(time * 3 + x)) : 0;
        if (arm === wave) return;
        arm = wave;
        const data = map.image.data;
        data.fill(0);
        function box(x, y, w, h, c) {
          for (let i = x; i < x + w; i++)
            for (let j = y; j < y + h; j++)
              data.set([c >> 16, (c >> 8) & 255, c & 255, 255], 4 * (i + j * 16));
        }
        const skin = 0xf0b388,
          navy = 0x152234;
        for (const i of [5, 9]) {
          box(i, 0, 2, 7, skin);
          box(i - 1, 0, 3, 1, navy);
        }
        box(5, 6, 6, 4, navy);
        box(5, 10, 6, 8, shirt);
        box(6, 17, 4, 5, skin);
        box(5, 21, 6, 2, navy);
        box(6, 19, 1, 1, navy);
        box(9, 19, 1, 1, navy);
        box(5, 9, 6, 1, 0xfef0c3);
        box(3, 10, 2, 6, skin);
        box(11, 14, 2, 3, skin);
        box(13, 16, 2, 4 + arm, skin);
        box(13 - arm, 19 + arm, 2, 2, skin);
        map.needsUpdate = true;
      });
    }
    for (const [x, z, c] of [
      [-50, -24, 0xff5b32],
      [-45, -26, 0x12bace],
      [-41, -27, 0xf6cc4f],
    ])
      visitor(scene, x, grid.surface(x, z), z, c, 1);
    visitor(boat1Group, -0.44, 0.59, 0.15, 0xff7151, 0.25);
    visitor(jetSkiGroup, -0.5, 0.6, -0.13, 0x13cad2, 0.25);
    const boulderGroup = new THREE.Group();
    const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
    function boulder(radius, i) {
      const shape = new THREE.IcosahedronGeometry(1, 3);
      const pos = shape.attributes.position,
        tones = [];
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k),
          y = pos.getY(k),
          z = pos.getZ(k);
        const ridge = Math.cos(y * 14 + z * 2 + i);
        const scale = radius * (1 + 0.12 * Math.sin(x * 6 + z * 4 + i) + 0.068 * ridge);
        pos.setXYZ(k, x * scale, Math.min(0.7, y) * scale, z * scale);
        const tint = color(i % 2 ? 0x365852 : 0x505445).lerp(
          color(0x869477),
          THREE.MathUtils.smoothstep(y + 0.18 * ridge, -0.5, 1),
        );
        tint.multiplyScalar(0.91 + 0.12 * ridge + 0.1 * Math.cos(x * 34 + z * 26));
        tones.push(tint.r, tint.g, tint.b);
      }
      shape.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
      shape.computeVertexNormals();
      return new THREE.Mesh(shape, stone);
    }
    [
      [-8, -10, 0.9],
      [-6, -7, 1.4],
      [-3, -4, 0.8],
      [0, 0, 1.7],
      [3, 3, 1.1],
      [6, 8, 2.1],
      [9, 11, 1.5],
      [11, 13, 1.9],
      [16, 13, 1.3],
      [18, 10, 2.2],
      [-14, -2, 1.8],
      [-15, 4, 2.3],
      [4, 15, 1.6],
      [10, 18, 2.0],
      [18, 18, 1.4],
    ].forEach((b, idx) => {
      b[0] *= 0.48;
      b[1] = b[1] * 0.45 + 8;
      b[2] *= 0.6;
      const by = ground(b[0], b[1]),
        rock = boulder(b[2], idx);
      rock.scale.set(1.2, 0.72, 1.0);
      rock.rotation.set(Math.sin(idx) * 0.24, idx * 0.9, 0);
      rock.position.set(b[0], by + b[2] * 0.35, b[1]);
      boulderGroup.add(rock);
    });
    siteGroup.add(boulderGroup);
  }
  // Everything here uses world feet. Keep the plants clear of the same
  // curved road and trails drawn by the shore layer, including the crowns.
  function plantBanks() {
    let seed = 7701;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const corridors = [];
    function reserve(points, width) {
      const curve = new THREE.CatmullRomCurve3(points.map(({ x, z }) => v(x, 0, z)));
      for (const p of curve.getSpacedPoints(Math.ceil(curve.getLength() / 3)))
        corridors.push({ x: p.x, z: p.z, width: width + 1.6 });
    }
    reserve(geography.road, 14);
    reserve(
      geography.bays.map(([, edge]) => edge),
      26,
    );
    for (const path of geography.paths) reserve(path, 1.7);
    function clear(x, z, r) {
      return !corridors.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + p.width) ** 2);
    }
    // One draw per material, including clusters of individual seed heads.
    const bunch = new THREE.BufferGeometry();
    const blades = [];
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4,
        x = Math.cos(angle),
        z = Math.sin(angle);
      const spread = 0.28 + random() * 0.68;
      blades.push(
        x * 0.2 - z * 0.1,
        -0.16,
        z * 0.2 + x * 0.1,
        x * spread,
        1.6 - spread,
        z * spread,
        x * 0.2 + z * 0.1,
        -0.16,
        z * 0.2 - x * 0.1,
      );
    }
    bunch.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    bunch.computeVertexNormals();
    const tmp = new THREE.Object3D();
    function batch(name, geometry, material, capacity) {
      const mesh = new THREE.InstancedMesh(geometry, material, capacity);
      mesh.name = name;
      // This Three.js build allocates instance colors from the current
      // count on the first setColorAt call. Reserve all slots first.
      mesh.setColorAt(0, color(0xffffff));
      mesh.count = 0;
      treesLayerGroup.add(mesh);
      return (x, y, z, w, h, d, tint, pitch = 0, yaw = 0, roll = 0) => {
        if (mesh.count >= capacity) throw Error(name + ' batch is full');
        tmp.position.set(x, y, z);
        tmp.scale.set(w, h, d);
        tmp.rotation.set(pitch, yaw, roll);
        tmp.updateMatrix();
        mesh.setMatrixAt(mesh.count, tmp.matrix);
        mesh.setColorAt(mesh.count++, color(tint));
      };
    }
    const leaf = batch(
      'Juniper crowns',
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial(),
      4600,
    );
    const wood = batch(
      'Juniper stems',
      new THREE.CylinderGeometry(0.48, 1, 1, 5),
      new THREE.MeshLambertMaterial(),
      400,
    );
    const grass = batch('Bunchgrass', bunch, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 5750);
    const shadow = batch(
      'Plant shade',
      new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false }),
      1600,
    );
    function plant(x, z, radius, tall) {
      const y = grid.surface(x, z);
      if (y < 72 || !clear(x, z, radius * 1.32)) return;
      const slopeX = (grid.surface(x + radius, z) - grid.surface(x - radius, z)) / (2 * radius);
      const slopeZ = (grid.surface(x, z + radius) - grid.surface(x, z - radius)) / (2 * radius);
      if (Math.hypot(slopeX, slopeZ) > 0.55) return;
      shadow(
        x + radius * 0.37,
        y + 0.12 + radius * (0.37 * slopeX - 0.24 * slopeZ),
        z - radius * 0.24,
        radius * 1.21,
        1,
        radius,
        0x211b12,
        -Math.atan(slopeZ),
        0,
        Math.atan(slopeX),
      );
      if (tall) wood(x, y + radius * 0.44, z, radius * 0.15, radius * 1.16, radius * 0.15, 0x61402d);
      const palette = tall
        ? [0x203f38, 0x294a38, 0x365a40, 0x496641]
        : [0x565b35, 0x737642, 0x96904f, 0x657347];
      const limbs = tall ? 11 : 3;
      for (let j = 0; j < limbs; j++) {
        const a = j * 2.4 + random() * 0.55;
        const r = radius * (0.42 + random() * 0.27);
        const u = j / limbs,
          reach = radius * (0.63 - u * 0.54);
        const height = tall ? 0.66 + u * 1.26 : 0.24 + u * 0.45;
        leaf(
          x + reach * Math.cos(a),
          y + radius * height,
          z + reach * Math.sin(a),
          r,
          r * (tall ? 1.35 : 0.9),
          r,
          palette[Math.floor(3 * u + random())],
          0.2,
          a,
          0.22,
        );
      }
    }
    for (const { x, z } of geography.trees) plant(x, z, 4 + random() * 3, true);
    for (let i = 0; i < 1150; i++) {
      const x = -570 + random() * 664,
        z = -453 + random() * 490;
      const patch = Math.sin(x * 0.045 + z * 0.022) + Math.cos(z * 0.077 - x * 0.039);
      if (patch > 0.38 || random() < 0.16) {
        const tall = patch > 0.64 && random() < 0.13;
        plant(x, z, tall ? 3 + random() * 2.6 : 0.7 + random() * 2.1, tall);
      }
      for (let j = 0; j < 5; j++) {
        const a = x + random() * 12,
          b = z + random() * 10,
          y = grid.surface(a, b);
        if (y <= 71 || !clear(a, b, 1)) continue;
        const r = 0.38 + random() * 0.61;
        grass(a, y, b, r, r * 1.35, r, [0xd6a451, 0xf1cc7f, 0xb19850][j % 3], 0, i);
      }
    }
  }
  plantBanks();
  buildBoatsAndBoulders();
  function solid(parent, geo, tint, x, y, z) {
    const obj = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: tint }));
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  function oval(parent, c, x, y, z, w, h, d) {
    const obj = solid(parent, new THREE.SphereGeometry(1, 12, 8), c, x, y, z);
    obj.scale.set(w, h, d);
    return obj;
  }
  // A whiskered fish and a loose school, built nose-first along +X.
  // The forked tail pivots at the narrow end of the body.
  const school = [];
  function makeFish(catfish) {
    const fish = new THREE.Group(),
      fins = [],
      feelers = [];
    const body = new THREE.SphereGeometry(1, 24, 12);
    const pos = body.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const width = 0.76 + 0.41 * x;
      pos.setXYZ(i, x, y * width * (catfish ? 0.29 : 0.38), z * width * (catfish ? 0.32 : 0.2));
      const tint = color(0xe2dab5).lerp(
        color(catfish ? 0x263739 : 0x4f5726),
        THREE.MathUtils.smoothstep(y, -0.75, 0.68),
      );
      if (!catfish) tint.multiplyScalar(0.9 + 0.1 * Math.cos(x * 24));
      colors.push(tint.r, tint.g, tint.b);
    }
    body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    body.computeVertexNormals();
    fish.add(new THREE.Mesh(body, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const finMat = new THREE.MeshLambertMaterial({
      color: catfish ? 0x3a5152 : 0x947439,
      side: THREE.DoubleSide,
    });
    function fin(points) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, finMat);
      fish.add(mesh);
      return mesh;
    }
    const tail = fin([
      0, 0, 0, -0.59, 0.37, 0, -0.41, 0, 0, 0, 0, 0, -0.41, 0, 0, -0.59, -0.37, 0, 0, 0.086, 0, -0.59, 0.37,
      0, 0, 0, 0, 0, -0.086, 0, 0, 0, 0, -0.59, -0.37, 0,
    ]);
    tail.position.x = -0.91;
    fin([0.39, 0.21, 0, -0.14, 0.49, 0, -0.39, 0.12, 0]);
    for (const s of [-1, 1]) {
      fins.push(fin([0.43, 0, 0.12 * s, -0.08, -0.19, 0.45 * s, 0.04, -0.15, 0.11 * s]));
      oval(fish, 0xcaa64b, 0.7, 0.06, s * (catfish ? 0.196 : 0.13), 0.066, 0.068, 0.048);
      oval(fish, 0x101819, 0.71, 0.06, s * (catfish ? 0.227 : 0.16), 0.045, 0.046, 0.032);
      if (catfish) {
        for (const k of [0.58, 1]) {
          const arc = new THREE.QuadraticBezierCurve3(
            v(0.89, -0.05, s * 0.09),
            v(1.47, -0.03, s * 0.44 * k),
            v(1.08, -0.56 * k, s * 0.85 * k),
          );
          const tube = new THREE.TubeGeometry(arc, 12, 0.012, 5, false);
          tube.translate(-0.89, 0.05, -s * 0.09);
          feelers.push(solid(fish, tube, 0xdacb9a, 0.89, -0.05, s * 0.09));
        }
      }
    }
    fish.scale.setScalar(catfish ? 2 / 3 : 0.53 + school.length * 0.013);
    fish.name = catfish ? 'Catfish' : 'School fish';
    animals.add(fish);
    school.push({ fish, tail, fins, feelers });
  }
  for (let i = 0; i < 9; i++) makeFish(i === 0);

  // The near scene is grounded in the same survey as the free camera.
  const habitat = new THREE.Group();
  scene.add(habitat);
  const base = grid.surface(-90, 34);
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x59634f });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = i < 2 ? 1.48 : 2.1 + i * 0.17,
      x = -90 + r * Math.cos(a),
      z = 34 + r * Math.sin(a);
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const size = i < 2 ? 0.79 : 0.09 + (0.38 + 0.25 * Math.cos(i)) * Math.abs(Math.sin(i * 17));
    rock.position.set(x, grid.surface(x, z), z);
    rock.scale.set(size, size * 0.72, size * 0.9);
    rock.rotation.y = a;
    habitat.add(rock);
  }
  const crab = new THREE.Group();
  const groundY = grid.surface(-92, 35);
  crab.position.set(-92, groundY + 0.066, 35);
  habitat.add(crab);
  for (let i = 0; i < 11; i++) {
    const x = -92.35 + Math.sin(i * 45) * 0.38,
      z = 35.1 + 0.29 * Math.cos(i * 75);
    const shell = new THREE.Group();
    shell.position.set(x, grid.surface(x, z) + 0.009, z);
    shell.rotation.set(0.45, i, 0);
    habitat.add(shell);
    oval(shell, i % 2 ? 0xd9c498 : 0xf4e4c7, 0, 0, 0, 0.077, 0.028, 0.052);
    for (let j = 1; j <= 3; j++)
      solid(
        shell,
        new THREE.TorusGeometry(0.017 * j, 0.002, 3, 16),
        0x936d4c,
        0,
        0.027 - j * 0.002,
        0,
      ).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 7; i++)
    oval(crab, i % 2 ? 0x8e4324 : 0xba5b2c, 0, 0, -i * 0.044, 0.071 - i * 0.004, 0.047, 0.052);
  const pincers = [];
  for (const side of [-1, 1]) {
    oval(crab, 0x111513, side * 0.04, 0.036, 0.044, 0.013, 0.013, 0.013);
    for (let i = 0; i < 4; i++)
      oval(crab, 0xb87645, 0.093 * side, -0.024, -0.044 * i, 0.074, 0.008, 0.011).rotation.y =
        side * (i - 2) * 0.26;
    const arm = new THREE.Group();
    crab.add(arm);
    pincers.push(arm);
    oval(arm, 0x9a4c23, side * 0.09, 0.01, 0.064, 0.019, 0.018, 0.098).rotation.y = side * 0.45;
    oval(arm, 0xeb7136, side * 0.13, 0.01, 0.185, 0.036, 0.026, 0.067);
    oval(arm, 0xdf6028, side * 0.095, 0.014, 0.213, 0.012, 0.017, 0.036).rotation.y = -side * 0.42;
    oval(arm, 0xcf9467, side * 0.067, 0.083, 0.145, 0.003, 0.004, 0.152).rotation.set(-0.34, side * 0.32, 0);
  }
  function update(time, pool, action = '', elapsed = 0) {
    habitat.visible = animals.visible;
    pincers.forEach((arm, i) => (arm.rotation.x = -0.34 - 0.23 * Math.sin(time * 3 + i)));
    crab.position.y = groundY + 0.066 + 0.006 * Math.sin(time * 4);

    boats.position.y = pool;
    const float = boats.getObjectByName('Dive flag');
    float.rotation.set(0.05 * Math.sin(time), -0.45 + 0.17 * Math.sin(time * 2), 0.07 * Math.cos(time * 2));
    spectators.forEach((update) => update(time, pool));
    boat1Group.position.x = -52 + ((time * 2 + 22) % 104);
    boat1Group.position.y = 0.12 * Math.sin(time * 2);
    jetSkiGroup.position.x = 52 - ((time * 3 + 19) % 104);
    jetSkiGroup.rotation.y = Math.PI;
    school.forEach(({ fish, tail, fins, feelers }, i) => {
      const phase = time * (i ? 0.23 : 0.17) + (i * Math.PI) / 4;
      const wide = i ? 6 + i * 0.23 : 6;
      const deep = i ? 4.8 : 3;
      fish.position.set(
        -90 + wide * Math.sin(phase),
        29 + (i ? 0.62 + i * 0.25 : 0) + 0.54 * Math.sin(phase * 2),
        34 + deep * Math.cos(phase),
      );
      fish.rotation.y = Math.atan2(deep * Math.sin(phase), wide * Math.cos(phase));
      if (!i) {
        const leave = action === 'away' ? THREE.MathUtils.smoothstep(elapsed, 0.3, 2.8) : 0;
        fish.visible = action !== 'return';
        fish.position.set(
          -90 + leave * 5,
          base + 0.24 + leave * 1.6 + 0.018 * Math.sin(time * 3),
          34 + leave,
        );
        fish.rotation.y = -0.24 + 0.04 * Math.sin(time * 2);
        feelers.forEach((f, j) => (f.rotation.z = 0.21 * Math.sin(time * 3 + j)));
        fins.forEach((f, j) => (f.rotation.x = 0.31 * Math.sin(time * 4 + j)));
      } else if (action) fish.visible = false;
      else fish.visible = true;
      tail.rotation.y = Math.sin(time * (i ? 5.6 : 3.8) + i) * 0.47;
    });
  }
  return { treesLayerGroup, boats, animals, update };
};
