// Optional scene. Inputs are visual preferences, a normalized cursor and model coordinates.
// Never read a form value here. Losing WebGL leaves the rest of the page intact.
globalThis.createScene = function createScene(container, pins, flags, lost, reduced, refresh) {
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
    t = 0,
    focusIndex = -1,
    night = false,
    waterMode = 0,
    alive = true;
  controls.addEventListener('start', () => {
    flight = null;
  });
  function angleChanged(moved) {
    flags.moved = moved;
    container.dispatchEvent(new Event('angle-change'));
  }
  scene.background = color(0x509eac);
  scene.fog = new THREE.FogExp2(0x86c5c2, 0.004);
  const ambient = new THREE.HemisphereLight(0xfff9e7, 0x99b8c6, 1.3);
  const sun = new THREE.DirectionalLight(0xffefd0, 1.15);
  sun.position.set(-30, 60, 26);
  const torch = new THREE.SpotLight(0xfbffe2, 0, 55, 0.47, 0.62, 1);
  scene.add(sun, ambient, torch, torch.target);

  const lake = createLake(THREE, scene, grid, Site, basin);
  const ledges = createLedges(THREE, grid, lake.rockMaterial);
  let measuring = false;
  scene.add(ledges.mesh);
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
  let crew;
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
    ledges.mesh.visible = flags.ledges && !measuring;
    treesLayerGroup.visible = flags.trees;
    boats.visible = flags.boats || flags.flag;
    for (const item of boats.children) item.visible = item.name === 'Dive flag' ? flags.flag : flags.boats;
    scenery.rocks.visible = flags.rocks;
    scenery.cliff.visible = flags.cliff;
    animals.visible = flags.animals;
    const characters = !!crew && flags.characters;
    pair.visible = flags.buddies && !characters;
    if (crew) {
      crew.root.visible = characters && flags.buddies;
      crew.bubbles.visible = true;
    }
    path.visible = flags.route && focusIndex < 0;
    ring.visible = flags.route;
    lead.visible = true;
    lake.uniforms.contours.value = flags.contours ? (night ? 0.35 : 1) : 0;
    wreck.visible = flags.wreck;
    lake.reconstruction(flags.wreck);
    lake.light(waterMode, night, false, focusIndex === 4 || focusIndex === 3);
    pins[0].parentNode.hidden = !flags.labels;
  }
  function tint() {
    const murky = waterMode === 1;
    const bg = night ? 0x041426 : murky ? 0x336254 : 0x358697;
    scene.fog.color.setHex(bg);
    scene.background.setHex(bg);
    scene.fog.density = 0.00022;
    ambient.intensity = night ? 0.19 : 0.59;
    sun.intensity = night ? 0.095 : 0.66;
    torch.intensity = night ? 3 : 0;
    torch.distance = 650;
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
    camera.zoom = 1;
    flags.closeup = false;
    controls.maxPolarAngle = Math.PI * .51;
    focusIndex = -1;
    layers();
    const h = container.clientHeight,
      w = container.clientWidth;
    if (!w || !h) return;
    const center = v(-190, 54, -145);
    const angle = vertical ? geo.north : 0.33;
    const tilt = vertical ? 0.0001 : 0.55;
    const offset = v(-Math.sin(angle) * Math.sin(tilt), Math.cos(tilt), Math.cos(angle) * Math.sin(tilt));
    // Project both ends of the outing and the far end of the swim.
    // Keep the camera centered between the top controls and the map tools.
    const top = w < 540 ? 110 : 126;
    const bottom = document.body.classList.contains('unlocked') ? 165 : 10;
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
    // JB-205. In the surface views the eye stays over its original point
    // through rotation and zoom reset. Allow looking up at the rim at Low.
    const close = flags.closeup && geo.closeView(Site.stops[i][3], marks, grid, pool - Site.level.origin);
    controls.maxPolarAngle = Math.PI * (close ? .69 : .51);
    // Keep both banks inside a tall phone without moving the eye. The
    // split keeps its larger framing even on the narrowest screen.
    const width = i === 1 ? .9 : i === 0 ? 1.03 : 1.52;
    const maximum = i === 1 ? .85 : 1;
    camera.zoom = close && i !== 4 ? Math.max(.43, Math.min(maximum, camera.aspect * width)) : 1;
    if (close) {
      camera.clearViewOffset();
      const [eye, subject] = close.map((p) => v(...p));
      fly(subject, eye.sub(subject), true);
      angleChanged(false);
      return;
    }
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
    frameStop();
    const delta = v(...offset).multiplyScalar(Math.max(1, 0.94 / camera.aspect));
    fly(v(x, y, z), delta, instant);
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
    crew?.place(t, point, forward, false);
  }
  // JB-165. The map and swimming lens share one route cursor. No playback camera.
  function advancePair(seconds) {
    if (flags.motion && flags.buddies) seek((t + Math.min(0.12, seconds) / 90) % 1);
  }
  function swimPair(lens, seconds) {
    if (crew) {
      crew.root.visible = flags.characters && flags.buddies;
      crew.bubbles.visible = true;
      if (crew.overlay && crew.overlay.parentElement !== renderer.domElement.parentElement)
        renderer.domElement.after(crew.overlay);
    }
    pair.visible = flags.buddies && !(crew && flags.characters);
    advancePair(seconds);
    crew?.lights(lens, lake, pool - Site.level.origin);
    crew?.project(lens, renderer.domElement, grid.surface, wreck, night);
  }
  function resize() {
    redraw = true;
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    trace();
    if (focusIndex < 0) overview(true, overhead);
    else focus(focusIndex, true);
  }
  const observer = new ResizeObserver(() => {
    if (!visitor) resize();
  });
  observer.observe(container);
  function labelPoints() {
    if (!flags.labels) return;
    const w = container.clientWidth,
      h = container.clientHeight;
    // Measure labels and tools after layout. A fixed width breaks with larger
    // text and on short screens where desktop pins share a phone-sized map.
    const bounds = container.getBoundingClientRect();
    const occupied = Array.from(
      container.parentElement.querySelectorAll('.controls > button, #pool-badge, #options'),
    )
      .concat(document.getElementById('ocean'))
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
      const visible = onScreen && !flags.closeup && (focusIndex < 0 || focusIndex === i) && (i !== 4 || flags.wreck);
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
  controls.addEventListener('change', () => {
    redraw = true;
    if (flags.closeup && !flags.moved) angleChanged(true);
  });
  // Frame the full moon over the V when the guests surface. Keep one
  // direction in world space as they look around or leave the story.
  const moonDirection = v(marks.inlet.x + 144, 0, marks.inlet.z + 7).normalize();
  moonDirection.y = 0.42;
  lake.moonDirection.copy(moonDirection);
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
  // JB-195. A skybox fixed to the eye keeps a distant horizon during camera changes.
  // The water shader refracts the same daylight direction below the surface.
  const daylight = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sunshine: { value: sun.position.clone().normalize() }, grain: lake.uniforms.grain },
    vertexShader: `
      varying vec3 sight;
      void main() {
        sight = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      uniform vec3 sunshine;
      varying vec3 sight;
      void main() {
        vec3 ray = normalize(sight);
        float h = max(ray.y, 0.);
        float elevation = pow(h, .58);
        vec3 blue = mix(vec3(.77,.90,.99), vec3(.025,.31,.73), elevation);
        blue += vec3(.0,.044,.085)*sin(3.14159*h);
        // Faint high cirrus stretches east-west, fading into the horizon.
        vec2 st = ray.xz / (h + .24) * vec2(.017,.043);
        float mist = texture2D(grain,st).r*.60 + texture2D(grain,st*2.4).g*.27
                   + texture2D(grain,st*5.).b*.13;
        vec2 bands=mat2(.88,.47,-.47,.88)*ray.xz/(h+.09);
        bands.y+=.038*texture2D(grain,bands*.014).r+.17*bands.x;
        float cirrus=texture2D(grain,bands*vec2(.003,.021)).r*.5
                    +texture2D(grain,bands*vec2(.007,.052)).b*.33
                    +texture2D(grain,bands*vec2(.017,.106)).g*.17;
        blue=blue*vec3(.86,.93,.99);
        blue=mix(blue,vec3(.98,.98,1.),smoothstep(.48,.84,cirrus*.68+mist*.32)*smoothstep(.02,.2,h)*.75);
        float d = length(ray - sunshine);
        float halo = .17*exp(-d*3.) + .42*exp(-d*13.) + .92*exp(-d*55.);
        vec3 offset = ray - sunshine;
        float azimuth = atan(dot(offset,normalize(cross(sunshine,vec3(0.,1.,0.)))),offset.y+.00001);
        float rays = pow(abs(cos(6.*azimuth)), 24.) * exp(-d*22.);
        blue = mix(blue,vec3(1.,.90,.63),.46*exp(-d*8.));
        blue += vec3(1.,.82,.43)*(halo + rays*.66);
        blue = mix(blue,vec3(1.,1.,.96),1.-smoothstep(.012,.016,d));
        gl_FragColor = vec4(blue,1.);
      }`,
  }));
  daylight.frustumCulled = false;
  daylight.visible = false;
  daylight.renderOrder = 900;
  scene.add(daylight);
  function skyLight(view, above, dark) {
    daylight.visible = above && !dark;
    moon.visible = above && dark;
    if (moon.visible) moon.position.copy(view.position).addScaledVector(moonDirection, 1300);
  }
  const world = globalThis.DiveWorld?.mount({
    camera,
    grid,
    // JB-025, JB-116. Show the unadorned slope before selecting a survey point.
    showBed(active) {
      measuring = active;
      ledges.mesh.visible = flags.ledges && !active;
      redraw = true;
    },
    obscured(ray, distance) {
      return ledges.mesh.visible && ray.intersectObject(ledges.mesh, false)[0]?.distance < distance;
    },
    canvas: renderer.domElement,
    north: geo.north,
    flags,
    $: (id) => document.getElementById(id),
    surface: () => pool - Site.level.origin,
    projection: () => pair.position,
  });
  // JB-119. Only test an actual tap. The bed masks objects on the far shore.
  renderer.domElement.addEventListener('inspect-site', ({ detail: { ray, distance } }) => {
    if (visitor || flags.reading) return;
    const targets = [
      ...boats.children.map((b) => [b, b.name === 'Dive flag' ? 'flag' : 'boats']),
      [scenery.rocks, 'rocks'],
      [scenery.cliff, 'cliff'],
      [treesLayerGroup, 'trees'],
      [animals, 'animals'],
      [wreck, 'wreck'],
      ...drive.vehicles.map((car) => [car, 'road']),
    ];
    const shelf = ledges.mesh.visible && ray.intersectObject(ledges.mesh, false)[0];
    let nearest = Math.min(distance + .1, shelf ? shelf.distance : Infinity),
      topic;
    for (const [root, key] of targets) {
      if (!root.visible) continue;
      const hit = ray.intersectObject(root, true).find(({ object }) => {
        for (let current = object; current; current = current.parent) if (!current.visible) return false;
        return true;
      });
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        topic = hit.object === scenery.fork ? 'fork' : key;
      }
    }
    if (topic) container.dispatchEvent(new CustomEvent('discovery', { detail: topic, bubbles: true }));
  });
  renderer.domElement.addEventListener('inspect-bed', ({ detail }) => {
    if (visitor) return;
    focusIndex = -1;
    flags.closeup = false;
    camera.zoom = 1;
    controls.maxPolarAngle = Math.PI * .51;
    overhead = false;
    angleChanged(false);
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
    if (document.body.matches('.unlocked[data-mode="explore"]') && !document.querySelector('dialog[open]'))
      advancePair((now - previous) / 1000);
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
    controls.update();
    // A longer near distance in wide views prevents depth flicker
    // between the terrain and the thin road surface on the far bank.
    const near = Math.max(0.16, camera.position.distanceTo(controls.target) * 0.004);
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    if (night) {
      torch.position.copy(camera.position);
      torch.target.position.copy(controls.target);
    }
    camera.getWorldDirection(lake.uniforms.beam.value);
    lake.clearLamp();
    torch.intensity = night ? 3 : 0;
    lake.conditions(null);
    // Orbit can take the eye through the water plane in either direction.
    if (flags.closeup) lake.uniforms.fade.value = Number(camera.position.y < pool - Site.level.origin);
    lake.update(time, camera.position.y);
    drive(time);
    scenery.update(time, pool - Site.level.origin);
    if (project) {
      camera.getWorldDirection(facing);
      const angle = geo.north - Math.atan2(facing.x, -facing.z);
      needle.style.transform = 'rotate(' + angle + 'rad)';
    }
    renderer.domElement.style.filter = '';
    skyLight(camera, camera.position.y >= pool - Site.level.origin, night);
    crew?.lights(camera, lake, pool - Site.level.origin);
    lake.reflectShore(renderer, camera, flags.closeup && !measuring && focusIndex !== 0, project);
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
    ledges.mesh.visible = true;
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
      skyLight(lens, !wet, false);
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
      show(index, still, wink, face) {
        crew.portrait(face, wink);
        const shot = shots[index];
        const to = v(...shot[0]),
          at = v(...shot[1]);
        // JB-181. Cut to the wreck, keeping the camera clear of the lakebed.
        if (!glide && !still && index === page + 1 && [1, 2, 3].includes(index)) {
          glide = {
            eye: lens.position.clone(),
            aim: target.clone().sub(lens.position).normalize(),
            to,
            at: at.sub(to).normalize(),
            time: performance.now(),
            duration: 1850,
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
        controls.enabled = true;
        renderer.setSize(container.clientWidth, container.clientHeight);
        if (before[0] !== container.clientWidth || before[1] !== container.clientHeight) resize();
        seek(t);
        tint();
      },
    };
  }
  if (plate.complete) attach();
  else plate.addEventListener('load', attach, { once: true });
  return {
    visit,
    cinematic:
      typeof createCoveLens === 'function' && typeof createPixels === 'function'
        ? ($, free, motion, plain, level, anchor) => {
            flight = null;
            controls.enabled = false;
            ledges.mesh.visible = true;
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
              if (crew?.overlay) container.after(crew.overlay);
              renderer.domElement.style.filter = '';
              if (!alive) return;
              controls.enabled = true;
              resize();
              seek(t);
              tint();
            }
            try {
              const view = createCoveLens({
                $,
                scene,
                grid,
                shoreTop: ledges.top,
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
                skyLight,
                pool: level,
                anchor,
                swimPair,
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
      if (focusIndex === 1 || flags.closeup) focus(focusIndex, true);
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
    zoom(factor) {
      flight = null;
      redraw = true;
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    },
  };
};
