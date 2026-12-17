// Crop in source pixels. Each pose has its own aspect ratio, including portraits.
globalThis.CoveCels = (() => {
  const image = document.getElementById('diver-cels');
  const ready = () => image.complete && image.naturalWidth === 1024 && image.naturalHeight === 944;
  const land = (wink, col) => [128 * col, wink ? 172 : 0, 128, 172];
  const surface = (wink) => (wink ? pose('entry') : [512, 0, 136, 172]);
  const signal = (stop) => [stop ? 768 : 512, 172, 256, 152];
  const ascent = (wink) => (wink ? [768, 344, 256, 152] : [648, 0, 256, 152]);
  const guest = (key) => [256 * (key === 'tire' ? 1 : key === 'beam' ? 2 : 0), 344, 256, 256];
  const swim = (wink, col) => [128 * col, wink ? 772 : 600, 128, 172];

  // JB-058. Four intermediate kicks omit both thigh pockets on the sheet.
  // Assemble those cels at native size using the two pockets in the level
  // pose. Follow each thigh by one pixel halfway between adjacent poses.
  // Cache only the four transparent 128 x 172 layers, never scale them twice.
  const kicks = new Map();
  function kick(sx) {
    if (!kicks.has(sx)) {
      const cel = document.createElement('canvas');
      cel.width = 128;
      cel.height = 172;
      const ctx = cel.getContext('2d');
      ctx.drawImage(image, sx, 600, 128, 172, 0, 0, 128, 172);
      const dy = sx === 128 || sx === 896 ? -1 : 1;
      ctx.drawImage(image, 283, 679, 15, 15, 27, 79 + dy, 15, 15);
      ctx.drawImage(image, 343, 679, 15, 15, 87, 79 - dy, 15, 15);
      kicks.set(sx, cel);
    }
    return kicks.get(sx);
  }
  // JB-G9. Compose at native resolution once, before scaling. The cut lines
  // follow the cuffs, keeping the original sleeves, hoses and masks intact.
  const poses = new Map();
  function pose(name) {
    if (poses.has(name)) return poses.get(name);
    const [sx, sy, w, h] = name === 'entry' ? land(true, 2) : ascent(name === 'winkWait');
    const cel = document.createElement('canvas');
    cel.width = w;
    cel.height = h;
    const ctx = cel.getContext('2d');
    ctx.translate(-sx, -sy);
    ctx.drawImage(image, sx, sy, w, h, sx, sy, w, h);
    if (name === 'entry') {
      // Replace the waving glove with Wink’s underwater OK, aligned at the red band.
      ctx.clearRect(262, 203, 26, 28);
      ctx.clearRect(288, 216, 5, 9);
      ctx.drawImage(image, 530, 239, 26, 31, 263, 200, 26, 31);
    } else if (name === 'winkWait') {
      // Relax the far hand alongside the computer, below the regulator.
      ctx.clearRect(785, 410, 24, 31);
      ctx.clearRect(790, 441, 16, 2);
      ctx.drawImage(image, 28, 267, 17, 18, 788, 442, 17, 18);
      ctx.clearRect(788, 442, 4, 2);
      ctx.clearRect(801, 442, 4, 2);
    } else {
      ctx.clearRect(864, 70, 20, 13);
      ctx.clearRect(860, 83, 24, 19);
      if (name === 'bubblesOK') {
        ctx.drawImage(image, 348, 42, 25, 20, 859, 82, 25, 20);
        ctx.drawImage(image, 356, 35, 15, 7, 867, 75, 15, 7);
      } else {
        ctx.drawImage(image, 85, 76, 18, 15, 861, 102, 18, 15);
      }
    }
    const crop = [0, 0, w, h, cel];
    poses.set(name, crop);
    return crop;
  }
  function frame(ctx, [sx, sy, sw, sh, cel], x, y, height) {
    const width = Math.round((height * sw) / sh);
    const patch = sy === 600 && sx % 256 === 128;
    const source = patch ? kick(sx) : cel || image;
    ctx.drawImage(
      source,
      patch ? 0 : sx,
      patch ? 0 : sy,
      sw,
      sh,
      Math.round(x - width / 2),
      Math.round(y),
      width,
      Math.round(height),
    );
  }

  function portrait(canvas, wink, key) {
    if (!ready()) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const col = wink ? ({ meet: 2, laugh: 3, punch: 3 }[key] ?? 0) : ['pair', 'okay'].includes(key) ? 2 : 0;
    const [x, y] = land(wink, col);
    let crop = [x + 4, y, 120, 86];
    if (key === 'float' && !wink) crop = [surface(false)[0], 0, 136, 104];
    let source = image;
    if (key === 'sun' && !wink) crop = [ascent(false)[0] + 140, 34, 104, 98];
    if (key === 'rise' && !wink) {
      source = pose('bubblesOK')[4];
      crop = [140, 34, 104, 98];
    }
    if (wink && ['check', 'okay', 'shadow'].includes(key))
      crop = [signal(key === 'shadow')[0] + 12, 210, 104, 96];
    canvas.width = crop[2];
    canvas.height = crop[3];
    ctx.drawImage(source, ...crop, 0, 0, canvas.width, canvas.height);
    return true;
  }
  return {
    get ready() {
      return ready();
    },
    frame,
    pose,
    land,
    surface,
    signal,
    ascent,
    guest,
    swim,
    portrait,
  };
})();

function createPixels(canvas, plain) {
  const ctx = canvas.getContext('2d');
  let w, h, room, clearance;
  function fit(width, height, deck, strip = 0) {
    clearance = strip;
    const factor = Math.min(2, devicePixelRatio);
    // Reassigning an unchanged canvas dimension erases the first painted cel.
    if (canvas.width !== Math.floor(width * factor)) canvas.width = width * factor;
    if (canvas.height !== Math.floor(height * factor)) canvas.height = height * factor;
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
  // Land cels are held on the speaker’s beat. A tap starts the next
  // reaction, never a new greeting loop. Stills use the final pose.
  const acting = {
    meet: [
      [0.24, 0, 1],
      [0.64, 1, 2],
      [0.84, 1, 1],
      [Infinity, 0, 2],
    ],
    pair: [
      [0.25, 1, 1],
      [Infinity, 2, 0],
    ],
    october: [
      [0.28, 0, 0],
      [0.5, 1, 0],
      [Infinity, 0, 0],
    ],
    deal: [
      [0.22, 0, 0],
      [Infinity, 0, 1],
    ],
    catch: [
      [0.24, 1, 1],
      [Infinity, 3, 0],
    ],
    laugh: [
      [0.25, 3, 1],
      [Infinity, 0, 3],
    ],
  };
  function gloveSize() {
    return Math.min(w * 0.49, (room - Math.min(64, room * 0.22)) * 0.44, 300);
  }
  function lift(elapsed, still) {
    return still ? 1 : Math.min(1, elapsed / 0.45);
  }
  // The artist's bezel centre in CSS pixels and the same point in camera
  // coordinates. The beam and sprite share this placement, including the lift.
  function bezel(key, elapsed, still) {
    if (!w || !room || !['', 'sink', 'wall', 'dim', 'beam'].includes(key)) return null;
    const reveal = key === 'beam';
    const size = reveal ? gloveSize() : Math.min(gloveSize() * 0.82, room * 0.29);
    const raised = lift(elapsed, still);
    const x =
      w / 2 + (reveal ? size * (37 / 256 - 0.03) : Math.min(w * 0.23, size * (w > room ? 1.28 : 0.79)));
    const y = room + 9 + size * (44 / 256 - (reveal ? raised : 0.82 + 0.18 * raised));
    return { x, y, size, source: [(2 * x) / w - 1, 1 - (2 * y) / h, (size * 0.089) / h] };
  }
  function cast(key, t, u, still) {
    if (!CoveCels.ready || !room || (plain && key !== 'tire')) return;
    const { frame, land, surface, signal, ascent, guest, swim } = CoveCels;
    const size = Math.min(w, room),
      mid = w / 2;
    // Reserve a clear strip for the compass without moving the lamp or hand.
    const insetTop = Math.min(clearance, room * 0.32);
    const top = Math.max(acting[key] ? 0 : insetTop, Math.min(64, room * 0.22));
    const span = room - top;
    if (acting[key]) {
      const height = Math.min(w * 0.53, span * 0.88, 360);
      const [, b, v] = still ? acting[key].at(-1) : acting[key].find(([end]) => t < end);
      const baseline = top + Math.min(span * 0.8 + height * 0.27, span - 4);
      for (const wink of [false, true]) {
        const x = mid + (wink ? 1 : -1) * height * 0.368,
          scale = height * (wink ? 1.06 : 1);
        ctx.fillStyle = 'rgba(16,16,28,.35)';
        ctx.beginPath();
        ctx.ellipse(x, baseline - scale * 0.041, height * 0.19, height * 0.032, 0, 0, Math.PI * 2);
        ctx.fill();
        // A brief two-cel take on the punchline, then hold the reaction.
        const laugh = wink && key === 'laugh' && !still && t > 0.24 && t < 0.85;
        const bounce = laugh && Math.floor(t * 10) % 2 ? Math.round(scale * 0.021) : 0;
        frame(ctx, land(wink, wink ? v : b), x, baseline - scale - bounce, scale);
      }
    }
    if (['float', 'oct', 'punch', 'thanks'].includes(key)) {
      const down = key === 'float';
      const height = Math.min(w * 0.6, span * 1.2, 370);
      const water = down ? 0.63 : 0.46;
      const y = top + (span - height * water) * 0.48;
      for (const side of [-1, 1]) {
        const wink = side > 0;
        const x = mid + side * height * (down ? 0.39 : 0.37);
        const scale = wink ? height * 1.09 : height;
        const head = y - (scale - height) * water;
        const cell = down
          ? surface(wink)
          : land(wink, key === 'thanks' ? 3 : wink && key === 'punch' ? 3 : 0);
        const level = y + height * water;
        // Fade the vest below the moving waterline. Keep the hand in full view.
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - height * 0.5, head, height, scale * (water + 0.19));
        ctx.clip();
        ctx.globalAlpha = 0.22;
        frame(ctx, cell, x, head, scale);
        ctx.globalAlpha = 1;
        // Fade the submerged outline before its crop, including the lower legs.
        const fade = ctx.createLinearGradient(0, level, 0, level + scale * 0.18);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(1, 'black');
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = fade;
        ctx.fillRect(x - height * 0.5, level, height, scale * 0.2);
        ctx.globalCompositeOperation = 'source-over';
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
    if (key === 'buddies') {
      const height = Math.min(size * 0.32, span * 0.44);
      for (const i of [0, 1]) {
        frame(
          ctx,
          swim(i, Math.floor(t * 8 + i * 3) % 8),
          mid + (i ? 1 : -1) * size * 0.31,
          top + span * (i ? 0.08 : 0.16),
          height,
        );
      }
    }
    if (['sink', 'wall', 'dim'].includes(key)) {
      for (const i of [0, 1]) {
        const height = Math.min(size * (i ? 0.62 : 0.44), (room * 0.72 - insetTop) / 0.9),
          x = mid + size * (i ? 0.16 : -0.26) + (key === 'wall' ? size * 0.068 : 0),
          // Leave a strip of open water above the torch through every fin kick.
          y = Math.max(
            insetTop,
            Math.min(top + span * (i ? 0.44 : 0.56) - height * 0.5, room * 0.7 - height * 0.95),
          );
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
    const glove = gloveSize();
    if (key === 'sun') {
      // Keep both thumbs above the guest's reply, even on a short phone.
      const space = room - glove;
      const ideal = Math.min(w * 0.3, space * 0.82, 220);
      // Let the left fin clear the sound control on narrow landscape screens.
      const inset = Math.max(insetTop, mid - ideal * 1.6 < 110 ? Math.min(60, space * 0.42) : 0);
      const height = Math.min(ideal, (space - inset) * 0.9);
      const settled = Math.max(inset, (space - height) * 0.61);
      const travel = Math.min(height * 0.22, space - height - settled);
      const y = settled + (still ? 0 : travel * Math.max(0, 1 - t / 2.1) ** 2);
      for (const side of [-1, 1]) {
        const wink = side > 0;
        const x = mid + side * height * 0.81;
        frame(ctx, ascent(wink), x, y, height);
      }
    }
    if (['check', 'okay', 'rise'].includes(key)) {
      // The speaker comes forward. Keep both buddies above the guest's reply.
      const returning = key === 'rise';
      const space = room - insetTop - (key === 'okay' ? glove : 0);
      const height = Math.min(w * 0.32, space * 0.89, 260);
      const left = returning ? height : height * 0.78;
      const right = returning ? height * 0.78 : height;
      const y = insetTop + (space - height) * 0.43;
      const gap = height * 0.02;
      const bubbles = CoveCels.pose(returning ? 'bubblesOK' : 'bubblesWait');
      const wink = returning ? CoveCels.pose('winkWait') : signal(false);
      frame(ctx, bubbles, mid - right * 0.84 - gap, y + (height - left) * 0.26, left);
      frame(ctx, wink, mid + left * 0.84 + gap, y + (height - right) * 0.26, right);
    }
    if (key === 'shadow') {
      ctx.globalAlpha = 0.91;
      const height = Math.min(w * 0.37, room * 0.39);
      frame(ctx, signal(true), mid + w * 0.175, Math.max(insetTop, room * 0.045), height);
      ctx.globalAlpha = 1;
    }
    if (['okay', 'sun', 'tire'].includes(key)) {
      frame(ctx, guest(key), mid + glove * 0.47, room + 9 - u * glove, glove);
    }
  }
  function paint(key, t, elapsed, wet, lit, still, lamp) {
    ctx.clearRect(0, 0, w, h);
    const size = Math.min(w, h),
      u = lift(elapsed, still);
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
      for (let j = 0; j < 130; j++) {
        const a = (j * 31.76 + t * (1 + (j % 7))) % w,
          b = h - ((j * 71.69 + t * (1 + (j % 5))) % h);
        ctx.globalAlpha = (lit ? 0.12 : 0.19) * (0.55 + 0.43 * Math.sin(j + t));
        box(a, b, 1 + (j % 2), 1 + (j % 2), white);
      }
      ctx.globalAlpha = 1;
    }
    cast(key, t, u, still);
    if (lamp && CoveCels.ready) {
      // The barrel runs 134 pixels across and 75 down from its bezel.
      const { x, y, size, angle } = lamp;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle - Math.atan2(75, 134));
      CoveCels.frame(ctx, CoveCels.guest('beam'), size * (0.5 - 37 / 256), (-size * 44) / 256, size);
      ctx.restore();
    }
  }
  return { fit, paint, bezel };
}
