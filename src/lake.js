// Share the lamp position and aim across terrain, wreck and suspended silt.
globalThis.createLake = function createLake(T, scene, grid, site, basin) {
  const { survey: floorAt } = grid;
  const { nx, nz, x0, z0, x1, z1, spacing } = basin;
  const level = site.level.reference,
    clamp = (x, min, max) => Math.max(min, Math.min(x, max));
  const lamp = `
uniform float night;
uniform vec3 beam,emitter;
uniform float aperture;
uniform float elapsed;
uniform vec3 buddyHit,waterTint;
uniform float buddyOn,haze,swimHaze,sky;
uniform sampler2D grain;
// A refracted light pattern shared by the bottom and the wreck. Its
// strength is artistic and independent of the profile and human visibility.
float caustic(vec3 p,float depth){
  vec2 q=(p.xz+p.y*vec2(.32,-.24))*.00081;
  vec2 t=elapsed*vec2(.00022,-.00016);
  vec2 warp=texture2D(grain,q*.45+t).gb*.004;
  float a=texture2D(grain,q+warp-t).g;
  float b=texture2D(grain,q*1.37-warp+t.yx).b;
  float thread=1.-smoothstep(.01,.135,abs(a-b));
  return thread*thread*(1.-night)*smoothstep(0.,1.4,depth)*exp(-.037*max(depth,0.));
}

vec3 illuminate(vec3 color,vec3 point){
  if(night<.5)return color;
  if(aperture>0.){
    vec3 delta=point-emitter;
    float d=dot(delta,beam);
    float r=length(delta-d*beam);
    float reach=max(0.,d);
    // Focused core, approximately 3 degrees across, with a softer spill.
    float hot=1.-smoothstep(.018*reach,aperture+.032*reach,r);
    float spill=1.-smoothstep(.1*reach,aperture+.53*reach,r);
    float power=step(0.,d)*exp(-max(d-4.,0.)*.045);
    vec3 dark=color*vec3(.13,.25,.35)+vec3(.004,.022,.033);
    vec3 base=dark*sky+power*(color*vec3(1.02,1.,.92)+.045)*(1.1*hot+1.20*spill);
    float spot=length(point-buddyHit);
    return base+buddyOn*vec3(.72,.98,1.)*
      (1.2*(1.-smoothstep(.10,.24,spot))+.34*(1.-smoothstep(.15,.63,spot)));
  }
  vec3 ray=point-cameraPosition;
  float spot=smoothstep(.88,.992,dot(normalize(ray),beam));
  float light=spot*exp(-.009*length(ray));
  vec3 shade=color*vec3(.12,.24,.39)+vec3(.004,.025,.058);
  return mix(color, mix(shade,color*vec3(1.17,1.11,.90),light), night);
}
`;
  let seed = 690171;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grain = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 * 4 }, (_, i) => Math.round(noise() * 255)),
    256,
    256,
    T.RGBAFormat,
  );
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const uniforms = {
    grain: { value: grain },
    elapsed: { value: 0 },
    water: { value: level - 4800 },
    cutaway: { value: 0 },
    vista: { value: 0 },
    reflection: { value: null },
    shoreView: { value: 0 },
    reflectedClip: { value: new T.Matrix4() },
    natural: { value: 0 },
    contours: { value: 0 },
    fade: { value: 0 },
    night: { value: 0 },
    buddyOn: { value: 0 },
    buddyHit: { value: new T.Vector3() },
    sky: { value: 1 },
    haze: { value: 0 },
    swimHaze: { value: 0 },
    waterTint: { value: new T.Color() },
    beam: { value: new T.Vector3() },
    emitter: { value: new T.Vector3() },
    aperture: { value: 0 },
    wreckCenter: { value: new T.Vector2(site.wreck.x, site.wreck.z) },
    showTruck: { value: 1 },
  };
  // Colors for the plotted surface are authored in display space.
  const vertexSource = `
varying vec3 pos;
varying vec3 nrm;
varying float light;
attribute float relief;
void main(){
  pos=(modelMatrix*vec4(position,1.)).xyz;
  light=relief;
  nrm=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
  const commonSource = `
varying vec3 pos;
varying vec3 nrm;
varying float light;
uniform float water;
uniform float natural;
uniform float contours;
uniform float fade,cutaway,vista;
${lamp}


float noise2(vec2 p){return texture2D(grain,p).r;}
float iso(float h,float stepSize){
  float d=abs(fract(h/stepSize+.5)-.5)*stepSize;
  float width=max(fwidth(h),0.018);
  return (1.-smoothstep(.0,width*.94,d))*(1.-smoothstep(stepSize*.22,stepSize*.72,width));
}
`;
  const earthShader =
    commonSource +
    `
uniform float side; uniform float showTruck; uniform vec2 wreckCenter;
#ifdef ROCK_FACE
uniform sampler2D rockShade;
#endif
// JB-025, JB-032. World-space pores, worn edges and lateral bedding.
// Pale shelves at the point and the cooler, broken rock on its flanks
// share a mineral pattern above and below the selected water. The
// submerged finish is illustrative. Only the wet margin moves.
vec3 limestone(vec3 p,vec3 n,float facingLight){
  // Project across the dominant face to avoid dragging vertical pores
  // into long streaks across the horizontal undersides of a shelf.
  vec3 axis=abs(n);
  vec2 plane=axis.y>max(axis.x,axis.z) ? p.xz : vec2(axis.z>axis.x ? p.x : p.z,p.y);
  vec2 uv=plane/256.;
  float stain=noise2(uv*vec2(.55,1.47));
  float pits=noise2(uv*vec2(4.8,6.9));
  float grit=noise2(uv*36.3);
  float chip=noise2(uv*12.7);
  float fleck=smoothstep(.64,.92,chip)*(.6+.4*grit);
  float accent=smoothstep(.66,.85,pits+.18*(chip-.5));
  // Pale ochre on the broad lower step and cooler, broken stone above.
  float pale=1.-smoothstep(64.5,68.,p.y+1.8*(stain-.5));
  vec3 stone=mix(vec3(.72,.70,.67),vec3(.914,.859,.737),.57*stain+.12*pits+.31*pale);
  stone*=.94+.19*chip+.23*(grit-.5)-.18*accent+.10*fleck;
  float flecks=smoothstep(.76,.95,grit+.16*(chip-.5));
  stone+=vec3(.16,.14,.11)*flecks;
  // A small ochre patch below the long projecting plate.
  float spot=length((p-vec3(-50.,67.65,3.7))*vec3(.57,1.,.28));
  stone=mix(stone,vec3(.84,.435,.14),1.-smoothstep(.34,.95,spot+.62*(pits-.5)));
  return stone*(.63+.53*facingLight+.09*n.y);
}
void main(){
  vec3 normal=normalize(nrm);
  vec3 V=normalize(cameraPosition-pos);
  float dist=length(cameraPosition-pos);
  vec2 uv=.0012*(pos.xz+pos.y*vec2(-.21,.17));
  float a=noise2(uv);
  float b=noise2(uv*4.16);
  float c=noise2(uv*13.73);
  float d=noise2(uv*56.22);
  float f=a*.38+b*.30+c*.20+d*.12;
  float band=pos.y+.8*a+.38*b+.17*c+pos.x*.02;
  float shale=noise2(vec2((pos.x+pos.z)*.0025,band*.004));
  float ledge=1.-smoothstep(.39,.95,normal.y);
  float sun=clamp(dot(normal,normalize(vec3(-30.,60.,26.))),0.,1.);
  float occl=clamp(.49+.61*light+.27*(sun-.5),.36,1.27);
  vec3 earth=mix(vec3(.48,.294,.18),vec3(.97,.818,.58),.16+f*.95);
  float scrub=noise2(uv*.094)*.6+noise2(uv*.31)*.3+a*.19;
  earth=mix(earth,vec3(.405,.431,.245),smoothstep(63.,86.,pos.y)*smoothstep(.33,.81,scrub)*.9);
  earth=mix(earth,vec3(.44,.33,.27),.15+.37*smoothstep(.0,70.,46.-pos.y));
  earth*=.81+.32*noise2(uv*.11)+.13*(shale-.5);
  // Stagger buff shelves across the exposed banks. Bed seams break up
  // laterally, so they stay distinct from continuous elevation lines.
  float strata=band+.48*noise2(uv*.23)+.14*shale;
  float course=fract(strata*.56);
  float seam=1.-smoothstep(.018,.098,abs(course-.5));
  float relief=smoothstep(.11,.48,1.-normal.y);
  float bench=(1.-smoothstep(74.,82.,pos.y+3.*a))*(.49+.51*relief);
  float closeUp=1.-smoothstep(.24,1.45,fwidth(strata));
  float weather=seam*closeUp*smoothstep(.27,.72,b)*mix(.25,1.,relief);
  float chalk=clamp(.22+.63*shale+.25*c-.37*weather,0.,1.);
  vec3 slab=mix(vec3(.49,.36,.255),vec3(.97,.90,.77),chalk);
  slab*=.94+.18*(d-.5)+.115*step(.5,course)*closeUp*relief-.31*weather;
  float turf=smoothstep(.31,.80,scrub)*smoothstep(72.,85.,pos.y+3.*b);
  earth=mix(earth,vec3(.33,.37,.202),turf*.55);
  earth=mix(earth,slab,clamp(bench+ledge*.48,0.,1.));
  earth*=.77+.46*f+.15*(d-.5)+ledge*.15*(shale-.5);
  earth*=occl;
  float depth=water-pos.y;
  float detail=1.-smoothstep(65.,176.,dist);
  float stony=smoothstep(.09,.34,1.-normal.y);
#ifdef ROCK_FACE
  vec2 shadeUv=(pos.xz+pos.y*vec2(.5,-26./60.)+vec2(224.,166.))/vec2(300.,192.);
  float blocker=texture2D(rockShade,shadeUv).r*51.+25.;
  float shade=smoothstep(.36,1.02,blocker-pos.y)*(1.-night);
  float grainShadow=smoothstep(.21,1.03,light);
  earth=limestone(pos,normal,sun)*(.29+.83*grainShadow);
  earth-=.68*max(vec3(0.),earth-.89);
  earth*=mix(vec3(1.03,1.,.96),vec3(.54,.56,.6),shade);
  stony=1.;
#else
  // The gravel fan at the head of the inlet breaks up the exposed beds.
  float fan=1.-smoothstep(12.,37.,length((pos.xz-vec2(-205.,-94.))*vec2(1.,.7)));
  if(detail>0. && side<.5){
    vec3 stone=limestone(pos,normal,sun);
    float tint=clamp(.97+.4*(d-.5)-.46*weather,.41,1.12);
    earth=mix(earth,stone*tint*occl,detail*stony*.73);
    float chert=noise2(pos.xz*.064)+.59*(noise2(pos.xz*.17)-.5);
    earth=mix(earth,vec3(.82,.76,.67)*(.49+.84*chert)*occl,fan*max(detail,.64)*.85);
  }
#endif
  vec3 deep=mix(vec3(.022,.163,.246),vec3(.015,.107,.192),natural);
  vec3 shelf=mix(vec3(.036,.565,.616),vec3(.069,.39,.372),natural);
  vec3 pool=mix(vec3(.42,.903,.794),vec3(.38,.715,.53),natural);
  vec3 sea=mix(shelf,pool,exp(-max(0.,depth)*.119));
  sea=mix(sea,deep,smoothstep(4.,90.-natural*48.,depth));
  float grainLight=.83+.31*f+.12*(c-.5);
  sea*=grainLight*(.28+.86*occl);
  sea+=vec3(.02,.032,.017)*ledge;
  sea*=1.-.16*weather*relief;
  // Broad beds with staggered joints instead of repeating horizontal stripes.
  // Filter cracks at distance so the 10 ft contour remains the only solid line.
  float rock=detail*stony;
  float row=pos.y+.019*pos.x+.38*(b-.5)+.22*(d-.5);
  float stepY=row*.55+.119*sin(.75*row+2.*a);
  float stepX=(pos.x+.68*pos.z)*.119+floor(stepY)*.381+.11*(c-.5);
  float joint=(1.-smoothstep(.004,.029,abs(fract(stepX)-.5)))*smoothstep(.29,.77,shale);
  float groove=(1.-smoothstep(.007,.084,abs(fract(stepY)-.5)))*smoothstep(.33,.79,b);
  float cut=(.31*groove+.31*joint)*closeUp;
  vec3 wetRock=earth*vec3(.61,.76,.61)*(.6+.29*exp(-.026*max(0.,depth)));
  wetRock+=vec3(.016,.112,.135);
#ifdef ROCK_FACE
  cut=0.;
  // Sediment catches on upward-facing plates. Dark seams, cooler faces
  // and irregular mineral staining survive under the same moving water.
  float patina=smoothstep(.41,.78,a*.32+b*.47+c*.21)*(.3+.7*max(0.,normal.y));
  wetRock=mix(wetRock,wetRock*vec3(.73,.79,.54),patina);
  wetRock*=.82+.41*grainShadow;
#endif
  sea=mix(sea,wetRock,rock*(.42+.36*fade))*(1.-rock*cut);
  float shore=clamp(fwidth(depth),.045,1.2);
  vec3 color=mix(earth,sea,smoothstep(-shore*.65,shore*.35,depth));
  // A darker wet margin moves with the water.
  color*=1.-.28*smoothstep(-1.6,-.25,depth)*(1.-smoothstep(.0,.3,depth));
  // Retain the bright shoreline on the map. From the water the darker
  // wet band runs right to the base of the bank.
  float lowEye=(1.-smoothstep(75.,175.,dist))*(1.-smoothstep(.1,.45,abs(V.y)));
  vec3 rim=mix(vec3(.911,.967,.805),vec3(.285,.268,.176),lowEye);
  color=mix(color,rim,1.-smoothstep(.08,shore*1.36+.17,abs(depth)));
  if(side>.5){
    float bottom=smoothstep(-109.,-57.,pos.y);
    color=mix(vec3(.042,.081,.109),vec3(.312,.201,.14),bottom)*(.60+.64*shale);
    color*=.8+normal.z*.15+normal.x*.12;
    color+=vec3(.028,.041,.037)*iso(pos.y,10.);
  }else{
    color=mix(color,earth,cutaway*.88*smoothstep(.2,1.,depth));
    color=mix(color,earth,fade*mix(.45,.24,natural)*(1.-cutaway)*smoothstep(.2,1.,depth));
    color+=vec3(.29,.34,.21)*caustic(pos,depth)*(1.-cutaway)
       *mix(.25,1.,fade)*(.35+.65*sun);
    vec3 tracing=depth>0.?vec3(.6,.96,1.):vec3(.205,.11,.024);
    color=mix(color,tracing,contours*iso(pos.y+4800.,10.)*.68);

    vec2 offset=pos.xz-wreckCenter;
    vec2 box=max(abs(offset-vec2(1.,.1))-vec2(2.95,6.3),vec2(0.));
    float shadow=(1.-smoothstep(0.,3.2,length(box)));
    color*=1.-.61*shadow*showTruck;
    if(fade>.05){
      float fog=smoothstep(2.,14.,dist);
      color=mix(color,vec3(.106,.345,.283),fog*natural*fade);
      vec3 distanceTint=mix(vec3(.208,.526,.592),vec3(.20,.386,.33),natural);
      color=mix(color,distanceTint,smoothstep(38.,112.,dist)*fade);
    }
  }
  if(vista>.5 && fade>.99 && dist<12.){
    float silt=noise2(pos.xz*.71);
    float grit=noise2(pos.xz*1.72);
    // The same shale beds continue below the waterline.
    float face=smoothstep(.12,.31,1.-normal.y)*smoothstep(.4,.95,natural);
    float line=pos.y+.12*pos.x+.064*sin(pos.z*4.)+.016*sin(pos.x*21.);
    vec3 slate=mix(vec3(.105,.135,.102),vec3(.43,.395,.28),
       (.2+.47*shale+.28*silt)*(.71+.29*smoothstep(.1,.24,fract(line*2.6))));
    color=mix(color,slate,face*.34);
    color*=.75+.33*silt+.19*grit;
    color+=vec3(.082,.068,.042)*smoothstep(.85,.99,grit);
  }
  vec3 lit=illuminate(color,pos);
  lit=mix(lit,vec3(.095,.265,.22),natural*fade*smoothstep(5.,16.,dist));
  if(fade>.99){
    // Soften the edge of the finite survey as the diver looks downhill.
    vec3 farColor=mix(vec3(.208,.526,.592),vec3(.20,.386,.33),natural);
    vec2 edge=min(pos.xz-vec2(${x0},${z0}),vec2(${x1},${z1})-pos.xz);
    float blend=1.-smoothstep(0.,32.,min(edge.x,edge.y));
    lit=mix(lit,mix(farColor,vec3(.016,.078,.149),night),blend);
    if(vista>.5)lit=mix(lit,vec3(.094,.267,.22),smoothstep(35.,70.,dist));
  }
  if(haze>0.){
    float veil=swimHaze>0. ? 1.-exp(-dist*dist*swimHaze*swimHaze) : smoothstep(1.3,2.55,dist*haze);
    lit=mix(lit*mix(vec3(1.),.7+waterTint,clamp(dist*.09,0.,.54)),waterTint,veil);
  }
  gl_FragColor=vec4(lit,1.);
}`;
  const waterShader =
    commonSource +
    `
uniform float edge;
uniform float shoreView;
uniform mat4 reflectedClip;
uniform sampler2D reflection;
void main(){
 vec3 V=normalize(cameraPosition-pos);
 float fresnel=pow(1.-abs(V.y),3.);
 vec2 p=pos.xz*vec2(.0012,.0037);
 float sh=noise2(p*2.+noise2(p+elapsed*.00037)*.016+vec2(.00027,-.0006)*elapsed);
 float spec=pow(sh,5.);
 float swell=noise2(p*.22);
 float glint=pow(clamp(.52+.42*cos(pos.x*.009+pos.z*.003),.0,1.),3.);
 vec3 sea=mix(vec3(.1,.66,.76),vec3(.08,.44,.42),natural);
 sea=mix(sea,vec3(.75,.93,1.),clamp(spec*1.5+.34*fresnel,0.,1.));
 float alpha=.045+natural*.24+fresnel*.20+glint*spec*.58+.07*swell;
 // JB-205. At a grazing angle, the real bank and sky take over from the
 // transparent overview. Wind shears the reflection in world coordinates.
 // Keep the clear mode translucent when looking straight down.
 if(shoreView>.0 && edge<.5){
   vec4 clip=reflectedClip*vec4(pos,1.);
   vec2 uv=.5+.5*clip.xy/clip.w;
   vec2 q=mat2(.81,.59,-.59,.81)*pos.xz;
   vec2 wide=texture2D(grain,(q*vec2(.54,.97)+elapsed*vec2(.25,-.52))/256.).gb-.5;
   vec2 current=q+.26*wide;
   vec2 shortWave=texture2D(grain,(current*vec2(3.1,8.3)+elapsed*vec2(.74,-2.))/256.).rg-.5;
   vec4 phase=vec4(dot(current,vec2(1.3,3.8)),dot(current,vec2(-1.9,7.4)),
                   dot(current,vec2(4.,11.2)),dot(current,vec2(-6.8,14.6)));
   vec4 wave=cos(phase-elapsed*vec4(2.8,4.1,5.6,6.3))*(1.-smoothstep(vec4(.7),vec4(3.),fwidth(phase)));
   vec2 tilt=wide*.37+shortWave*.45+vec2(dot(wave,vec4(.05,-.05,.04,-.03)),
                                         dot(wave,vec4(.13,.095,.082,.065)));
   float ripple=tilt.y-.43*tilt.x;
   uv+=vec2(tilt.x*.064,ripple*.24)*smoothstep(.0,.17,V.y);
   vec3 reflected=texture2D(reflection,clamp(uv,.002,.998)).rgb;
   float grazing=pow(1.-clamp(V.y+.29*ripple,.0,1.),3.6);
   vec3 body=mix(vec3(.054,.212,.186),vec3(.061,.175,.131),natural)*(.97+.53*ripple);
   vec3 mirror=mix(body,reflected*vec3(.77,.84,.88),.09+.81*grazing);
   mirror+=vec3(.39,.65,.92)*smoothstep(.18,.58,ripple)*(.27+.61*grazing);
   float glimmer=pow(max(0.,dot(reflect(-V,normalize(vec3(.28*tilt.x,1.,.28*tilt.y))),
                                normalize(vec3(-30.,60.,26.)))),115.);
   mirror+=vec3(1.,.94,.74)*glimmer;
   sea=mix(sea,mirror,shoreView);
   alpha=mix(alpha,mix(.36+.52*natural,.98,1.-smoothstep(.37,.98,V.y)),shoreView);
 }
 // For surface shots, hide the end of the finite lakebed under deep
 // water. At grazing angles the sky reflection continues to the horizon.
 if(vista>.5){
   float d=length(cameraPosition-pos);
   float atSurface=1.-smoothstep(7.,16.,cameraPosition.y-water);
   float distant=max(atSurface,smoothstep(80.,188.,d));
   vec3 lake=mix(vec3(.054,.32,.385),vec3(.25,.59,.64),fresnel);
   lake+=vec3(.38,.56,.62)*spec*.64+(swell-.5)*.048;
   lake=mix(lake,vec3(.078,.40,.43)+.08*swell+vec3(.38,.62,.62)*spec+.095*fresnel,atSurface);
   lake=mix(lake,vec3(.53,.80,.86),smoothstep(420.,1450.,d));
   sea=mix(sea,lake,distant);
   alpha=mix(alpha,1.,distant);
 }
 if(edge>.5){
  sea=mix(vec3(.015,.18,.29),vec3(.084,.637,.681),exp(-max(0.,water-pos.y)*.041));
  alpha=.51;
  if(water-pos.y<max(.2,fwidth(pos.y)*.9)){sea=vec3(.42,.98,.94);alpha=.9;}
 }
 gl_FragColor=vec4(illuminate(sea,pos),alpha*(1.-fade));
}`;
  function terrainMat(kind) {
    const isWater = kind >= 2;
    return new T.ShaderMaterial({
      vertexShader: vertexSource,
      fragmentShader: isWater ? waterShader : earthShader,
      uniforms: { ...uniforms, side: { value: kind === 1 ? 1 : 0 }, edge: { value: kind === 3 ? 1 : 0 } },
      transparent: isWater,
      depthWrite: !isWater,
      side: kind === 0 ? T.DoubleSide : T.FrontSide,
      extensions: { derivatives: true },
    });
  }
  function addMesh(geo, mat) {
    const mesh = new T.Mesh(geo, mat);
    scene.add(mesh);
    return mesh;
  }
  function surfaceGeometry() {
    const { nx, nz, x0, z0 } = grid;
    // Midpoints reproduce the bilinear interpolant of the unchanged five-foot grid.
    const xyz = [],
      indices = [],
      amb = [],
      cols = (nx - 1) * 2 + 1,
      rows = (nz - 1) * 2 + 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = x0 + i * 2.5,
          z = z0 + j * 2.5,
          y = floorAt(x, z);
        xyz.push(x, y, z);
        let occ = 0,
          shadow = 0;
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
          [0.707, 0.707],
          [-0.707, 0.707],
          [0.707, -0.707],
          [-0.707, -0.707],
        ]) {
          let horizon = 0;
          for (const step of [6, 18, 50])
            horizon = Math.max(horizon, (floorAt(x + dx * step, z + dz * step) - y) / step);
          occ += Math.atan(horizon) / 8;
        }
        for (const t of [5, 10, 20, 40, 60, 90])
          shadow = Math.max(shadow, (floorAt(x - t, z + t * 0.68) - y) / t - 1.18);
        amb.push(clamp(0.97 - 0.91 * occ - 0.29 * Math.min(1, shadow), 0.15, 1.0));
        const k = j * cols + i;
        if (i < cols - 1 && j < rows - 1) indices.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
      }
    basin.extend(xyz, indices, amb, cols);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('relief', new T.Float32BufferAttribute(amb, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  function sides(wet) {
    const xyz = [],
      id = [],
      points = [];
    for (let i = 0; i < nx - 1; i++) points.push([i, 0]);
    for (let j = 0; j < nz - 1; j++) points.push([nx - 1, j]);
    for (let i = nx - 1; i > 0; i--) points.push([i, nz - 1]);
    for (let j = nz - 1; j > 0; j--) points.push([0, j]);
    for (let i = 0; i < points.length; i++) {
      const [col, row] = points[i],
        x = x0 + col * spacing,
        z = z0 + row * spacing,
        height = basin.height(col, row),
        u = i * 2,
        v = (u + 2) % (points.length * 2);
      xyz.push(x, wet ? Math.max(height, level - 4800) : height, z, x, wet ? height : -60, z);
      id.push(u, v, u + 1, u + 1, v, v + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(id);
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geo.computeVertexNormals();
    return geo;
  }

  // Repeat a sparse volume in world space around the moving camera. Fade
  // before the wrap boundary. Depth testing keeps specks behind solid objects.
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Float32Array.from({ length: 2400 * 3 }, () => noise() * 48 - 24),
      3,
    ),
  );
  const motes = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float elapsed,water,night,haze;
      uniform vec3 beam,emitter;
      uniform float aperture;
      varying float alpha;
      void main(){
        vec3 drift=vec3(.12*elapsed,.23*sin(.43*elapsed+position.x),-.046*elapsed);
        vec3 delta=mod(position+drift-cameraPosition+24.,48.)-24.;
        float range=length(delta);
        vec3 world=cameraPosition+delta;
        vec3 offset=world-emitter;
        float d=dot(offset,beam);
        float shaft=aperture>0.?step(0.,d)*(1.-smoothstep(0.,aperture+.33*max(0.,d),length(offset-d*beam)))
          :smoothstep(.88,.99,dot(beam,normalize(delta)));
        alpha=(1.-smoothstep(9.,23.,range))*smoothstep(.8,3.,range)
          *smoothstep(.0,.6,water-world.y)*mix(.52,.06+shaft*.94,night);
        alpha*=clamp(haze*8.,.5,1.7);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_PointSize=clamp((22.+position.z*.45)/max(range,1.),1.3,6.);
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.91,.97,.76,alpha*(1.-smoothstep(.08,.5,r)));
      }`,
    }),
  );
  motes.name = 'Suspended particles';
  motes.frustumCulled = false;
  motes.visible = false;
  scene.add(motes);
  function update(time, eyeHeight) {
    uniforms.elapsed.value = time;
    const depth = uniforms.water.value - eyeHeight;
    underside.visible = depth > 0 && !uniforms.cutaway.value;
    if (underside.visible) {
      // Keep the plane beyond the swim lens near clip in the last inch.
      underside.position.y = eyeHeight + Math.max(0.06, depth);
      if (scene.background?.isColor) below.deep.value.copy(scene.background);
    }
    motes.visible =
      uniforms.natural.value === 1 && uniforms.fade.value > 0 && eyeHeight < uniforms.water.value;
  }

  const geo = surfaceGeometry();
  addMesh(geo, terrainMat(0)).name = 'Reservoir bed';
  const rockMaterial = terrainMat(0);
  rockMaterial.defines.ROCK_FACE = 1;
  // JB-021, JB-025. Only the underlying bed supplies surveyed contours.
  // A lip and the slope it covers can differ in height by several feet.
  rockMaterial.uniforms.contours = { value: 0 };
  rockMaterial.uniforms.rockShade = { value: null };
  addMesh(sides(false), terrainMat(1));
  const sheet = addMesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), terrainMat(2));
  sheet.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  sheet.name = 'Reservoir surface';
  sheet.renderOrder = 2;

  // JB-172. Look up through the water from below. One pass on the reverse
  // face keeps the map, bed geometry and actual water level independent.
  // The beam is independent of the sun, even with the light switched on.
  const below = {
    elapsed: uniforms.elapsed,
    grain: uniforms.grain,
    haze: uniforms.haze,
    deep: { value: new T.Color(0x358697) },
    dark: { value: 0 },
    moon: { value: new T.Vector3(0, 0.42, 1) },
  };
  const underside = addMesh(sheet.geometry, new T.ShaderMaterial({
    uniforms: below,
    side: T.BackSide,
    extensions: { derivatives: true },
    vertexShader: vertexSource,
    fragmentShader: `
varying vec3 pos;
uniform sampler2D grain;
uniform vec3 deep,moon;
uniform float elapsed,haze,dark;

// Wind ripples in world feet. Filter the short waves as they recede.
vec2 slope(vec2 p) {
  vec2 wind = mat2(.8,.6,-.6,.8) * p;
  float t = elapsed;
  vec2 broad = texture2D(grain,(wind*vec2(.46,.92)+t*vec2(.14,-.45))/256.).gb-.5;
  vec2 q = wind + .29*broad;
  vec4 cycles = vec4(dot(q,vec2(.95,3.1)),dot(q,vec2(-2.3,5.2)),
                     dot(q,vec2(3.4,9.5)),dot(q,vec2(-5.6,17.1)));
  vec4 waves = cos(cycles-t*vec4(3.2,4.3,5.7,7.4)) *
               (1.-smoothstep(vec4(.65),vec4(3.),fwidth(cycles)));
  vec2 fine = texture2D(grain,(q*vec2(3.8,7.4)+t*vec2(.6,-1.4))/256.).rg-.5;
  // Short, wind-driven crests bend over the slower swells. The grain
  // texture supplies a mip-filtered slope field for the smallest ripples.
  vec2 chop = q + .19*fine + waves.xz*.038;
  vec2 ripple = texture2D(grain,(chop*vec2(9.,24.)+t*vec2(.81,-3.))/256.).gb-.5;
  vec2 tilt = vec2(dot(waves,vec4(.031,-.035,.018,-.014)),
                   dot(waves,vec4(.092,.074,.052,.038))) + .21*broad + .164*fine + .135*ripple;
  return mat2(.8,-.6,.6,.8)*tilt;
}
void main() {
  vec3 path = pos-cameraPosition;
  float range = length(path);
  vec3 ray = path/range;
  vec2 s = slope(pos.xz);
  vec3 normal = normalize(vec3(-s.x,1.,-s.y));
  float cosine = clamp(dot(normal,ray),0.,1.);
  // Snell's window. Beyond the critical angle we see reflected water.
  float eta = 1.333;
  float k = 1.-eta*eta*(1.-cosine*cosine);
  float width = clamp(fwidth(k)*.65,.006,.18);
  float transmitted = smoothstep(-width,width,k);
  float airCos = sqrt(max(0.,k));
  vec3 skyRay = eta*ray + (airCos-eta*cosine)*normal;
  float r = (eta*cosine-airCos)/max(.001,eta*cosine+airCos);
  float p = (cosine-eta*airCos)/max(.001,cosine+eta*airCos);
  float reflection = .5*(r*r+p*p);
  vec3 bounce = reflect(ray,normal);
  float shallows = 1.-clamp(-bounce.y,0.,1.);
  vec3 mirror = mix(deep*.30,deep*1.24,shallows);
  mirror += vec3(.02,.11,.10)*smoothstep(.06,.32,length(s))*(1.-dark);

  // A refracted sky with cloud banks, a low ridge and a fixed light source.
  float height = clamp(skyRay.y,0.,1.);
  vec2 uv = skyRay.xz / (.54+height);
  float cloud = texture2D(grain,uv*.018).r*.60 + texture2D(grain,uv*.051).g*.40;
  float ridge = .06+.11*texture2D(grain,skyRay.xz*.033).g;
  vec3 sky = mix(vec3(.89,.97,.93),vec3(.10,.49,.90),height);
  sky = mix(sky,vec3(.96,1.,.96),smoothstep(.72,.91,cloud)*.65);
  vec3 moonlit = mix(vec3(.025,.06,.13),vec3(.13,.28,.43),smoothstep(.39,.68,cloud));
  sky = mix(sky,moonlit,dark);
  sky = mix(mirror*.7,sky,smoothstep(ridge-.025,ridge+.025,height));
  vec3 light = normalize(mix(vec3(-30.,60.,26.),moon,dark));
  float alignment = clamp(dot(skyRay,light),0.,1.);
  float glow = .23*pow(alignment,8.)+1.0*pow(alignment,60.)+2.2*pow(alignment,620.);
  glow += (1.-dark)*1.4*smoothstep(.99945,.9999,alignment);
  float folds = max(0.,s.x*.62-s.y*.78);
  glow += (pow(alignment,5.)+.14*dark)*smoothstep(.12,.27,folds)*.65;
  sky += mix(vec3(1.,.96,.73),vec3(.52,.77,1.),dark)*glow;
  vec3 surface = mix(mirror,sky,transmitted*(1.-reflection));
  // Red light goes first. Haze and path length veil both the sky and reflections.
  float fog = .016 + haze*.74;
  vec3 through = exp(-range*(vec3(.05,.006,.002)+fog));
  gl_FragColor = vec4(mix(deep,surface,through),1.);
}`,
  }));
  underside.name = 'Water from below';
  underside.position.copy(sheet.position);
  underside.visible = false;
  const curtains = addMesh(sides(true), terrainMat(3));
  curtains.renderOrder = 1;
  curtains.frustumCulled = false;
  // One cached, reduced-size reflection for the daytime views from water.
  // The reflected eye looks up through the level plane. Replace the near
  // clip plane so submerged objects cannot appear above the reflected bank.
  // Inputs use local world feet. Restore the target and layers before the
  // ordinary pass. Never allocate a second WebGL context or write a file.
  let target;
  const reflected = new T.PerspectiveCamera();
  function reflectShore(renderer, eye, enabled, changed) {
    const water = uniforms.water.value, height = eye.position.y - water;
    const active = enabled && !uniforms.night.value && sheet.visible && height > 0 && height < 8;
    const previous = uniforms.shoreView.value;
    uniforms.shoreView.value = active ? 1 - T.MathUtils.smoothstep(height, 3, 8) : 0;
    if (!active || (!changed && previous)) return;
    if (!target) {
      target = new T.WebGLRenderTarget(384, 320);
      uniforms.reflection.value = target.texture;
    }
    reflected.copy(eye, false);
    reflected.position.y = water - height;
    const aim = eye.getWorldDirection(new T.Vector3());
    aim.y *= -1;
    reflected.lookAt(aim.add(reflected.position));
    reflected.zoom *= .78;
    reflected.updateProjectionMatrix();
    reflected.updateMatrixWorld();
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -water).applyMatrix4(reflected.matrixWorldInverse);
    const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
    const q = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1);
    q.applyMatrix4(reflected.projectionMatrixInverse);
    clip.multiplyScalar(2 / clip.dot(q));
    const matrix = reflected.projectionMatrix.elements;
    matrix[2] = clip.x;
    matrix[6] = clip.y;
    matrix[10] = clip.z + 1;
    matrix[14] = clip.w;
    reflected.projectionMatrixInverse.copy(reflected.projectionMatrix).invert();
    uniforms.reflectedClip.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse);
    const saved = renderer.getRenderTarget();
    const sides = curtains.visible;
    sheet.visible = curtains.visible = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, reflected);
    } finally {
      renderer.setRenderTarget(saved);
      sheet.visible = true;
      curtains.visible = sides;
    }
  }
  function pool(value) {
    const y = value - site.level.origin;
    sheet.position.y = uniforms.water.value = y;
    const pos = curtains.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 2) pos.setY(i, Math.max(pos.getY(i + 1), y));
    pos.needsUpdate = true;
  }
  let reconstructed = false;
  function reconstruction(visible) {
    if (visible === reconstructed) return;
    reconstructed = visible;
    uniforms.showTruck.value = visible ? 1 : 0;
    const pos = geo.attributes.position;
    const height = visible ? grid.bed : grid.survey;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      if (Math.hypot(x - site.wreck.x, z - site.wreck.z) < 21) pos.setY(i, height(x, z));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  // Cross sections of the light cone, in local feet. One draw call. The depth
  // buffer clips each slice against solid objects. Sample more densely at the lens.
  const slices = new T.BufferGeometry();
  const vertices = [],
    indices = [];
  for (let i = 0; i < 64; i++) {
    const d = Math.exp((i + 0.5) * 0.075) * 0.16 - 0.16;
    vertices.push(-1, -1, d, 1, -1, d, 1, 1, d, -1, 1, d);
    const j = i * 4;
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  slices.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  slices.setIndex(indices);
  const shaft = new T.Mesh(
    slices,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float aperture;
      varying vec2 disk;
      varying float range;
      void main(){
        disk=position.xy;
        range=position.z;
        float radius=aperture+.155*range;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(disk*radius,range,1.);
      }`,
      fragmentShader: `
      uniform float natural;
      varying vec2 disk;
      varying float range;
      void main(){
        float r2=dot(disk,disk);
        float core=1.55*exp(-42.*r2)+.44*(1.-smoothstep(.08,1.,r2));
        float scatter=.076*exp(-range*.44)*mix(.54,1.,natural);
        gl_FragColor=vec4(.81,.96,1.,scatter*core);
      }`,
    }),
  );
  shaft.name = 'Torch in suspended silt';
  shaft.frustumCulled = false;
  shaft.visible = false;
  scene.add(shaft);
  const buddy = new T.Mesh(
    slices,
    new T.ShaderMaterial({
      vertexShader: shaft.material.vertexShader,
      fragmentShader: shaft.material.fragmentShader,
      uniforms: { aperture: { value: 0.11 }, natural: { value: 1 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  buddy.name = 'Buddy light';
  buddy.frustumCulled = buddy.visible = false;
  scene.add(buddy);
  const steady = [false, true].map((wink) => {
    const cone = buddy.clone();
    cone.name = wink ? 'Wink torch' : 'Bubbles torch';
    scene.add(cone);
    return cone;
  });
  // World positions in feet. Reuse the depth-tested cone geometry, with
  // denser slices for the two lights crossing the view sideways.
  function guideLamp(wink, source, target) {
    const cone = steady[Number(wink)];
    cone.visible = true;
    cone.position.copy(source);
    cone.scale.set(0.46, 0.46, 0.48);
    cone.lookAt(target);
  }
  function clearGuides() {
    for (const cone of steady) cone.visible = false;
  }
  function buddyLamp(source, hit) {
    buddy.visible = true;
    buddy.position.copy(source);
    buddy.lookAt(hit);
    buddy.scale.set(0.34, 0.34, 1);

    uniforms.buddyOn.value = 1;
    uniforms.buddyHit.value.copy(hit);
  }
  const deepSummer = new T.Color(0x174753);
  function conditions(sample) {
    uniforms.sky.value = sample?.light ?? 1;
    uniforms.haze.value = sample?.haze ?? 0;
    uniforms.swimHaze.value = sample?.swimHaze ?? 0;
    if (sample)
      uniforms.waterTint.value
        .setHex(sample.color)
        .lerp(deepSummer, sample.layer)
        .multiplyScalar(0.22 + 0.78 * sample.light);
  }
  function projectLamp(source, target, radius) {
    shaft.visible = true;
    shaft.position.copy(source);
    shaft.lookAt(target);
    uniforms.emitter.value.copy(source);
    uniforms.beam.value.subVectors(target, source).normalize();
    uniforms.aperture.value = radius;
  }
  function light(mode, night, first, close, vista = false, dark = night) {
    uniforms.shoreView.value = 0;
    below.dark.value = Number(dark);
    clearGuides();
    shaft.visible = buddy.visible = false;
    uniforms.buddyOn.value = 0;
    conditions(null);
    uniforms.aperture.value = 0;
    uniforms.vista.value = Number(vista);
    // The larger reflection plane is decorative and only for the story.
    sheet.scale.setScalar(vista ? 6 : 1);
    sheet.visible = mode !== 2 && !(vista && first);
    curtains.visible = mode !== 2 && !vista;
    uniforms.night.value = Number(night);
    uniforms.cutaway.value = Number(mode === 2);
    uniforms.natural.value = Number(mode === 1);
    uniforms.fade.value = first ? 1 : close ? 0.7 : 0;
  }
  pool(level);
  return {
    uniforms,
    rockMaterial,
    reflectShore,
    moonDirection: below.moon.value,
    lamp,
    pool,
    light,
    conditions,
    projectLamp,
    clearLamp() {
      shaft.visible = false;
      uniforms.aperture.value = 0;
    },
    buddyLamp,
    guideLamp,
    clearGuides,
    update,
    reconstruction,
  };
};
