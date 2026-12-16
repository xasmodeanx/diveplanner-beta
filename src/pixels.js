// Original portraits and hand-pixelled first-person gestures. Coordinates in
// logical pixels. No face resampling based on the lens or the light setting.
function createPixels(canvas, crew, plain) {
  const ctx = canvas.getContext('2d');
  let w, h;
  const portraits = [false, true].map((wink) => {
    const sprite = document.createElement('canvas');
    sprite.width = wink ? 168 : 142;
    sprite.height = 184;
    crew?.portrait(sprite, wink);
    return sprite;
  });
  function fit(width, height) {
    const factor = Math.min(2, devicePixelRatio);
    canvas.width = width * factor;
    canvas.height = height * factor;
    w = width;
    h = height;
    ctx.setTransform(factor, 0, 0, factor, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  const ink = '#09131e',
    rubber = '#182632',
    slate = '#364552',
    light = '#6c8492',
    red = '#e53536',
    white = '#fff9df';
  function box(x, y, width, height, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  }
  function diver(x, y, scale, wink, time) {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 2.9) * scale);
    ctx.scale(scale, scale);
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.translate(sign * 2, 4);
      ctx.rotate(-sign * 0.19 + Math.sin(time * 4) * 0.15);
      box(-2, 0, 4, 10, ink);
      box(-1, 1, 2, 6, rubber);
      box(-3, 9, 6, 8, ink);
      box(-4, 16, 8, 5, ink);
      box(-3, 16, 6, 4, wink ? red : white);
      box(-2, 10, 4, 8, wink ? red : white);
      box(-1, 11, 2, 8, wink ? white : '#9ecbd3');
      box(-2, 13, 4, 1, white);
      ctx.restore();
    }
    box(-4, -14, 8, 8, ink);
    box(-3, -15, 6, 3, wink ? '#68504a' : ink);
    box(-5, -11, 10, 2, wink ? '#9dbbc1' : '#d2e340');
    box(-6, -7, 12, 15, ink);
    box(-8, -6, 16, 4, rubber);
    box(-4, -8, 8, 13, rubber);
    box(-7, -7, 2, 8, slate);
    box(5, -7, 2, 8, slate);
    box(-3, -10, 6, 15, wink ? '#1962ac' : '#bbc8c6');
    box(-2, -10, 2, 14, wink ? '#50cafa' : '#f2ffeb');
    box(-3, -5, 6, 2, ink);
    box(-3, 1, 6, 1, ink);
    box(-1, -12, 2, 2, light);
    box(2, -10, 1, 12, slate);
    box(-2, -9, 1, 2, white);
    box(3, 4, 2, 2, light);
    box(-5, 4, 2, 2, '#eac04b');
    for (let j = 0; j < 8; j++) {
      const u = (time * 0.59 + j / 8) % 1;
      ctx.globalAlpha = (1 - u) * 0.78;
      box(5 + Math.sin(j) * 3, -13 - u * 25, j % 3 ? 1 : 2, j % 3 ? 1 : 2, '#cefff4');
    }
    ctx.restore();
  }
  // Keep the face from the original cel. Change posture and equipment on shore.
  function standing(x, y, scale, wink, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const accent = wink ? red : '#c3ec43',
      image = portraits[+wink];
    for (const k of [-1, 1]) {
      box(3 * k - 2, 0, 5, 15, ink);
      box(3 * k - 1, 1, 2, 12, slate);
      box(3 * k - 3, 13, 7, 3, ink);
      box(3 * k - 2, 8, 4, 1, accent);
      box(3 * k - 2, 4, 4, 3, rubber);
      box(3 * k - 3, 15, 7, 1, slate);
    }
    box(-6, -13, 13, 16, ink);
    box(-5, -12, 10, 11, rubber);
    box(-4, -11, 1, 9, light);
    box(-5, -5, 10, 4, ink);
    box(-2, -4, 4, 2, light);
    box(-6, -6, 2, 2, '#fbd65a');
    box(4, -8, 2, 2, light);
    box(-5, -2, 2, 3, rubber);
    box(-6, -10, 12, 1, accent);
    box(-1, -12, 2, 14, ink);
    for (const k of [-1, 1]) {
      ctx.save();
      ctx.translate(k * 6, -11);
      ctx.rotate(k * (wink ? -1.9 + Math.sin(t * 6) * 0.22 : -0.29));
      box(-2, 0, 5, 13, ink);
      box(-1, 0, 2, 9, slate);
      box(-1, 8, 3, 2, accent);
      ctx.restore();
    }
    if (wink) ctx.drawImage(image, 18, 8, 57, 58, -9, -29, 19, 19);
    else ctx.drawImage(image, 62, 7, 57, 57, -8, -27, 18, 18);
    ctx.restore();
  }
  function glove(x, y, size, action, guide = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(guide ? 0.16 : -0.28);
    ctx.scale(size, size);
    function pad(x, y, w, h) {
      box(x, y, w, h, ink);
      box(x + 1, y + 1, w - 2, h - 2, guide ? red : slate);
      box(x + 1, y + 2, w - 2, h - 3, guide ? '#90152e' : rubber);
    }
    pad(2, 12, 15, 14);
    pad(4, 23, 12, guide ? 10 : 32);
    box(4, 26, 12, 2, ink);
    box(5, 28, 10, 1, light);
    if (action === 'ok') {
      pad(6, 2, 4, 14);
      pad(10, 0, 4, 16);
      pad(14, 3, 4, 14);
      pad(-4, 6, 11, 4);
      pad(-6, 8, 4, 8);
      pad(-5, 14, 11, 4);
      pad(2, 9, 4, 6);
    } else if (action === 'point') {
      pad(2, -5, 4, 21);
      pad(-1, 14, 5, 7);
      for (let i = 0; i < 3; i++) pad(6 + i * 3, 10 + i, 5, 8);
    } else {
      pad(0, 5, 8, 18);
      pad(-2, 0, 12, 8);
      box(-1, 3, 10, 1, '#ffba41');
      box(-1, 0, 10, 1, '#ffffdb');
      for (let i = 0; i < 4; i++) pad(4, 10 + 3 * i, 10 - i, 5);
    }
    ctx.restore();
  }
  function paint(key, t, elapsed, wet, lit, still) {
    ctx.clearRect(0, 0, w, h);
    const size = Math.min(w, h),
      wave = Math.sin(t * 2.4),
      u = still ? 1 : Math.min(1, elapsed / 0.45);
    if (wet) {
      const shade = ctx.createRadialGradient(
        w * 0.5,
        h * 0.39,
        size * 0.14,
        w * 0.5,
        h * 0.39,
        Math.max(w, h) * 0.72,
      );
      shade.addColorStop(0, 'rgba(0,30,22,0)');
      shade.addColorStop(1, lit ? 'rgba(1,13,16,.83)' : 'rgba(2,24,22,.56)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      if (key === 'sun') {
        const glow = ctx.createLinearGradient(0, 0, 0, h * 0.65);
        glow.addColorStop(0, 'rgba(190,255,232,.77)');
        glow.addColorStop(1, 'rgba(80,200,154,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        for (let k = 0; k < 23; k++) {
          const x = (k * 73.4 + Math.sin(k + t) * 8) % w;
          box(x, (k * 37.7) % (h * 0.23), size * 0.1, 2, 'rgba(222,255,245,.27)');
        }
      }
      if (lit) {
        const beam = ctx.createRadialGradient(w * 0.49, h * 0.39, 0, w * 0.49, h * 0.39, size * 0.43);
        beam.addColorStop(0, 'rgba(255,244,188,.15)');
        beam.addColorStop(1, 'rgba(240,255,240,0)');
        ctx.fillStyle = beam;
        ctx.fillRect(0, 0, w, h);
      }
      for (let j = 0; j < 130; j++) {
        const a = (j * 31.76 + t * (1 + (j % 7))) % w,
          b = h - ((j * 71.69 + t * (1 + (j % 5))) % h);
        ctx.globalAlpha = (lit ? 0.39 : 0.19) * (0.55 + 0.43 * Math.sin(j + t));
        box(a, b, 1 + (j % 2), 1 + (j % 2), white);
      }
      ctx.globalAlpha = 1;
      if (!plain && ['sink', 'wall', 'dim'].includes(key)) {
        ctx.globalAlpha = key === 'dim' ? 0.42 : 0.82;
        diver(0.61 * w, 0.33 * h, size / 100, true, t);
        ctx.globalAlpha = 0.66;
        diver(w * 0.24, h * 0.44, size / 134, false, t + 1);
        ctx.globalAlpha = 1;
      }
      if (['okay', 'sun', 'tire', 'beam'].includes(key))
        glove(
          w * 0.59,
          h * 0.57 + (1 - u) * size * 0.42 + wave * 2,
          size / 103,
          key === 'beam' ? 'lamp' : key === 'tire' ? 'point' : 'ok',
        );
    }
    if (!crew || plain) return;
    function buddy(wink, x, y, ratio) {
      const image = portraits[+wink],
        height = size * ratio;
      const width = (height * image.width) / image.height;
      ctx.drawImage(image, w * x - width / 2, h * y - height / 2 + wave * 3, width, height);
    }
    if (['meet', 'pair', 'october', 'deal', 'catch', 'laugh'].includes(key)) {
      const k = size / 128;
      standing(w * 0.31, h * 0.53, k, false, t);
      standing(w * 0.64 + (key === 'meet' ? (1 - u) * size * 0.42 : 0), h * 0.53, k * 1.1, true, t);
    }
    if (['float', 'oct', 'punch', 'check', 'okay', 'rise'].includes(key)) {
      if (wet) {
        const y = 0.33 * h + wave * 3;
        buddy(true, 0.45, 0.33, 0.55);
        // Replace the resting glove with the vest strap before bending the elbow.
        ctx.save();
        ctx.translate(0.45 * w, y);
        ctx.scale(size / 205, size / 205);
        box(-8, -17, 20, 11, ink);
        box(-5, -16, 15, 8, rubber);
        box(-4, -17, 3, 11, slate);
        box(0, -14, 7, 5, light);
        box(1, -13, 5, 3, ink);
        box(9, -17, 19, 10, ink);
        box(11, -16, 15, 6, rubber);
        box(15, -15, 9, 2, slate);
        box(20, -24, 10, 15, ink);
        box(21, -22, 7, 10, rubber);
        glove(20, -45, 1, 'ok', true);
        ctx.restore();
      } else {
        buddy(false, 0.3, 0.41, 0.36);
        buddy(true, 0.71, 0.41, 0.4);
      }
    }
  }
  return { fit, paint };
}
