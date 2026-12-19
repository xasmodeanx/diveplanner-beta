// Local illustration in grid feet. Only place names, lake elevation and the
// optional Free Swim camera enter the drawing. No access to invitation fields.
globalThis.CoveAtlas = (() => {
  const tours = [
    ['inlet', 'bluff', 'inlet'],
    ['inlet', 'rocks', 'wall', 'wreck', 'wall', 'inlet'],
    ['inlet', 'bluff', 'wall', 'inlet'],
    ['inlet', 'rocks', 'inlet'],
    ['parking', 'inlet', 'bluff', 'parking'],
  ];
  const labels = {
    parking: 'Pullout',
    inlet: 'The V',
    bluff: 'Cliff',
    rocks: 'Rocks',
    wall: 'East wall',
    wreck: 'Wreck area',
  };
  const questions = {
    parking: 'Where will everyone meet?',
    inlet: 'What will the V look like from the water?',
    bluff: 'Can you pick out the point east of the V?',
    rocks: 'Which shadows would make you stop for a closer look?',
    wall: 'Where does the cliff continue below the surface?',
    wreck: 'What would give away a truck lying upside down?',
  };
  // Return a new sequence. Only allow the fixed site objectives.
  function sequence(goal) {
    return [...(tours[Outing.goals.indexOf(goal)] || tours[0])];
  }
  function projection(wide, north) {
    const [cx, cz, span] = wide ? [-212, -122, 742] : [-89, 0, 442];
    const scale = 720 / span,
      c = Math.cos(north),
      s = Math.sin(north);
    return {
      point({ x, z }) {
        return [360 + ((x - cx) * c + (z - cz) * s) * scale, 288 + ((z - cz) * c - (x - cx) * s) * scale];
      },
      local(u, v) {
        return [cx + ((u - 360) * c - (v - 288) * s) / scale, cz + ((v - 288) * c + (u - 360) * s) / scale];
      },
    };
  }
  let grid;
  const rasters = new Map();
  function ready() {
    if (!grid) grid = readJuniperTerrain(JuniperGrid, Site.wreck);
    return grid;
  }
  // Cache elevations in the two fixed frames. Recolor from the selected
  // level each time. Thin contour bands are for reading the slope.
  function relief(ctx, view, wide, elevation, compare) {
    const w = 360,
      h = 288;
    if (!rasters.has(wide)) {
      const z = new Float32Array(w * h);
      for (let i = 0; i < z.length; i++)
        z[i] = grid.survey(...view.local(2 * (i % w) + 1, 2 * Math.floor(i / w) + 1)) + Site.level.origin;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const paint = canvas.getContext('2d');
      rasters.set(wide, { z, canvas, paint, img: paint.createImageData(w, h) });
    }
    const { z, canvas, paint, img } = rasters.get(wide);
    const ref = Site.level.reference;
    for (let j = 0; j < z.length; j++) {
      const a = z[j],
        left = z[j % w ? j - 1 : j],
        up = z[j >= w ? j - w : j],
        d = elevation - a;
      const slope = Math.max(-32, Math.min(35, 13 * (left + up - 2 * a)));
      const rim = left > elevation != a > elevation || up > elevation != a > elevation;
      const old = compare && (left > ref != a > ref || up > ref != a > ref);
      const line = Math.floor(a / 5) !== Math.floor(left / 5) || Math.floor(a / 5) !== Math.floor(up / 5);
      const v = Math.min(1, Math.abs(d) / 58),
        i = j * 4;
      // Give the comparison shoreline a dark edge against pale sand and shallow water.
      const edge = compare && !rim && !old && (
        (j % w < w - 1 && (z[j + 1] > elevation) !== (a > elevation)) ||
        (j < z.length - w && (z[j + w] > elevation) !== (a > elevation))
      );
      const light = edge ? -113 : slope + (line ? (d > 0 ? 14 : -10) : 0);
      img.data[i] = rim ? 227 : old ? 255 : d > 0 ? 25 - 20 * v + light : 231 - 125 * v + light;
      img.data[i + 1] = rim ? 255 : old ? 168 : d > 0 ? 176 - 118 * v + light : 207 - 80 * v + light;
      img.data[i + 2] = rim ? 236 : old ? 54 : d > 0 ? 176 - 95 * v + light : 145 - 53 * v + light;
      img.data[i + 3] = 255;
    }
    paint.putImageData(img, 0, 0);
    ctx.drawImage(canvas, 0, 0, 720, 576);
  }
  // JB-079. Crop the same north-up relief for the replay track. A third
  // cache key keeps this projection independent of both pocket maps.
  function replayRelief(canvas) {
    ready();
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(0, -128);
    relief(
      ctx,
      { local: (x, y) => [x / 3 - 190, (y - 128) / 3 - 25] },
      'replay',
      Site.level.reference,
      false,
    );
    ctx.restore();
  }
  function draw(
    canvas,
    elevation,
    { focus = 'inlet', wide = false, camera = null, compare = false, places = [] } = {},
  ) {
    if (!Number.isFinite(elevation) || elevation < Site.level.min || elevation > Site.level.max)
      throw Error('Invalid lake level');
    const geo = JuniperGeography,
      marks = geo.landmarks(ready(), Site, elevation);
    const view = projection(wide, geo.north),
      pt = view.point;
    canvas.width = 720;
    canvas.height = 576;
    const ctx = canvas.getContext('2d');
    relief(ctx, view, wide, elevation, compare);
    const dark = '#092535',
      white = '#fff9e7',
      gold = '#ffcf62';
    ctx.lineCap = ctx.lineJoin = 'round';
    function path(points, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach((p) => ctx.lineTo(...p));
      ctx.stroke();
    }
    function dot(x, y, r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (wide) {
      path(geo.road.map(pt), 10, '#685749');
      path(geo.road.map(pt), 4, '#fff2b4');
      geo.paths.forEach((trace) => path(trace.map(pt), 3, '#fff2b4'));
      path(
        geo.bays.map((pair) => pt(pair[0])),
        27,
        '#454747',
      );
    }
    function tag(name, x, y, active) {
      ctx.font = 'bold 31px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const len = ctx.measureText(name).width + 28;
      x = Math.max(6 + len / 2, Math.min(714 - len / 2, x));
      y = Math.max(30, Math.min(546, y));
      ctx.fillStyle = active ? gold : dark;
      ctx.beginPath();
      ctx.roundRect(x - len / 2, y - 24, len, 48, 15);
      ctx.fill();
      ctx.fillStyle = active ? dark : white;
      ctx.fillText(name, x, y + 1);
    }
    for (const id of new Set(places)) {
      const [x, y] = pt(marks[id]),
        active = id === focus;
      if (active) {
        dot(x, y, 34, '#ffcf6266');
        dot(x, y, 21, dark);
      }
      dot(x, y, 15, dark);
      dot(x, y, 10, active ? gold : white);
      const [a, b] = {
        parking: [0, 55],
        inlet: [-30, -55],
        bluff: [64, -53],
        wall: [123, -15],
        rocks: [-52, 57],
        wreck: [50, 80],
      }[id];
      tag(labels[id], x + a, y + b, active);
    }
    if (camera) {
      const [x, y] = pt(camera);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(camera.yaw - geo.north);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 104, -Math.PI / 2 - camera.half, -Math.PI / 2 + camera.half);
      ctx.closePath();
      ctx.fillStyle = '#fff4a28c';
      ctx.fill();
      const arrow = [
        [0, -25],
        [16, 17],
        [0, 10],
        [-16, 17],
        [0, -25],
      ];
      path(arrow, 9, dark);
      ctx.fillStyle = gold;
      ctx.fill();
      ctx.restore();
    }
    dot(669, 49, 37, dark);
    ctx.fillStyle = white;
    ctx.font = 'bold 26px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 669, 62);
    path(
      [
        [658, 42],
        [669, 27],
        [680, 42],
      ],
      5,
      white,
    );
    const names = [...new Set(places)].map((k) => labels[k]).join(', ');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      'North up · ' +
        names +
        (focus ? ' · Highlighted: ' + labels[focus] : '') +
        (camera ? ' · Your view points ' + camera.bearing : ''),
    );
  }
  // One synchronous drawing per step. Detaching a card removes all its
  // children and handlers. An absent canvas or survey leaves text controls.
  function tour(host, goal, elevation, start = 0, onPlace) {
    host.replaceChildren();
    const steps = sequence(goal);
    let page = Math.max(0, Math.min(start, steps.length - 1));
    const add = (tag, text, cls = '') => {
      const n = document.createElement(tag);
      n.textContent = text;
      n.className = cls;
      host.append(n);
      return n;
    };
    const title = add('strong', '', 'atlas-title'),
      map = add('canvas', ''),
      note = add('p', '', 'fine'),
      question = add('p', '', 'atlas-prompt');
    title.setAttribute('aria-live', 'polite');
    const bar = add('div', '', 'atlas-bar');
    function button(name, delta) {
      const b = document.createElement('button');
      b.className = 'outline';
      b.textContent = name;
      b.type = 'button';
      b.onclick = () => {
        page = (page + steps.length + delta) % steps.length;
        onPlace?.(page);
        paint();
      };
      bar.append(b);
    }
    button('‹ Previous place', -1);
    button('Next place ›', 1);
    function paint() {
      const focus = steps[page],
        returning = page === steps.length - 1;
      title.textContent =
        page + 1 + ' / ' + steps.length + ' · ' + (returning ? 'Back to ' : '') + labels[focus];
      question.textContent = returning ? 'How will the group know everyone is back?' : questions[focus];
      try {
        // Keep the return and the outbound stop legible even for duplicate locations.
        const places = steps.includes('parking')
          ? ['parking', 'inlet', 'bluff']
          : ['inlet', 'bluff', ...steps];
        draw(map, elevation, { focus, wide: places.includes('parking'), places });
        map.hidden = false;
        note.textContent = 'Example · Lake elevation ' + CoveSettings.length(elevation) + ' NGVD 29';
      } catch {
        map.hidden = true;
        note.textContent = 'Example · Map unavailable';
      }
    }
    paint();
    return paint;
  }
  function destination(goal) {
    const stop = ['inlet', 'wreck', 'wall', 'rocks', 'inlet'][Outing.goals.indexOf(goal)];
    return Math.max(0, sequence(goal).indexOf(stop));
  }
  return { sequence, destination, projection, replayRelief, draw, tour, ready };
})();
