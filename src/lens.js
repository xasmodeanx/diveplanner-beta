// The guided and free cameras borrow one renderer. All coordinates are
// local feet. This module never writes pool settings, drafts or invitations.
globalThis.createCoveLens = function ({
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
  reduced,
  plain,
  pool,
  anchor,
  release,
}) {
  const V = THREE.Vector3,
    v = (...p) => new V(...p),
    surface = pool - Site.level.origin;
  const host = $('vista'),
    canvas = renderer.domElement;
  const lens = new THREE.PerspectiveCamera(54, 1, 0.028, 2300);

  const { clamp, smoothstep } = THREE.MathUtils;
  const art = createPixels($('foreground'), plain);
  host.append(canvas);
  canvas.style.filter = '';
  const aim = v(),
    from = v(),
    toward = v(),
    goal = v(),
    look = v();
  let key = '',
    elapsed = 0,
    previous = 0,
    dirty = true,
    wetMode = !free,
    lit = false,
    angle = 0.76,
    pitch = -0.14;
  const f = grid.surface(-90, 34),
    c = grid.surface(-92, 35);
  const point = (...arr) => wreck.localToWorld(v(...arr)).toArray();
  const i = marks.inlet;
  const { parking: p } = marks;
  const h = grid.surface(p.x, p.z);
  const road = (x, y, z) => [
    [p.x + x, h + y, p.z + z],
    [p.x + 9, h, p.z + 6],
  ];
  const rock = [-90, f + 0.26, 34],
    crab = [-92, c + 0.055, 35];
  const surf = [
    [-153, surface + 1.4, 10],
    [-54, surface + 6, -22],
  ];
  const cliff = [
    [-64, Math.max(surface + 4, 63), 10],
    [-46, 68, -24],
  ];
  const wheel = point(-3, 4.1, 5.56);
  const shots = {
    meet: road(-65, 95, -94),
    pair: road(-39, 52, -53),
    october: road(-32, 36, -43),
    deal: road(-23, 31, -38),
    catch: road(-21, 28, -36),
    laugh: road(-18, 26, -32),
    inlet: [
      [i.x - 80, surface + 140, i.z - 91],
      [i.x + 12, surface, i.z + 16],
    ],
    point: cliff,
    float: surf,
    sink: [
      [-144, surface - 5, -7],
      [-129, surface - 11, -13],
    ],
    check: [
      [-129, Math.min(44, surface - 9), -4],
      [-120, 36, -2],
    ],
    okay: [
      [-127, Math.min(43, surface - 9), -3],
      [-118, 36, -1],
    ],
    wall: [
      [-110, 32, 13],
      [-105, 30, 9],
    ],
    shells: [
      [-92.12, c + 1.14, 35.97],
      [-92.19, c + 0.06, 35.12],
    ],
    claws: [[-91.87, c + 0.53, 35.73], crab],
    shadow: [[-91.22, f + 1.75, 38.5], rock],
    fish: [[-89.42, f + 1.08, 36], rock],
    away: [
      [-89.42, f + 1.08, 36],
      [-89.39, f + 0.38, 34],
    ],
    dim: [
      [-57, 27, 32],
      [-50, 24, 28],
    ],
    beam: [point(-11.5, 5.8, 14.5), point(-2, 4, 9.6)],
    tire: [point(-6.6, 5.1, 6.46), wheel],
    axle: [point(-19, 9, 10), point(0, 3, 0)],
    joke: [point(-17, 9, 14), point(0, 3, 0)],
    trailer: [point(9, 10, -1), point(0, 4, 0)],
    return: [[-89.09, f + 1.71, 37], rock],
    friend: [[-91.82, c + 0.73, 35.94], crab],
    rise: [
      [-122, 36, 7],
      [-129, 38, -2],
    ],
    sun: [
      [-151, surface - 3, -6],
      [-156, surface + 2, -12],
    ],
    oct: surf,
    punch: [
      [-153, surface + 1, 9],
      [-185, surface + 2, -36],
    ],
    end: [
      [-156, surface + 147, 68],
      [-176, surface, -27],
    ],
  };
  function orbit(t) {
    const a = 2 * Math.PI * t + 0.4;
    return [point(19 * Math.cos(a), 10, 19 * Math.sin(a)), point(0, 3.2, 0)];
  }
  function fit() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    lens.aspect = w / h;
    lens.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.415 / lens.aspect)), 48, 87);
    lens.setViewOffset(w, h, 0, Math.min(h * 0.18, $('deck').offsetHeight * 0.45), w, h);
    lens.updateProjectionMatrix();
    renderer.setSize(w, h);
    art.fit(w, h, $('deck').offsetHeight);
    dirty = true;
  }
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  resize.observe($('deck'));
  fit();
  const abort = new AbortController(),
    on = (o, k, fn) => o.addEventListener(k, fn, { signal: abort.signal });
  let drag = null,
    keys = new Set(),
    held = null;
  on($('diver-cels'), 'load', () => {
    dirty = true;
  });
  on(reduced, 'change', () => {
    dirty = true;
    previous = 0;
  });
  on(document, 'visibilitychange', () => {
    dirty = true;
    previous = 0;
  });
  function input() {
    const starts = [shots.sink, shots.sink, shots.wall, shots.shadow, shots.joke, shots.wall];
    const [pos, at] = starts[anchor] || shots.sink;
    lens.position.set(...pos);
    aim.set(...at);
    const d = aim.clone().sub(lens.position).normalize();
    angle = Math.atan2(d.x, -d.z);
    pitch = Math.asin(d.y);
    host.style.touchAction = 'none';
    on(host, 'pointerdown', (e) => {
      host.setPointerCapture(e.pointerId);
      drag = e;
    });
    on(host, 'lostpointercapture', () => (drag = null));
    on(host, 'pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      angle -= (e.clientX - drag.clientX) * 0.006;
      pitch = clamp(pitch + (e.clientY - drag.clientY) * 0.006, -1.42, 1.42);
      drag = e;
      dirty = true;
    });
    function reset() {
      held = null;
      keys.clear();
      drag = null;
    }
    on(window, 'blur', reset);
    on(document, 'visibilitychange', reset);
    on($('cinema'), 'keydown', (e) => {
      if (['w', 'a', 's', 'd', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'q', 'e'].includes(e.key)) {
        keys.add(e.key);
        e.preventDefault();
      }
    });
    on(window, 'keyup', (e) => keys.delete(e.key));
    for (const btn of $('fins').querySelectorAll('[data-fin]')) {
      on(btn, 'pointerdown', (e) => {
        btn.setPointerCapture(e.pointerId);
        held = btn.dataset.fin;
      });
      on(btn, 'lostpointercapture', () => (held = null));
      on(btn, 'click', (e) => {
        if (!e.detail) {
          held = btn.dataset.fin;
          for (let i = 0; i < 5; i++) move(0.055);
          held = null;
          dirty = true;
        }
      });
    }
    on($('wet'), 'click', () => {
      wetMode = !wetMode;
      labels();
    });
    on($('lamp'), 'click', () => {
      lit = !lit;
      labels();
    });
    labels();
    function labels() {
      $('wet').textContent = wetMode ? 'Lake water' : 'Clear water';
      $('lamp').textContent = lit ? 'Light on' : 'Light off';
      dirty = true;
    }
  }
  function move(dt) {
    const k = (...names) => Number(names.some((n) => keys.has(n) || held === n));
    angle += dt * 1.49 * (k('ArrowRight', 'd') - k('ArrowLeft', 'a'));
    pitch = clamp(pitch + dt * (k('ArrowUp') - k('ArrowDown')), -1.42, 1.42);
    const direction = v(
      Math.sin(angle) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(angle) * Math.cos(pitch),
    );
    const next = lens.position.clone().addScaledVector(direction, dt * 9 * (k('ahead', 'w') - k('s')));
    next.y += dt * 5 * (k('up', 'e') - k('down', 'q'));
    const bottom = grid.surface(next.x, next.z) + 1.4;
    if (next.x > -235 && next.x < 85 && next.z > -105 && next.z < 155 && bottom < surface - 0.35) {
      next.y = clamp(next.y, bottom, surface - 0.35);
      const r = wreck.worldToLocal(next.clone());
      if (Math.abs(r.x) > 5 || Math.abs(r.z) > 10 || r.y > 8.6) lens.position.copy(next);
    }
    aim.copy(lens.position).addScaledVector(direction, 6);
  }
  if (free) input();
  let duration = 0;
  function go(id, restore) {
    // A second tap during a glide must reach its own shot immediately.
    const old = key,
      interrupted = elapsed < duration;
    key = id;
    elapsed = restore?.elapsed || 0;
    dirty = true;
    const [eye, at] = key === 'circle' ? orbit(0) : shots[key];
    goal.set(...eye);
    look.set(...at);
    duration = 0;
    if (restore && restore.pool === pool) {
      lens.position.fromArray(restore.eye);
      aim.fromArray(restore.aim);
      from.fromArray(restore.from);
      toward.fromArray(restore.toward);
      duration = restore.duration;
    } else if (
      old &&
      !interrupted &&
      !reduced.matches &&
      old !== 'circle' &&
      key !== 'circle' &&
      goal.distanceTo(lens.position) < 185 &&
      ![
        'check',
        'rise',
        'shells',
        'claws',
        'shadow',
        'fish',
        'tire',
        'beam',
        'trailer',
        'joke',
        'return',
        'friend',
        'away',
      ].includes(key)
    ) {
      from.copy(lens.position);
      toward.copy(aim);
      duration = clamp(goal.distanceTo(from) * 0.052, 0.72, 3.2);
    } else {
      lens.position.copy(goal);
      aim.copy(look);
    }
    lit = ['beam', 'tire', 'axle', 'joke', 'trailer', 'circle'].includes(id);
    previous = 0;
    fit();
    render(performance.now());
  }
  function lightWater() {
    // Unproject the moving glove with the actual off-centre camera. For the
    // other shots the guest holds the torch just outside the lower right edge.
    const heldUp = key === 'beam';
    const [x, y, radius] = heldUp ? art.bezel(elapsed, reduced.matches) : [0.74, -1.12, 0.025];
    lens.updateMatrixWorld();
    const source = torch.position.set(x, y, 0).unproject(lens);
    source.sub(lens.position).normalize().multiplyScalar(1.65).add(lens.position);
    const target = torch.target.position.copy(aim);
    if (heldUp) target.lerp(v(...wheel), 0.82);
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2));
    lake.projectLamp(source, target, radius * 1.65 * height);
    if (heldUp) {
      const hit = target.clone().project(lens);
      return Math.atan2(hit.y - y, (x - hit.x) * lens.aspect);
    }
  }
  function render(now) {
    if (document.hidden) {
      previous = 0;
      return;
    }
    if (!dirty && now - previous < 33) return;
    if (!dirty && reduced.matches && !held && !keys.size) {
      previous = now;
      return;
    }
    const dt = previous ? clamp((now - previous) / 1000, 0, 0.12) : 0;
    previous = now;
    dirty = false;
    elapsed += dt;
    const time = reduced.matches ? 0 : elapsed;
    if (free) move(dt);
    else if (key === 'circle') {
      const [eye, at] = orbit(reduced.matches ? 0.36 : Math.min(1, elapsed / 12));
      lens.position.set(...eye);
      aim.set(...at);
    } else if (duration) {
      const u = reduced.matches ? 1 : smoothstep(elapsed, 0, duration);
      lens.position.lerpVectors(from, goal, u);
      aim.lerpVectors(toward, look, u);
    }
    const eye = lens.position;
    eye.y = Math.max(eye.y, grid.surface(eye.x, eye.z) + 0.23);
    lens.lookAt(aim);
    const depth = surface - eye.y,
      wet = depth > 0,
      lakeWater = wet && wetMode;
    const fog = wet ? (lakeWater ? 0x184438 : 0x358697) : 0x88cddc;
    scene.background.setHex(fog);
    scene.fog.color.copy(scene.background);
    scene.fog.density = wet ? (lakeWater ? (key === 'shadow' ? 0.302 : 0.129) : 0.011) : 0.0009;
    const power = ['shells', 'claws', 'shadow', 'fish', 'away', 'return', 'friend'].includes(key)
      ? 0.79
      : lakeWater
        ? clamp(1.18 - depth * 0.019, 0.34, 0.99)
        : 1;
    canvas.style.filter = lakeWater ? 'brightness(' + Math.max(lit ? 0.89 : 0, power) + ')' : '';
    lake.light(lakeWater || !wet ? 1 : 0, wet && lit, wet, false);
    // Allow enough light to read the silhouette during the cinematic orbit.
    if (!free && ['joke', 'axle', 'circle', 'trailer'].includes(key)) lake.uniforms.natural.value = 0.27;
    const angleToHit = wet && lit ? lightWater() : undefined;
    torch.intensity = wet && lit ? 3.1 : 0;
    ambient.intensity = wet ? 0.75 : 0.63;
    sun.intensity = wet ? 0.48 : 0.76;
    scenery.boats.visible = !wet;
    scenery.treesLayerGroup.visible = !wet;
    wreck.visible = free || ['beam', 'tire', 'axle', 'joke', 'circle', 'trailer'].includes(key);
    drive(time);
    scenery.update(time, surface, key, reduced.matches ? 4 : elapsed);
    lake.update(time, eye.y);
    renderer.render(scene, lens);
    art.paint(key, time, elapsed, wet, lit, reduced.matches, angleToHit);
  }
  function end() {
    abort.abort();
    resize.disconnect();
    const state = {
      eye: lens.position.toArray(),
      aim: aim.toArray(),
      from: from.toArray(),
      toward: toward.toArray(),
      pool,
      elapsed,
      duration,
    };
    release();
    return state;
  }
  return { go, render, end };
};
