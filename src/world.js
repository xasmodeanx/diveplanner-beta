// JB-B6-4. Explore camera observations and two-point model distances.
// Scale, terrain and compass are injected by the active scene. No GPS.
globalThis.DiveWorld = (() => {
  function mount({ camera, grid, canvas, north, $, flags, surface, projection }) {
    let missed = false;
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
    const marks = [0, 1].map(() => {
      const dot = document.createElementNS(line.namespaceURI, 'circle');
      dot.setAttribute('r', '6');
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
    function reset(active = false) {
      measuring = active;
      missed = false;
      start = end = pressed = null;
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
    $('restart-measure').onclick = () => {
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
      pressed = measuring && e.isPrimary ? e : null;
    });
    canvas.addEventListener('pointerup', (e) => {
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
      const p = pick(x, y);
      missed = !p;
      if (missed) return paint();
      if (!start || end) {
        start = p;
        end = null;
      } else end = p;
      paint();
    }
    function paint() {
      const metric = $('display-units').value === 'SI';
      const length = (ft) => Math.round(ft * (metric ? 0.3048 : 1)) + (metric ? ' m' : ' ft');
      const set = (text) => {
        if (output.textContent !== text) output.textContent = text;
      };
      if (measuring) {
        if (!start)
          return set(missed ? 'Start closer to the cove' : 'Pick two points on the lake bed or shore');
        const points = [start, end || start].map((p) => p.clone().project(camera));
        line.style.display = points.some((p) => Math.abs(p.z) > 1) ? 'none' : '';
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
                length(Math.abs(start.y - end.y))
            : 'Bed depth ≈ ' + length(Math.max(0, surface() - start.y)) + ' · Pick a second point',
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
          (flags.buddies || flags.follow ? '   /   Divers ≈ ' + distance + '   /   ' + temp : ''),
      );
    }
    return { paint, reset };
  }
  return { mount };
})();
