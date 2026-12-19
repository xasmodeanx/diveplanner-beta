// Local feet. The nose points toward local -Z. All dimensions are illustrative.
globalThis.buildWreck = function buildWreck(T, { uniforms, lamp }, floorAt, { x: CX, z: CZ }) {
  const model = new T.Group(),
    parts = [],
    cube = new T.BoxGeometry(1, 1, 1),
    pipe = new T.CylinderGeometry(1, 1, 1, 16);
  const oxide = 0xab5a35,
    paint = 0xbb653a,
    trim = 0x968261,
    iron = 0x504940,
    tire = 0x2b3130,
    rim = 0xaaa083,
    dark = 0x1b2528,
    bronze = 0x92714a;
  function piece(geo, color, x, y, z, w, h, l, rx = 0, ry = 0, rz = 0) {
    const m = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      new T.Vector3(w, h, l),
    );
    parts.push([geo, m, new T.Color(color)]);
  }
  const box = (...q) => piece(cube, ...q);
  function cyl(x, y, z, r, h, col, rx = 0, rz = 0) {
    piece(pipe, col, x, y, z, r, h, r, rx, 0, rz);
  }
  function rod(from, to, r, col, square = false) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to),
      v = b.clone().sub(a);
    const u = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize());
    parts.push([
      square ? cube : pipe,
      new T.Matrix4().compose(a.lerp(b, 0.5), u, new T.Vector3(r, v.length(), r)),
      new T.Color(col),
    ]);
  }
  // Crushed roof, window frames, cab, nose and bed.
  box(oxide, 0, 0.18, -1.42, 5.15, 0.31, 4.5);
  box(dark, 0, 0.38, -1.42, 4.94, 0.22, 4.35);
  box(paint, 0, 2.69, -1.6, 6, 2.08, 5.7);
  box(oxide, 0, 2.85, -6.35, 5.94, 1.79, 3.96);
  box(iron, 0, 3.58, -0.1, 5.95, 0.34, 15.9);
  box(iron, 0, 2.12, 1.1, 5.87, 2.85, 0.22);
  for (const side of [-1, 1]) {
    for (const zz of [-3.46, -0.65, 0.68])
      rod([side * 2.46, 0.23, zz], [side * 2.93, 1.9, zz < -2 ? -4.36 : zz + 0.15], 0.17, trim, true);
    box(oxide, side * 2.93, 2.68, 4.72, 0.24, 1.82, 6.98);
    box(trim, side * 3.06, 1.87, 4.72, 0.13, 0.16, 7.08);
    box(oxide, side * 3, 2.58, -2.05, 0.14, 1.74, 3.32);
    box(trim, side * 3.1, 1.95, -1, 0.09, 0.1, 0.52);
    box(iron, side * 3.04, 3.42, -2.05, 0.12, 0.08, 3.25);
    box(iron, side * 1.72, 3.95, 0, 0.32, 0.4, 15.8);
    box(0x7d3324, side * 2.56, 2.5, 8.32, 0.69, 0.89, 0.15);
    box(0xd0ba84, side * 2.24, 2.69, -8.39, 1.1, 0.57, 0.13);
  }
  box(oxide, 0, 2.77, 8.1, 5.86, 1.78, 0.32);
  box(trim, 0, 3.35, 8.46, 6.38, 0.43, 0.36);
  box(trim, 0, 3.39, -8.59, 6.38, 0.38, 0.4);
  box(dark, 0, 2.64, -8.37, 3.37, 0.95, 0.15);
  for (let i = 0; i < 5; i++) box(iron, 0, 2.22 + i * 0.21, -8.49, 3.37, 0.068, 0.12);
  for (let i = -5; i <= 5; i++) box(trim, i * 0.47, 3.78, 4.7, 0.07, 0.06, 6.52);
  const torus = new T.TorusGeometry(0.72, 0.29, 9, 32),
    smallTorus = new T.TorusGeometry(0.73, 0.24, 9, 32);
  function wheel(x, y, z, s, flat = false) {
    const sg = Math.sign(x);
    const rubber = flat ? smallTorus.clone() : torus;
    if (flat) {
      const pos = rubber.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i),
          py = pos.getY(i),
          amount = Math.max(0, py - 0.32);
        pos.setY(i, py - amount * (0.28 + 0.49 * Math.cos(px * 2.6)));
        pos.setZ(i, pos.getZ(i) + amount * 0.32 * Math.sin(5 * px));
      }
      rubber.computeVertexNormals();
    }
    piece(rubber, tire, x, y, z, s, s, s * 1.27, 0, Math.PI / 2);
    cyl(x, y, z, s * 0.54, s * 0.62, rim, 0, Math.PI / 2);
    cyl(x + sg * 0.328 * s, y, z, s * 0.433, s * 0.041, iron, 0, Math.PI / 2);
    cyl(x + sg * 0.355 * s, y, z, s * 0.18, s * 0.1, trim, 0, Math.PI / 2);
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      cyl(
        x + sg * 0.353 * s,
        y + Math.sin(a) * s * 0.345,
        z + Math.cos(a) * s * 0.345,
        s * 0.068,
        s * 0.025,
        dark,
        0,
        Math.PI / 2,
      );
    }
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      if (flat && Math.sin(a) > 0.3) continue;
      box(
        0x38403b,
        x,
        y + Math.sin(a) * s * (flat ? 0.95 : 1),
        z + Math.cos(a) * s * (flat ? 0.95 : 1),
        s * 0.48,
        0.043,
        s * 0.089,
        Math.PI / 2 - a,
      );
    }
  }
  for (const z of [-5.44, 5.56]) {
    cyl(0, 4.09, z, 0.15, 6.3, iron, 0, Math.PI / 2);
    piece(new T.SphereGeometry(1, 14, 9), iron, 0, 4.05, z, 0.54, 0.46, 0.45);
    for (const side of [-1, 1]) wheel(side * 2.96, 4.08, z, 1.32);
  }
  rod([0, 4.76, 10.3], [0, 3.4, 8.52], 0.2, iron, true);
  cyl(0, 4.03, 0, 0.115, 10.6, bronze, Math.PI / 2);
  box(0x645c49, -0.72, 4.04, -2, 1.55, 0.48, 3.78);
  // Folded utility trailer, with open expanded-metal wheel tracks and square rails.
  const trailerStart = parts.length;
  for (const side of [-1, 1]) {
    const xc = side * 2.16;
    for (const x of [xc - 0.84, xc + 0.84]) box(bronze, x, 5.62, 0, 0.128, 0.18, 13.8);
    for (let i = -36; i <= 36; i++) {
      const z = i * 0.18;
      for (const k of [-1, 1])
        rod([xc - 0.81, 5.64, z - 0.28 * k], [xc + 0.81, 5.64, z + 0.28 * k], 0.035, trim, true);
    }
    rod([side * 2.93, 5.61, 6.8], [0, 4.76, 10.3], 0.18, iron, true);
    box(bronze, xc, 5.62, -7.41, 1.62, 0.13, 1.28, -0.2);
    box(iron, side * 2.1, 6.15, 0.75, 0.19, 0.27, 4.6);
    for (const zz of [-4.5, 3.9])
      rod([side * 1.72, 4.0, zz], [side * 1.45, 5.65, zz + 0.95], 0.23, iron, true);
  }
  for (let i = 0; i <= 6; i++) box(iron, 0, 5.58, -6.8 + i * 2.26, 6.18, 0.19, 0.16);
  for (const z of [-0.65, 1.98]) {
    cyl(0, 6.27, z, 0.113, 7.05, bronze, 0, Math.PI / 2);
    for (const side of [-1, 1]) wheel(side * 3.43, 6.25, z, 1.04, z > 0 || side > 0);
  }
  const fold = new T.Matrix4().makeRotationX(0.033);
  for (let i = trailerStart; i < parts.length; i++) parts[i][1].premultiply(fold);
  // Bake all shapes in one indexed mesh.
  const ps = [],
    ns = [],
    cs = [],
    ids = [],
    v = new T.Vector3(),
    nm = new T.Matrix3();
  for (const [g, m, c] of parts) {
    const start = ps.length / 3,
      p = g.attributes.position,
      n = g.attributes.normal;
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      ps.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      ns.push(v.x, v.y, v.z);
      cs.push(c.r, c.g, c.b);
    }
    if (g.index) {
      for (const i of g.index.array) ids.push(start + i);
    } else for (let i = 0; i < p.count; i++) ids.push(start + i);
  }
  const geo = new T.BufferGeometry();
  for (const [key, arr] of [
    ['position', ps],
    ['normal', ns],
    ['tint', cs],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, 3));
  geo.setIndex(ids);
  let mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
 attribute vec3 tint; varying vec3 P,N,C;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;C=tint;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: `
 varying vec3 P,N,C; uniform float water,natural,cutaway; ${lamp}
 void main(){
 vec3 n=normalize(N);
 float a=texture2D(grain,P.xz*.043+P.y*.034).r;
 float b=texture2D(grain,P.xz*.013-P.y*.014).r;
 float s=clamp(.36+.66*max(0.,dot(n,normalize(vec3(.25,1.,.45))))+.14*n.y,.25,1.1);
 // Speckled oxide on exposed metal, soft sediment on upward faces.
 // Keep the dark tire rubber legible against the lighter trailer rails.
 float metal=smoothstep(.245,.39,C.r);
 float patina=texture2D(grain,P.xz*.003+P.y*vec2(-.004,.003)).b;
 float rust=metal*smoothstep(.46,.71,.55*patina+.27*b+.18*a);
 vec3 col=mix(C,vec3(.46,.194,.075),rust*.85);
 float silt=smoothstep(.17,.92,n.y)*smoothstep(.28,.83,.24*a+.4*b+.36*patina);
 col=mix(col,vec3(.69,.61,.41),silt*(.19+.55*metal));
 col=col*(.70+.49*a+.16*b)*s+vec3(.036,.047,.051);
 col+=vec3(.32,.35,.22)*caustic(P,water-P.y)*(1.-cutaway)*s;
 float submerged=step(P.y,water)*natural;
 col=mix(col,vec3(.096,.35,.286),submerged*smoothstep(3.,17.,length(cameraPosition-P)));
 vec3 lit=illuminate(col,P);
 if(swimHaze>0.){
   float d=swimHaze*length(cameraPosition-P);
   lit=mix(waterTint,lit,exp(-d*d));
 }
 gl_FragColor=vec4(lit,1.);}`,
  });
  model.add(new T.Mesh(geo, mat));
  const up = new T.Vector3(0.32, 1, 0.585).normalize();
  const right = new T.Vector3(1, 0, 0).crossVectors(up, new T.Vector3(0, 0, 1)).normalize();
  const aft = new T.Vector3().crossVectors(right, up);
  model.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, aft));
  let seat = -Infinity;
  for (let i = 0; i < ps.length; i += 3) {
    v.fromArray(ps, i).applyQuaternion(model.quaternion);
    seat = Math.max(seat, floorAt(CX + v.x, CZ + v.z) - v.y);
  }
  model.position.set(CX, seat + 0.04, CZ);
  return model;
};
