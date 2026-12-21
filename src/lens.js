// JB-155, JB-163. Try one Free swim step. Direction is a world-space
// unit vector. Travel, lift and surface are in local feet. Only the eye
// changes on success. Neither the bed query nor the instrument is edited.
function advanceSwimmer(eye, direction, travel, lift, grid, surface, wreck, shoreTop) {
  const next = eye.clone().addScaledVector(direction, travel);
  next.y += lift;
  const bottom = grid.surface(next.x, next.z) + 1.4;
  if (next.x > -235 && next.x < 85 && next.z > -105 && next.z < 155 && bottom < surface - 0.35) {
    next.y = THREE.MathUtils.clamp(next.y, bottom, surface + 1.4);
    const r = wreck.worldToLocal(next.clone());
    const { x, y, z } = next;
    // A surfaced eye can be 1.4 ft above the water. Require enough
    // water over the roof for a descent even at the longest frame step
    // (5 ft/s × .12 s). Never lift the swimmer onto a decorative shelf.
    const roof = shoreTop ? Math.max(
      shoreTop(x, z), shoreTop(x - .52, z), shoreTop(x + .52, z),
      shoreTop(x, z - .52), shoreTop(x, z + .52),
    ) : -Infinity;
    const clear = roof + .42 < Math.min(y, surface - .65);
    if (clear && (Math.abs(r.x) > 5 || Math.abs(r.z) > 10 || r.y > 8.6)) eye.copy(next);
  }
}
if (typeof module !== 'undefined') module.exports = { advanceSwimmer };

// The guided and free cameras borrow one renderer. All coordinates are
// local feet. This module never writes pool settings, drafts or invitations.
globalThis.createCoveLens = function ({
  $,
  scene,
  grid,
  shoreTop,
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
  night = false,
  skyLight,
  pool,
  anchor,
  swimPair,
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
    ambientTime = 0,
    previous = 0,
    dirty = true,
    wetMode = !free,
    visibilityFeet = null,
    lit = true,
    angle = 0.76,
    pitch = -0.14;
  const f = grid.surface(-90, 34),
    c = grid.surface(-92, 35);
  const point = (...arr) => wreck.localToWorld(v(...arr)).toArray();
  const i = marks.inlet;
  const { parking: p } = marks;
  const h = grid.surface(p.x, p.z);
  // One tripod for the whole exchange. The dialogue can wrap independently.
  const parking = [
    [p.x - 43, h + 16, p.z - 19],
    [p.x - 9, h - 5, p.z + 2],
  ];
  const inLot = (id) => shots[id] === parking;
  const rock = [-90, f + 0.26, 34],
    crab = [-92, c + 0.055, 35];
  const approach = JuniperGeography.approach(grid, surface, i);
  const stopAt = Site.stopAt(pool);
  const contrast = Math.sqrt(-Math.log(0.25));
  const stopEye = Site.position(stopAt, pool);
  const direction = Site.facing(stopAt, pool);
  const stopView = [stopEye, [stopEye[0] + direction[0], stopEye[1] + 1, stopEye[2] + direction[2]]];
  const cliff = [
    [-76, surface + 6, 31],
    [-47, (grid.surface(-46, -25) + surface) / 2 + 2, -24],
  ];
  const compass = globalThis.CoveCompass?.create($, marks, grid, v(...point(0, 3.2, 0)));
  const wheel = point(-3, 4.1, 5.56);
  // The casing and the camera share one anchor, independent of the pool.
  const casing = scene.getObjectByName('Loose tire').position;
  const nearTire = (x, y, z) =>
    casing
      .clone()
      .add(v(x, y, z))
      .toArray();
  const loose = [nearTire(-5.2, 1.05, 6.4), nearTire(0, 0.56, 0)];
  const shots = {
    meet: parking,
    pair: parking,
    october: parking,
    deal: parking,
    catch: parking,
    laugh: parking,
    inlet: [
      [i.x - 80, surface + 140, i.z - 91],
      [i.x + 12, surface, i.z + 16],
    ],
    point: cliff,
    float: approach.entry,
    sink: approach.descent,
    check: [
      [-129, Math.min(44, surface - 9), -4],
      [-120, 36, -2],
    ],
    okay: [
      [-127, Math.min(43, surface - 9), -3],
      [-118, 36, -1],
    ],
    wall: [
      [-111, 32, 14.5],
      [-102, 31, 13.3],
    ],
    shells: [
      [-92.54, c + 1.03, 35.68],
      [-92.54, c + 0.07, 35.13],
    ],
    claws: [[-91.76, c + 0.56, 35.87], crab],
    shadow: [[-91.22, f + 1.75, 38.5], rock],
    fish: [[-89.15, f + 0.94, 36.35], rock],
    away: [
      [-89.15, f + 0.94, 36.35],
      [-89.29, f + 0.67, 33.57],
    ],
    pass: [nearTire(-6.5, 1.4, 4.6), nearTire(0, -0.4, 3.18)],
    dim: [
      [-55, 21, 39],
      [-47, 18, 41],
    ],
    beam: [point(-11.5, 5.8, 14.5), point(-2, 4, 9.6)],
    tire: [point(-7.55, 5.38, 6.69), wheel],
    axle: [point(-19, 9, 10), point(0, 3, 0)],
    joke: [point(-17, 9, 14), point(0, 3, 0)],
    trailer: [point(9, 10, -1), point(0, 4, 0)],
    sweep: [nearTire(-4, 3.2, 3.6), nearTire(-9, 1.6, -1.05)],
    loose,
    buddy: loose,
    return: [
      [-90.65, grid.surface(-90, 39) + 2.89, 41.78],
      [-90.1, grid.surface(-90, 39) + 0.18, 38.92],
    ],
    friend: [[-91.82, c + 0.73, 35.94], crab],
    hover: stopView,
    rise: stopView,
    sun: approach.ascent,
    oct: approach.back,
    punch: approach.back,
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
    if (key === 'circle' && w < h) lens.fov += 6;
    const deck = free ? 0 : inLot(key)
      ? h <= 480
        ? Math.min(168, h * 0.49)
        : Math.min(244, h * 0.44)
      : $('deck').offsetHeight;
    // Compose macro shots within the exposed area on short, wide phones.
    if (w > h && !free) {
      if (inLot(key)) lens.fov = 68;
      const wideFov = {
        claws: 65,
        friend: 62,
        shells: 57,
        return: 72,
        tire: 72,
        loose: 64,
        buddy: 64,
        pass: 67,
        axle: 67,
        joke: 67,
        trailer: 62,
        away: 56,
        beam: 60,
      };
      lens.fov = wideFov[key] || lens.fov;
    }
    // Leave sky between the compass and the ridge on a short phone.
    const nightReturn = night && w > h && (key === 'oct' || key === 'punch');
    if (nightReturn) lens.fov = 80;
    lens.setViewOffset(
      w,
      h,
      w > h && inLot(key) ? -w * 0.186 : key === 'tire' && !plain ? -w * 0.108 : 0,
      nightReturn
        ? h * 0.075
        : Math.min(h * 0.215, deck * 0.45) - (w > h && key === 'return' ? h * 0.059 : 0),
      w,
      h,
    );
    lens.updateProjectionMatrix();
    renderer.setSize(w, h);
    art.fit(w, h, deck, compass?.fit(w, h), (h * lens.projectionMatrix.elements[5]) / 2);
    dirty = true;
  }
  const resize = new ResizeObserver(() => {
    fit();
    // Resizing clears the overlay. Repaint in this frame, including in still mode.
    if (key || free) render(Math.max(previous, performance.now()));
  });
  resize.observe(host);
  resize.observe($('deck'));
  fit();
  const abort = new AbortController(),
    on = (o, k, fn) => o.addEventListener(k, fn, { signal: abort.signal });
  let drag = null;
  const keys = new Set();
  const computer = free && BuddyInstrument.freeSwim();
  let lastReading = '';
  let relocated = true;
  // JB-166–169. Derive the guest instrument from the camera, including time at rest.
  // Projection is costlier than gas integration. Refresh it once per second or on a state change.
  function readComputer(depth, seconds) {
    let sample;
    try {
      sample = computer.step(depth < 1e-9 ? 0 : depth * 0.3048, relocated ? 0 : seconds);
      relocated = false;
    } catch {
      $('cinema').dispatchEvent(new Event('model-return'));
      return true;
    }
    if (sample.end) {
      $('cinema').dispatchEvent(new Event('gas-return'));
      return true;
    }
    const t = Math.floor(sample.seconds);
    const warning = sample.low && sample.metres > 0;
    const metric = $('display-units').value === 'SI';
    const stamp = [t, warning, depth > 0, metric].join('/');
    if (stamp === lastReading) return;
    lastReading = stamp;
    const text = warning ? 'Low gas · Ascend to the surface' : '';
    if ($('swim-warning').textContent !== text) $('swim-warning').textContent = text;
    $('elapsed').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    $('gas-left').textContent = metric
      ? (sample.psi * DiveProfile.psiBar).toFixed(1) + ' bar'
      : Math.ceil(sample.psi) + ' psi';
    const ndl = computer.projection();
    $('no-stop').textContent = ndl.status === 'surface' ? 'Surface'
      : ndl.status === 'capped' ? '≥99 min'
      : ndl.status === 'boundary' ? ndl.minutes + ' min' : 'Limit exceeded';
  }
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
    const chart = $('swim-map');
    $('swim-tip').hidden = false;
    for (const id of ['swim-warning', 'elapsed', 'no-stop', 'gas-left']) $(id).textContent = '';
    $('computer').prepend($('depth-pair'));
    if (!compass) $('depth-pair').removeAttribute('aria-hidden');
    // Jump the camera only. The surface, story, and plan retain their own state.
    function place([pos, at]) {
      reset();
      relocated = true;
      lastReading = '';
      lens.position.set(...pos);
      aim.set(...at);
      const d = aim.clone().sub(lens.position).normalize();
      angle = Math.atan2(d.x, -d.z);
      pitch = Math.asin(d.y);
      previous = 0;
      dirty = true;
      chart.close();
    }
    place(starts[anchor] || shots.sink);
    on($('pocket'), 'click', () => {
      reset();
      const canvas = $('pocket-chart');
      const eye = lens.position;
      const depth = surface - eye.y;
      const label = globalThis.CoveCompass?.reading(
        lens.getWorldDirection(v()),
        JuniperGeography.north,
        depth,
      ).label;
      try {
        CoveAtlas.draw(canvas, pool, {
          focus: null,
          places: ['inlet', 'rocks', 'bluff', 'wall', 'wreck'],
          camera: {
            x: eye.x,
            z: eye.z,
            yaw: angle,
            half: Math.atan(1 / lens.projectionMatrix.elements[0]),
            bearing: label || 'ahead',
          },
        });
        canvas.hidden = false;
      } catch {
        canvas.hidden = true;
      }
      const metric = $('display-units').value === 'SI';
      const scale = metric ? 0.3048 : 1;
      const unit = metric ? ' m' : ' ft';
      $('pocket-reading').textContent =
        (canvas.hidden ? 'Map unavailable. ' : '') +
        (depth <= 0 ? 'At the surface' : 'About ' + Math.round(depth * scale) + unit + ' down') +
        (label ? ' · Facing ' + label : '') +
        ' · Lake elevation ' +
        (pool * scale).toFixed(2) +
        unit;
      chart.showModal();
      chart.scrollTop = 0;
    });
    on(chart, 'close', () => {
      dirty = true;
      previous = 0;
    });
    on($('resume-swim'), 'click', () => chart.close());
    on($('reset-v'), 'click', () => place(shots.sink));
    const finds = [shots.return, shots.shadow, shots.joke, shots.friend, shots.loose];
    let discovery = Math.floor(new Date().getMonth() / 3);
    on($('find'), 'click', () => place(finds[discovery++ % finds.length]));
    host.style.touchAction = 'none';
    // JB-163/164. The original pointer owns forward travel until release.
    on(host, 'contextmenu', (event) => event.preventDefault());
    on(host, 'pointerdown', (e) => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      host.setPointerCapture(e.pointerId);
      drag = e;
      $('swim-tip').hidden = true;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      on(host, type, (e) => {
        if (drag?.pointerId === e.pointerId) drag = null;
      });
    on(host, 'pointermove', (e) => {
      if (drag?.pointerId !== e.pointerId) return;
      angle += (e.clientX - drag.clientX) * 0.006;
      pitch = clamp(pitch - (e.clientY - drag.clientY) * 0.006, -1.42, 1.42);
      drag = e;
      dirty = true;
    });
    function reset() {
      keys.clear();
      drag = null;
      previous = 0;
    }
    on(window, 'blur', reset);
    on(document, 'visibilitychange', reset);
    on($('modal'), 'beforetoggle', reset);
    on($('modal'), 'close', reset);
    on($('settings'), 'toggle', reset);
    on($('definition'), 'close', reset);
    on($('definition'), 'beforetoggle', reset);
    on($('swim-hud'), 'click', reset);
    const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    on($('cinema'), 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || $('settings').open) return;
      if (['w', 'a', 's', 'd', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'q', 'e'].includes(keyName(e))) {
        $('swim-tip').hidden = true;
        if (!e.repeat) keys.add(keyName(e));
        e.preventDefault();
      }
    });
    on(window, 'keyup', (e) => keys.delete(keyName(e)));
    // JB-185. Visibility affects this swim alone. FogExp2 leaves a quarter of the
    // contrast at the selected distance in local feet. Auto keeps seasonal haze.
    const range = $('swim-range');
    function visibility() {
      const season = CoveWater.sample(surface - lens.position.y, CoveWater.month(true), night);
      const feet = visibilityFeet ?? clamp(Math.round(contrast / season.haze), 2, 20);
      range.value = feet;
      const distance = CoveSettings.length(feet, CoveSettings.metric() ? 1 : 0);
      const text = visibilityFeet === null ? 'Seasonal' : distance;
      $('swim-distance').textContent = text;
      range.setAttribute('aria-valuetext', text);
      $('swim-auto').disabled = visibilityFeet === null;
      dirty = true;
    }
    on(range, 'input', () => {
      visibilityFeet = range.valueAsNumber;
      visibility();
    });
    on($('swim-auto'), 'click', () => {
      visibilityFeet = null;
      visibility();
      range.focus();
    });
    on($('swim-season'), 'change', visibility);
    on($('pocket'), 'click', visibility);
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
      $('lamp').setAttribute('aria-pressed', lit);
      $('wet').setAttribute('aria-pressed', wetMode);
      $('swim-visibility').hidden = !wetMode;
      $('season-tip').hidden = wetMode;
      if (wetMode) visibility();
      dirty = true;
    }
  }
  function move(dt) {
    const k = (...names) => Number(names.some((n) => keys.has(n) || (n === 'ahead' && drag)));
    angle += dt * 1.49 * (k('ArrowRight', 'd') - k('ArrowLeft', 'a'));
    pitch = clamp(pitch + dt * (k('ArrowUp') - k('ArrowDown')), -1.42, 1.42);
    const direction = v(
      Math.sin(angle) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(angle) * Math.cos(pitch),
    );
    const travel = dt * 9 * (k('ahead', 'w') - k('s'));
    const lift = dt * 5 * (k('e') - k('q'));
    advanceSwimmer(lens.position, direction, travel, lift, grid, surface, wreck, shoreTop);
    aim.copy(lens.position).addScaledVector(direction, 6);
  }
  if (free) input();
  let duration = 0;
  const farewellHold = 1.25;
  // These are local moves inside a single shot. They never pass through
  // the waterline or pull an earlier foreground into a new conversation.
  const tracks = { sink: approach.glide, wall: [2.75, -0.31, 0.06], dim: [1.9, -0.88, 0.23] };
  function go(id, restore) {
    // A second tap during a glide must reach its own shot immediately.
    const old = key,
      interrupted = elapsed < duration;
    key = id;
    elapsed = restore?.elapsed || 0;
    ambientTime = restore?.ambientTime ?? ambientTime;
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
      !interrupted &&
      !reduced.matches &&
      // Only glide where both the old and new framing support the action.
      ((old === 'rise' && key === 'sun') || (old === 'punch' && key === 'end'))
    ) {
      from.copy(lens.position);
      toward.copy(aim);
      duration = clamp(goal.distanceTo(from) * 0.052, 0.72, 3.2);
    } else {
      lens.position.copy(goal);
      aim.copy(look);
    }
    lit = true;
    previous = 0;
    fit();
    render(performance.now());
  }
  const catfish = scenery.animals.getObjectByName('Catfish');
  // Draw on the actual rock face. Map a short cross and two turns into
  // the inclined surface, then hold the light until the guest turns.
  function secondLight() {
    if (key === 'sweep') {
      const t = reduced.matches ? 4 : elapsed;
      const arc = Math.PI * 4 * clamp((t - 1.35) / 1.8, 0, 1);
      const dx = 2.25 * (1 - smoothstep(t, 0, 1.35)) - 0.48 * Math.cos(arc);
      const x = aim.x + dx;
      const z = aim.z - 0.38 * Math.sin(arc);
      const hit = v(x, grid.surface(x, z), z);
      lake.buddyLamp(lens.position.clone().add(v(0.65, -0.5, -2.1)), hit);
    }
  }
  // Map a cel's bezel to a ray through the off-centre lens. Both lamps
  // remain independent of the guest switch. Forward swimmers aim away.
  function guideLight(wink, x, y, side, tilt, rear) {
    const depth = rear ? 4.5 : key === 'tire' ? 3.1 : key === 'axle' ? 11 : 4.2;
    const direction = lens.getWorldDirection(v());
    function plane(u, vY, distance) {
      const ray = v(2 * u - 1, 1 - 2 * vY, 0)
        .unproject(lens)
        .sub(lens.position);
      return ray.multiplyScalar(distance / ray.dot(direction)).add(lens.position);
    }
    const source = plane(x, y, depth);
    const target = plane(x + side * 0.28, y + Math.tan(tilt) * lens.aspect * 0.28, depth + (rear ? 6 : 1.5));
    if (key === 'loose' || key === 'buddy') target.copy(casing).add(v(0.12, -0.75, 0.81));
    if (key === 'tire') target.fromArray(wheel);
    lake.guideLamp(wink, source, target);
  }
  function lightWater() {
    // Unproject the moving glove with the actual off-centre camera. For the
    // other shots the guest holds the torch just outside the lower right edge.
    const lamp = art.bezel(key, elapsed, reduced.matches);
    const [x, y, radius] = lamp?.source ?? [0.74, -1.12, 0.025];
    lens.updateMatrixWorld();
    // Keep the emitter between the viewer and the subject even in a macro insert.
    const reach = Math.min(1.65, aim.distanceTo(lens.position) * 0.42);
    const source = torch.position.set(x, y, 0).unproject(lens);
    source.sub(lens.position).normalize().multiplyScalar(reach).add(lens.position);
    const target = torch.target.position.copy(aim);
    if (key === 'pass') {
      target.x -= 1.4;
      target.y -= 1.3;
    }
    if (key === 'sweep') {
      target.x += 0.95;
      target.y = grid.surface(target.x, target.z);
    }
    if (key === 'loose' || key === 'buddy') target.copy(casing).add(v(0.12, -0.75, 0.81));
    secondLight();
    if (key === 'wall') target.z -= 1.25;
    if (key === 'beam')
      target.lerp(v(...wheel), reduced.matches ? 0.82 : 0.42 + 0.4 * smoothstep(elapsed, 0, 1.1));
    if (key === 'shadow') target.x -= 1.25;
    if (key === 'away') target.lerp(catfish.position, 0.72);
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(lens.fov / 2));
    lake.projectLamp(source, target, radius * reach * height);
    if (lamp) {
      const hit = target.clone().project(lens);
      return { ...lamp, angle: Math.atan2(hit.y - y, (x - hit.x) * lens.aspect) };
    }
  }
  function render(now) {
    if (document.hidden || (free && ($('swim-map').open || $('definition').open || $('settings').open || $('modal').open))) {
      previous = 0;
      return;
    }
    if (!dirty && now - previous < 33) return;
    if (!dirty && reduced.matches && !drag && !keys.size) {
      if (free && previous) readComputer(surface - lens.position.y, Math.max(0, now - previous) / 1000);
      previous = now;
      return;
    }
    const active = previous ? Math.max(0, (now - previous) / 1000) : 0;
    const dt = Math.min(active, 0.12);
    previous = now;
    dirty = false;
    elapsed += dt;
    if (!reduced.matches) ambientTime += dt;
    const worldTime = reduced.matches ? 0 : ambientTime;
    const time = reduced.matches ? 0 : elapsed;
    if (free) move(dt);
    else if (key === 'loose') {
      const u = reduced.matches ? 1 : smoothstep(time, 0, 1.35);
      lens.position.lerpVectors(v(...nearTire(-7.4, 3.2, 3.5)), goal, u);
    } else if (key === 'circle') {
      const [eye, at] = orbit(reduced.matches ? 0.17 : Math.min(1, elapsed / 12));
      lens.position.set(...eye);
      aim.set(...at);
    } else if (duration) {
      const delay = key === 'end' ? farewellHold : 0;
      const u = reduced.matches ? 1 : smoothstep(elapsed, delay, duration + delay);
      lens.position.lerpVectors(from, goal, u);
      aim.lerpVectors(toward, look, u);
    }
    if (!free && tracks[key]) {
      const offset = v(...tracks[key]).multiplyScalar(reduced.matches ? 0 : smoothstep(time, 0, 3.4));
      lens.position.copy(goal).add(offset);
      aim.copy(look).add(offset);
    }
    if (key === 'away') aim.fromArray(rock).lerp(look, reduced.matches ? 1 : smoothstep(time, 0.3, 3.25));
    const eye = lens.position;
    eye.y = Math.max(eye.y, grid.surface(eye.x, eye.z) + 0.23);
    // In landscape, keep the pickup to one side of the two faces.
    lens.lookAt(inLot(key) && lens.aspect > 1 ? v(p.x - 6, h + 1, p.z - 7) : aim);
    const depth = surface - eye.y,
      wet = depth > 0,
      lakeWater = wet && wetMode;
    if (free) {
      if (readComputer(depth, active)) return;
      $('lamp').disabled = !wet;
    }
    const month = CoveWater.month(free);
    const sample = CoveWater.sample(depth, month, night);
    if (free && lakeWater && visibilityFeet !== null)
      sample.haze = sample.swimHaze = contrast / visibilityFeet;
    const fog = wet ? (lakeWater ? sample.color : 0x358697) : 0x88cddc;
    skyLight?.(lens, !wet, night);
    scene.background.setHex(night ? (wet ? 0x071e29 : 0x091632) : fog);
    lake.light(lakeWater || !wet ? 1 : 0, wet ? lit : night, wet, false, !free, night);
    const wide = !free && ['joke', 'axle', 'circle', 'trailer'].includes(key);
    if (lakeWater && !wide) {
      lake.conditions(sample);
      scene.background.copy(lake.uniforms.waterTint.value);
    }
    scene.fog.color.copy(scene.background);
    scene.fog.density = wet ? (lakeWater ? (key === 'shadow' ? 0.302 : sample.haze) : 0.011) : 0.0009;
    // Preserve the light spot as the ambient exposure falls on the drop.
    const daylight = 0.09 + 0.91 * sample.light;
    const exposure =
      key === 'dim'
        ? 0.86 - 0.24 * (reduced.matches ? 1 : smoothstep(time, 0, 3.4))
        : lit
          ? Math.max(0.94, daylight)
          : daylight;
    canvas.style.filter =
      night && !wet ? 'brightness(.76) saturate(.75)' : lakeWater ? 'brightness(' + exposure + ')' : '';
    // Allow enough light to read the silhouette during the cinematic orbit.
    if (wide) lake.uniforms.natural.value = 0.27;
    scenery.update(
      worldTime,
      surface,
      key,
      reduced.matches ? 4 : elapsed,
      free ? eye : null,
      reduced.matches,
    );
    const lamp = wet && lit ? lightWater() : undefined;
    torch.intensity =
      wet && lit
        ? ['away', 'fish', 'return', 'shadow', 'loose', 'buddy', 'pass'].includes(key)
          ? 0.58
          : Math.min(3.1, 0.55 * aim.distanceTo(eye))
        : 0;
    ambient.intensity = night ? (wet ? 0.44 : 0.38) : wet ? 0.75 : 0.63;
    sun.intensity = night ? 0.16 : wet ? 0.48 : 0.76;
    if (lakeWater && !wide) {
      ambient.intensity *= 0.24 + 0.76 * sample.light;
      sun.intensity *= sample.light;
    }
    scenery.boats.visible = !wet;
    scenery.treesLayerGroup.visible = !wet;
    wreck.visible = free || ['beam', 'tire', 'axle', 'joke', 'circle', 'trailer'].includes(key);
    // Keep the passing car out of the conversation.
    drive(inLot(key) ? 0 : worldTime);
    lake.update(worldTime, eye.y);
    lens.updateMatrixWorld();
    const hold = key === 'end' && duration && !reduced.matches && time < farewellHold;
    // The eye is just above the water during the surface conversations.
    if (free || hold || (!inLot(key) && !['inlet', 'point', 'end'].includes(key))) {
      if (compass) compass.paint(lens, depth, wreck.visible && key !== 'beam' && key !== 'tire', month);
      else if (free) {
        // The optional heading strip can fail separately from the guest computer.
        const metric = $('display-units').value === 'SI';
        const feet = Math.max(0, depth);
        const length = Math.round(feet * (metric ? 0.3048 : 1));
        const temperature = CoveWater.temperature(feet, month, metric);
        const reading = '≈' + length + (metric ? ' m' : ' ft');
        const water = temperature + (metric ? '°C' : '°F');
        if ($('view-depth').textContent !== reading) $('view-depth').textContent = reading;
        if ($('water-temp').textContent !== water) $('water-temp').textContent = water;
      }
    } else compass?.hide();
    art.paint(
      hold ? 'thanks' : key,
      time,
      elapsed,
      wet,
      lit,
      reduced.matches,
      lamp,
      guideLight,
      night,
    );
    if (free) swimPair(lens, active);
    renderer.render(scene, lens);
  }
  function end() {
    compass?.hide();
    abort.abort();
    if (free) {
      $('depth-pair').setAttribute('aria-hidden', 'true');
      $('instruments').append($('depth-pair'));
      $('swim-map').close();
      $('definition').close();
    }
    resize.disconnect();
    const state = {
      eye: lens.position.toArray(),
      aim: aim.toArray(),
      from: from.toArray(),
      toward: toward.toArray(),
      pool,
      elapsed,
      ambientTime,
      duration,
    };
    release();
    return state;
  }
  return { go, render, end };
};
