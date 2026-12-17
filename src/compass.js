// Headings and offsets count 22.5° divisions clockwise. North correction
// and internal trigonometry use radians. Coordinates are in local
// feet, +x east and +z south. These are camera readings, never device data.
globalThis.CoveCompass = (() => {
  const names = 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ');
  const step = Math.PI / 8;
  const direction = (i) => names[((i % 16) + 16) % 16];
  const bearing = (x, z) => Math.atan2(x, -z);
  // Snapshot the local calendar once. Both lenses reuse it through a
  // midnight rollover. February ends winter, May spring, August summer.
  const month = new Date().getMonth();
  const profiles = [
    [42, 41, 40],
    [56, 48, 44.5],
    [76, 62, 54],
    [60, 52, 47],
  ];
  // Midpoints of the original guide's surface, 25 ft and 45+ ft ranges.
  // Interpolate from scene feet before rounding in the selected units.
  function waterAt(feet, localMonth = month, metric = false) {
    const [top, middle, bottom] = profiles[Math.floor(((localMonth + 1) % 12) / 3)];
    const depth = Math.max(0, Math.min(45, feet));
    const temp =
      depth <= 25 ? top + ((middle - top) * depth) / 25 : middle + ((bottom - middle) * (depth - 25)) / 20;
    return Math.round(metric ? ((temp - 32) * 5) / 9 : temp);
  }
  function labels(depth, metric) {
    const dateMonth = Number(globalThis.document?.body?.dataset?.month);
    const temperature = waterAt(depth, dateMonth ? dateMonth - 1 : month, metric);
    const length = Math.round(Math.max(0, depth) * (metric ? 0.3048 : 1));
    return [length + (metric ? ' m' : ' ft'), temperature + (metric ? '°C' : '°F')];
  }
  function reading(forward, north, depth) {
    const heading = (bearing(forward.x, forward.z) - north) / step;
    const feet = Math.max(0, Math.round(depth));
    const dateMonth = Number(globalThis.document?.body?.dataset?.month);
    const water = waterAt(feet, dateMonth ? dateMonth - 1 : month);
    return { heading, label: direction(Math.round(heading)), feet, water };
  }

  // Return a signed offset in compass divisions, or null outside the visible
  // camera frustum. Projection includes pitch, the shifted lens and the deck.
  function offset(camera, forward, point, deck) {
    const ndc = point.clone().project(camera);
    if (!(Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && Math.abs(ndc.z) <= 1)) return null;
    if (Math.abs(ndc.x) <= deck.halfWidth && ndc.y <= deck.top) return null;
    const dx = point.x - camera.position.x,
      dz = point.z - camera.position.z;
    if (Math.hypot(dx, dz) < 0.01) return null;
    const delta = bearing(dx, dz) - bearing(forward.x, forward.z);
    return Math.atan2(Math.sin(delta), Math.cos(delta)) / step;
  }

  // Original small line symbols, centered around (0,0). The icon pin sits
  // below the bearing scale so it can cross a label without covering it.
  const symbols = {
    inlet: 'M-5 7V-7L6 -4L-5 0 M-8 7H-2',
    bluff: 'M-8 5L-2 -6L1 -1L4 -4L9 5Z M-5 0L-2 -1L0 1',
    rocks: 'M-8 5L-7 1L-3 -2L1 1L2 5Z M-2 -4L3 -6L7 -3L8 5H5',
    wall: 'M-8 -5H6V-1H1V3H-3V7H-8 M-6 -1H-2 M-7 3H-6',
    wreck:
      'M-8 3V-2H-1V-6H4L8 -1V3H6 M2 3H-3 M-7 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M2 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  };

  // One passive display per lens. Cache dimensions on fit and draw only
  // when the camera or content changes. No listener or animation loop.
  function create($, marks, grid, wreckCenter) {
    const root = $('instruments'),
      tape = $('bearings'),
      ctx = tape.getContext('2d');
    if (!ctx) return;
    const forward = new THREE.Vector3();
    const points = ['wreck', 'inlet', 'rocks', 'wall', 'bluff'].map((id) => {
      const { x, z } = marks[id];
      const point = id === 'wreck' ? wreckCenter : new THREE.Vector3(x, grid.surface(x, z), z);
      return { id, point, name: Site.stops.find((s) => s[3] === id)[0], icon: new Path2D(symbols[id]) };
    });
    let width, deck, spacing, last, compact;
    function fit(w, h) {
      const panel = $('deck');
      deck = { halfWidth: panel.offsetWidth / w, top: (2 * panel.offsetHeight) / h - 1 };
      // A symmetric gutter keeps the lubber line on the camera axis.
      const gutter = Math.max(88, $('audio-toggle').offsetLeft + $('audio-toggle').offsetWidth + 6);
      width = Math.min(480, Math.max(1, w - 2 * gutter));
      root.style.width = width + 'px';
      const scale = Math.min(3, Math.max(1, window.devicePixelRatio));
      tape.width = Math.round(width * scale);
      tape.height = Math.round(54 * scale);
      ctx.setTransform(tape.width / width, 0, 0, tape.height / 54, 0, 0);
      compact = h <= 480;
      last = null;
      return compact ? 48 : 62;
    }
    function hide() {
      if (root.hidden) return;
      root.hidden = true;
      root.removeAttribute('aria-label');
      last = null;
    }
    function paint(camera, depth, discovered) {
      if (width < 64) return hide();
      camera.getWorldDirection(forward);
      const { heading, label, feet, water } = reading(forward, JuniperGeography.north, depth);
      const signature = [heading, forward.y, ...camera.position.toArray(), discovered].join('/');
      if (last === signature) return;
      last = signature;
      root.hidden = false;
      const center = width / 2;
      const halfFov = Math.atan(1 / camera.projectionMatrix.elements[0]);
      spacing = Math.min(68, center / 1.65, ((center - 10) * step) / halfFov);
      const pins = [];
      for (const p of points) {
        if (p.id === 'wreck' && !discovered) continue;
        const delta = offset(camera, forward, p.point, deck);
        if (delta === null) continue;
        const x = center + delta * spacing;
        if (x < 10 || x > width - 10 || pins.some((pin) => Math.abs(pin.x - x) < 21)) continue;
        pins.push({ ...p, x });
      }
      const metric = $('display-units')?.value === 'SI';
      const [depthLabel, temperature] = labels(depth, metric);
      const summary = [
        'View ' + label,
        'about ' + depthLabel + ' deep',
        'water ' + temperature,
        ...pins.map((p) => p.name),
      ].join(', ');
      if (root.getAttribute('aria-label') !== summary) {
        root.setAttribute('aria-label', summary);
        $('view-depth').textContent = '≈' + depthLabel;
        $('water-temp').textContent = temperature;
      }
      draw(center, heading, pins);
    }

    function draw(center, heading, pins) {
      ctx.clearRect(0, 0, width, 54);
      const ink = '#041d26',
        white = '#f2fffb',
        gold = '#ffdc87';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      function stroke(path, color, size) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = size + 2.5;
        ctx.stroke(path);
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.stroke(path);
      }
      ctx.save();
      if (compact) ctx.translate(0, -2);
      const ticks = new Path2D();
      ticks.moveTo(2, 28);
      ticks.lineTo(width - 2, 28);
      ctx.textAlign = 'center';
      for (let i = Math.ceil((heading - center / spacing) * 4); i <= (heading + center / spacing) * 4; i++) {
        const x = center + (i / 4 - heading) * spacing;
        ticks.moveTo(x, 28);
        ticks.lineTo(x, i % 4 === 0 ? 20 : i % 2 === 0 ? 23 : 25);
        if (i % 4) continue;
        const active = i / 4 === Math.round(heading);
        const name = direction(i / 4);
        ctx.font = active
          ? compact
            ? 'bold 13px sans-serif'
            : 'bold 15px sans-serif'
          : 'bold 12px sans-serif';
        const edge = ctx.measureText(name).width / 2 + 1;
        if (x < edge || x > width - edge) continue;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.strokeText(name, x, 15);
        ctx.fillStyle = active ? gold : white;
        ctx.fillText(name, x, 15);
      }
      stroke(ticks, white, 1.2);
      ctx.save();
      ctx.translate(center, 28);
      const index = new Path2D('M-5 -7H5L0 3Z');
      ctx.fillStyle = gold;
      ctx.fill(index);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ink;
      ctx.stroke(index);
      ctx.restore();
      for (const pin of pins) {
        ctx.save();
        ctx.translate(pin.x, compact ? 40 : 41);
        if (compact) ctx.scale(0.85, 0.85);
        stroke(pin.icon, '#8bfff2', 2);
        ctx.restore();
      }
      ctx.restore();
    }
    return { fit, paint, hide };
  }
  return { create, reading, offset, waterAt, symbols, labels };
})();
