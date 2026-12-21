// JB-B6-4. Explore camera observations and two-point model distances.
// Scale, terrain and compass are injected by the active scene. No GPS.
globalThis.DiveWorld = (() => {
  // JB-116. Points in local feet. Clockwise correction in degrees added
  // after conversion from grid to true north. Cycles use the sloping span.
  function leg(a, b, north, correction, stride) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const feet = Math.hypot(dx, dz, b.y - a.y);
    if (
      ![feet, north, correction, stride].every(Number.isFinite) ||
      Math.abs(correction) > 180 ||
      stride <= 0
    )
      throw RangeError('Invalid measurement');
    const wrap = (n) => ((Math.round(n) % 360) + 360) % 360;
    const out =
      Math.hypot(dx, dz) < 0.01 ? null : wrap(((Math.atan2(dx, -dz) - north) * 180) / Math.PI + correction);
    return { feet, cycles: Math.round(feet / stride), out, back: out === null ? null : wrap(out + 180) };
  }

  function mount({ camera, grid, canvas, north, $, flags, surface, projection, showBed, obscured }) {
    let missed = false,
      uncovered = false,
      offset = 0,
      stride = 4.5,
      serial = 0;
    const saved = [];
    const metricOn = () => $('display-units').value === 'SI';
    const format = (feet) => (feet * (metricOn() ? 0.3048 : 1)).toFixed(1) + (metricOn() ? ' m' : ' ft');
    const point = (p) => {
      const depth = surface() - p.y;
      return depth > 0 ? format(depth) + ' deep' : format(-depth) + ' above water';
    };
    function course(a, b) {
      const { out, back, cycles } = leg(a, b, north, offset, stride);
      const bearing =
        out === null ? 'No course' : out + '° out / ' + back + '° back' + (offset ? ' adjusted' : ' true');
      const wet = a.y < surface() && b.y < surface();
      return wet ? bearing + ' · ≈' + cycles + ' kick cycles' : bearing;
    }
    const output = $('gauge');
    const button = $('measure');
    const ray = new THREE.Raycaster();
    const forward = new THREE.Vector3();
    let measuring = false,
      start,
      end,
      pressed;
    const stage = $('stage');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    line.id = 'tape';
    line.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(line.namespaceURI, 'path');
    const marks = [0, 1].map((index) => {
      const dot = document.createElementNS(line.namespaceURI, 'circle');
      dot.setAttribute('r', '6');
      if (index) dot.style.fill = '#ffe972';
      return dot;
    });
    line.append(path, ...marks);
    const cursor = document.createElement('span');
    cursor.id = 'measure-cursor';
    cursor.hidden = true;
    cursor.setAttribute('aria-hidden', 'true');
    stage.append(cursor);
    let u = 0.5,
      v = 0.5;
    stage.append(line);
    // Completed spans survive closing the ruler. A different bed invalidates them.
    function clear() {
      for (const item of saved) item.trace.remove();
      saved.length = 0;
      reset(false);
    }
    function reset(active = false) {
      cancel();
      $('spans').hidden = !active;
      measuring = active;
      showBed?.(active);
      missed = false;
      uncovered = false;
      start = end = pressed = null;
      for (const node of [path, ...marks]) node.style.display = 'none';
      output.setAttribute('aria-live', active ? 'polite' : 'off');
      cursor.hidden = true;
      $('restart-measure').hidden = !active;
      u = v = 0.5;
      button.setAttribute('aria-pressed', active);
      button.textContent = active ? 'Done' : 'Measure';
      stage.classList.toggle('measuring', active);
      line.style.display = 'none';
      paint();
    }
    button.onclick = () => reset(!measuring);
    const ready = () =>
      canvas.isConnected &&
      !document.querySelector('dialog[open]') &&
      !button.hidden &&
      document.body.dataset.mode === 'explore' &&
      document.body.classList.contains('unlocked');
    function locate(x, y) {
      if (!ready()) return;
      // JB-116/117. A hold can open the ruler on its very first pick.
      // Reveal the survey and wait for a fresh choice if a shelf hid it.
      if (!measuring) {
        const bed = pick(x, y);
        const covered = obscured?.(ray, bed ? camera.position.distanceTo(bed) : Infinity);
        button.click();
        if (covered) {
          stage.dispatchEvent(new Event('invalidate-pick'));
          uncovered = true;
          return paint();
        }
      }
      mark(x, y);
      $('spans').click();
    }
    let timer,
      handled = false;
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!handled && !timer && !measuring) locate(e.clientX, e.clientY);
    });
    function cancel() {
      clearTimeout(timer);
      timer = null;
      pressed = null;
    }
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('pointermove', (e) => {
      if (pressed && Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) > 6) cancel();
    });
    $('spans').onclick = () => {
      const metric = metricOn();
      const data = {
        saved,
        point,
        course,
        format,
        offset,
        stride: stride * (metric ? 0.3048 : 1),
        metric,
        missed,
        p: missed ? null : end || start,
        zoom(p) {
          canvas.dispatchEvent(new CustomEvent('inspect-bed', { detail: p }));
        },
        update(degrees, step) {
          offset = degrees;
          if (step !== null) stride = step / (metric ? 0.3048 : 1);
          paint();
        },
        remove(item) {
          item.trace.remove();
          saved.splice(saved.indexOf(item), 1);
          if (item.b === end) reset(true);
        },
        erase() {
          clear();
          reset(true);
        },
      };
      canvas.dispatchEvent(new CustomEvent('ruler', { bubbles: true, detail: data }));
    };
    $('restart-measure').onclick = () => {
      stage.dispatchEvent(new Event('invalidate-pick'));
      reset(true);
      button.focus({ preventScroll: true });
    };
    // JB-059. A keyboard and a tap use the same CSS-pixel ray and bed.
    button.addEventListener('keydown', (event) => {
      if (!measuring) return;
      if (event.key === 'Enter' && !cursor.hidden) {
        event.preventDefault();
        const rect = canvas.getBoundingClientRect();
        mark(rect.left + u * rect.width, rect.top + v * rect.height);
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const step = event.shiftKey ? 1 : 10;
      const clamp = (n) => Math.max(0.04, Math.min(0.96, n));
      u = clamp(
        u + (step * ((event.key === 'ArrowRight') - (event.key === 'ArrowLeft'))) / canvas.clientWidth,
      );
      v = clamp(v + (step * ((event.key === 'ArrowDown') - (event.key === 'ArrowUp'))) / canvas.clientHeight);
      cursor.hidden = false;
      cursor.style.left = 100 * u + '%';
      cursor.style.top = 100 * v + '%';
    });
    // Find the first bed intersection inside the survey. Refine the first
    // sign change. Ignore the water plane and decorative geometry.
    function pick(x, y) {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(
        { x: (2 * (x - box.left)) / box.width - 1, y: 1 - (2 * (y - box.top)) / box.height },
        camera,
      );
      const v = new THREE.Vector3();
      function above(d) {
        ray.ray.at(d, v);
        if (v.x < grid.x0 || v.x > grid.x1 || v.z < grid.z0 || v.z > grid.z1) return null;
        return v.y - grid.surface(v.x, v.z, flags.wreck);
      }
      let before;
      for (let d = 0; d < camera.far; d++) {
        const h = above(d);
        if (before > 0 && h !== null && h <= 0) {
          let low = d - 1,
            high = d;
          for (let i = 0; i < 12; i++) {
            const mid = (low + high) / 2;
            if (above(mid) > 0) low = mid;
            else high = mid;
          }
          return v.clone();
        }
        before = h;
      }
      return null;
    }
    canvas.addEventListener('pointerdown', (e) => {
      cancel();
      handled = false;
      if (!e.isPrimary || e.button !== 0 || !ready()) return;
      pressed = e;
      if (e.pointerType === 'touch')
        timer = setTimeout(() => {
          handled = true;
          cancel();
          locate(e.clientX, e.clientY);
        }, 550);
    });
    canvas.addEventListener('pointerup', (e) => {
      clearTimeout(timer);
      timer = null;
      if (!measuring && pressed && ready() && e.isPrimary) {
        cancel();
        const bed = pick(e.clientX, e.clientY);
        canvas.dispatchEvent(
          new CustomEvent('inspect-site', {
            detail: { ray, distance: bed ? camera.position.distanceTo(bed) : Infinity },
          }),
        );
        return;
      }
      if (
        !measuring ||
        !pressed ||
        !e.isPrimary ||
        Math.hypot(e.clientX - pressed.clientX, e.clientY - pressed.clientY) > 6
      )
        return;
      pressed = null;
      cursor.hidden = true;
      mark(e.clientX, e.clientY);
    });
    function mark(x, y) {
      stage.dispatchEvent(new Event('invalidate-pick'));
      uncovered = false;
      const p = pick(x, y);
      missed = !p;
      if (missed) return paint();
      if (!start || end) {
        start = p;
        end = null;
      } else {
        if (p.distanceTo(start) < 0.01) return paint();
        end = p;
        const trace = path.cloneNode();
        trace.setAttribute('class', 'saved-leg');
        line.append(trace);
        saved.push({ a: start, b: end, trace, number: ++serial });
        if (saved.length > 24) saved.shift().trace.remove();
      }
      paint();
    }
    function paint() {
      const metric = $('display-units').value === 'SI';
      const length = (ft) => Math.round(ft * (metric ? 0.3048 : 1)) + (metric ? ' m' : ' ft');
      const set = (text) => {
        if (output.textContent !== text) output.textContent = text;
      };
      if (measuring) {
        line.style.display = saved.length || start ? '' : 'none';
        for (const { a, b, trace } of saved) {
          const pair = [a, b].map((p) => p.clone().project(camera));
          trace.style.display = b === end || pair.some((p) => Math.abs(p.z) > 1) ? 'none' : '';
          trace.setAttribute(
            'd',
            'M' +
              pair
                .map((p) =>
                  [((1 + p.x) * canvas.clientWidth) / 2, ((1 - p.y) * canvas.clientHeight) / 2].join(','),
                )
                .join(' L'),
          );
        }
        if (uncovered) return set('Rock detail hidden. Pick a point on the surveyed slope.');
        if (!start)
          return set(missed ? 'Start closer to the cove' : 'Pick two points on the lake bed or shore');
        const points = [start, end || start].map((p) => p.clone().project(camera));
        for (const node of [path, ...marks])
          node.style.display = points.some((p) => Math.abs(p.z) > 1) ? 'none' : '';
        marks.forEach((dot, i) => {
          dot.setAttribute('cx', ((1 + points[i].x) * canvas.clientWidth) / 2);
          dot.setAttribute('cy', ((1 - points[i].y) * canvas.clientHeight) / 2);
        });
        path.setAttribute(
          'd',
          'M' +
            points
              .map((p) =>
                [((1 + p.x) * canvas.clientWidth) / 2, ((1 - p.y) * canvas.clientHeight) / 2].join(' '),
              )
              .join(' L'),
        );
        if (missed)
          return set(
            end ? 'Pick a new start closer to the cove' : 'First point kept · Pick closer to the cove',
          );
        return set(
          end
            ? 'Straight line ≈ ' +
                length(start.distanceTo(end)) +
                ' · Δ height ' +
                length(Math.abs(start.y - end.y)) +
                ' · ' +
                course(start, end)
            : 'Bed depth ≈ ' + point(start) + ' · Pick a second point',
        );
      }
      if (!globalThis.CoveCompass) return set('Explore the cove');
      const p = projection();
      const depth = surface() - p.y;
      const month = CoveWater.month(true);
      const { label } = CoveCompass.reading(camera.getWorldDirection(forward), north, depth, month);
      const [distance, temp] = CoveCompass.labels(depth, metric, month);
      set(
        ($('season').value ? CoveWater.sample(depth, month).name + ' · ' : '') +
          'View ' +
          label +
          (flags.buddies ? ' · Water ' + temp + '\nBubbles & Wink are ≈ ' + distance + ' deep' : ''),
      );
    }
    return { paint, reset, clear };
  }
  return { mount, leg };
})();
