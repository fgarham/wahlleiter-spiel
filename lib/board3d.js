// 3D-Spielbrett: Relief des Freistaats Bayern (Umriss, Höhen, Wiesen, Wald, Schnee, Seen),
// darauf Felder, Route, Wahrzeichen, Bäume und die 3D-Spielfiguren. Kamera folgt der Figur am Zug.
import { OrbitControls } from "./jsm/controls/OrbitControls.js";

export async function init(THREE, figs, D) {
  const stage = document.getElementById("stage");
  const SIZE = 100, DEPTH = SIZE * 2050 / 2075, HS = 7 / 3000, BASE = 3.2;
  const mob = matchMedia("(max-width:600px)").matches;

  // ---------- Höhendaten ----------
  const hImg = await loadImg("map/hoehe.png");
  const hc = document.createElement("canvas"); hc.width = hImg.width; hc.height = hImg.height;
  const hx = hc.getContext("2d"); hx.drawImage(hImg, 0, 0);
  const hd = hx.getImageData(0, 0, hc.width, hc.height).data, HW = hc.width, HH = hc.height;
  const elev = new Float32Array(HW * HH);
  for (let i = 0; i < HW * HH; i++) elev[i] = hd[i * 4] * 256 + hd[i * 4 + 1];
  const hAt = (u, v) => { // u,v 0..1 → Höhe in Szene-Einheiten
    const x = Math.min(HW - 1.001, Math.max(0, u * HW - .5)), y = Math.min(HH - 1.001, Math.max(0, v * HH - .5));
    const x0 = x | 0, y0 = y | 0, dx = x - x0, dy = y - y0, i = y0 * HW + x0;
    return (elev[i] * (1 - dx) * (1 - dy) + elev[i + 1] * dx * (1 - dy) + elev[i + HW] * (1 - dx) * dy + elev[i + HW + 1] * dx * dy) * HS;
  };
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

  // ---------- Gelände ----------
  const tex = await new THREE.TextureLoader().loadAsync("map/farbe.webp");
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = R.capabilities.getMaxAnisotropy();
  const SEG = mob ? 200 : 300;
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
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .92, metalness: 0 }));
  terrain.receiveShadow = true; terrain.castShadow = true; scene.add(terrain);

  // ---------- Seitenwände entlang der Landesgrenze ----------
  const ring = await (await fetch("map/umriss.json")).json();
  const wp = [], wc = [], wi = [];
  const cTop = new THREE.Color(0x6b4a2c), cMid = new THREE.Color(0x4a321e), cBot = new THREE.Color(0x24180e);
  ring.forEach(([px, py]) => { const p = W3(px, py); wp.push(p.x, p.y - .02, p.z, p.x, -BASE * .45, p.z, p.x, -BASE, p.z); wc.push(cTop.r, cTop.g, cTop.b, cMid.r, cMid.g, cMid.b, cBot.r, cBot.g, cBot.b); });
  const n = ring.length;
  for (let i = 0; i < n; i++) { const a = i * 3, b = ((i + 1) % n) * 3; wi.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute("color", new THREE.Float32BufferAttribute(wc, 3)); wg.setIndex(wi); wg.computeVertexNormals();
  const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })); wall.castShadow = true; scene.add(wall);
  // Grasnarbe als Lichtkante oben auf der Wand
  const rim = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring.map(([px, py]) => W3(px, py).add(new THREE.Vector3(0, .03, 0))).concat([W3(...ring[0])])), new THREE.LineBasicMaterial({ color: 0x5cc4ff, transparent: true, opacity: .9 }));
  scene.add(rim);
  // Bodenplatte unten (Deckel) und weicher Schatten
  const shp = new THREE.Shape(ring.map(([px, py]) => { const p = W3(px, py); return new THREE.Vector2(p.x, -p.z); }));
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshBasicMaterial({ color: 0x1a120a })); cap.rotation.x = -Math.PI / 2; cap.position.y = -BASE; scene.add(cap);
  const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"); const gr = sx.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,.75)"); gr.addColorStop(1, "rgba(0,0,0,0)"); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -BASE - 1.5; scene.add(shadow);

  // ---------- Bäume ----------
  const trees = await (await fetch("map/baeume.json")).json();
  const tg = new THREE.ConeGeometry(.42, 1.3, 7); tg.translate(0, .95, 0);
  const sg = new THREE.CylinderGeometry(.09, .11, .35, 6); sg.translate(0, .17, 0);
  const tm = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x2f6b34, roughness: .9, flatShading: true }), trees.length);
  const sm = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0x5a3b22 }), trees.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sv = new THREE.Vector3(), col = new THREE.Color();
  trees.forEach(([px, py, s], i) => { const p = W3(px, py); Sv.set(s, s * (0.9 + (i % 5) * .06), s); M.compose(p, Q, Sv); tm.setMatrixAt(i, M); sm.setMatrixAt(i, M); col.setHSL(.33 + (i % 7) * .006, .45, .24 + (i % 4) * .025); tm.setColorAt(i, col); });
  tm.castShadow = true; scene.add(tm, sm);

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

  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  function shade(hex) { const c = new THREE.Color(hex); c.multiplyScalar(.7); return "#" + c.getHexString(); }
}
