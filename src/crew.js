// JB-L3. The side view shares the story's gloved lamps. From behind,
// the arms are beyond the shoulders and only the outgoing beams show.
globalThis.createSwimPair = function createSwimPair(T, cels) {
  const art = ['Bubbles', 'Wink'];
  const root = new T.Group();
  const divers = art.map((a) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ alphaTest: 0.5, transparent: false }));
    sprite.name = a;
    root.add(sprite);
    return sprite;
  });
  const [bubbles, wink] = divers;
  // Local file URLs may be drawable but barred from texture upload. In that
  // case keep the same two cels as a projected canvas layer.
  let overlay;
  const paints = divers.map((sprite, i) => {
    if (!cels) return null;
    const wink = !!i;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let last;
    function draw(kick, rear) {
      const frame = rear ? kick : -1;
      if (last === frame) return;
      last = frame;
      const width = rear ? 128 : 256,
        height = rear ? 172 : 152;
      if (canvas.width !== width) {
        canvas.width = width;
        canvas.height = height;
        ctx.imageSmoothingEnabled = false;
        sprite.material.map?.dispose();
        const texture = new T.CanvasTexture(canvas);
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter = T.NearestFilter;
        sprite.material.map = texture;
      }
      ctx.clearRect(0, 0, width, height);
      let x, y;
      if (rear) {
        cels.frame(ctx, cels.swim(wink, kick), 64, 0, height);
        x = wink ? 88 : 40;
        y = 42;
      } else {
        const cell = cels.pose(wink ? 'winkWait' : 'bubblesWait');
        [x, y] = cels.litProfile(ctx, wink, cell, 128, 0, height, 0.38);
      }
      sprite.userData.lamp = [x / width - 0.5, 0.5 - y / height, rear];
      sprite.material.map.needsUpdate = true;
    }
    draw(0, false);
    try {
      ctx.getImageData(0, 0, 1, 1);
    } catch {
      if (!overlay) {
        overlay = document.createElement('canvas');
        overlay.className = 'swim-overlay';
        overlay.setAttribute('aria-hidden', 'true');
      }
      sprite.material.visible = false;
    }
    return draw;
  });
  function place(t, point, forward, diverView, rear = false) {
    root.position.copy(point);
    root.rotation.y = Math.atan2(forward.x, forward.z);
    divers.forEach((sprite, i) => {
      const phase = t * (i ? 29 : 32) + (i ? 0.375 : 0);
      const kick = Math.floor(phase * 8) % 8;
      sprite.userData.kick = kick;
      sprite.position.y = 0.12 * Math.sin(t * 2 * Math.PI * (i ? 13 : 11));
      if (rear) sprite.scale.set((3.2 * 128) / 172, 3.2, 1);
      else sprite.scale.set(3.6, (3.6 * 152) / 256, 1);
      paints[i]?.(kick, rear);
    });
    bubbles.position.x = -1.4;
    wink.position.x = diverView ? -3.1 : 1.4;
    wink.position.z = diverView ? 4 : 0;
  }
  function lens(waterY) {
    const lift = Math.min(3.8, waterY - root.position.y - 0.5);
    return new T.Vector3(0.42, lift, -5.6).applyQuaternion(root.quaternion).add(root.position);
  }
  function portrait(face, right) {
    cels?.portrait(face, right);
  }
  function lights(camera, lake, water) {
    lake.clearGuides();
    if (!root.visible) return;
    camera.updateMatrixWorld();
    divers.forEach((sprite, i) => {
      if (!sprite.visible || !sprite.userData.lamp) return;
      const [u, v, rear] = sprite.userData.lamp;
      const origin = sprite.getWorldPosition(new T.Vector3());
      if (origin.y >= water) return;
      const local = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(camera.quaternion);
      origin.add(local(u * sprite.scale.x, v * sprite.scale.y, 0));
      lake.guideLamp(
        !!i,
        origin,
        origin.clone().add(rear ? local(i ? 4 : -4, 1.4, -4) : local(i ? -3 : 3, -1.2, -3)),
      );
    });
  }
  function project(camera, canvas, terrain, wreck, night) {
    if (!overlay) return;
    const w = canvas.width,
      h = canvas.height;
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (!root.visible) return;
    overlay.style.filter = canvas.style.filter || (night ? 'brightness(.65)' : '');
    const eye = camera.position;
    for (const sprite of divers) {
      if (!sprite.visible) continue;
      const point = sprite.getWorldPosition(new T.Vector3());
      const ndc = point.clone().project(camera);
      if (Math.abs(ndc.z) > 1) continue;
      const ray = point.clone().sub(eye),
        length = ray.length();
      ray.normalize();
      if (wreck.visible && new T.Raycaster(eye, ray, 0, length).intersectObject(wreck, true).length) continue;
      let hidden = false;
      for (let d = 1; d < length; d += 2) {
        if (eye.y + ray.y * d < terrain(eye.x + ray.x * d, eye.z + ray.z * d)) {
          hidden = true;
          break;
        }
      }
      if (hidden) continue;
      const scale =
        (h * camera.projectionMatrix.elements[5]) / (-2 * point.applyMatrix4(camera.matrixWorldInverse).z);
      const dx = scale * sprite.scale.x,
        dy = scale * sprite.scale.y;
      ctx.drawImage(
        sprite.material.map.image,
        ((1 + ndc.x) * w - dx) / 2,
        ((1 - ndc.y) * h - dy) / 2,
        dx,
        dy,
      );
    }
  }
  return { root, bubbles, wink, place, lens, portrait, overlay, lights, project };
};
