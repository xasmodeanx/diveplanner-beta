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

  // Source pixels about the closed glove. Wink's grip passes under the
  // knuckles with the lamp on top. Bubbles wraps his fingers round the barrel.
  // The returned coordinates are the lens centre in the caller's pixels.
  function torch(ctx, wink, x, y, scale, tilt) {
    const side = wink ? -1 : 1;
    const dx = wink ? 16 : 18,
      dy = wink ? -9 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side * scale, scale);
    ctx.rotate(tilt);
    function block(left, top, width, height, ink) {
      ctx.fillStyle = ink;
      ctx.fillRect(left, top, width, height);
    }
    if (wink) {
      block(-8, -7, 3, 12, '#080e1c');
      block(6, -7, 3, 12, '#080e1c');
      block(-8, 4, 17, 3, '#0a101b');
      block(-7, -6, 1, 11, '#889aab');
      block(-7, 5, 15, 1, '#596a79');
      block(7, -6, 1, 10, '#adbaca');
    }
    ctx.translate(dx, dy);
    // Keep the original curled glove pixels in front of the grip.
    const tail = wink ? -27 : -13;
    block(tail, -4, -tail - 3, 9, '#050b18');
    block(tail + 1, -3, -tail - 5, 6, '#233047');
    block(tail + 1, -2, -tail - 6, 1, '#78889e');
    for (let i = tail + 3; i < -7; i += 3) block(i, -3, 1, 7, '#09101d');
    block(-10, -5, 10, 11, '#071022');
    block(-7, -6, 8, 13, '#071022');
    block(-8, -3, 6, 7, '#394b69');
    block(-6, -4, 5, 2, '#93abc2');
    block(-4, -5, 2, 11, wink ? '#fa433a' : '#92ed3a');
    block(-1, -4, 3, 9, '#77defb');
    block(0, -3, 2, 7, '#f3ffff');
    ctx.restore();
    return [
      x + side * scale * (dx * Math.cos(tilt) - dy * Math.sin(tilt)),
      y + scale * (dx * Math.sin(tilt) + dy * Math.cos(tilt)),
    ];
  }
  // One set of glove anchors for the map and story, even in close-up.
  function litProfile(ctx, wink, cell, x, y, height, tilt) {
    frame(ctx, cell, x, y, height);
    const scale = height / 152;
    const waiting = cell[4] && wink;
    const gripX = x + scale * (wink ? (waiting ? -100 : -66) : 69);
    const gripY = y + scale * (wink && waiting ? 107 : 121);
    return torch(ctx, wink, gripX, gripY, scale, tilt);
  }
  // Meet Wink uses only the story sheet for divers. The background holds Pip and the crayfish.
  function logPair(canvas, reaction) {
    const ctx = canvas.getContext('2d'),
      eyes = reaction.getContext('2d');
    if (!ctx || !eyes) return;
    ctx.clearRect(0, 0, 600, 400);
    eyes.clearRect(0, 0, 600, 400);
    ctx.imageSmoothingEnabled = false;
    const cone = (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(322 - y, 247 - x));
      const reach = Math.hypot(247 - x, 322 - y);
      ctx.globalCompositeOperation = 'screen';
      for (let i = 1; i <= 8; i++) {
        const half = i * 3.5;
        const g = ctx.createLinearGradient(0, 0, reach, 0);
        g.addColorStop(0, '#ecffff19');
        g.addColorStop(0.78, '#ceffff08');
        g.addColorStop(1, '#dfffff00');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(0, 3);
        ctx.lineTo(reach, half);
        ctx.lineTo(reach, -half);
        ctx.fill();
      }
      ctx.restore();
    };
    cone(...litProfile(ctx, false, pose('bubblesWait'), 137, 40, 152, 1.3));
    cone(...litProfile(ctx, true, pose('winkWait'), 459, 95, 152, 0.82));
    // A wink and a laugh stay on the original mask pixels.
    eyes.drawImage(image, 438, 202, 12, 10, 395, 164, 12, 10);
    eyes.drawImage(image, 444, 27, 29, 11, 187, 106, 29, 11);
    canvas.hidden = false;
    // A missing stylesheet must never leave a detached pair of eyes.
    reaction.hidden = getComputedStyle(reaction).position !== 'absolute';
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
    litProfile,
    logPair,
  };
})();

function createPixels(canvas, plain) {
  const ctx = canvas.getContext('2d');
  let w, h, room, clearance, focal;
  function fit(width, height, deck, strip = 0, focalPixels = width) {
    focal = focalPixels;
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
    if (!w || !room || !['', 'sink', 'wall', 'pass', 'dim', 'beam', 'sweep', 'loose', 'buddy'].includes(key))
      return null;
    const reveal = key === 'beam';
    const size = reveal ? gloveSize() : Math.min(gloveSize() * 0.82, room * 0.29);
    const raised = lift(elapsed, still);
    const x =
      w / 2 + (reveal ? size * (37 / 256 - 0.03) : Math.min(w * 0.23, size * (w > room ? 1.28 : 0.79)));
    const y = room + 9 + size * (44 / 256 - (reveal ? raised : 0.82 + 0.18 * raised));
    return { x, y, size, source: [(2 * x) / w - 1, 1 - (2 * y) / h, (size * 0.089) / h] };
  }
  // JB-L3. Project the existing broadside cels as 4 ft high rectangles.
  // A nearby face fits at the edge even when the rest of the diver does
  // not. Register the mask, rather than shrinking the fins to fit.
  function companion(key, wink) {
    const span = room - clearance;
    const range = key === 'tire' ? 4 : key === 'axle' ? 13 : 5.6;
    const height = (focal * 4) / range;
    const margin = key === 'axle' ? 0.27 : w > h ? 0.24 : 0.16;
    const mask = wink ? w * (w > h ? 0.76 : 0.86) : w * margin;
    const x = mask + (wink ? 0.47 : -0.47) * height;
    const y = clearance + span * (wink ? 0.34 : key === 'tire' ? 0.29 : 0.21) - height * 0.49;
    return { x, y, height };
  }
  function cast(key, t, u, still, project) {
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
    // Preserve the signaling hand. The light stays on the other glove.
    function profile(wink, cell, x, y, height) {
      const tilt =
        key === 'tire' ? -0.18 : w > h && (key === 'loose' || key === 'buddy') ? 0.08 : wink ? 0.49 : 0.32;
      const [px, py] = CoveCels.litProfile(ctx, wink, cell, x, y, height, tilt);
      project(wink, px / w, py / h, wink ? -1 : 1, tilt, false);
    }
    function ahead(wink, x, y, height) {
      // From behind the hands are out of sight, beyond the shoulders.
      frame(ctx, swim(wink, Math.floor(t * 8 + wink * 3) % 8), x, y, height);
      project(wink, x / w, (y + height * 0.23) / h, wink ? 1 : -1, -0.48, true);
    }
    if (key === 'pass') {
      ahead(true, mid + size * 0.24, top + span * 0.06, focal * 0.44);
    }
    if (!plain && ['tire', 'axle', 'loose', 'buddy'].includes(key)) {
      const { x, y, height } = companion(key, false);
      profile(false, CoveCels.pose('bubblesWait'), x, y, height);
    }
    if (key === 'loose' || key === 'buddy') {
      const { x, y, height } = companion(key, true);
      profile(true, CoveCels.pose('winkWait'), x, y, height);
    }
    if (key === 'buddies') {
      const height = Math.min(size * 0.32, span * 0.44);
      for (const i of [0, 1]) {
        ahead(!!i, mid + (i ? 1 : -1) * size * 0.31, top + span * (i ? 0.08 : 0.16), height);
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
        ahead(!!i, x, y, height);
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
        profile(wink, ascent(wink), x, y, height);
      }
    }
    if (['check', 'okay', 'rise', 'hover'].includes(key)) {
      // The speaker comes forward. Keep both buddies above the guest's reply.
      const returning = key === 'rise';
      const space = room - insetTop - (key === 'okay' ? glove : 0);
      const height = Math.min(w * 0.32, space * 0.89, 260);
      const left = returning ? height : height * 0.78;
      const right = returning ? height * 0.78 : height;
      const y = insetTop + (space - height) * 0.43;
      const gap = height * 0.02;
      const bubbles = CoveCels.pose(returning ? 'bubblesOK' : 'bubblesWait');
      const wink = returning || key === 'hover' ? CoveCels.pose('winkWait') : signal(false);
      profile(false, bubbles, mid - right * 0.84 - gap, y + (height - left) * 0.26, left);
      profile(true, wink, mid + left * 0.84 + gap, y + (height - right) * 0.26, right);
    }
    if (key === 'shadow') {
      ctx.globalAlpha = 0.91;
      const height = Math.min(w * 0.37, room * 0.39);
      profile(true, signal(true), mid + w * 0.175, Math.max(insetTop, room * 0.045), height);
      ctx.globalAlpha = 1;
    }
    if (['okay', 'sun', 'tire'].includes(key)) {
      frame(ctx, guest(key), mid + glove * 0.47, room + 9 - u * glove, glove);
    }
  }
  function paint(key, t, elapsed, wet, lit, still, lamp, project, night) {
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
        const glow = ctx.createLinearGradient(0, 0, 0, h * (night ? 0.37 : 0.65));
        glow.addColorStop(0, night ? 'rgba(90,143,200,.19)' : 'rgba(190,255,232,.77)');
        glow.addColorStop(1, night ? 'rgba(40,74,138,0)' : 'rgba(80,200,154,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        for (let k = 0; k < 23; k++) {
          const x = (k * 73.4 + Math.sin(k + t) * 8) % w;
          const y = night ? (0.045 + 0.15 * ((k * k * 0.618) % 1)) * h : (k * 37.7) % (h * 0.23);
          box(
            x,
            y,
            size * (night ? 0.017 + (k % 6) * 0.009 : 0.1),
            2,
            night ? 'rgba(185,225,255,.14)' : 'rgba(222,255,245,.27)',
          );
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
    cast(key, t, u, still, project);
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
