// 3D-Spielbrett: Relief des Freistaats Bayern (Umriss, Höhen, Wiesen, Wald, Schnee, Seen),
// darauf Felder, Route, Wahrzeichen, Bäume und die 3D-Spielfiguren. Kamera folgt der Figur am Zug.
import { OrbitControls } from "./jsm/controls/OrbitControls.js";

export async function init(THREE, figs, D) {
  const stage = document.getElementById("stage");
  const SIZE = 100, DEPTH = SIZE * 2050 / 2075, BASE = 3.2;
  const mob = matchMedia("(max-width:600px)").matches;

  // ---------- Höhendaten: echtes Relief (SRTM), kräftig überhöht ----------
  const hImg = await loadImg("map/hoehe.png");
  const hc = document.createElement("canvas"); hc.width = hImg.width; hc.height = hImg.height;
  const hx = hc.getContext("2d", { willReadFrequently: true }); hx.drawImage(hImg, 0, 0);
  const hd = hx.getImageData(0, 0, hc.width, hc.height).data, HW = hc.width, HH = hc.height, NPX = HW * HH;
  const raw = new Float32Array(NPX);
  for (let i = 0; i < NPX; i++) raw[i] = hd[i * 4] * 256 + hd[i * 4 + 1];
  // Seen und Flüsse aus der Farbkarte (blau), damit Wasser flach und tief liegt
  const fImg = await loadImg("map/farbe.webp");
  const fcv = document.createElement("canvas"); fcv.width = HW; fcv.height = HH;
  const fx = fcv.getContext("2d", { willReadFrequently: true }); fx.drawImage(fImg, 0, 0, HW, HH);
  const fd = fx.getImageData(0, 0, HW, HH).data, wet = new Float32Array(NPX);
  for (let i = 0; i < NPX; i++) wet[i] = Math.min(1, Math.max(0, (fd[i * 4 + 2] - fd[i * 4 + 1] - 25) / 40));
  const big = blur(blur(raw, 16), 16), wetS = blur(wet, 2);
  const HG = new Float32Array(NPX), PXU = HW / SIZE; // Rasterpunkte je Szene-Einheit
  for (let i = 0; i < NPX; i++) {
    const e = raw[i], x = i % HW, y = (i / HW) | 0, d = e - big[i];
    const base = .0165 * Math.pow(Math.max(0, e - 90), .85);           // Höhenlage
    const loc = .03 * (1 - .55 * sstep(700, 1900, e)) * Math.sign(d) * Math.pow(Math.abs(d), .72);         // Täler tiefer, Kuppen höher
    const low = 1 - sstep(900, 1500, e);
    const hill = (fbm(x * .045, y * .045) - .5) * 1.25 * low + (fbm(x * .16 + 9, y * .16 - 4) - .5) * .28; // sanfte Hügel wie in Wolferlschlag
    HG[i] = Math.max(.05, base + loc + hill * (1 - wetS[i]) - wetS[i] * .35);
  }
  // Alpen etwas runder: sonst entstehen messerscharfe Grate
  { const hb = blur(HG, 2); for (let i = 0; i < NPX; i++) HG[i] += (hb[i] - HG[i]) * sstep(800, 1500, raw[i]); }
  // Unter jedem Spielfeld eine kleine ebene Terrasse
  D.FPOS.forEach(([px, py]) => {
    const cx = px / 100 * HW - .5, cy = py / 100 * HH - .5, r0 = 1.9 * PXU, r1 = 3.4 * PXU;
    let t = 0, n = 0; for (let y = Math.floor(cy - r0); y <= cy + r0; y++) for (let x = Math.floor(cx - r0); x <= cx + r0; x++) if (x >= 0 && y >= 0 && x < HW && y < HH && Math.hypot(x - cx, y - cy) < r0) { t += HG[y * HW + x]; n++; }
    t = n ? t / n : 0;
    for (let y = Math.max(0, Math.floor(cy - r1)); y <= Math.min(HH - 1, cy + r1); y++) for (let x = Math.max(0, Math.floor(cx - r1)); x <= Math.min(HW - 1, cx + r1); x++) {
      const w = 1 - sstep(r0, r1, Math.hypot(x - cx, y - cy)); if (w > 0) HG[y * HW + x] += (t - HG[y * HW + x]) * w;
    }
  });
  const hAt = (u, v) => { // u,v 0..1 → Höhe in Szene-Einheiten
    const x = Math.min(HW - 1.001, Math.max(0, u * HW - .5)), y = Math.min(HH - 1.001, Math.max(0, v * HH - .5));
    const x0 = x | 0, y0 = y | 0, dx = x - x0, dy = y - y0, i = y0 * HW + x0;
    return HG[i] * (1 - dx) * (1 - dy) + HG[i + 1] * dx * (1 - dy) + HG[i + HW] * (1 - dx) * dy + HG[i + HW + 1] * dx * dy;
  };
  const wetAt = (u, v) => wetS[Math.min(HH - 1, Math.max(0, Math.round(v * HH - .5))) * HW + Math.min(HW - 1, Math.max(0, Math.round(u * HW - .5)))];
  const W3 = (px, py) => { const u = px / 100, v = py / 100; return new THREE.Vector3((u - .5) * SIZE, hAt(u, v), (v - .5) * DEPTH); };

  // ---------- Renderer, Szene, Kamera ----------
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, mob ? 1.5 : 2));
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = !mob; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.domElement.className = "map3d-canvas";
  stage.appendChild(R.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, .5, 600);
  cam.position.set(0, 95, 82);
  const ctl = new OrbitControls(cam, R.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.maxPolarAngle = 1.32; ctl.minDistance = 10; ctl.maxDistance = 190;
  ctl.target.set(0, 0, 4); ctl.screenSpacePanning = false;

  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x2a3a22, 1.1));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.6); sun.position.set(-45, 70, 35);
  sun.castShadow = !mob; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 220 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .4;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fd0ff, .6); fill.position.set(50, 30, -40); scene.add(fill);

  // ---------- Gelände: Wiese, Fels, Schnee und Seen (Texturen aus Wolferlschlag) ----------
  const TL = new THREE.TextureLoader();
  const tx = (src, srgb, rep = true) => { const t = TL.load(src); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const tex = await TL.loadAsync("map/farbe.webp");
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = R.capabilities.getMaxAnisotropy();
  const SEG = mob ? 260 : 420;
  const geo = new THREE.PlaneGeometry(SIZE, DEPTH, SEG, Math.round(SEG * DEPTH / SIZE));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i); pos.setY(i, hAt(u, v)); }
  // Dreiecke weit außerhalb Bayerns weglassen
  const mAt = (u, v) => { const x = Math.min(HW - 1, Math.max(0, Math.round(u * HW - .5))), y = Math.min(HH - 1, Math.max(0, Math.round(v * HH - .5))); return hd[(y * HW + x) * 4 + 2]; };
  const idx = geo.index.array, keep = [];
  for (let t = 0; t < idx.length; t += 3) {
    let inside = false;
    for (let k = 0; k < 3; k++) { const j = idx[t + k]; const u = uv.getX(j), v = 1 - uv.getY(j); if (mAt(u, v) > 0) { inside = true; break; } }
    if (inside) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  geo.setIndex(keep); geo.computeVertexNormals();
  const tMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .95, metalness: 0 });
  const TU = { tGras: { value: tx("tex/wiesenboden_color.jpg", true) }, tFels: { value: tx("tex/fels_c.jpg", true) }, tMoos: { value: tx("tex/moosfels_c.jpg", true) } };
  tMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, TU);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
uniform sampler2D tGras, tFels, tMoos; varying vec3 vWP; varying vec3 vWN;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
vec3 tri(sampler2D t, vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
  vec3 base = diffuseColor.rgb, N = normalize(vWN);
  float water = smoothstep(0.05, 0.2, base.b - base.g), slope = 1.0 - N.y, nz = vn(vWP.xz * 0.35) + 0.5 * vn(vWP.xz * 1.7);
  vec3 g = texture2D(tGras, vWP.xz * 0.8).rgb * 0.6 + texture2D(tGras, vWP.xz * 0.21 + 0.37).rgb * 0.4;
  vec3 ground = base * clamp(g / vec3(0.046, 0.0635, 0.0098), 0.35, 2.2);
  ground = mix(base, ground, 0.75) * (0.9 + 0.2 * nz);
  vec3 rock = mix(tri(tFels, vWP, N, 0.45) / vec3(0.0687, 0.0523, 0.0376) * vec3(0.32, 0.3, 0.28), tri(tMoos, vWP, N, 0.3) / vec3(0.163, 0.157, 0.103) * vec3(0.3, 0.3, 0.25), smoothstep(0.7, 1.1, nz) * (1.0 - smoothstep(6.0, 10.0, vWP.y)));
  float rockW = (smoothstep(0.42, 0.66, slope) * smoothstep(3.5, 6.5, vWP.y) + smoothstep(5.5, 8.0, vWP.y) * smoothstep(0.18, 0.4, slope)) * (1.0 - water);
  ground *= 1.0 - 0.28 * smoothstep(0.25, 0.55, slope) * (1.0 - smoothstep(4.0, 7.0, vWP.y));
  vec3 col = mix(ground, rock, rockW);
  float line = 6.6 + (nz - 0.75) * 1.6;
  float snow = smoothstep(line, line + 1.1, vWP.y) * (1.0 - 0.6 * smoothstep(0.6, 0.9, slope)) + smoothstep(line + 2.0, line + 3.5, vWP.y) * 0.6;
  col = mix(col, vec3(0.86, 0.89, 0.95) * (0.92 + 0.1 * nz), clamp(snow, 0.0, 1.0) * (1.0 - water));
  diffuseColor.rgb = mix(col, base * vec3(0.8, 0.95, 1.15), water);
  float wWater = water, wSnow = clamp(snow, 0.0, 1.0);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.7, wSnow), 0.12, wWater);");
  };
  const terrain = new THREE.Mesh(geo, tMat);
  terrain.receiveShadow = true; terrain.castShadow = true; scene.add(terrain);

  // ---------- Seitenwände entlang der Landesgrenze (Erdschnitt) ----------
  const ring = await (await fetch("map/umriss.json")).json();
  const wp = [], wc = [], wi = [], wu = [];
  const cTop = new THREE.Color(0xb89a78), cMid = new THREE.Color(0x7a6048), cBot = new THREE.Color(0x3a2a1c);
  let run = 0, prev = null;
  ring.forEach(([px, py]) => { const p = W3(px, py); if (prev) run += prev.distanceTo(new THREE.Vector3(p.x, 0, p.z)); prev = new THREE.Vector3(p.x, 0, p.z);
    wp.push(p.x, p.y - .02, p.z, p.x, -BASE * .45, p.z, p.x, -BASE, p.z); wc.push(cTop.r, cTop.g, cTop.b, cMid.r, cMid.g, cMid.b, cBot.r, cBot.g, cBot.b);
    wu.push(run * .35, p.y * .35, run * .35, -BASE * .45 * .35, run * .35, -BASE * .35); });
  const n = ring.length;
  for (let i = 0; i < n; i++) { const a = i * 3, b = ((i + 1) % n) * 3; wi.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute("color", new THREE.Float32BufferAttribute(wc, 3)); wg.setAttribute("uv", new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tx("tex/erde_c.jpg", true), vertexColors: true, side: THREE.DoubleSide, roughness: 1 })); wall.castShadow = true; scene.add(wall);
  // Grasnarbe als Lichtkante oben auf der Wand
  const rim = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring.map(([px, py]) => W3(px, py).add(new THREE.Vector3(0, .03, 0))).concat([W3(...ring[0])])), new THREE.LineBasicMaterial({ color: 0x5cc4ff, transparent: true, opacity: .9 }));
  scene.add(rim);
  // Bodenplatte unten (Deckel) und weicher Schatten
  const shp = new THREE.Shape(ring.map(([px, py]) => { const p = W3(px, py); return new THREE.Vector2(p.x, -p.z); }));
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshBasicMaterial({ color: 0x1a120a })); cap.rotation.x = -Math.PI / 2; cap.position.y = -BASE; scene.add(cap);
  const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"); const gr = sx.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,.75)"); gr.addColorStop(1, "rgba(0,0,0,0)"); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -BASE - 1.5; scene.add(shadow);

  // ---------- Bäume: Fichten und Laubbäume (Bilder der Poly-Haven-Bäume aus Wolferlschlag) ----------
  const trees = await (await fetch("map/baeume.json")).json(), FERN = await (await fetch("tex/baeume_fern.json")).json();
  const FC = D.FPOS.map(([x, y]) => [x, y]);
  const freeAt = (px, py) => FC.every(([x, y]) => Math.hypot(x - px, y - py) > 2.6) && wetAt(px / 100, py / 100) < .2;
  // Abstand zur Route (in Prozent)
  const nearRoute = (px, py) => { for (let i = 0; i < FC.length - 1; i++) { const [ax, ay] = FC[i], [bx, by] = FC[i + 1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); if (Math.hypot(px - ax - t * dx, py - ay - t * dy) < 1.1) return true; } return false; };
  function treeKind(name, list, height, tint) {
    const f = FERN[name], g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0);
    const m = new THREE.MeshStandardMaterial({ map: tx(`tex/${name}_fern_color.jpg`, true, false), alphaMap: tx(`tex/${name}_fern_alpha.jpg`, false, false), alphaTest: .5, side: THREE.DoubleSide, roughness: .85, color: tint });
    m.alphaToCoverage = true;
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const mesh = new THREE.InstancedMesh(g, m, list.length); g.setAttribute("aT", inst);
    const H = Math.max(...f.info.map(q => q.hw * 2));
    list.forEach(([px, py, s], i) => {
      const vi = Math.floor(hash(px, py) * f.info.length), q = f.info[vi], sc = height / H * s, p = W3(px, py);
      p.y += (q.cy - q.hw) * sc; Sv.setScalar(q.hw * 2 * sc); M.compose(p, Q, Sv); mesh.setMatrixAt(i, M);
      inst.setXYZ(i, q.start, q.n, hash(py, px) * 6.283);
    });
    m.onBeforeCompile = sh => {
      sh.uniforms.uAt = { value: new THREE.Vector3(f.spalten, f.zeilen, 0) };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aT; uniform vec3 uAt; vec3 bbC, bbR, bbU, bbF; float bbS;")
        .replace("#include <uv_vertex>", `#include <uv_vertex>
  bbC = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; bbS = length(instanceMatrix[0].xyz);
  vec3 toC = cameraPosition - bbC; bbF = normalize(toC); vec3 fh = normalize(vec3(toC.x, 0.0, toC.z) + 1e-5);
  bbR = normalize(cross(vec3(0.0, 1.0, 0.0), fh)); bbU = normalize(mix(vec3(0.0, 1.0, 0.0), cross(bbF, bbR), 0.45));
  float az = atan(toC.x, toC.z), k = aT.x + mod(floor((az - aT.z) / 6.2832 * aT.y + 0.5), aT.y);
  vec2 tile = uv / uAt.xy + vec2(mod(k, uAt.x) / uAt.x, floor(k / uAt.x) / uAt.y);
  vMapUv = tile; vAlphaMapUv = tile;`)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
        .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalize(mat3(viewMatrix) * normalize(fh * 0.6 + vec3(0.0, 1.0, 0.0)));")
        .replace("#include <project_vertex>", "vec4 mvPosition = viewMatrix * vec4(bbC + (bbR * position.x + bbU * position.y) * bbS, 1.0); gl_Position = projectionMatrix * mvPosition;");
      // dunkle Atlasbilder aufhellen
      sh.fragmentShader = sh.fragmentShader.replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\ndiffuseColor.a = clamp(diffuseColor.a * 2.4, 0.0, 1.0);").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= vec3(1.5, 2.3, 1.25);");
    };
    mesh.frustumCulled = false; scene.add(mesh); return mesh;
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sv = new THREE.Vector3();
  const nad = [], laub = [];
  trees.forEach(t => { const [px, py] = t; if (!freeAt(px, py) || nearRoute(px, py) || mAt(px / 100, py / 100) < 250) return; (t[3] ? nad : laub).push(t); });
  treeKind("tanne", nad, 2.5, 0xd8e8c8);
  treeKind("krone", laub, 2.3, 0xffffff);

  // ---------- Route und Felder ----------
  const FP = D.FPOS.map(([x, y]) => W3(x, y));
  const curve = new THREE.CatmullRomCurve3(FP.map(p => p.clone()), false, "centripetal");
  const rp = curve.getSpacedPoints(900).map(p => { const u = p.x / SIZE + .5, v = p.z / DEPTH + .5; p.y = hAt(u, v) + .14; return p; });
  const route = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 1400, .16, 6, false), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x335577, roughness: .5 }));
  route.castShadow = true; scene.add(route);
  const PHC = { V: 0x2f7fc0, E: 0xc9962a, W: 0x7b63c9, B: 0x8a8578, N: 0xc0473f, A: 0x2f9b72 };
  const iconTex = (sym, bg, fg) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    const g = x.createRadialGradient(48, 44, 6, 64, 64, 62); g.addColorStop(0, "#fff"); g.addColorStop(.6, bg); g.addColorStop(1, shade(bg)); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
    x.fillStyle = fg; x.font = "800 74px 'CSU Schrift',Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(sym, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fieldObjs = [];
  D.LAY.forEach((k, i) => {
    const p = FP[i], gi = D.GATES.findIndex(g => g.at === i), big = gi >= 0 || k === "S" || k === "Z";
    const r = big ? 1.55 : 1.15, colr = k === "S" || k === "Z" ? 0xe8a33c : gi >= 0 ? 0x0080c9 : PHC[D.phaseOf(i)];
    const grp = new THREE.Group(); grp.position.copy(p);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, .55, 40), new THREE.MeshStandardMaterial({ color: colr, roughness: .45, metalness: .1 }));
    body.position.y = .3; body.castShadow = true; body.receiveShadow = true; grp.add(body);
    const sym = { S: "▶", q: "?", t: "§", e: "!", j: "☎", g: "✓", Z: "★" }[k];
    const top = new THREE.Mesh(new THREE.CircleGeometry(r * .78, 40), new THREE.MeshStandardMaterial({ map: iconTex(sym, k === "S" || k === "Z" ? "#ffe2a0" : gi >= 0 ? "#bfe6ff" : "#eef4f8", k === "e" ? "#c62e2e" : "#0b2a44"), roughness: .6 }));
    top.rotation.x = -Math.PI / 2; top.position.y = .585; grp.add(top);
    if (gi >= 0) { const tr = new THREE.Mesh(new THREE.TorusGeometry(r * 1.08, .12, 10, 48), new THREE.MeshStandardMaterial({ color: 0x5cc4ff, emissive: 0x0080c9, emissiveIntensity: 1.2 })); tr.rotation.x = Math.PI / 2; tr.position.y = .58; grp.add(tr); grp.userData.ring = tr; }
    scene.add(grp); fieldObjs.push(grp);
  });
  const hot = new THREE.Mesh(new THREE.TorusGeometry(1.9, .1, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 })); hot.rotation.x = Math.PI / 2; scene.add(hot);

  // ---------- Wahrzeichen (aus 3D-Modellen gerenderte Bilder) ----------
  const tl = new THREE.TextureLoader(), texCache = {}, sprites = [];
  D.MARKS.forEach((m, i) => {
    const [img, title, , , k] = m; let [px, py] = D.MP[i];
    // Wahrzeichen immer innerhalb der Landesgrenze (mit Abstand zum Rand) aufstellen
    const ok = (x, y) => [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].every(([a, b]) => mAt((x + a) / 100, (y + b) / 100) > 0);
    for (let n = 0; n < 60 && !ok(px, py); n++) { px += (52 - px) * .04; py += (50 - py) * .04; }
    const p = W3(px, py);
    const t = texCache[img] || (texCache[img] = tl.load("lm/" + img + ".webp", tt => { const a = tt.image.width / tt.image.height; sprites.filter(s => s.userData.img === img).forEach(s => s.scale.set(s.userData.h * a, s.userData.h, 1)); }));
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, alphaTest: .3 })); s.center.set(.5, .04);
    const h = (title ? 4.2 : 2.8) * k; s.scale.set(h, h, 1); s.position.copy(p); s.userData = { img, h, title };
    scene.add(s); sprites.push(s);
  });

  // ---------- Beschriftungen (HTML über der Szene) ----------
  const lay = document.createElement("div"); lay.className = "map3d-labels"; stage.appendChild(lay);
  const lbls = [];
  D.TOWNS.forEach((t, i) => { const e = document.createElement("span"); e.className = "m3l town" + (D.GATES.some(g => g.at === i) || i === 0 || i === 39 ? " key" : ""); e.textContent = t[0]; lay.appendChild(e); lbls.push({ e, p: FP[i].clone().add(new THREE.Vector3(0, -.2, 2.0)), i }); });
  sprites.forEach(s => { if (!s.userData.title) return; const e = document.createElement("span"); e.className = "m3l mark"; e.textContent = s.userData.title; lay.appendChild(e); lbls.push({ e, p: s.position.clone(), mark: 1 }); });

  // ---------- Spielfiguren ----------
  const pawns = [];
  function makePawn(f, color) {
    const g = new THREE.Group(), puck = new THREE.Mesh(new THREE.CylinderGeometry(.36, .4, .1, 32), new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .2 }));
    puck.position.y = .05; g.add(puck); const body = figs[f].clone(true); body.visible = true; g.add(body);
    let fan = null; body.traverse(o => { if (/fan/i.test(o.name)) fan = o; o.castShadow = true; });
    g.scale.setScalar(2.1); scene.add(g); return { g, fan, f, color };
  }
  let state = null, hopping = false;
  const tgt = (i, k, n) => { const p = FP[i].clone(); if (n > 1) { const a = k / n * Math.PI * 2; p.x += Math.cos(a) * 1.25; p.z += Math.sin(a) * 1.25; p.y = hAt(p.x / SIZE + .5, p.z / DEPTH + .5); } p.y += .6; return p; };

  // ---------- Kamera ----------
  let mode = "follow", userBusy = false, tween = null;
  ctl.addEventListener("start", () => { userBusy = true; });
  const look = new THREE.Vector3(), off = new THREE.Vector3();
  function presetCam(m) {
    const from = { p: cam.position.clone(), t: ctl.target.clone() };
    let to;
    if (m === "all") to = { t: new THREE.Vector3(0, 0, 3), p: new THREE.Vector3(0, mob ? 120 : 92, mob ? 110 : 78) };
    else { const a = cur(); to = { t: a.clone(), p: a.clone().add(new THREE.Vector3(0, mob ? 30 : 23, mob ? 19 : 14)) }; }
    tween = { from, to, t0: performance.now(), d: 1100 }; userBusy = false;
  }
  const cur = () => state ? pawns[state.cur]?.g.position.clone() || FP[0].clone() : FP[0].clone();

  // ---------- Schnittstelle zum Spiel ----------
  const api = {
    sync(S, hop) {
      if (!S) return; const first = !state; state = S;
      S.pl.forEach((p, i) => { const f = p.f ?? i; if (!pawns[i] || pawns[i].f !== f || pawns[i].color !== p.c) { if (pawns[i]) scene.remove(pawns[i].g); pawns[i] = makePawn(f, p.c); pawns[i].g.position.copy(FP[p.pos]).add(new THREE.Vector3(0, .6, 0)); } });
      while (pawns.length > S.pl.length) scene.remove(pawns.pop().g);
      const on = {}, seen = {}; S.pl.forEach(p => on[p.pos] = (on[p.pos] || 0) + 1);
      S.pl.forEach((p, i) => { const k = seen[p.pos] = (seen[p.pos] || 0) + 1; const to = tgt(p.pos, k - 1, on[p.pos]); const pw = pawns[i];
        if (!pw.to || pw.to.distanceTo(to) > .01) { pw.from = pw.g.position.clone(); pw.to = to; pw.t0 = performance.now(); pw.dur = hop && i === S.cur ? 240 : 500; pw.arc = hop && i === S.cur ? 2.2 : .4; } });
      D.GATES.forEach((g, gi) => { const r = fieldObjs[g.at].userData.ring; if (r) { r.material.color.set(S.open[gi] ? 0x8ff0c2 : 0x5cc4ff); r.material.emissive.set(S.open[gi] ? 0x1d7a4a : 0x0080c9); } });
      if (first) { presetCam(mode); }
      else if (mode === "follow" && (S.cur !== api._cur)) { userBusy = false; }
      if (hop) userBusy = false;
      api._cur = S.cur;
    },
    mode(m) { mode = m; presetCam(m); },
    land(i) { const g = fieldObjs[i]; if (g) g.userData.landT = performance.now(); }
  };

  // ---------- Darstellung ----------
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(stage); resize();
  const v3 = new THREE.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    // Figuren bewegen
    pawns.forEach((pw, i) => {
      if (pw.to) { const t = Math.min(1, (now - pw.t0) / pw.dur), e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        pw.g.position.lerpVectors(pw.from, pw.to, e); pw.g.position.y += Math.sin(Math.PI * t) * pw.arc; }
      const act = state && i === state.cur;
      pw.g.rotation.y = act ? now / 650 : Math.sin(now / 1500 + i) * .6 + .3;
      if (pw.fan) pw.fan.rotation.z = now / 240;
    });
    // aktives Feld markieren
    if (state) { const p = FP[state.pl[state.cur].pos]; hot.position.set(p.x, p.y + .62, p.z); const s = 1 + Math.sin(now / 260) * .08; hot.scale.set(s, s, s); }
    fieldObjs.forEach(g => { const t = g.userData.landT; if (t) { const k = (now - t) / 600; g.position.y = FP[fieldObjs.indexOf(g)].y + (k < 1 ? Math.sin(k * Math.PI) * .9 : 0); if (k >= 1) g.userData.landT = 0; } });
    // Kamera
    if (tween) { const t = Math.min(1, (now - tween.t0) / tween.d), e = 1 - (1 - t) ** 3; ctl.target.lerpVectors(tween.from.t, tween.to.t, e); cam.position.lerpVectors(tween.from.p, tween.to.p, e); if (t >= 1) tween = null; }
    else if (mode === "follow" && !userBusy && state) { const a = cur(); look.copy(a).sub(ctl.target).multiplyScalar(.06); ctl.target.add(look); cam.position.add(look); }
    ctl.update();
    R.render(scene, cam);
    // Beschriftungen
    const w = stage.clientWidth, h = stage.clientHeight, dist = cam.position.distanceTo(ctl.target);
    lbls.forEach(l => { v3.copy(l.p).project(cam); const vis = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
      const near = dist < 45 || l.e.classList.contains("key");
      const show = vis && (l.mark ? dist < 38 : near);
      l.e.style.display = show ? "" : "none"; if (show) l.e.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.y) / 2 * h).toFixed(1)}px) translate(-50%,0)`; });
  }
  requestAnimationFrame(frame);
  document.documentElement.classList.add("map3d");
  return api;

  function sstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  // Rauschen wie in Wolferlschlag (Wertrauschen, mehrere Oktaven)
  function hash(i, j) { let h = Math.imul(Math.round(i * 100), 374761393) + Math.imul(Math.round(j * 100), 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function h2(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
  function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function fbm(x, y) { let s = 0, a = .5, f = 1, n = 0; for (let o = 0; o < 4; o++) { s += a * vnoise(x * f, y * f); n += a; f *= 2; a *= .5; } return s / n; }
  function blur(src, r) { // Kastenfilter, waagrecht und senkrecht
    const out = new Float32Array(NPX), tmp = new Float32Array(NPX);
    for (let y = 0; y < HH; y++) { let acc = 0; const o = y * HW; for (let x = -r; x <= r; x++) acc += src[o + Math.min(HW - 1, Math.max(0, x))]; for (let x = 0; x < HW; x++) { tmp[o + x] = acc / (2 * r + 1); acc += src[o + Math.min(HW - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < HW; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += tmp[Math.min(HH - 1, Math.max(0, y)) * HW + x]; for (let y = 0; y < HH; y++) { out[y * HW + x] = acc / (2 * r + 1); acc += tmp[Math.min(HH - 1, y + r + 1) * HW + x] - tmp[Math.max(0, y - r) * HW + x]; } }
    return out;
  }
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  function shade(hex) { const c = new THREE.Color(hex); c.multiplyScalar(.7); return "#" + c.getHexString(); }
}
