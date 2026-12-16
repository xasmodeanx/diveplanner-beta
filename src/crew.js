// The two original divers share one opaque log illustration. Clip in the
// picture's own 1536 x 1024 coordinates, including the negative spaces.
// Nothing here redraws their faces. Fins pivot under the original boots.
globalThis.createSwimPair = function createSwimPair(T, image) {
  const art = [
    {
      name: 'Bubbles',
      center: [423, 488],
      size: [620, 760],
      body: `M291 617 Q305 608 317 606 Q328 581 350 579 L365 546 Q344 541 361 498
      Q298 500 301 466 L297 453 310 365 312 337 Q330 311 354 308 L357 293
      Q331 305 331 283 Q333 260 361 273 Q381 241 398 280 L415 284 425 307
      417 285 411 264 412 231 Q426 149 504 149 Q590 149 601 220
      Q646 265 596 306 Q599 345 575 353 L616 387 627 370 609 349 615 332
      633 309 650 310 648 287 Q656 269 668 284 L670 294 Q686 275 689 310
      Q711 302 699 328 L675 378 664 407 Q657 452 622 452 L583 441 591 471
      587 494 600 508 597 548 585 559 563 557 556 609 Q551 647 482 669
      L462 687 Q433 699 425 667 L448 638 Q454 607 476 602 L471 557
      Q421 630 354 654 L322 666 Q296 656 291 617Z
      M631 332L640 324 650 334 646 345 635 347 627 340Z
      M599 232 Q622 259 592 293 Q601 253 599 232Z`,
      fins: [
        [
          310,
          657,
          'M303 611 Q266 609 248 648 L179 694 143 742 147 755 169 769 180 789 212 796 232 810 249 810 278 765 297 707 335 658 313 650Z',
        ],
        [
          443,
          676,
          'M441 635 Q409 635 387 680 L322 744 309 774 312 784 334 794 342 810 372 818 398 830 412 824 432 780 451 705 474 673 444 657Z',
        ],
      ],
      air: [624, 196],
    },
    {
      name: 'Wink',
      center: [1039, 500],
      size: [840, 920],
      body: `M772 120 Q791 130 835 117 L826 99 850 111 886 112 874 104 925 118 916 103
      935 129 951 126 941 136 Q972 143 974 190 L985 213 1018 194 1042 191
      Q1053 156 1077 184 Q1092 160 1107 183 L1105 196 1090 212 1096 218
      Q1146 214 1163 254 L1176 277 1226 394 1233 421 Q1213 468 1164 469
      L1153 470 1206 543 Q1237 552 1244 590 L1255 616 1246 641 1227 651
      1198 647 1171 627 Q1112 605 1059 549 L1019 557 962 604 992 624
      1011 628 1022 656 1006 692 965 684 Q847 666 847 628 Q845 580 886 532
      L869 517 865 482 885 454 878 430 840 468 Q829 505 791 529 L770 552
      765 588 764 607 748 620 729 619 705 629 684 659 Q660 669 663 649
      L676 612 666 596 668 575 707 529 722 506 739 473 774 429 803 365
      Q756 384 741 355 Q728 328 797 288 Q751 272 774 220 L794 207
      795 176 774 210 775 183 757 207 756 191 769 164 746 146 793 152Z
      M759 347 Q763 330 804 306 L816 316 811 333 777 354 758 353Z
      M990 214 L1007 207 1005 216 988 226Z`,
      fins: [
        [
          1004,
          675,
          'M974 678 L995 737 1021 853 1055 915 1070 917 1088 898 1114 892 1136 866 1163 852 1157 821 1072 695 1054 652 1032 633 1006 631Z',
        ],
        [
          1230,
          629,
          'M1192 633 L1225 710 1259 802 1298 868 1314 864 1340 846 1362 843 1385 817 1412 797 Q1406 758 1360 707 L1294 642 1264 596 1240 590Z',
        ],
      ],
      air: [996, 167],
    },
  ];
  const root = new T.Group();
  const divers = art.map((a, i) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ alphaTest: 0.5, transparent: false }));
    sprite.name = a.name;
    sprite.scale.set(i ? 2.92 : 2.49, i ? 3.2 : 3.05, 1);
    root.add(sprite);
    return sprite;
  });
  const [bubbles, wink] = divers;
  // Local file URLs may be drawable but barred from texture upload. In that
  // case keep the same two clipped cels as a projected canvas layer.
  let overlay;
  const paints = art.map((a, i) => {
    if (!image) return null;
    const canvas = document.createElement('canvas');
    canvas.width = a.size[0] / 2;
    canvas.height = a.size[1] / 2;
    const ctx = canvas.getContext('2d');
    const body = new Path2D(a.body);
    const fins = a.fins.map(([x, y, d]) => [x, y, new Path2D(d)]);
    function clip(path) {
      ctx.save();
      ctx.clip(path, 'evenodd');
      ctx.drawImage(image, 0, 0);
      ctx.restore();
    }
    const sprite = divers[i];
    const texture = new T.CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    sprite.material.map = texture;
    ctx.scale(0.5, 0.5);
    ctx.translate(canvas.width - a.center[0], canvas.height - a.center[1]);
    function draw(kick, rise) {
      ctx.clearRect(-200, -200, 2000, 1600);
      fins.forEach(([x, y, path], j) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((j ? 1 : -1) * kick);
        ctx.translate(-x, -y);
        clip(path);
        ctx.restore();
      });
      clip(body);
      // Lift a bubble from the same plate, outside each face.
      for (let j = 0; j < 3; j++) {
        const phase = (rise + j / 3) % 1,
          r = 9 + phase * 12;
        const x = a.air[0] + Math.sin(phase * 8) * 12,
          y = a.air[1] - phase * 93;
        ctx.save();
        ctx.globalAlpha = Math.min(1, phase * 10, (1 - phase) * 6);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.clip();
        ctx.drawImage(image, 603, 138, 37, 37, x - r, y - r, r * 2, r * 2);
        ctx.restore();
      }
      texture.needsUpdate = true;
    }
    draw(0, 0);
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
  function place(t, point, forward, diverView) {
    root.position.copy(point);
    root.rotation.y = Math.atan2(forward.x, forward.z);
    divers.forEach((sprite, i) => {
      const kick = 0.095 * Math.sin(t * 2 * Math.PI * (i ? 29 : 32) + (i ? 1.4 : 0));
      const rise = (t * (i ? 14 : 12) + (i ? 0.26 : 0.06)) % 1;
      sprite.userData.kick = kick;
      sprite.position.y = 0.12 * Math.sin(t * 2 * Math.PI * (i ? 13 : 11));
      paints[i]?.(kick, rise);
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
    const c = face.getContext('2d');
    if (!c) return;
    if (globalThis.CoveCels?.portrait(face, right)) return;
    const cel = divers[Number(right)].material.map.image;
    c.clearRect(0, 0, face.width, face.height);
    c.drawImage(cel, 0, 0, face.width, face.height);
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
  return { root, bubbles, wink, place, lens, portrait, overlay, project };
};
