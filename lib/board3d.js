// 3D-Spielbrett: frei gestaltete Landschaft im Umriss Bayerns (ohne Beschriftungen und Grenzlinien).
// Wiesen, Wälder, Seen, Hügel und Alpen; ein Wanderweg mit Steinplatten als Spielfelder,
// Dörfer mit Kirchturm, Wahrzeichen und grasende Tiere. Texturen, Bäume und Tiere stammen aus „Wolferlschlag“.
import { OrbitControls } from "./jsm/controls/OrbitControls.js";
import { GLTFLoader } from "./jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "./jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "./jsm/utils/BufferGeometryUtils.js";
import { maibaum, kruzifix } from "./proc.js";

export async function init(THREE, figs, D) {
  const stage = document.getElementById("stage");
  const SIZE = 100, DEPTH = SIZE * 2050 / 2075;
  const mob = matchMedia("(max-width:900px)").matches || matchMedia("(pointer:coarse)").matches;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ======================= Geländedaten =======================
  const [gImg, fImg] = await Promise.all([loadImg("map/gelaende.png"), loadImg("map/flur.png")]);
  const HW = gImg.width, HH = gImg.height, NPX = HW * HH, PXU = HW / SIZE;
  const gd = pixels(gImg), fd = pixels(fImg);
  const HG = new Float32Array(NPX), MK = new Uint8Array(NPX), FO = new Uint8Array(NPX), LID = new Uint8Array(NPX);
  for (let i = 0; i < NPX; i++) { HG[i] = (gd[i * 4] * 256 + gd[i * 4 + 1]) / 1000 - 4; MK[i] = gd[i * 4 + 2]; FO[i] = fd[i * 4]; LID[i] = fd[i * 4 + 1]; }
  const SEEN = await (await fetch("map/seen.json")).json();
  // Unter jedem Spielfeld eine kleine ebene Terrasse
  D.FPOS.forEach(([px, py]) => {
    const cx = px / 100 * HW - .5, cy = py / 100 * HH - .5, r0 = 1.7 * PXU, r1 = 3.4 * PXU;
    let t = 0, n = 0; for (let y = Math.floor(cy - r0); y <= cy + r0; y++) for (let x = Math.floor(cx - r0); x <= cx + r0; x++) if (x >= 0 && y >= 0 && x < HW && y < HH && Math.hypot(x - cx, y - cy) < r0) { t += HG[y * HW + x]; n++; }
    t = n ? t / n : 0;
    for (let y = Math.max(0, Math.floor(cy - r1)); y <= Math.min(HH - 1, cy + r1); y++) for (let x = Math.max(0, Math.floor(cx - r1)); x <= Math.min(HW - 1, cx + r1); x++) {
      const w = 1 - sstep(r0, r1, Math.hypot(x - cx, y - cy)); if (w > 0 && !LID[y * HW + x]) HG[y * HW + x] += (t - HG[y * HW + x]) * w;
    }
  });
  const gx = x => (x / SIZE + .5) * HW - .5, gz = z => (z / DEPTH + .5) * HH - .5;
  const hW = (x, z) => { // Höhe an Weltposition
    const X = Math.min(HW - 1.001, Math.max(0, gx(x))), Y = Math.min(HH - 1.001, Math.max(0, gz(z)));
    const x0 = X | 0, y0 = Y | 0, dx = X - x0, dy = Y - y0, i = y0 * HW + x0;
    return HG[i] * (1 - dx) * (1 - dy) + HG[i + 1] * dx * (1 - dy) + HG[i + HW] * (1 - dx) * dy + HG[i + HW + 1] * dx * dy;
  };
  const at = (A, x, z) => A[Math.min(HH - 1, Math.max(0, Math.round(gz(z)))) * HW + Math.min(HW - 1, Math.max(0, Math.round(gx(x))))];
  const P2 = (px, py) => [(px / 100 - .5) * SIZE, (py / 100 - .5) * DEPTH];
  const W3 = (px, py) => { const [x, z] = P2(px, py); return V(x, hW(x, z), z); };
  const slopeAt = (x, z) => Math.max(Math.abs(hW(x + .5, z) - hW(x - .5, z)), Math.abs(hW(x, z + .5) - hW(x, z - .5)));

  // ======================= Renderer, Licht, Himmel =======================
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  R.setPixelRatio(Math.min(devicePixelRatio, mob ? 1.6 : 2));
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.domElement.className = "map3d-canvas";
  stage.appendChild(R.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(mob ? 50 : 40, 1, .3, 500);
  cam.position.set(0, 95, 82);
  const ctl = new OrbitControls(cam, R.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.maxPolarAngle = 1.2; ctl.minDistance = 6; ctl.maxDistance = 170; ctl.screenSpacePanning = false;
  ctl.target.set(0, 0, 4);
  // Himmel als Umgebungslicht (immer sonnig)
  { const sky = new THREE.Scene(), sm = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.75,0.86,0.98), vec3(0.32,0.56,0.92), smoothstep(0.0,0.7,h)); c = mix(c, vec3(0.32,0.36,0.3), smoothstep(0.0,-0.3,h)); vec3 s = normalize(vec3(-0.5,0.75,0.4)); c += vec3(1.0,0.92,0.75) * pow(max(dot(normalize(vP), s), 0.0), 64.0) * 6.0; gl_FragColor = vec4(c,1.0); }" });
    sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), sm));
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(sky, .02).texture; pm.dispose(); }
  scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x3b4a2a, .55));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.position.set(-40, 62, 32); sun.castShadow = true;
  sun.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 200 });
  scene.add(sun, sun.target);

  // ======================= Texturen =======================
  const TL = new THREE.TextureLoader(), ANI = Math.min(8, R.capabilities.getMaxAnisotropy());
  const tx = (src, srgb = true, rep = true) => { const t = TL.load(src); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANI; return t; };
  const T = { gras: tx("tex/wiesenboden_color.jpg"), fels: tx("tex/fels_c.jpg"), moos: tx("tex/moosfels_c.jpg"), erde: tx("tex/erde_c.jpg"), sand: tx("tex/trail_c.jpg"),
    weg: tx("tex/grasspfad_c.jpg"), putz: tx("tex/putz_c.jpg"), ziegel: tx("tex/dachziegel_c.jpg"), schindel: tx("tex/schindeln_c.jpg"), holz: tx("tex/bretter_c.jpg"), mauer: tx("tex/mauer_c.jpg") };
  const tFlur = TL.load("map/flur.png"), tMask = TL.load("map/gelaende.png");
  [tFlur, tMask].forEach(t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; });

  // ======================= Gelände =======================
  const SEG = mob ? 300 : 440;
  const geo = new THREE.PlaneGeometry(SIZE, DEPTH, SEG, Math.round(SEG * DEPTH / SIZE)); geo.rotateX(-Math.PI / 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hW(p.getX(i), p.getZ(i)));
    const idx = geo.index.array, keep = [];
    for (let t = 0; t < idx.length; t += 3) { let ok = false; for (let k = 0; k < 3; k++) { const j = idx[t + k]; if (at(MK, p.getX(j), p.getZ(j)) > 8) { ok = true; break; } } if (ok) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
    geo.setIndex(keep); geo.computeVertexNormals(); }
  const GU = { tGras: { value: T.gras }, tFels: { value: T.fels }, tMoos: { value: T.moos }, tErde: { value: T.erde }, tSand: { value: T.sand }, tFlur: { value: tFlur }, tMask: { value: tMask }, uSize: { value: new THREE.Vector2(SIZE, DEPTH) } };
  const tMat = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
  tMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, GU);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
uniform sampler2D tGras, tFels, tMoos, tErde, tSand, tFlur, tMask; uniform vec2 uSize; varying vec3 vWP; varying vec3 vWN;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
vec3 tri(sampler2D t, vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z; }`)
      .replace("#include <map_fragment>", `
  vec2 fuv = vec2(vWP.x / uSize.x + 0.5, 0.5 - vWP.z / uSize.y);
  float mk = texture2D(tMask, fuv).b; if (mk < 0.0714) discard;
  vec4 fl = texture2D(tFlur, fuv);
  vec3 N = normalize(vWN); float slope = 1.0 - N.y, y = vWP.y;
  float nz = vn(vWP.xz * 0.3) * 0.65 + vn(vWP.xz * 1.3) * 0.35;
  // Wiese: Fototextur in zwei Maßstäben, dazu große helle und dunkle Flecken
  vec3 g = texture2D(tGras, vWP.xz * 0.75).rgb * 0.6 + texture2D(tGras, vWP.xz * 0.19 + 0.37).rgb * 0.4;
  g /= vec3(0.046, 0.0635, 0.0098);
  vec3 wiese = mix(vec3(0.13, 0.30, 0.045), vec3(0.24, 0.38, 0.06), smoothstep(0.25, 0.8, nz));
  vec3 col = wiese * mix(vec3(1.0), clamp(g, 0.4, 2.0), 0.7);
  // Felder im Flachland: Getreide und Acker als Flickenteppich
  vec2 cell = floor(vWP.xz * mat2(0.8, 0.6, -0.6, 0.8) * 0.55); float r = hh(cell + 3.1);
  float acker = step(0.84, r) * (1.0 - smoothstep(1.5, 3.0, y)) * (1.0 - smoothstep(0.08, 0.2, slope)) * (1.0 - fl.r);
  vec3 ac = r > 0.92 ? vec3(0.55, 0.45, 0.16) : vec3(0.22, 0.15, 0.08);
  ac *= 0.85 + 0.2 * sin(dot(vWP.xz, vec2(0.6, 0.8)) * 14.0);
  col = mix(col, ac * mix(vec3(1.0), clamp(g, 0.5, 1.6), 0.3), acker * 0.85);
  // Waldboden
  col = mix(col, vec3(0.09, 0.2, 0.05) * clamp(g, 0.6, 1.5), smoothstep(0.3, 0.8, fl.r) * 0.4);
  // Fels an steilen Hängen und im Gebirge, Moos weiter unten
  vec3 rock = mix(tri(tMoos, vWP, N, 0.45) / vec3(0.163, 0.157, 0.103) * vec3(0.26, 0.26, 0.21), tri(tFels, vWP, N, 0.5) / vec3(0.0687, 0.0523, 0.0376) * vec3(0.3, 0.29, 0.27), smoothstep(2.5, 5.0, y));
  float rockW = max(smoothstep(0.42, 0.66, slope) * smoothstep(1.5, 3.5, y), smoothstep(4.6, 6.2, y) * smoothstep(0.14, 0.34, slope));
  col = mix(col, rock, rockW);
  // Schnee auf den Gipfeln
  float sl = 5.5 + (nz - 0.5) * 1.3, snow = smoothstep(sl, sl + 0.6, y) * (1.0 - 0.55 * smoothstep(0.55, 0.85, slope));
  col = mix(col, vec3(0.86, 0.89, 0.95) * (0.93 + 0.08 * nz), snow);
  // Ufer und Seegrund
  float ufer = smoothstep(0.0, 0.5, fl.g * 255.0);
  col = mix(col, tri(tSand, vWP, N, 0.6) * vec3(1.0, 0.95, 0.85), ufer);
  // Erdkante am Rand des Bretts
  float rand = max(smoothstep(0.2, -0.8, y), 1.0 - smoothstep(0.1, 0.42, mk));
  col = mix(col, tri(tErde, vWP, N, 0.6) * mix(vec3(0.75, 0.62, 0.5), vec3(0.32, 0.24, 0.18), smoothstep(-0.5, -2.6, y)), rand);
  diffuseColor.rgb = col; float wSnow = snow;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.6, wSnow);");
  };
  const terrain = new THREE.Mesh(geo, tMat); terrain.receiveShadow = true; scene.add(terrain);
  // Unterseite (geschlossener Sockel, damit man nicht hindurchsieht)
  { const ug = new THREE.PlaneGeometry(SIZE, DEPTH, 80, 80); ug.rotateX(Math.PI / 2);
    const um = new THREE.MeshBasicMaterial({ color: 0x1a120b }); um.onBeforeCompile = sh => { sh.uniforms.tMask = { value: tMask }; sh.uniforms.uSize = GU.uSize;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vF;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvF = vec2(position.x / " + SIZE + ".0 + 0.5, 0.5 - position.z / " + DEPTH.toFixed(3) + ");");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tMask; varying vec2 vF;").replace("#include <color_fragment>", "#include <color_fragment>\nif (texture2D(tMask, vF).b < 0.0714) discard;"); };
    const under = new THREE.Mesh(ug, um); under.position.y = -2.95; scene.add(under); }

  // ======================= Seen =======================
  const waterMats = [], WT = { value: 0 };
  SEEN.forEach(s => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) if (LID[y * HW + x] === s.id) { const wx = ((x + .5) / HW - .5) * SIZE, wz = ((y + .5) / HH - .5) * DEPTH; x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz); }
    const g = new THREE.PlaneGeometry(x1 - x0 + 2, z1 - z0 + 2, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0x2a6d96, roughness: .06, metalness: .05, transparent: true, opacity: .86, envMapIntensity: 1.6 });
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { tFlur: { value: tFlur }, uSize: GU.uSize, uId: { value: s.id }, uT: WT });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tFlur; uniform vec2 uSize; uniform float uId, uT; varying vec3 vWP;")
        .replace("#include <color_fragment>", "#include <color_fragment>\nvec2 fu = vec2(vWP.x / uSize.x + 0.5, 0.5 - vWP.z / uSize.y); if (abs(texture2D(tFlur, fu).g * 255.0 - uId) > 0.5) discard;")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec2 q = vWP.xz * 3.0; vec3 wn = normalize(vec3(sin(q.x + uT * 1.3) * 0.05 + sin(q.y * 1.7 - uT) * 0.04, 1.0, cos(q.y + uT * 1.1) * 0.05 + sin(q.x * 1.3 + uT * 0.7) * 0.03)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }"); };
    const w = new THREE.Mesh(g, m); w.position.set((x0 + x1) / 2, s.level + .02, (z0 + z1) / 2); w.receiveShadow = true; scene.add(w); waterMats.push(m);
    s.wx = (x0 + x1) / 2; s.wz = (z0 + z1) / 2; s.r = Math.min(x1 - x0, z1 - z0) / 2;
  });


  // ======================= Wanderweg =======================
  const FP = D.FPOS.map(([px, py]) => W3(px, py));
  const curve = new THREE.CatmullRomCurve3(FP.map(p => p.clone()), false, "centripetal");
  const RP = curve.getSpacedPoints(1600);
  const routeDist = (x, z) => { let d = 1e9; for (let i = 0; i < RP.length; i += 2) { const p = RP[i]; const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
  { const WID = 1.05, pos = [], uvs = [], idx = []; let run = 0;
    RP.forEach((p, i) => {
      const a = RP[Math.max(0, i - 1)], b = RP[Math.min(RP.length - 1, i + 1)], t = V(b.x - a.x, 0, b.z - a.z).normalize(), n = V(-t.z, 0, t.x);
      if (i) run += p.distanceTo(RP[i - 1]);
      for (const s of [-1, 0, 1]) { const x = p.x + n.x * s * WID / 2, z = p.z + n.z * s * WID / 2; pos.push(x, hW(x, z) + .045, z); uvs.push(s * .5 + .5, run * .9); }
      if (i) { const k = (i - 1) * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    const c = document.createElement("canvas"); c.width = 64; c.height = 4; const x = c.getContext("2d"); const gr = x.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, "#000"); gr.addColorStop(.22, "#fff"); gr.addColorStop(.78, "#fff"); gr.addColorStop(1, "#000"); x.fillStyle = gr; x.fillRect(0, 0, 64, 4);
    const am = new THREE.CanvasTexture(c); am.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map: T.weg, alphaMap: am, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, color: 0xe8dcc4, side: THREE.DoubleSide });
    const path = new THREE.Mesh(g, m); path.receiveShadow = true; path.renderOrder = 1; scene.add(path); }

  // ======================= Belegung (damit nichts übereinander steht) =======================
  const blocked = [];
  FP.forEach(p => blocked.push({ x: p.x, z: p.z, r: 2.4 }));
  const inLand = (x, z, m = 175) => at(MK, x, z) >= m && hW(x, z) > .15;
  const free = (x, z, r, road = .8) => inLand(x, z) && !at(LID, x, z) && routeDist(x, z) > r + road && blocked.every(b => Math.hypot(b.x - x, b.z - z) > b.r + r);
  const rnd = mulberry(20270);

  // ======================= Steinplatten (Spielfelder) =======================
  await document.fonts.ready.catch(() => {});
  const PHC = { V: "#2f7fc0", E: "#d9a12a", W: "#7b63c9", B: "#8a8578", N: "#d0473f", A: "#2f9b72" };
  const stoneMat = new THREE.MeshStandardMaterial({ map: T.moos, color: 0xc9c4b8, roughness: .9 });
  const stoneMat2 = new THREE.MeshStandardMaterial({ map: T.mauer, color: 0xd8d2c6, roughness: .92 });
  const archMat = new THREE.MeshStandardMaterial({ map: T.mauer, color: 0xe6e0d4, roughness: .9 });
  const fieldObjs = [];
  function slab(r, seed) {
    const g = new THREE.CylinderGeometry(r, r * 1.05, .26, 11, 1); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + (Math.sin(a * 3 + seed) * .05 + Math.sin(a * 5 + seed * 2) * .04); if (Math.hypot(x, z) > .01) { p.setX(i, x * k); p.setZ(i, z * k); } p.setY(i, p.getY(i) + (p.getY(i) > 0 ? Math.sin(x * 3 + seed) * .015 : 0)); }
    g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.2, uv.getY(i) * r * 1.2);
    return g;
  }
  function engrave(sym, color, gold) {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    x.strokeStyle = color; x.lineWidth = 10; x.globalAlpha = .9; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.stroke();
    x.font = "800 150px 'CSU Schrift',Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.globalAlpha = .55; x.fillStyle = "#000"; x.fillText(sym, 134, 142);
    x.globalAlpha = 1; x.fillStyle = gold ? "#f2c14e" : color; x.fillText(sym, 128, 136);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI; return t;
  }
  D.LAY.forEach((k, i) => {
    const p = FP[i], gi = D.GATES.findIndex(g => g.at === i), big = gi >= 0 || k === "S" || k === "Z", r = big ? 1.3 : .98;
    const grp = new THREE.Group(); grp.position.copy(p);
    const s = new THREE.Mesh(slab(r, i * 1.7), i % 3 ? stoneMat : stoneMat2); s.position.y = .1; s.rotation.y = i; s.castShadow = s.receiveShadow = true; grp.add(s);
    const sym = { S: "▶", q: "?", t: "§", e: "!", j: "☎", g: "✓", Z: "★" }[k];
    const col = k === "S" || k === "Z" ? "#e8a33c" : gi >= 0 ? "#1f8ee0" : PHC[D.phaseOf(i)];
    const top = new THREE.Mesh(new THREE.CircleGeometry(r * .82, 40), new THREE.MeshStandardMaterial({ map: engrave(sym, col, k === "S" || k === "Z"), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -1 }));
    top.rotation.x = -Math.PI / 2; top.position.y = .245; top.receiveShadow = true; grp.add(top);
    if (gi >= 0 || k === "Z") { // Torbogen aus Stein über dem Weg
      const a = RP[Math.round(i / (FP.length - 1) * (RP.length - 1))], j = Math.round(i / (FP.length - 1) * (RP.length - 1)), b = RP[Math.min(RP.length - 1, j + 3)], c2 = RP[Math.max(0, j - 3)];
      const yaw = Math.atan2(b.x - c2.x, b.z - c2.z); const arch = new THREE.Group(); arch.rotation.y = yaw;
      const pil = box(.34, 2.0, .38, 1.6); [-1, 1].forEach(sx => { const m = new THREE.Mesh(pil, archMat); m.position.set(sx * 1.55, 0, 0); m.castShadow = true; arch.add(m); });
      const tg = new THREE.TorusGeometry(1.55, .2, 10, 28, Math.PI), tuv = tg.attributes.uv; for (let q = 0; q < tuv.count; q++) tuv.setXY(q, tuv.getX(q) * 7, tuv.getY(q) * 1.2);
      const bow = new THREE.Mesh(tg, archMat); bow.position.y = 2.0; bow.castShadow = true; arch.add(bow);
      const key = new THREE.Mesh(new THREE.BoxGeometry(.34, .42, .46), new THREE.MeshStandardMaterial({ color: k === "Z" ? 0xf2c14e : 0x5cc4ff, emissive: k === "Z" ? 0x8a5a00 : 0x0080c9, emissiveIntensity: .9, roughness: .4 }));
      key.position.y = 3.55; arch.add(key); grp.add(arch); if (gi >= 0) grp.userData.ring = key;
    }
    scene.add(grp); fieldObjs.push(grp);
  });
  const hot = new THREE.Mesh(new THREE.TorusGeometry(1.45, .07, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 })); hot.rotation.x = Math.PI / 2; scene.add(hot);

  // ======================= Bausteine für Häuser und Wahrzeichen =======================
  const MAT = {
    putz: new THREE.MeshStandardMaterial({ map: T.putz, color: 0xfff8ee, roughness: .95 }),
    gelb: new THREE.MeshStandardMaterial({ map: T.putz, color: 0xffe2a6, roughness: .95 }),
    ziegel: new THREE.MeshStandardMaterial({ map: T.ziegel, color: 0xffffff, roughness: .85 }),
    schindel: new THREE.MeshStandardMaterial({ map: T.schindel, color: 0x9a8f86, roughness: .9 }),
    holz: new THREE.MeshStandardMaterial({ map: T.holz, color: 0xffffff, roughness: .9 }),
    mauer: new THREE.MeshStandardMaterial({ map: T.mauer, color: 0xe8e2d6, roughness: .92 }),
    fenster: new THREE.MeshStandardMaterial({ color: 0x23303a, roughness: .25, metalness: .2 }),
    laden: new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: .7 }),
    kupfer: new THREE.MeshStandardMaterial({ color: 0x4f8f72, roughness: .5, metalness: .35 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: .3, metalness: .9 }),
    blau: new THREE.MeshStandardMaterial({ color: 0x5a6f84, roughness: .55, metalness: .2 }),
  };
  const BATCH = {}; // Material → Geometrien (werden am Ende zusammengeführt)
  const add = (mk, g, m4) => { g = g.index ? g : g; if (m4) g.applyMatrix4(m4); (BATCH[mk] = BATCH[mk] || []).push(g); };
  const M4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s));
  function box(w, h, d, k = 1.1) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] * k, uv.getY(i) * dims[f][1] * k); } return g; }
  function roof(L, W, Hr, o = .12, k = 1.3) { // Satteldach entlang X, Traufe bei y=0
    const l = L / 2 + o, w = W / 2 + o, sl = Math.hypot(w, Hr);
    const P = [-l, 0, w, l, 0, w, l, Hr, 0, -l, Hr, 0, l, 0, -w, -l, 0, -w, -l, Hr, 0, l, Hr, 0, -l + o, 0, w - o, -l + o, Hr, 0, -l + o, 0, -w + o, l - o, 0, -w + o, l - o, Hr, 0, l - o, 0, w - o];
    const U = [0, 0, 2 * l * k, 0, 2 * l * k, sl * k, 0, sl * k, 0, 0, 2 * l * k, 0, 2 * l * k, sl * k, 0, sl * k, 0, 0, .5, 1, 1, 0, 0, 0, .5, 1, 1, 0];
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]); g.computeVertexNormals(); return g; }
  function gableGeo(L, W, Hr) { const g = roof(L, W, Hr, 0); g.setIndex([8, 9, 10, 11, 12, 13]); return g; }
  function onion(r) { const pts = [[0, 0], [r * .55, 0], [r * .9, r * .5], [r, r * .95], [r * .8, r * 1.5], [r * .35, r * 1.95], [r * .12, r * 2.3], [r * .08, r * 2.7], [0, r * 2.8]].map(([a, b]) => new THREE.Vector2(a, b)); return new THREE.LatheGeometry(pts, 16); }
  const ground = (x, z, rad) => { let m = 1e9; for (const [dx, dz] of [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]]) m = Math.min(m, hW(x + dx, z + dz)); return m - .04; };
  function house(x, z, ry, s = 1, kind = 0) {
    const w = (.95 + rnd() * .35) * s, d = (.75 + rnd() * .2) * s, h = (.62 + rnd() * .18) * s, y = ground(x, z, w * .6), m = M4(x, y, z, ry);
    const wallM = kind === 1 ? "holz" : rnd() < .2 ? "gelb" : "putz";
    add(wallM, box(w, h, d), m);
    add(rnd() < .75 ? "ziegel" : "schindel", (() => { const g = roof(w, d, d * .62); g.translate(0, h, 0); return g; })(), m);
    add(wallM, (() => { const g = gableGeo(w, d, d * .62); g.translate(0, h, 0); return g; })(), m);
    // Fenster mit grünen Läden auf den Längsseiten
    const nw = Math.max(2, Math.round(w / .32));
    for (let i = 0; i < nw; i++) for (const sd of [1, -1]) {
      const fx = -w / 2 + (i + .5) * w / nw; const gf = new THREE.BoxGeometry(.14 * s, .18 * s, .02); gf.translate(fx, h * .55, sd * (d / 2 + .005)); add("fenster", gf, m);
      if (kind !== 1) for (const lx of [-1, 1]) { const gl = new THREE.BoxGeometry(.05 * s, .18 * s, .02); gl.translate(fx + lx * .1 * s, h * .55, sd * (d / 2 + .008)); add("laden", gl, m); }
    }
  }
  function church(x, z, ry, s = 1, twin = false) {
    const y = ground(x, z, 1.2 * s), m = M4(x, y, z, ry, s);
    add("putz", box(1.7, .95, .95), m); add("ziegel", (() => { const g = roof(1.7, .95, .6); g.translate(0, .95, 0); return g; })(), m); add("putz", (() => { const g = gableGeo(1.7, .95, .6); g.translate(0, .95, 0); return g; })(), m);
    for (const tz of twin ? [-.3, .3] : [0]) {
      const tw = twin ? .42 : .5; const tg = box(tw, 2.1, tw); tg.translate(-1.05, 0, tz); add("putz", tg, m);
      const on = onion(tw * .55); on.translate(-1.05, 2.1, tz); add("kupfer", on, m);
      const cr = new THREE.BoxGeometry(.03, .34, .03); cr.translate(-1.05, 2.1 + tw * 1.54 + .17, tz); add("gold", cr, m); const cr2 = new THREE.BoxGeometry(.16, .03, .03); cr2.translate(-1.05, 2.1 + tw * 1.54 + .24, tz); add("gold", cr2, m);
      for (const f of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const c = new THREE.CylinderGeometry(.11, .11, .02, 16); c.rotateX(Math.PI / 2); c.rotateY(Math.atan2(f[0], f[1])); c.translate(-1.05 + f[0] * (tw / 2 + .01), 1.75, tz + f[1] * (tw / 2 + .01)); add("fenster", c, m); }
    }
    for (let i = 0; i < 4; i++) for (const sd of [1, -1]) { const gf = new THREE.BoxGeometry(.14, .4, .02); gf.translate(-.5 + i * .4, .5, sd * .48); add("fenster", gf, m); }
  }

  // ======================= Dörfer am Weg =======================
  const tangentAt = i => { const j = Math.round(i / (FP.length - 1) * (RP.length - 1)), b = RP[Math.min(RP.length - 1, j + 4)], a = RP[Math.max(0, j - 4)]; return V(b.x - a.x, 0, b.z - a.z).normalize(); };
  let villages = 0;
  for (let i = 1; i < FP.length - 1; i++) {
    if (i % 2 && i % 3) continue;
    const t = tangentAt(i), n = V(-t.z, 0, t.x);
    let done = false;
    for (const dist of [3.6, 4.4, 5.3]) for (const side of [1, -1]) {
      if (done) break;
      const cx = FP[i].x + n.x * side * dist + t.x * (rnd() - .5) * 2, cz = FP[i].z + n.z * side * dist + t.z * (rnd() - .5) * 2;
      if (!free(cx, cz, 1.6, .6) || slopeAt(cx, cz) > .5) continue;
      blocked.push({ x: cx, z: cz, r: 1.9 }); villages++;
      const face = Math.atan2(-n.x * side, -n.z * side);
      if (i % 4 === 0) church(cx, cz, face + Math.PI / 2, 1);
      const nh = 3 + Math.floor(rnd() * 3);
      for (let h = 0; h < nh; h++) { const a = (h / nh) * Math.PI * 2 + rnd() * .6, rr = 1.25 + rnd() * .4, hx = cx + Math.cos(a) * rr, hz = cz + Math.sin(a) * rr; if (routeDist(hx, hz) < 1.4 || at(LID, hx, hz)) continue; house(hx, hz, face + Math.round(rnd() * 3) * Math.PI / 2 + (rnd() - .5) * .3, .95, rnd() < .25 ? 1 : 0); }
      done = true;
    }
  }

  // ======================= Wahrzeichen =======================
  const anim = []; // Dinge, die sich bewegen
  const herdHomes = { kuh: [], ziege: [], pferd: [], schaf: [] };
  const placeNear = (px, py, r, tries = 60) => { const [x0, z0] = P2(px, py); for (let k = 0; k < tries; k++) { const a = k * 2.4, d = k * .35, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; if (free(x, z, r, 1) && slopeAt(x, z) < .7) return [x, z]; } return null; };
  const towardRoute = (x, z) => { let best = RP[0], d = 1e9; for (const p of RP) { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) { d = e; best = p; } } return Math.atan2(best.x - x, best.z - z); };
  const BUILD = {
    castle(x, z, ry) { const y = ground(x, z, 1.4), m = M4(x, y, z, ry, 1.25);
      const rk = new THREE.CylinderGeometry(1.3, 1.6, .5, 9); rk.translate(0, .1, 0); add("mauer", rk, m);
      add("putz", (() => { const g = box(2.0, 1.2, 1.0); g.translate(0, .35, 0); return g; })(), m);
      add("blau", (() => { const g = roof(2.0, 1.0, .55); g.translate(0, 1.55, 0); return g; })(), m);
      add("putz", (() => { const g = gableGeo(2.0, 1.0, .55); g.translate(0, 1.55, 0); return g; })(), m);
      add("putz", (() => { const g = box(.7, 2.0, .7); g.translate(.45, .35, -.1); return g; })(), m);
      add("blau", (() => { const g = new THREE.ConeGeometry(.55, .8, 4); g.rotateY(Math.PI / 4); g.translate(.45, 2.75, -.1); return g; })(), m);
      for (const [tx_, tz_, th] of [[-1.05, .55, 2.0], [1.05, .55, 1.7], [-1.05, -.55, 1.8], [1.05, -.55, 2.3], [-.35, .6, 2.6]]) {
        const c = new THREE.CylinderGeometry(.2, .22, th, 14); c.translate(tx_, .35 + th / 2, tz_); add("putz", c, m);
        const k = new THREE.ConeGeometry(.27, .7, 14); k.translate(tx_, .35 + th + .35, tz_); add("blau", k, m);
        const f = new THREE.BoxGeometry(.08, .14, .02); f.translate(tx_, .35 + th * .7, tz_ + .21); add("fenster", f, m);
      }
      for (let i = 0; i < 5; i++) for (const sd of [1, -1]) { const f = new THREE.BoxGeometry(.12, .2, .02); f.translate(-.7 + i * .35, 1.0, sd * .51); add("fenster", f, m); }
      return 2.2; },
    church(x, z, ry) { church(x, z, ry, 1.25, true); return 2; },
    maibaum(x, z) { const g = maibaum(THREE); g.scale.setScalar(1.5); g.position.set(x, ground(x, z, .3), z); g.traverse(o => { o.castShadow = true; }); scene.add(g); return .8; },
    kruzifix(x, z, ry) { const g = kruzifix(THREE); g.scale.setScalar(1.3); g.rotation.y = ry; g.position.set(x, ground(x, z, .3), z); g.traverse(o => { o.castShadow = true; }); scene.add(g); return .7; },
    circus_tent(x, z, ry) { // Bierzelt mit weiß-blauen Bahnen
      const c = document.createElement("canvas"); c.width = 256; c.height = 64; const q = c.getContext("2d"); for (let i = 0; i < 16; i++) { q.fillStyle = i % 2 ? "#ffffff" : "#2a7fc9"; q.fillRect(i * 16, 0, 16, 64); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const mm = new THREE.MeshStandardMaterial({ map: t, roughness: .8, side: THREE.DoubleSide });
      const g = new THREE.Group(); g.position.set(x, ground(x, z, 1.5), z); g.rotation.y = ry;
      const w = new THREE.Mesh(box(2.8, .8, 1.6, .5), mm); const rf = new THREE.Mesh(roof(2.8, 1.6, .75, .1, .5), mm); rf.position.y = .8; const gb = new THREE.Mesh(gableGeo(2.8, 1.6, .75), MAT.putz); gb.position.y = .8;
      g.add(w, rf, gb); g.traverse(o => { o.castShadow = o.receiveShadow = true; });
      const fl = new THREE.Mesh(new THREE.BoxGeometry(.02, .3, .45), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide })); fl.position.set(0, 2.05, 0); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .6), MAT.putz); pole.position.y = 1.75; g.add(fl, pole);
      anim.push(tm => { fl.rotation.y = Math.sin(tm * 2.3) * .25; }); scene.add(g); return 1.8; },
    ferris_wheel(x, z, ry) { const g = new THREE.Group(); g.position.set(x, ground(x, z, 1), z); g.rotation.y = ry;
      const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: .4, metalness: .3 });
      [-1, 1].forEach(s => { const a = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 2.6), white); a.position.set(s * .7, 1.2, .25); a.rotation.z = s * .28; g.add(a); const b = a.clone(); b.position.z = -.25; g.add(b); });
      const wheel = new THREE.Group(); wheel.position.y = 2.4; g.add(wheel);
      for (const zz of [-.18, .18]) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, .04, 6, 40), white); r.position.z = zz; wheel.add(r); }
      const cols = [0xd94a3a, 0xe8b23c, 0x2a7fc9, 0x3d8f4a]; const gond = [];
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.5, .03), white); sp.position.set(Math.sin(a) * .75, Math.cos(a) * .75, 0); sp.rotation.z = -a; wheel.add(sp);
        const gd_ = new THREE.Mesh(new THREE.BoxGeometry(.22, .2, .3), new THREE.MeshStandardMaterial({ color: cols[i % 4], roughness: .5 })); gd_.position.set(Math.sin(a) * 1.5, Math.cos(a) * 1.5 - .12, 0); wheel.add(gd_); gond.push(gd_); }
      g.traverse(o => { o.castShadow = true; }); scene.add(g);
      anim.push(tm => { wheel.rotation.z = tm * .25; gond.forEach(o => { o.rotation.z = -wheel.rotation.z; }); }); return 1.7; },
    classical_building(x, z, ry) { const y = ground(x, z, 1.4), m = M4(x, y, z, ry, 1.1);
      add("mauer", box(3.0, .3, 1.8), m); add("mauer", (() => { const g = box(2.7, .2, 1.5); g.translate(0, .3, 0); return g; })(), m);
      for (let i = 0; i < 8; i++) for (const sd of [-1, 1]) { const c = new THREE.CylinderGeometry(.07, .08, 1.0, 12); c.translate(-1.2 + i * .343, 1.0, sd * .6); add("putz", c, m); }
      add("putz", (() => { const g = box(2.6, .9, .9); g.translate(0, .5, 0); return g; })(), m);
      add("putz", (() => { const g = box(2.75, .16, 1.42); g.translate(0, 1.5, 0); return g; })(), m);
      add("blau", (() => { const g = roof(2.75, 1.42, .35, .04); g.translate(0, 1.66, 0); return g; })(), m); add("putz", (() => { const g = gableGeo(2.75, 1.42, .35); g.translate(0, 1.66, 0); return g; })(), m);
      return 1.9; },
    mountain_cableway(x, z) { // Bergbahn: Talstation hier, Bergstation am höchsten Punkt in der Nähe
      let bx = x, bz = z, bh = hW(x, z); for (let k = 0; k < 80; k++) { const a = k * 2.4, d = 1 + k * .1, qx = x + Math.cos(a) * d, qz = z + Math.sin(a) * d, qh = hW(qx, qz); if (qh > bh && inLand(qx, qz, 190) && routeDist(qx, qz) > 1.5) { bh = qh; bx = qx; bz = qz; } }
      const st = (sx, sz) => { const y = ground(sx, sz, .5), ry = Math.atan2(bx - x, bz - z); add("holz", box(.8, .55, .6), M4(sx, y, sz, ry)); add("schindel", (() => { const g = roof(.8, .6, .3); g.translate(0, .55, 0); return g; })(), M4(sx, y, sz, ry)); return V(sx, y + .5, sz); };
      const A = st(x, z), B = st(bx, bz); const cab = new THREE.Line(new THREE.BufferGeometry().setFromPoints([A, B]), new THREE.LineBasicMaterial({ color: 0x222222 })); scene.add(cab);
      const gnd = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .26), new THREE.MeshStandardMaterial({ color: 0xd23a2a, roughness: .4 })); gnd.castShadow = true; scene.add(gnd);
      anim.push(tm => { const u = (Math.sin(tm * .15) + 1) / 2; gnd.position.lerpVectors(A, B, u); gnd.position.y -= .22; }); return 1; },
    sailboat(x, z) { // Segelboot auf dem nächstgelegenen See
      let s = SEEN[0], d = 1e9; SEEN.forEach(q => { const e = Math.hypot(q.wx - x, q.wz - z); if (e < d) { d = e; s = q; } }); if (!s) return 0;
      const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.CylinderGeometry(.14, .08, .9, 10, 1), MAT.holz); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, .6); g.add(hull);
      const sail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([V(0, .05, -.3), V(0, 1.0, .05), V(0, .05, .3)]), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })); sail.geometry.computeVertexNormals(); g.add(sail);
      g.traverse(o => { o.castShadow = true; }); scene.add(g); const ph = rnd() * 6;
      anim.push(tm => { const a = tm * .05 + ph, rr = s.r * .45; g.position.set(s.wx + Math.cos(a) * rr, s.level + .06 + Math.sin(tm * 1.7 + ph) * .02, s.wz + Math.sin(a) * rr); g.rotation.y = -a; g.rotation.z = Math.sin(tm * 1.3 + ph) * .06; }); return 0; },
    cow: "kuh", goat: "ziege", horse: "pferd", pig: "kuh", deer: "pferd",
  };
  BUILD.passenger_ship = BUILD.sailboat;
  D.MARKS.forEach((mk, i) => {
    const b = BUILD[mk[0]]; if (!b) return;
    const [px, py] = D.MP[i];
    if (typeof b === "string") { const q = placeNear(px, py, 1.5); if (q) herdHomes[b].push(q); return; }
    if (mk[0] === "sailboat" || mk[0] === "passenger_ship") { const [x, z] = P2(px, py); b(x, z); return; }
    const q = placeNear(px, py, mk[0] === "maibaum" || mk[0] === "kruzifix" ? .6 : 1.7); if (!q) return;
    const r = b(q[0], q[1], towardRoute(q[0], q[1])); if (r) blocked.push({ x: q[0], z: q[1], r });
  });
  // Alles Statische zu wenigen großen Meshes zusammenfassen
  for (const k in BATCH) { const list = BATCH[k].map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(a)) n.deleteAttribute(a); if (!n.attributes.normal) n.computeVertexNormals(); return n; });
    const mg = mergeGeometries(list, false); if (!mg) continue; const mesh = new THREE.Mesh(mg, MAT[k]); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); }

  const SPEC = { kuh: { s: .62, v: .32, f: 1.3, n: mob ? 3 : 4, herd: mob ? 2 : 3 }, schaf: { s: .7, v: .35, f: 1.8, n: mob ? 2 : 3, herd: mob ? 3 : 4 }, ziege: { s: .7, v: .4, f: 1.9, n: mob ? 1 : 2, herd: 3 }, pferd: { s: .52, v: .5, f: 1.2, n: mob ? 1 : 2, herd: 2 } };
  const beasts = [];
  const zone = { kuh: (x, z) => z > -5 && hW(x, z) < 3.8, schaf: (x, z) => z < -2 && hW(x, z) < 4, ziege: (x, z) => z > 22 && hW(x, z) > 2.2, pferd: (x, z) => z > -15 && hW(x, z) < 3.5 };
  for (const k in herdHomes) { while (herdHomes[k].length < SPEC[k].n) { for (let t = 0; t < 1500; t++) { const x = (rnd() - .5) * SIZE * .9, z = (rnd() - .5) * DEPTH * .9; if (zone[k](x, z) && free(x, z, 2.2, 1.2) && at(FO, x, z) < 70 && slopeAt(x, z) < .5) { herdHomes[k].push([x, z]); break; } } if (herdHomes[k].length < SPEC[k].n) break; } herdHomes[k] = herdHomes[k].slice(0, SPEC[k].n); }
  for (const k in herdHomes) herdHomes[k].forEach(([x, z]) => blocked.push({ x, z, r: 2.4 }));

  // ======================= Bäume (Bilder der Poly-Haven-Bäume aus Wolferlschlag) =======================
  const trees = await (await fetch("map/baeume.json")).json(), FERN = await (await fetch("tex/baeume_fern.json")).json();
  const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Sx = new THREE.Vector3();
  function treeKind(name, list, height, tint) {
    const f = FERN[name], g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0);
    const m = new THREE.MeshStandardMaterial({ map: tx(`tex/${name}_fern_color.jpg`, true, false), alphaMap: tx(`tex/${name}_fern_alpha.jpg`, false, false), alphaTest: .5, side: THREE.DoubleSide, roughness: .85, color: tint });
    m.alphaToCoverage = true;
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const mesh = new THREE.InstancedMesh(g, m, list.length); g.setAttribute("aT", inst);
    const Hm = Math.max(...f.info.map(q => q.hw * 2));
    list.forEach(([x, z, s], i) => {
      const vi = Math.floor(hash(x, z) * f.info.length), q = f.info[vi], sc = height / Hm * s;
      Sx.setScalar(q.hw * 2 * sc); Mx.compose(V(x, hW(x, z) + (q.cy - q.hw) * sc, z), Qx, Sx); mesh.setMatrixAt(i, Mx);
      inst.setXYZ(i, q.start, q.n, hash(z, x) * 6.283);
    });
    m.onBeforeCompile = sh => {
      sh.uniforms.uAt = { value: new THREE.Vector3(f.spalten, f.zeilen, 0) };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aT; uniform vec3 uAt; vec3 bbC, bbR, bbU, bbF, fh; float bbS;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>
  bbC = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; bbS = length(instanceMatrix[0].xyz);
  vec3 toC = cameraPosition - bbC; bbF = normalize(toC); fh = normalize(vec3(toC.x, 0.0, toC.z) + 1e-5);
  bbR = normalize(cross(vec3(0.0, 1.0, 0.0), fh)); bbU = normalize(mix(vec3(0.0, 1.0, 0.0), cross(bbF, bbR), 0.4));
  float az = atan(toC.x, toC.z), k = aT.x + mod(floor((az - aT.z) / 6.2832 * aT.y + 0.5), aT.y);
  vec2 tile = uv / uAt.xy + vec2(mod(k, uAt.x) / uAt.x, floor(k / uAt.x) / uAt.y);
  vMapUv = tile; vAlphaMapUv = tile;`)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
        .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalize(mat3(viewMatrix) * normalize(fh * 0.6 + vec3(0.0, 1.0, 0.0)));")
        .replace("#include <project_vertex>", "vec4 mvPosition = viewMatrix * vec4(bbC + (bbR * position.x + bbU * position.y) * bbS, 1.0); gl_Position = projectionMatrix * mvPosition;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\ndiffuseColor.a = clamp(diffuseColor.a * 2.4, 0.0, 1.0);").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= vec3(1.5, 2.2, 1.25);");
    };
    mesh.frustumCulled = false; scene.add(mesh); return mesh;
  }
  const nad = [], laub = [];
  trees.forEach(([px, py, s, k]) => { const [x, z] = P2(px, py); if (!free(x, z, .45, .9)) return; (k ? nad : laub).push([x, z, s]); });
  treeKind("tanne", nad, 2.4, 0xd8e8c8); treeKind("krone", laub, 2.2, 0xffffff);

  // ======================= Tiere (Microsoft Rocketbox, aus Wolferlschlag) mit berechnetem Gang =======================
  (async () => {
    const L = new GLTFLoader();
    for (const k of ["kuh", "schaf", "pferd", "ziege"]) {
      if (!herdHomes[k].length) continue;
      let gl; try { gl = await L.loadAsync(`tiere/${k}.json`); } catch (e) { console.warn("Tier fehlt", k, e); continue; }
      const proto = gl.scene; proto.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.envMapIntensity = .6; } } });
      const rig = analyseRig(proto);
      herdHomes[k].forEach(([hx, hz]) => { for (let i = 0, t = 0; i < SPEC[k].herd && t < 40; t++) { const a = rnd() * 6.28, d = rnd() * 1.8; const x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d; if (!inLand(x, z) || at(LID, x, z) || beasts.some(o => Math.hypot(o.o.position.x - x, o.o.position.z - z) < 1.2)) continue; beasts.push(makeBeast(k, proto, rig, x, z, hx, hz)); i++; } });
    }
  })();
  function bonesOf(root) { const B = {}; root.traverse(o => { if (o.isBone) { const n = o.name.replace(/^[a-z]+_/, ""); B[n] = o; } }); return B; }
  function analyseRig(root) { // Drehachsen der Gelenke ausprobieren: welche Achse schwingt das Bein nach vorn, senkt den Kopf, wedelt den Schwanz
    root.updateMatrixWorld(true); const B = bonesOf(root), axes = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], tmp = V(0, 0, 0);
    const probe = (bone, tip, measure) => { const q0 = bone.quaternion.clone(); let best = null;
      tip.getWorldPosition(tmp); const p0 = root.worldToLocal(tmp.clone());
      for (const ax of axes) { bone.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax, .3)); root.updateMatrixWorld(true); tip.getWorldPosition(tmp); const d = root.worldToLocal(tmp.clone()).sub(p0); const v = measure(d); if (!best || Math.abs(v) > Math.abs(best.v)) best = { ax, v }; }
      bone.quaternion.copy(q0); root.updateMatrixWorld(true); return { ax: best.ax.clone(), s: Math.sign(best.v) || 1 }; };
    const leg = (a, b, tip) => B[a] && B[tip] ? { u: probe(B[a], B[tip], d => d.z), l: B[b] ? probe(B[b], B[tip], d => d.y) : null } : null;
    return { legs: { LH: leg("L_Thigh", "L_Calf", "L_Toe0"), RH: leg("R_Thigh", "R_Calf", "R_Toe0"), LF: leg("L_UpperArm", "L_Forearm", "L_Finger0"), RF: leg("R_UpperArm", "R_Forearm", "R_Finger0") },
      neck: B.Neck && B.Head ? probe(B.Neck, B.Head, d => -d.y) : null, tail: B.Tail1 && B.Tail3 ? probe(B.Tail1, B.Tail3, d => d.x) : null };
  }
  function makeBeast(k, proto, rig, x, z, hx, hz) {
    const o = SkeletonUtils.clone(proto); o.scale.setScalar(SPEC[k].s); o.position.set(x, hW(x, z), z); o.rotation.y = rnd() * 6.28; scene.add(o);
    const B = bonesOf(o), rest = {}; for (const n in B) rest[n] = B[n].quaternion.clone();
    return { k, o, B, rest, rig, hx, hz, mode: "graze", t: 2 + rnd() * 6, ph: rnd(), g: 1, tx: x, tz: z, yaw: o.rotation.y };
  }
  const qa = new THREE.Quaternion();
  const turnB = (bt, bone, r, j) => { if (!bone || !j) return; bone.quaternion.copy(bt.rest[bone.name.replace(/^[a-z]+_/, "")]).multiply(qa.setFromAxisAngle(j.ax, j.s * r)); };
  function stepBeast(bt, dt, tm) {
    const sp = SPEC[bt.k]; bt.t -= dt;
    if (bt.mode === "walk") {
      const dx = bt.tx - bt.o.position.x, dz = bt.tz - bt.o.position.z, d = Math.hypot(dx, dz);
      if (d < .15 || bt.t < 0) { bt.mode = rnd() < .7 ? "graze" : "idle"; bt.t = 3 + rnd() * 8; }
      else { const want = Math.atan2(dx, dz); let dy = want - bt.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); bt.yaw += dy * Math.min(1, dt * 2.5);
        const v = sp.v * Math.max(0, Math.cos(dy)); bt.o.position.x += Math.sin(bt.yaw) * v * dt; bt.o.position.z += Math.cos(bt.yaw) * v * dt; bt.ph += dt * sp.f; }
    } else if (bt.t < 0) {
      bt.mode = "walk"; bt.t = 12; for (let k = 0; k < 20; k++) { const a = rnd() * 6.28, d = .5 + rnd() * 2.2, x = bt.hx + Math.cos(a) * d, z = bt.hz + Math.sin(a) * d; if (inLand(x, z) && !at(LID, x, z) && routeDist(x, z) > 1.3 && beasts.every(o => o === bt || Math.hypot(o.tx - x, o.tz - z) > 1.1)) { bt.tx = x; bt.tz = z; break; } }
    }
    bt.o.rotation.y = bt.yaw; bt.o.position.y = hW(bt.o.position.x, bt.o.position.z);
    const walking = bt.mode === "walk" ? 1 : 0; bt.w = (bt.w || 0) + (walking - (bt.w || 0)) * Math.min(1, dt * 4);
    bt.g += ((bt.mode === "graze" ? 1 : 0) - bt.g) * Math.min(1, dt * 1.5);
    const L = bt.rig.legs, ph = bt.ph * Math.PI * 2, A = .42 * bt.w;
    const off = { LH: 0, LF: .25, RH: .5, RF: .75 };
    for (const n of ["LH", "LF", "RH", "RF"]) { const j = L[n]; if (!j) continue; const a = ph + off[n] * Math.PI * 2;
      const up = { LH: "L_Thigh", RH: "R_Thigh", LF: "L_UpperArm", RF: "R_UpperArm" }[n], lo = { LH: "L_Calf", RH: "R_Calf", LF: "L_Forearm", RF: "R_Forearm" }[n];
      turnB(bt, bt.B[up], Math.sin(a) * A, j.u); turnB(bt, bt.B[lo], Math.max(0, Math.cos(a)) * A * 1.1, j.l); }
    const nk = bt.rig.neck; if (nk) { const r = bt.g * .55 + Math.sin(tm * .7 + bt.ph * 9) * .05 * (1 - bt.g); turnB(bt, bt.B.Neck, r, nk); if (bt.B.Neck1) turnB(bt, bt.B.Neck1, r * .6, nk); if (bt.B.Head) turnB(bt, bt.B.Head, bt.g * .25 + Math.sin(tm * 3 + bt.ph * 5) * .06 * bt.g, nk); }
    const tl = bt.rig.tail; if (tl) { const r = Math.sin(tm * 2.1 + bt.ph * 7) * .35; turnB(bt, bt.B.Tail1, r, tl); if (bt.B.Tail2) turnB(bt, bt.B.Tail2, r * .8, tl); }
  }

  // ======================= Spielfiguren =======================
  const pawns = [];
  function makePawn(f, color) {
    const g = new THREE.Group(), puck = new THREE.Mesh(new THREE.CylinderGeometry(.36, .4, .1, 32), new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .2 }));
    puck.position.y = .05; g.add(puck); const body = figs[f].clone(true); body.visible = true; g.add(body);
    let fan = null; body.traverse(o => { if (/fan/i.test(o.name)) fan = o; o.castShadow = true; });
    g.scale.setScalar(2.0); scene.add(g); return { g, fan, f, color };
  }
  let state = null;
  const tgt = (i, k, n) => { const p = FP[i].clone(); if (n > 1) { const a = k / n * Math.PI * 2; p.x += Math.cos(a) * .55; p.z += Math.sin(a) * .55; } p.y += .25; return p; };

  // ======================= Kamera =======================
  let mode = "follow", userBusy = false, tween = null;
  ctl.addEventListener("start", () => { userBusy = true; });
  const look = new THREE.Vector3();
  const cur = () => state ? pawns[state.cur]?.g.position.clone() || FP[0].clone() : FP[0].clone();
  function followOffset() { // Blick möglichst von Süden; verdecken Berge die Figur, dreht die Kamera weiter
    const portrait = stage.clientHeight > stage.clientWidth, H = portrait ? 13.5 : 12, Dd = portrait ? 10.5 : 11, a = cur();
    for (const az of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      const o = V(Math.sin(az) * Dd, H, Math.cos(az) * Dd); let clear = true;
      for (let k = 1; k < 12; k++) { const t = k / 12, x = a.x + o.x * t, z = a.z + o.z * t, y = a.y + o.y * t; if (hW(x, z) + .6 > y) { clear = false; break; } }
      if (clear) return o;
    }
    return V(0, H + 6, Dd * .6);
  }
  function presetCam(m) {
    const from = { p: cam.position.clone(), t: ctl.target.clone() };
    let to; const portrait = stage.clientHeight > stage.clientWidth;
    if (m === "all") to = { t: V(0, 0, 3), p: V(0, portrait ? 165 : 96, portrait ? 108 : 76) };
    else { const a = cur(); to = { t: a.clone(), p: a.clone().add(followOffset()) }; }
    tween = { from, to, t0: performance.now(), d: 1100 }; userBusy = false;
  }

  // ======================= Schnittstelle zum Spiel =======================
  const api = {
    sync(S, hop) {
      if (!S) return; const first = !state; state = S;
      S.pl.forEach((p, i) => { const f = p.f ?? i; if (!pawns[i] || pawns[i].f !== f || pawns[i].color !== p.c) { if (pawns[i]) scene.remove(pawns[i].g); pawns[i] = makePawn(f, p.c); pawns[i].g.position.copy(FP[p.pos]).add(V(0, .25, 0)); } });
      while (pawns.length > S.pl.length) scene.remove(pawns.pop().g);
      const on = {}, seen = {}; S.pl.forEach(p => on[p.pos] = (on[p.pos] || 0) + 1);
      S.pl.forEach((p, i) => { const k = seen[p.pos] = (seen[p.pos] || 0) + 1; const to = tgt(p.pos, k - 1, on[p.pos]); const pw = pawns[i];
        if (!pw.to || pw.to.distanceTo(to) > .01) { pw.from = pw.g.position.clone(); pw.to = to; pw.t0 = performance.now(); pw.dur = hop && i === S.cur ? 260 : 500; pw.arc = hop && i === S.cur ? 1.6 : .3; } });
      D.GATES.forEach((g, gi) => { const r = fieldObjs[g.at].userData.ring; if (r) { r.material.color.set(S.open[gi] ? 0x8ff0c2 : 0x5cc4ff); r.material.emissive.set(S.open[gi] ? 0x1d7a4a : 0x0080c9); } });
      if (first) presetCam(mode);
      else if (mode === "follow" && S.cur !== api._cur) { presetCam("follow"); }
      if (hop) userBusy = false;
      api._cur = S.cur;
    },
    mode(m) { mode = m; presetCam(m); },
    land(i) { const g = fieldObjs[i]; if (g) g.userData.landT = performance.now(); if (mode === "follow" && !userBusy) setTimeout(() => presetCam("follow"), 650); },
    info() { return { beasts: beasts.map(b => [b.k, +b.o.position.x.toFixed(1), +b.o.position.z.toFixed(1)]), homes: herdHomes, villages }; },
    look(x, z, d = 9) { mode = 'free'; tween = { from: { p: cam.position.clone(), t: ctl.target.clone() }, to: { t: V(x, hW(x, z), z), p: V(x, hW(x, z) + d, z + d * .8) }, t0: performance.now(), d: 10 }; }
  };

  // ======================= Darstellung =======================
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(stage); resize();
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000), tm = now / 1000; last = now; WT.value = tm;
    pawns.forEach((pw, i) => {
      if (pw.to) { const t = Math.min(1, (now - pw.t0) / pw.dur), e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        pw.g.position.lerpVectors(pw.from, pw.to, e); pw.g.position.y += Math.sin(Math.PI * t) * pw.arc; }
      const act = state && i === state.cur;
      pw.g.rotation.y = act ? now / 650 : Math.sin(now / 1500 + i) * .6 + .3;
      if (pw.fan) pw.fan.rotation.z = now / 240;
    });
    if (state) { const p = FP[state.pl[state.cur].pos]; hot.position.set(p.x, p.y + .3, p.z); const s = 1 + Math.sin(now / 260) * .06; hot.scale.set(s, s, s); }
    fieldObjs.forEach((g, i) => { const t = g.userData.landT; if (t) { const k = (now - t) / 600; g.position.y = FP[i].y + (k < 1 ? Math.sin(k * Math.PI) * .5 : 0); if (k >= 1) g.userData.landT = 0; } });
    anim.forEach(f => f(tm));
    const cp = ctl.target;
    beasts.forEach(b => { const far = Math.hypot(b.o.position.x - cp.x, b.o.position.z - cp.z) > 40; if (!far || (Math.floor(tm * 10) + b.ph * 10) % 4 < 1) stepBeast(b, far ? dt * 4 : dt, tm); });
    if (tween) { const t = Math.min(1, (now - tween.t0) / tween.d), e = 1 - (1 - t) ** 3; ctl.target.lerpVectors(tween.from.t, tween.to.t, e); cam.position.lerpVectors(tween.from.p, tween.to.p, e); if (t >= 1) tween = null; }
    else if (mode === "follow" && !userBusy && state) { const a = cur(); look.copy(a).sub(ctl.target).multiplyScalar(.06); ctl.target.add(look); cam.position.add(look); }
    ctl.update();
    // Schatten folgen dem Blickpunkt
    const span = Math.min(60, Math.max(14, cam.position.distanceTo(ctl.target) * .9));
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span }); sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(ctl.target); sun.position.copy(ctl.target).add(V(-40, 62, 32));
    R.render(scene, cam);
  }
  requestAnimationFrame(frame);
  document.documentElement.classList.add("map3d");
  return api;

  // ======================= Hilfen =======================
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  function pixels(img) { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }
  function sstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function hash(i, j) { let h = Math.imul(Math.round(i * 100), 374761393) + Math.imul(Math.round(j * 100), 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
}
