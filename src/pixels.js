// Crop in source pixels. Each pose has its own aspect ratio, including portraits.
globalThis.CoveCels = (() => {
  const image = document.getElementById('diver-cels');
  const ready = () => image.complete && image.naturalWidth === 1536 && image.naturalHeight === 1120;
  const land = (wink, col) => [128 * col, wink ? 172 : 0, 128, 172];
  const surface = (wink) => [wink ? 768 : 512, 0, 256, 256];
  const signal = (stop) => [stop ? 384 : 0, 352, 384, 256];
  const guest = (key) => [768 + 256 * (key === 'tire' ? 1 : key === 'beam' ? 2 : 0), 352, 256, 256];
  const swim = (wink, col) => [192 * col, wink ? 864 : 608, 192, 256];

  function frame(ctx, [sx, sy, sw, sh], x, y, height) {
    const width = Math.round((height * sw) / sh);
    ctx.drawImage(image, sx, sy, sw, sh, Math.round(x - width / 2), Math.round(y), width, Math.round(height));
  }

  function portrait(canvas, wink, key) {
    if (!ready()) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const pose = wink ? ({ meet: 2, laugh: 3, punch: 3 }[key] ?? 0) : ['pair', 'okay'].includes(key) ? 2 : 0;
    const [x, y] = land(wink, pose);
    let crop = [x + 4, y, 120, 86];
    if (key === 'float') crop = [surface(wink)[0] + (wink ? 6 : 22), 0, 228, 186];
    if (wink && ['check', 'rise', 'shadow'].includes(key))
      crop = [signal(key === 'shadow')[0], 352, 210, 166];
    canvas.width = crop[2];
    canvas.height = crop[3];
    ctx.drawImage(image, ...crop, 0, 0, canvas.width, canvas.height);
    return true;
  }
  return {
    get ready() {
      return ready();
    },
    frame,
    land,
    surface,
    signal,
    guest,
    swim,
    portrait,
  };
})();

function createPixels(canvas, plain) {
  const ctx = canvas.getContext('2d');
  let w, h, room;
  function fit(width, height, deck) {
    const factor = Math.min(2, devicePixelRatio);
    canvas.width = width * factor;
    canvas.height = height * factor;
    w = width;
    h = height;
    room = Math.max(0, h - deck + 10);
    ctx.setTransform(factor, 0, 0, factor, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  const white = '#fff9df';
  function box(x, y, width, height, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  }
  // Frame holds in seconds. Only the arms and eyes move on land.
  const greeting = [
    [0.58, 0, 0],
    [0.7, 0, 1],
    [0.89, 0, 2],
    [1.02, 0, 1],
    [1.26, 0, 2],
    [1.4, 1, 2],
    [1.68, 2, 2],
    [1.8, 2, 1],
    [2.09, 2, 0],
    [2.27, 2, 3],
    [2.53, 3, 3],
    [2.65, 2, 3],
    [2.78, 2, 1],
    [3.14, 2, 0],
    [3.26, 1, 0],
    [4.14, 0, 0],
  ];
  function cast(key, t, u, still) {
    if (!CoveCels.ready || !room || (plain && key !== 'beam' && key !== 'tire')) return;
    const { frame, land, surface, signal, guest, swim } = CoveCels;
    const size = Math.min(w, room),
      mid = w / 2;
    const top = Math.min(64, room * 0.22);
    const span = room - top;
    if (['meet', 'pair', 'october', 'deal', 'catch', 'laugh'].includes(key)) {
      const height = Math.min(w * 0.59, span * 0.9, 360);
      const [, b, v] = still ? [0, 2, key === 'laugh' ? 3 : 2] : greeting.find(([end]) => t % 4.14 < end);
      const y = top + (span - height) * 0.59;
      frame(ctx, land(false, b), mid - height * 0.36, y, height);
      frame(ctx, land(true, v), mid + height * 0.36, y - height * 0.046, height);
    }
    if (['float', 'oct', 'punch'].includes(key)) {
      const down = key === 'float';
      const height = down ? Math.min(w * 0.49, span * 0.97, 300) : Math.min(w * 0.6, span * 1.2, 370);
      const water = down ? 0.72 : 0.46;
      const y = top + (span - height * water) * 0.48;
      for (const side of [-1, 1]) {
        const wink = side > 0;
        const x = mid + side * height * (down ? 0.49 : 0.37);
        const scale = !down && wink ? height * 1.09 : height;
        const head = y - (scale - height) * water;
        const cell = down ? surface(wink) : land(wink, wink && key === 'punch' ? 3 : 0);
        const level = y + height * water;
        // Fade the vest below the moving waterline. Keep the hand in full view.
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - height * 0.5, head, height, scale * (water + 0.19));
        ctx.clip();
        ctx.globalAlpha = 0.22;
        frame(ctx, cell, x, head, scale);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(x - height * 0.5, head);
        for (let i = 0; i <= 40; i++) {
          const px = x + height * (i / 40 - 0.5);
          const py = level + Math.sin(t * 2 + i * 0.64) * 2;
          ctx.lineTo(px, py);
          if (i > 7 && i < 33 && i % 6 < 3) box(px, py + 3, height * 0.034, 2, '#a4e4deaa');
        }
        ctx.lineTo(x + height * 0.5, head);
        ctx.clip();
        frame(ctx, cell, x, head, scale);
        ctx.restore();
      }
    }
    if (['sink', 'wall', 'dim'].includes(key)) {
      for (const i of [0, 1]) {
        const height = size * (i ? 0.62 : 0.44),
          x = mid + size * (i ? 0.16 : -0.26),
          y = top + span * (i ? 0.44 : 0.56) - height * 0.5;
        ctx.globalAlpha = (key === 'dim' ? 0.55 : 1) * (i ? 0.94 : 0.72);
        frame(ctx, swim(i, Math.floor(t * 8 + i * 3) % 8), x, y, height);
        for (let j = 0; j < 6; j++) {
          const a = (t * 0.65 + j / 6) % 1;
          ctx.globalAlpha = (1 - a) * 0.56;
          box(
            x + height * (0.1 + Math.sin(j) * 0.028),
            y + height * (0.15 - a * 0.37),
            (j % 3) + 1,
            (j % 3) + 1,
            '#ccfbff',
          );
        }
      }
      ctx.globalAlpha = 1;
    }
    // Leave open water between the two OK signals, even with a tall dialogue panel.
    const glove = Math.min(w * 0.49, span * 0.44, 300);
    if (['check', 'okay', 'rise', 'shadow'].includes(key)) {
      const stop = key === 'shadow';
      const height = stop
        ? Math.min(w * 0.405, room * 0.39)
        : Math.min(w * 0.58, span * (key === 'okay' ? 0.52 : 0.7), 350);
      const x = stop ? mid + w * 0.175 : mid - (key === 'okay' ? height * 0.08 : 0);
      const y = stop ? room * 0.045 : top + (span - height - (key === 'okay' ? glove : 0)) * 0.4;
      frame(ctx, signal(stop), x, y, height);
    }
    if (['okay', 'sun', 'tire', 'beam'].includes(key)) {
      // The wrist enters from below the dialogue. The fingers point into the scene.
      frame(ctx, guest(key), mid + glove * 0.47, room + 9 - u * glove, glove);
    }
  }
  function paint(key, t, elapsed, wet, lit, still) {
    ctx.clearRect(0, 0, w, h);
    const size = Math.min(w, h),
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
    }
    cast(key, t, u, still);
  }
  return { fit, paint };
}
