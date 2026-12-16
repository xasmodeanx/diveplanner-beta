// One lossless sheet for the story and its dialogue portraits. Each cell is
// 160 × 172. Rows 0/1 face the guest, 2 holds underwater close-ups, 3/4 swim away.
globalThis.CoveCels = (() => {
  const image = document.getElementById('diver-cels');
  const frame = (ctx, row, col, x, y, height, crop = 172) => {
    const scale = height / 172;
    ctx.drawImage(
      image,
      col * 160,
      row * 172,
      160,
      crop,
      Math.round(x - 80 * scale),
      Math.round(y),
      Math.round(160 * scale),
      Math.round(crop * scale),
    );
  };
  const ready = () => image.complete && image.naturalWidth === 1280 && image.naturalHeight === 860;
  function portrait(canvas, wink, key) {
    if (!ready()) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    canvas.width = 120;
    canvas.height = key === 'float' ? 102 : 86;
    ctx.imageSmoothingEnabled = false;
    const pose = wink
      ? ({ meet: 2, laugh: 3, punch: 3, check: 5, rise: 5, shadow: 6 }[key] ?? 0)
      : ({ pair: 2, okay: 5, float: 4 }[key] ?? 0);
    const x = key === 'float' ? 28 : wink ? 20 : 22;
    ctx.drawImage(image, pose * 160 + x, wink ? 172 : 0, 120, canvas.height, 0, 0, 120, canvas.height);
    return true;
  }
  return {
    get ready() {
      return ready();
    },
    frame,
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
    const { frame } = CoveCels;
    const size = Math.min(w, room),
      mid = w / 2;
    const top = Math.min(64, room * 0.22);
    const span = room - top;
    if (['meet', 'pair', 'october', 'deal', 'catch', 'laugh'].includes(key)) {
      const height = Math.min(w * 0.59, span * 0.9, 360);
      const [, b, v] = still ? [0, 2, key === 'laugh' ? 3 : 2] : greeting.find(([end]) => t % 4.14 < end);
      const y = top + (span - height) * 0.59;
      frame(ctx, 0, b, mid - height * 0.36, y, height);
      frame(ctx, 1, v, mid + height * 0.36, y - height * 0.046, height);
    }
    if (['float', 'oct', 'punch'].includes(key)) {
      const height = Math.min(w * 0.6, span * 1.22, 370);
      const y = top + (span - height * 0.53) * 0.48;
      for (const side of [-1, 1]) {
        const left = side < 0,
          x = mid + side * height * 0.37;
        const pose = left ? (key === 'float' ? 4 : 0) : key === 'punch' ? 3 : 0;
        const level = y + height * (left && pose === 4 ? 0.6 : 0.46);
        // Keep the thumb above the surface. Let the lake show through the submerged vest.
        ctx.globalAlpha = 0.22;
        frame(ctx, +!left, pose, x, y, height, 118);
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - height * 0.5, y);
        for (let i = 0; i <= 40; i++) {
          const px = x + height * (i / 40 - 0.5);
          const py = level + Math.sin(t * 2 + i * 0.64) * 2;
          ctx.lineTo(px, py);
          if (i > 7 && i < 33 && i % 6 < 3) box(px, py + 3, height * 0.034, 2, '#a4e4deaa');
        }
        ctx.lineTo(x + height * 0.5, y);
        ctx.clip();
        frame(ctx, +!left, pose, x, y, height, 106);
        ctx.restore();
      }
    }
    if (['sink', 'wall', 'dim'].includes(key)) {
      for (const i of [0, 1]) {
        const height = size * (i ? 0.64 : 0.46),
          x = mid + size * (i ? 0.135 : -0.265),
          y = top + span * (i ? 0.44 : 0.56) - height * 0.5;
        ctx.globalAlpha = (key === 'dim' ? 0.55 : 1) * (i ? 0.94 : 0.72);
        frame(ctx, 3 + i, Math.floor(t * 8 + i * 3) % 8, x, y, height);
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
    if (['check', 'okay', 'rise', 'shadow'].includes(key)) {
      const stop = key === 'shadow';
      const height = stop
        ? Math.min(size * 0.56, room * (w > room ? 0.56 : 0.405))
        : Math.min(size * 0.83, span * 0.96);
      const x = stop ? mid + w * 0.26 : mid - (key === 'okay' ? size * 0.14 : 0);
      frame(
        ctx,
        2,
        stop ? 5 : 4,
        x,
        stop ? Math.min(top, room * 0.045) : top + (span - height) * 0.4,
        height,
      );
    }
    if (['okay', 'sun', 'tire', 'beam'].includes(key)) {
      // Anchor the sleeve under the dialogue, even on a short landscape screen.
      const height = Math.min(size * 0.75, span * 0.84);
      const x = mid + size * 0.23;
      ctx.save();
      ctx.translate(x, room + (1 - u) * height * 0.8);
      if (key === 'tire') ctx.rotate(-0.27);
      frame(ctx, 2, key === 'tire' ? 1 : key === 'beam' ? 6 : 0, 0, -height * 0.93, height);
      ctx.restore();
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
