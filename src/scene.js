// Optional scene. Inputs are visual preferences, a normalized cursor and model coordinates.
// Never read a form value here. Losing WebGL leaves the rest of the page intact.
globalThis.createScene = function createScene(container, pins, flags, pause, lost, reduced, refresh) {
  'use strict';
  const grid = readJuniperTerrain(JuniperGrid, Site.wreck);
  const basin = readJuniperBasin(JuniperBasin, grid);
  const V = THREE.Vector3,
    v = (...p) => new V(...p),
    color = (n) => new THREE.Color(n);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(44, 1, 0.16, 4800);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  // The expanded surface uses 32-bit indices. WebGL 1 also needs
  // derivatives for the contours and instancing for vegetation and the swim.
  if (!renderer.capabilities.isWebGL2) {
    const required = ['OES_element_index_uint', 'OES_standard_derivatives', 'ANGLE_instanced_arrays'];
    const missing = required.find((name) => !renderer.extensions.has(name));
    if (missing) {
      renderer.dispose();
      throw Error('Missing WebGL extension ' + missing);
    }
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  container.append(renderer.domElement);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.minDistance = 4;
  controls.maxDistance = 1900;
  controls.maxPolarAngle = Math.PI * 0.51;
  let visitor = null,
    flight = null,
    first = false,
    following = false,
    t = 0,
    focusIndex = -1,
    night = false,
    waterMode = 0,
    alive = true;
  controls.addEventListener('start', () => {
    pause();
    flight = null;
  });
  scene.background = color(0x509eac);
  scene.fog = new THREE.FogExp2(0x86c5c2, 0.004);
  const ambient = new THREE.HemisphereLight(0xfff9e7, 0x99b8c6, 1.3);
  const sun = new THREE.DirectionalLight(0xffefd0, 1.15);
  sun.position.set(-30, 60, 26);
  const torch = new THREE.SpotLight(0xfbffe2, 0, 55, 0.47, 0.62, 1);
  scene.add(sun, ambient, torch, torch.target);

  const lake = createLake(THREE, scene, grid, Site, basin);
  const wreck = buildWreck(THREE, lake, grid.surface, Site.wreck);
  scene.add(wreck);
  const geo = JuniperGeography;
  const drive = createShore(scene, grid, geo, basin);
  const scenery = createScenery(scene, grid, geo, basin);
  const { treesLayerGroup, boats, animals } = scenery;
  let pool = Site.level.reference;
  let marks = geo.landmarks(grid, Site, pool);
  const needle = document.getElementById('needle');
  const facing = v();
  let overhead = false;
  const tmp = new THREE.Object3D();
  const sample = (t) => Site.position(t, pool);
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
  const path = new THREE.Group(),
    pair = new THREE.Group();
  scene.add(path, pair);
  // Each mark samples the same path as the profile and viewpoint.
  const dashes = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 7),
    new THREE.MeshBasicMaterial({ fog: false }),
    96,
  );
  dashes.setColorAt(0, color(0xffffff));
  path.add(dashes);
  // Use longer, wider marks when the full cove fits on a phone. Only
  // the illustration changes. Each endpoint still comes from the swim.
  function trace() {
    const compact = container.clientWidth < 540 || container.clientHeight < 420;
    const radius = compact ? 1.8 : 1.05;
    const count = (dashes.count = compact ? 48 : 96);
    for (let i = 0; i < count; i++) {
      const a = v(...sample((0.64 * i) / count)),
        b = v(...sample((0.64 * (i + 0.67)) / count));
      tmp.scale.set(radius, a.distanceTo(b), radius);
      tmp.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
      tmp.position.lerpVectors(a, b, 0.5);
      tmp.updateMatrix();
      dashes.setMatrixAt(i, tmp.matrix);
      dashes.setColorAt(i, color(i / count < 0.5625 ? 0xffcb45 : 0xf0fff8));
    }
    dashes.instanceMatrix.needsUpdate = true;
    dashes.instanceColor.needsUpdate = true;
  }
  trace();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.31, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xff8147 }),
  );
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  function swimmer(accent) {
    const diver = new THREE.Group();
    oval(diver, 0x132833, 0, 0, 0, 0.29, 0.22, 0.58);
    oval(diver, 0x112932, 0, 0.08, 0.56, 0.19, 0.19, 0.2);
    oval(diver, 0x71e0d2, 0, 0.1, 0.71, 0.18, 0.105, 0.08);
    oval(diver, accent, 0, 0.24, -0.03, 0.185, 0.16, 0.51);
    for (const side of [-1, 1]) {
      oval(diver, 0x112932, side * 0.265, -0.04, 0.19, 0.089, 0.09, 0.4).rotation.y = side * 0.12;
      oval(diver, 0x162e36, side * 0.15, 0, -0.65, 0.125, 0.115, 0.43);
      oval(diver, accent, side * 0.19, 0.06, -1.14, 0.14, 0.046, 0.32);
    }
    diver.scale.setScalar(3);
    pair.add(diver);
    return diver;
  }
  const lead = swimmer(0xfbb631),
    buddy = swimmer(0xe34f24);
  let crew, savedMap;
  const plate = document.getElementById('diver-cels');
  function attach() {
    if (!alive || crew || !globalThis.CoveCels?.ready) return;
    try {
      crew = globalThis.createSwimPair?.(THREE, CoveCels);
      if (!crew) return;
      scene.add(crew.root);
      if (crew.overlay) container.after(crew.overlay);
      if (visitor) {
        crew.root.visible = false;
        return;
      }
      seek(t);
      layers();
      refresh?.();
    } catch {
      crew?.overlay?.remove();
      if (crew) scene.remove(crew.root);
      crew = null;
      layers();
      console.warn('Using the plain buddy pair.');
    }
  }
  function layers() {
    if (visitor) return;
    redraw = true;
    treesLayerGroup.visible = flags.trees;
    boats.visible = flags.boats || flags.flag;
    for (const item of boats.children) item.visible = item.name === 'Dive flag' ? flags.flag : flags.boats;
    scenery.rocks.visible = flags.rocks;
    scenery.cliff.visible = flags.cliff;
    animals.visible = flags.animals;
    // Keep the paused route cursor and divers from masking the illustration.
    const inspecting =
      (flags.reading && !first && focusIndex >= 0) ||
      (first && (!!flags.detail || (!following && t >= 0.36 && t <= 0.64)));
    const characters = !!crew && flags.characters;
    pair.visible = flags.buddies && !inspecting && !characters;
    if (crew) {
      crew.root.visible = characters && (following || flags.buddies) && !inspecting;
      crew.bubbles.visible = !first || following;
    }
    path.visible = flags.route && !first && focusIndex < 0;
    ring.visible = !first && flags.route && !inspecting;
    lead.visible = !first;
    lake.uniforms.contours.value = flags.contours ? (night ? 0.35 : 1) : 0;
    wreck.visible = flags.wreck;
    lake.reconstruction(flags.wreck);
    lake.light(waterMode, night, first, focusIndex === 4 || focusIndex === 3);
    pins[0].parentNode.hidden = !flags.labels || first;
  }
  function tint() {
    const murky = waterMode === 1;
    const bg = night ? 0x041426 : murky ? 0x336254 : 0x358697;
    scene.fog.color.setHex(bg);
    scene.background.setHex(bg);
    scene.fog.density = first ? (murky ? 0.061 : 0.009) : 0.00022;
    ambient.intensity = night ? 0.19 : 0.59;
    sun.intensity = night ? 0.095 : 0.66;
    torch.intensity = night ? 3 : 0;
    torch.distance = first ? 80 : 650;
    layers();
  }
  function fly(target, offset, instant = false) {
    redraw = true;
    const dest = target.clone().add(offset);
    if (instant || reduced) {
      flight = null;
      camera.position.copy(dest);
      controls.target.copy(target);
      controls.update();
    } else
      flight = {
        from: camera.position.clone(),
        to: dest,
        start: controls.target.clone(),
        end: target,
        time: performance.now(),
      };
  }
  function overview(instant = false, vertical = false) {
    overhead = vertical;
    focusIndex = -1;
    layers();
    const player = document.getElementById('player');
    const h = container.clientHeight,
      w = container.clientWidth;
    if (!w || !h) return;
    const center = v(-190, 54, -145);
    const angle = vertical ? geo.north : 0.33;
    const tilt = vertical ? 0.0001 : 0.55;
    const offset = v(-Math.sin(angle) * Math.sin(tilt), Math.cos(tilt), Math.cos(angle) * Math.sin(tilt));
    // Project both ends of the outing and the far end of the swim.
    // Keep the camera centered between the top controls and the player.
    const top = w < 540 ? 110 : 126;
    const bottom = document.body.classList.contains('unlocked')
      ? 165
      : (getComputedStyle(player).position === 'absolute' ? player.offsetHeight + 31 : 0) + 10;
    const usable = Math.max(90, h - top - bottom);
    const halfWidth = Math.max(78, w / 2 - (w < 540 ? 65 : 82));
    const points = [stopPoint(0), stopPoint(4), v(...sample(0.75)), v(...sample(0.66))];
    const right = v(Math.cos(angle), 0, Math.sin(angle));
    const up = v().crossVectors(offset, right);
    const focal = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const local = points.map((p) => {
      p.sub(center);
      return { x: p.dot(right), y: p.dot(up), near: p.dot(offset) };
    });
    let distance = Math.max(540, ...local.map((p) => p.near + (focal * Math.abs(p.x)) / halfWidth));
    let highest, lowest;
    do {
      const ys = local.map((p) => (focal * p.y) / (distance - p.near));
      highest = Math.max(...ys);
      lowest = Math.min(...ys);
      if (highest - lowest <= usable || distance >= 1850) break;
      distance *= 1.04;
    } while (true);
    // A short, wide window can see past the survey. Intersect each
    // corner ray with a plane below the lowest bed and fit the automatic
    // shot inside the basin. Leave manual pan and zoom unrestricted.
    function fits(shift) {
      for (const dy of [-h / 2, h / 2]) {
        const ray = offset
          .clone()
          .negate()
          .addScaledVector(up, (dy - shift) / focal);
        const scale = (-60 - center.y - distance * offset.y) / ray.y;
        for (const dx of [-w / 2, w / 2]) {
          const corner = center
            .clone()
            .addScaledVector(offset, distance)
            .addScaledVector(ray, scale)
            .addScaledVector(right, (dx * scale) / focal);
          if (
            corner.x < basin.x0 + 5 ||
            corner.x > basin.x1 - 5 ||
            corner.z < basin.z0 + 5 ||
            corner.z > basin.z1 - 5
          )
            return false;
        }
      }
      return true;
    }
    let shift = (bottom - top - highest - lowest) / 2;
    while (distance > 240 && !fits(shift)) {
      distance *= 0.97;
      shift *= 0.97;
    }
    camera.setViewOffset(w, h, 0, shift, w, h);
    fly(center, offset.multiplyScalar(distance), instant);
  }
  function stopPoint(i) {
    const { x, z } = marks[Site.stops[i][3]];
    const y = i === 4 ? 10 : basin.surface(x, z);
    return v(x, y, z);
  }
  // Keep the subject above a phone guide or beside it in landscape.
  function frameStop() {
    camera.clearViewOffset();
    const w = container.clientWidth,
      h = container.clientHeight;
    if (w && h && w < 1060 && document.body.classList.contains('unlocked')) {
      if (w > 560) camera.setViewOffset(w, h, -w * 0.26, 0, w, h);
      else camera.setViewOffset(w, h, 0, h * 0.275, w, h);
    }
  }
  function focus(i, instant = false) {
    overhead = false;
    focusIndex = i;
    layers();
    const { x, y, z } = stopPoint(i);
    const offset = [
      [25, 142, 138],
      [32, 104, 125],
      [-36, 3, 74],
      [1, 2.2, 5],
      [32, 7, 21],
      [-14, 3, 29],
      [-45, 226, 103],
    ][i];
    const floating =
      !document.getElementById('player').hidden &&
      getComputedStyle(document.getElementById('player')).position === 'absolute';
    frameStop();
    const delta = v(...offset).multiplyScalar(Math.max(1, 0.94 / camera.aspect));
    if (floating && i === 4) delta.multiplyScalar(1.14);
    fly(v(x, y - (floating ? 0.12 * delta.length() : 0), z), delta, instant);
  }
  function seek(next) {
    redraw = true;
    t = next;
    const point = v(...sample(t));
    const forward = v(...Site.facing(t, pool)).normalize();
    pair.position.copy(point);
    pair.lookAt(point.clone().add(forward));
    ring.position.copy(point);
    buddy.position.set(-3.1, -0.45, 3.6);
    crew?.place(t, point, forward, first && !following, following);
    if (first && !following) layers();
    if (following) {
      camera.position.copy(crew.lens(pool - Site.level.origin));
      controls.target.copy(point);
      controls.target.y += 0.65;
      controls.target.addScaledVector(forward, 1.3);
      // A brief pan toward the same submerged landmark in both directions.
      // Keep the lens on its checked track. Only the direction changes.
      if (flags.wall) {
        const weight =
          t < 0.5 ? THREE.MathUtils.smoothstep(t, 0.238, 0.282) : THREE.MathUtils.smoothstep(t, 0.65, 0.718);
        const target = stopPoint(5);
        target.sub(camera.position).normalize().multiplyScalar(7).add(camera.position);
        controls.target.lerp(target, weight);
      }
      camera.lookAt(controls.target);
    } else if (first) {
      if (flags.detail) {
        const fish = flags.detail === 'fish';
        camera.position.set(...(fish ? [-89, 30, 41] : [23, 16, 48]));
        controls.target.set(...(fish ? [-90, 29, 37] : [-2, 10, 38]));
        camera.lookAt(controls.target);
        return;
      }
      camera.position.copy(point);
      const look = point.clone().addScaledVector(forward, 18);
      const weight =
        THREE.MathUtils.smoothstep(t, 0.31, 0.36) * (1 - THREE.MathUtils.smoothstep(t, 0.64, 0.69));
      look.lerp(v(Site.wreck.x, 10, Site.wreck.z), weight);
      camera.lookAt(look);
      controls.target.copy(look);
    }
  }
  // Keep the optical center above a floating player while the diver looks at the wreck.
  document.getElementById('profile-toggle').addEventListener('toggle', () => {
    if (first && !visitor) {
      frameView();
      redraw = true;
    }
  });
  function frameView() {
    const w = container.clientWidth,
      h = container.clientHeight;
    const player = document.getElementById('player');
    camera.clearViewOffset();
    if (first && w && h && getComputedStyle(player).position === 'absolute') {
      const dock = document.body.classList.contains('unlocked') ? 85 : 0;
      if (h < 400 && w > 560) camera.setViewOffset(w, h, -w * 0.12, h * 0.08, w, h);
      else camera.setViewOffset(w, h, 0, Math.min(h * 0.28, (player.offsetHeight + dock) / 2), w, h);
    }
  }
  function resize() {
    redraw = true;
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    if (following) camera.fov = crewFov();
    frameView();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    trace();
    if (!first) {
      if (focusIndex < 0) overview(true, overhead);
      else focus(focusIndex, true);
    }
  }
  const observer = new ResizeObserver(() => {
    if (!visitor) resize();
  });
  observer.observe(container);
  function labelPoints() {
    if (first || !flags.labels) return;
    const w = container.clientWidth,
      h = container.clientHeight;
    // Measure labels and tools after layout. A fixed width breaks with larger
    // text and on short screens where desktop pins share a phone-sized map.
    const bounds = container.getBoundingClientRect();
    const occupied = Array.from(
      container.parentElement.querySelectorAll('.controls > button, #pool-badge, #options'),
    )
      .concat(document.getElementById('player'), document.getElementById('ocean'))
      .map((node) => node.getBoundingClientRect())
      .filter((b) => b.width && b.height);
    // JB-119. Label the bed at submerged landmarks. The pickup itself
    // is reconstructed, so its depth is deliberately excluded.
    for (const i of [3, 5]) {
      const point = stopPoint(i);
      const ft = pool - Site.level.origin - point.y;
      const metric = document.getElementById('display-units').value === 'SI';
      const label =
        Site.stops[i][0] +
        (flags.soundings && ft > 0
          ? ' · ≈' + Math.round(ft * (metric ? 0.3048 : 1)) + (metric ? ' m' : ' ft')
          : '');
      const text = pins[i].lastChild;
      if (text.nodeType === 3 && text.data !== label) text.data = label;
    }
    const sizes = pins.map((pin) => [pin.offsetWidth, pin.offsetHeight]);
    for (const i of [4, 1, 0, 2, 5, 3, 6]) {
      const p = stopPoint(i);
      p.y += i === 4 ? 5 : i === 2 ? 8 : 3;
      p.project(camera);
      const x = Math.round(((p.x + 1) * w) / 2),
        y = Math.round(((1 - p.y) * h) / 2) - 15;
      const [width, height] = sizes[i];
      const pin = pins[i];
      const open = document.body.classList.contains('unlocked');
      const onScreen = x >= 0 && x <= w && y >= -15 && y < h - 14 && Math.abs(p.z) <= 1;
      const visible = onScreen && (focusIndex < 0 || focusIndex === i) && (i !== 4 || flags.wreck);
      let placed = false;
      // Move the caption into an open row while its leader still ends at the landmark.
      const offsets =
        i === 3
          ? [100, 144, 56, 0, -42, -86, -130]
          : i === 5
            ? [56, 100, 0, -42, -86, -130]
            : [0, -42, 56, -86, 100, -130, 144];
      if (visible)
        for (const dy of open && focusIndex < 0 ? offsets : [0]) {
          const shift = (i === 3 || i === 1) && focusIndex < 0 ? -width * 0.32 : 0;
          const cx = open ? Math.max(width / 2 + 4, Math.min(w - width / 2 - 4, x + shift)) : x;
          const left = bounds.left + cx - width / 2,
            right = left + width;
          const top = bounds.top + y + dy - height,
            bottom = top + height;
          if (
            left < bounds.left + 3 ||
            right > bounds.right - 3 ||
            top < bounds.top ||
            bottom > bounds.bottom ||
            occupied.some(
              (b) => left < b.right + 4 && right > b.left - 4 && top < b.bottom + 4 && bottom > b.top - 4,
            )
          )
            continue;
          occupied.push({ left, right, top, bottom });
          pin.style.left = cx + 'px';
          pin.style.top = y + dy + 'px';
          pin.style.setProperty('--dx', x - cx + 'px');
          pin.style.setProperty('--dy', -dy + 'px');
          pin.style.setProperty('--lead', Math.max(0, Math.abs(15 - dy) - (dy > 0 ? height : 0)) + 'px');
          pin.classList.toggle('below', dy > 0);
          placed = true;
          break;
        }
      pin.style.visibility = placed ? 'visible' : 'hidden';
    }
  }
  let redraw = true,
    previous = -100;
  controls.addEventListener('change', () => (redraw = true));
  // Frame the full moon over the V when the guests surface. Keep one
  // direction in world space as they look around or leave the story.
  const moonDirection = v(marks.inlet.x + 144, 0, marks.inlet.z + 7).normalize();
  moonDirection.y = 0.42;
  const disk = document.createElement('canvas');
  disk.width = disk.height = 256;
  const sky = disk.getContext('2d');
  const glow = sky.createRadialGradient(128, 128, 35, 128, 128, 127);
  glow.addColorStop(0, '#c5e6ffa8');
  glow.addColorStop(0.27, '#7fc5ff38');
  glow.addColorStop(1, '#94aaff00');
  sky.fillStyle = glow;
  sky.fillRect(0, 0, 256, 256);
  function crater(x, y, r, ink) {
    sky.fillStyle = ink;
    sky.beginPath();
    sky.arc(x, y, r, 0, 2 * Math.PI);
    sky.fill();
  }
  crater(128, 128, 36, '#f3fcff');
  for (const [x, y, r] of [
    [113, 111, 8],
    [107, 118, 6],
    [142, 119, 6],
    [146, 125, 9],
    [139, 133, 5],
    [121, 145, 5],
  ])
    crater(x, y, r, '#cbe6f4');
  const moon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(disk),
      fog: false,
      depthWrite: false,
    }),
  );
  moon.scale.setScalar(465);
  moon.visible = false;
  scene.add(moon);
  function moonlight(view, visible) {
    moon.visible = visible;
    if (visible) moon.position.copy(view.position).addScaledVector(moonDirection, 1300);
  }
  const world = globalThis.DiveWorld?.mount({
    camera,
    grid,
    canvas: renderer.domElement,
    north: geo.north,
    flags,
    $: (id) => document.getElementById(id),
    surface: () => pool - Site.level.origin,
    projection: () => pair.position,
  });
  // JB-119. Only test an actual tap. The bed masks objects on the far shore.
  renderer.domElement.addEventListener('inspect-site', ({ detail: { ray, distance } }) => {
    if (visitor || first || flags.reading) return;
    const targets = [
      ...boats.children.map((b) => [b, b.name === 'Dive flag' ? 'flag' : 'boats']),
      [scenery.rocks, 'rocks'],
      [scenery.cliff, 'cliff'],
      [treesLayerGroup, 'trees'],
      [animals, 'animals'],
      [wreck, 'wreck'],
      ...drive.vehicles.map((car) => [car, 'road']),
    ];
    let nearest = distance + 0.1,
      topic;
    for (const [root, key] of targets) {
      if (!root.visible) continue;
      const hit = ray.intersectObject(root, true).find(({ object }) => {
        for (let current = object; current; current = current.parent) if (!current.visible) return false;
        return true;
      });
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        topic = key;
      }
    }
    if (topic) container.dispatchEvent(new CustomEvent('discovery', { detail: topic, bubbles: true }));
  });
  renderer.domElement.addEventListener('inspect-bed', ({ detail }) => {
    if (first || visitor) return;
    focusIndex = -1;
    overhead = false;
    camera.clearViewOffset();
    layers();
    fly(detail, v(0, 85, 44));
  });
  let painted = false;
  function frame(now) {
    if (!alive) return;
    requestAnimationFrame(frame);
    if (visitor) return visitor(now);
    if (!container.clientWidth || document.hidden) return;
    if (
      !redraw &&
      !flight &&
      (!flags.motion || now - previous < 40 || document.querySelector('dialog[open]'))
    )
      return;
    const project = redraw || !!flight;
    if (
      !first &&
      flags.motion &&
      flags.buddies &&
      !flags.reading &&
      document.body.matches('.unlocked[data-mode="explore"]') &&
      !document.querySelector('dialog[open]')
    ) {
      seek((t + Math.min(120, now - previous) / 55000) % 1);
    }
    previous = now;
    redraw = false;
    const time = flags.motion ? now / 1000 : 0;

    if (flight) {
      const f = THREE.MathUtils.smoothstep(now - flight.time, 0, 700);
      controls.target.lerpVectors(flight.start, flight.end, f);
      camera.position.lerpVectors(flight.from, flight.to, f);
      const eye = camera.position;
      eye.y = Math.max(eye.y, grid.surface(eye.x, eye.z) + 1);
      if (f === 1) flight = null;
    }
    if (!first) controls.update();
    // A longer near distance in wide views prevents depth flicker
    // between the terrain and the thin road surface on the far bank.
    const near = first ? 0.16 : Math.max(0.16, camera.position.distanceTo(controls.target) * 0.004);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    if (night) {
      torch.position.copy(camera.position);
      torch.target.position.copy(controls.target);
    }
    camera.getWorldDirection(lake.uniforms.beam.value);
    // Follow looks past two swimmers. Keep the guest beam between them.
    if (first && camera.position.y < pool - Site.level.origin) {
      camera.updateMatrixWorld();
      const origin = v(0.28, -0.85, 0)
        .unproject(camera)
        .sub(camera.position)
        .normalize()
        .add(camera.position);
      const hit = camera.getWorldDirection(v()).multiplyScalar(8).add(camera.position);
      lake.projectLamp(origin, hit, 0.035);
      torch.position.copy(origin);
      torch.target.position.copy(hit);
      torch.intensity = 1.2;
    } else {
      lake.clearLamp();
      torch.intensity = night ? 3 : 0;
    }
    const sample =
      first && waterMode === 1
        ? CoveWater.sample(pool - Site.level.origin - camera.position.y, CoveWater.month(true), night)
        : null;
    lake.conditions(sample);
    if (sample) {
      scene.fog.density = sample.haze;
      scene.background.copy(lake.uniforms.waterTint.value);
      scene.fog.color.copy(scene.background);
    }
    lake.update(time, camera.position.y);
    drive(time);
    scenery.update(time, pool - Site.level.origin);
    if (project) {
      camera.getWorldDirection(facing);
      const angle = geo.north - Math.atan2(facing.x, -facing.z);
      needle.style.transform = 'rotate(' + angle + 'rad)';
    }
    // The daylight study can fade all the way to black. In Follow keep
    // the nearby pair and their torch beams visible in the dark water.
    const depth = pool - Site.level.origin - camera.position.y;
    const brightness = sample && !night ? Math.max(following ? 0.68 : 0, Site.daylight(depth)) : 1;
    renderer.domElement.style.filter = brightness < 1 ? 'brightness(' + brightness + ')' : '';
    moonlight(camera, night && camera.position.y > pool - Site.level.origin);
    crew?.lights(camera, lake, pool - Site.level.origin);
    renderer.render(scene, camera);
    world?.paint();
    crew?.project(camera, renderer.domElement, grid.surface, wreck, night);
    if (project) labelPoints();
    if (!painted) {
      painted = true;
      container.dispatchEvent(new Event('painted'));
    }
  }
  renderer.domElement.addEventListener(
    'webglcontextlost',
    () => {
      alive = false;
      observer.disconnect();
      controls.dispose();
      lost();
      crew?.overlay?.remove();
    },
    { once: true },
  );
  tint();
  seek(0);
  overview(true);
  requestAnimationFrame(frame);
  // One WebGL context. Lend its canvas to the modal while the ordinary
  // camera, cursor, pool and layer preferences remain owned by the map.

  function visit(host) {
    const shots = visitShots(marks, grid, pool - Site.level.origin);
    const lens = new THREE.PerspectiveCamera(52, 1, 0.16, 2300);
    const target = v();
    let page = -1,
      glide = null,
      changed = true;
    const canvas = renderer.domElement;
    const before = [container.clientWidth, container.clientHeight];
    flight = null;
    controls.enabled = false;
    host.append(canvas);
    if (crew?.overlay) host.append(crew.overlay);
    canvas.style.filter = '';
    const fit = () => {
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      lens.aspect = w / h;
      lens.fov = Math.max(48, THREE.MathUtils.radToDeg(2 * Math.atan(0.45 / lens.aspect)));
      lens.updateProjectionMatrix();
      renderer.setSize(w, h);
      changed = true;
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(host);
    fit();
    path.visible = ring.visible = pair.visible = false;
    boats.visible = false;
    treesLayerGroup.visible = true;
    animals.visible = wreck.visible = true;
    lake.reconstruction(true);
    lake.uniforms.contours.value = 0;
    ambient.intensity = 0.62;
    sun.intensity = 0.7;
    torch.intensity = 0;
    function render(now) {
      if (!changed && !glide) return;
      changed = false;
      if (glide) {
        const u = THREE.MathUtils.smoothstep(now - glide.time, 0, glide.duration);
        lens.position.lerpVectors(glide.eye, glide.to, u);
        // Blend unit directions so a distant landmark cannot dominate
        // the turn and cause a last-second whip toward a nearby diver.
        target.lerpVectors(glide.aim, glide.at, u).add(lens.position);
        if (u === 1) glide = null;
      }
      lens.lookAt(target);
      const wet = lens.position.y < pool - Site.level.origin;
      scene.background.setHex(wet ? 0x358697 : 0x83cfd3);
      scene.fog.color.copy(scene.background);
      scene.fog.density = wet ? 0.009 : 0.0009;
      lake.light(wet ? 0 : 1, false, wet, false);
      lens.getWorldDirection(lake.uniforms.beam.value);
      lake.update(0, lens.position.y);
      drive(0);
      scenery.update(0, pool - Site.level.origin);
      crew.root.visible = page === 3 && wet;
      crew.lights(lens, lake, pool - Site.level.origin);
      renderer.render(scene, lens);
      crew.project(lens, canvas, grid.surface, wreck, false);
    }
    visitor = render;
    return {
      show(index, view, still, wink, face) {
        crew.portrait(face, wink);
        const shot = index === 6 ? shots[index][view] : shots[index];
        const to = v(...shot[0]),
          at = v(...shot[1]);
        // Glide only across neighboring scenic shots. Cut directly between
        // search frames so a moving camera cannot give the answer away.
        if (!glide && !still && index === page + 1 && [1, 2, 3, 5].includes(index)) {
          glide = {
            eye: lens.position.clone(),
            aim: target.clone().sub(lens.position).normalize(),
            to,
            at: at.sub(to).normalize(),
            time: performance.now(),
            duration: index === 5 ? 900 : 1850,
          };
        } else {
          glide = null;
          lens.position.copy(to);
          target.copy(at);
        }
        page = index;
        if (page === 3) {
          crew.place(0.032, v(...sample(0)), v(0, 0, 1), false);
          crew.bubbles.visible = true;
        }
        changed = true;
      },
      end() {
        visitor = null;
        watcher.disconnect();
        container.append(canvas);
        if (crew.overlay) container.after(crew.overlay);
        if (!alive) return;
        controls.enabled = !first;
        renderer.setSize(container.clientWidth, container.clientHeight);
        if (before[0] !== container.clientWidth || before[1] !== container.clientHeight) resize();
        seek(t);
        tint();
      },
    };
  }
  function crewFov() {
    return Math.max(53, THREE.MathUtils.radToDeg(2 * Math.atan(0.58 / camera.aspect)));
  }
  if (plate.complete) attach();
  else plate.addEventListener('load', attach, { once: true });
  return {
    visit,
    view() {
      return (
        '#view=' +
        [...camera.position.toArray(), ...controls.target.toArray(), pool, waterMode, +night]
          .map((n) => Number(n.toFixed(2)))
          .join(',') +
        (focusIndex < 0 ? '' : '@' + focusIndex)
      );
    },
    restoreView(values) {
      flight = null;
      if (focusIndex >= 0) frameStop();
      else camera.clearViewOffset();
      camera.position.fromArray(values);
      controls.target.fromArray(values, 3);
      controls.update();
      redraw = true;
    },
    returnHere(shot) {
      const eye = v(...shot.eye),
        at = v(...shot.aim);
      if (eye.distanceTo(at) < 1) at.z -= 2;
      eye.y = Math.max(eye.y, at.y + 1.8);
      camera.clearViewOffset();
      controls.target.copy(at);
      camera.position.copy(eye);
      controls.update();
      redraw = true;
      const delta = camera.position.clone().sub(at);
      delta.setLength(Math.max(7, delta.length() * 1.34));
      fly(at, delta, reduced);
    },
    cinematic:
      typeof createCoveLens === 'function' && typeof createPixels === 'function'
        ? ($, free, motion, plain, level, anchor) => {
            flight = null;
            controls.enabled = false;
            path.visible = ring.visible = pair.visible = false;
            if (crew) crew.root.visible = false;
            animals.visible = true;
            scenery.rocks.visible = scenery.cliff.visible = true;
            for (const child of boats.children) child.visible = true;
            lake.reconstruction(true);
            lake.uniforms.contours.value = 0;
            function release() {
              visitor = null;
              container.append(renderer.domElement);
              renderer.domElement.style.filter = '';
              if (!alive) return;
              controls.enabled = !first;
              resize();
              seek(t);
              tint();
            }
            try {
              const view = createCoveLens({
                $,
                scene,
                grid,
                marks,
                renderer,
                lake,
                drive,
                scenery,
                wreck,
                ambient,
                sun,
                torch,
                free,
                reduced: motion,
                plain,
                night,
                moonlight,
                pool: level,
                anchor,
                release,
              });
              visitor = view.render;
              return view;
            } catch (e) {
              release();
              console.warn('Using the text guide', e);
              return null;
            }
          }
        : null,
    portrait(canvas, wink) {
      crew?.portrait(canvas, wink);
    },
    get hasCrew() {
      return !!crew;
    },
    seek,
    progress: () => t,
    resetMeasure: world?.reset,
    clearMeasure: world?.clear,
    focus,
    overview,
    northUp() {
      overview(false, true);
    },
    layers,
    level(value) {
      if (!Number.isFinite(value) || value < Site.level.min || value > Site.level.max) return;
      pool = value;
      lake.pool(pool);
      marks = geo.landmarks(grid, Site, pool);
      if (!first && focusIndex === 1) focus(1, true);
      trace();
      seek(t);
    },
    lighting(on) {
      night = on;
      tint();
    },
    water(mode) {
      waterMode = mode;
      tint();
    },
    perspective(on, withCrew = false) {
      // A quick look at the pair should preserve a hand-orbited site view.
      const restore = !on && following && savedMap;
      savedMap =
        withCrew && !first
          ? {
              position: camera.position.clone(),
              target: controls.target.clone(),
              view: { ...camera.view },
              width: container.clientWidth,
              height: container.clientHeight,
            }
          : null;
      following = !!crew && on && withCrew;
      first = on;
      flight = null;
      controls.enabled = !first;
      camera.fov = following ? crewFov() : first ? (flags.detail ? 52 : 78) : 44;
      frameView();
      camera.updateProjectionMatrix();
      if (first) seek(t);
      else if (
        restore &&
        restore.width === container.clientWidth &&
        restore.height === container.clientHeight
      ) {
        camera.position.copy(restore.position);
        controls.target.copy(restore.target);
        if (restore.view.enabled) {
          camera.view = restore.view;
          camera.updateProjectionMatrix();
        }
        controls.update();
      } else overview();
      tint();
    },
    zoom(factor) {
      if (first) return;
      flight = null;
      redraw = true;
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    },
  };
};
