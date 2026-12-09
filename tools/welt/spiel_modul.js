/* ======================= Wahlleiter-Spiel =======================
   Die Spielwelt läuft auf der Technik von Wolferlschlag. Das Spiel selbst (Würfel, Fragen, Team) liegt in der Seite darüber
   und schickt seinen Zustand per Nachricht. Hier fahren die Spielfiguren (echte Fahrzeugmodelle) den Wanderweg entlang,
   die Kamera folgt der Figur am Zug wie in der Grundeinstellung von Wolferlschlag. */
const SPIEL = (() => {
  const BAUEN = /bauen/.test(location.hash);
  const S = { aktiv: true, bauen: BAUEN, route: null, felder: [], len: [], figuren: [], cur: 0, modus: "follow", bereit: false, decals: [], boegen: [], offen: [] };
  const FIG = ["schlepper", "trecker", "saba", "coupe", "renner", "custom"];
  const FIG_NAME = { schlepper: "Traktor", trecker: "Oldtimer-Traktor", saba: "Sportwagen", coupe: "Coupé", renner: "Motorrad", custom: "Custom-Motorrad" };
  // Welt laden: fertige Welt aus welt.json, oder leer zum Bauen
  function laden() {
    world.echtzeit = { an: false };
    if (BAUEN) { world.ground = "grass"; world.env = { time: 12.5, weather: "clear" }; return false; }
    try {
      const x = new XMLHttpRequest(); x.open("GET", "welt.json", false); x.send();
      const w = JSON.parse(x.responseText); world = Object.assign(world, w); world.terrain = w.terrain || []; world.echtzeit = { an: false }; world.menschen = { an: false, gemieden: [], p: {} };
      if (w.spiel) { S.route = w.spiel.route; S.felder = w.spiel.felder; }
      return true;
    } catch (e) { console.error("Welt fehlt", e); return false; }
  }
  // Abschalten, was nicht zur Spielwelt gehört: Palast, Leute, Marc Aurel, Echtzeit-Wetter
  function loeweSetzen() {
    const L = world.spiel && world.spiel.loewe; if (!L || S.loewe) return; S.loewe = true;
    Palast.modellLaden("loewe").then(M => { const m = new T.Mesh(M.haupt, M.stoff); m.castShadow = m.receiveShadow = true; m.position.set(L.x, groundAt(L.x, L.z) + L.y, L.z); m.rotation.y = L.yaw; m.scale.setScalar(L.s || 1); scene.add(m); S.loeweMesh = m; }).catch(e => console.warn("Löwe fehlt", e));
  }
  function ruhig() {
    try { Palast.P.an = false; Palast.start = async () => {}; Palast.takt = () => {}; } catch (_) {}
    try { Menschen.takt = () => {}; } catch (_) {}
    try { MarcAurel.takt = () => {}; } catch (_) {}
  }
  /* ---------- Weg-Geometrie ---------- */
  function routeVorbereiten() {
    if (!S.route) return;
    S.len = [0]; for (let i = 1; i < S.route.length; i++) S.len.push(S.len[i - 1] + Math.hypot(S.route[i][0] - S.route[i - 1][0], S.route[i][1] - S.route[i - 1][1]));
  }
  function punktBei(s) { // Position und Richtung auf dem Weg nach Bogenlänge s
    const L = S.len, R = S.route; s = clamp(s, 0, L[L.length - 1]);
    let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
    const t = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]), x = lerp(R[lo][0], R[hi][0], t), z = lerp(R[lo][1], R[hi][1], t);
    return { x, z, yaw: Math.atan2(R[hi][0] - R[lo][0], R[hi][1] - R[lo][1]) };
  }
  /* ---------- Symbole auf den Steinplatten ---------- */
  const PHC = { V: "#2f7fc0", E: "#d9a12a", W: "#7b63c9", B: "#8a8578", N: "#d0473f", A: "#2f9b72" };
  function symbolBild(sym, farbe, gold) {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    x.strokeStyle = farbe; x.lineWidth = 9; x.globalAlpha = 0.85; x.beginPath(); x.arc(128, 128, 116, 0, 7); x.stroke();
    x.font = "700 150px Figtree, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.globalAlpha = 0.6; x.fillStyle = "#1c1a17"; x.fillText(sym, 133, 141);
    x.globalAlpha = 0.95; x.fillStyle = gold ? "#e8b84a" : farbe; x.fillText(sym, 128, 136);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function felderZeigen(D) {
    if (!S.felder.length || S.decals.length) return;
    D.LAY.forEach((k, i) => {
      const [x, z, yaw] = S.felder[i], gi = D.GATES.findIndex(g => g.at === i), big = gi >= 0 || k === "S" || k === "Z";
      const sym = { S: "▶", q: "?", t: "§", e: "!", j: "☎", g: "✓", Z: "★" }[k];
      const col = k === "S" || k === "Z" ? "#e8a33c" : gi >= 0 ? "#1f8ee0" : PHC[D.phasen[i]];
      const r = big ? 2.3 : 1.9;
      const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshStandardMaterial({ map: symbolBild(sym, col, k === "S" || k === "Z"), transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -yaw + Math.PI; m.position.set(x, groundAt(x, z) + 0.135, z); m.renderOrder = 2; m.receiveShadow = true;
      scene.add(m); S.decals.push(m);
    });
    // Schlusssteine der Torbögen leuchten blau, nach dem Meilenstein grün
    D.GATES.forEach((g, gi) => {
      const [x, z, yaw] = S.felder[g.at], st = new T.Mesh(new T.BoxGeometry(0.5, 0.62, 0.62), new T.MeshStandardMaterial({ color: 0x5cc4ff, emissive: 0x0080c9, emissiveIntensity: 0.8, roughness: 0.4 }));
      st.position.set(x, groundAt(x, z) + 7.3, z); st.rotation.y = yaw; st.castShadow = true; scene.add(st); S.boegen.push(st);
    });
  }
  /* ---------- Spielfiguren ---------- */
  function figurBauen(i, key, farbe) {
    const g = new T.Group(); scene.add(g);
    const F = { g, key, farbe, s: 0, ziel: 0, v: 0, seite: 0, yaw: 0, x: 0, z: 0, bereit: false };
    Fahrzeuge.laden(key).then(s0 => {
      const k = s0.clone(true); k.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.urStoff = o.material; } });
      const D = Fahrzeuge.DATEN[key]; if (farbe && D.farbe) Fahrzeuge.faerben(k, farbe);
      g.add(k); F.bereit = true; F.raeder = []; k.traverse(o => { if (/rad\d|wheel|reifen/i.test(o.name)) F.raeder.push(o); });
    }).catch(e => console.warn("Fahrzeug fehlt", key, e));
    return F;
  }
  function figurenAbgleichen(pl) {
    pl.forEach((p, i) => {
      const key = FIG[(p.f ?? i) % FIG.length];
      if (!S.figuren[i] || S.figuren[i].key !== key || S.figuren[i].farbe !== p.c) {
        if (S.figuren[i]) scene.remove(S.figuren[i].g);
        const F = figurBauen(i, key, p.c); F.s = F.ziel = feldS(p.pos); S.figuren[i] = F;
      }
    });
    while (S.figuren.length > pl.length) scene.remove(S.figuren.pop().g);
  }
  const feldS = i => { if (!S.felder.length) return 0; const [x, z] = S.felder[Math.min(i, S.felder.length - 1)]; let b = 0, bd = 1e12; for (let k = 0; k < S.route.length; k++) { const d = (S.route[k][0] - x) ** 2 + (S.route[k][1] - z) ** 2; if (d < bd) { bd = d; b = k; } } return S.len[b]; };
  let FS = null;
  function sync(st) {
    if (!S.route) return;
    if (!FS) FS = S.felder.map((_, i) => feldS(i));
    if (!S.figuren.length) S.dreh = true;
    figurenAbgleichen(st.pl);
    const auf = {}, n = {}; st.pl.forEach(p => n[p.pos] = (n[p.pos] || 0) + 1);
    st.pl.forEach((p, i) => { const F = S.figuren[i], k = auf[p.pos] = (auf[p.pos] || 0) + 1; F.ziel = FS[Math.min(p.pos, FS.length - 1)]; if (st.sofort) F.s = F.ziel; F.seiteZiel = n[p.pos] > 1 ? (k - 1 - (n[p.pos] - 1) / 2) * 2.6 : 0; });
    if (st.cur !== S.cur || st.sofort) { S.cur = st.cur; S.dreh = true; }
    (st.open || []).forEach((o, gi) => { const b = S.boegen[gi]; if (b) { b.material.color.set(o ? 0x8ff0c2 : 0x5cc4ff); b.material.emissive.set(o ? 0x1d7a4a : 0x0080c9); } });
  }
  addEventListener("message", e => {
    const d = e.data; if (!d || typeof d !== "object") return;
    if (d.t === "daten") { S.D = d.D; felderZeigen(d.D); }
    else if (d.t === "sync") sync(d);
    else if (d.t === "modus") { S.modus = d.m; S.dreh = true; }
  });
  /* ---------- Takt: Figuren fahren, Kamera folgt ---------- */
  const _v = new T.Vector3();
  function takt(dt, t) {
    if (BAUEN) return false;
    loeweSetzen();
    avatar.visible = false;
    for (const F of S.figuren) {
      const d = F.ziel - F.s, vmax = 11, a = 6;
      const want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * a * Math.abs(d)));
      F.v = lerp(F.v, want, Math.min(1, dt * 3)); if (Math.abs(d) < 0.05 && Math.abs(F.v) < 0.3) { F.v = 0; F.s = F.ziel; }
      F.s += F.v * dt; F.seite = lerp(F.seite || 0, F.seiteZiel || 0, Math.min(1, dt * 2));
      const p = punktBei(F.s), q = punktBei(F.s + 2.2);
      let yaw = Math.atan2(q.x - p.x, q.z - p.z); if (F.v < -0.2) yaw += 0; F.yaw = F.yaw === undefined ? yaw : F.yaw + Math.atan2(Math.sin(yaw - F.yaw), Math.cos(yaw - F.yaw)) * Math.min(1, dt * 6);
      const nx = Math.cos(F.yaw), nz = -Math.sin(F.yaw);
      F.x = p.x + nx * F.seite; F.z = p.z + nz * F.seite;
      const y = groundAt(F.x, F.z), yv = groundAt(F.x + Math.sin(F.yaw) * 1.5, F.z + Math.cos(F.yaw) * 1.5), yh = groundAt(F.x - Math.sin(F.yaw) * 1.5, F.z - Math.cos(F.yaw) * 1.5);
      let auf = 0; for (const q of S.felder) if (Math.hypot(q[0] - F.x, q[1] - F.z) < 2.3) { auf = 0.12; break; }
      F.g.position.set(F.x, y + auf + 0.02, F.z); F.g.rotation.set(0, 0, 0); F.g.rotateY(F.yaw); F.g.rotateX(-Math.atan2(yv - yh, 3));
      if (F.raeder) for (const r of F.raeder) r.rotation.x += F.v * dt / 0.4;
    }
    // Kamera: wie die Grundeinstellung von Wolferlschlag, hinter der Figur am Zug
    const F = S.figuren[S.cur];
    if (!F) { const f0 = S.felder[0] || [0, 0, 0]; cam.look.set(f0[0], groundAt(f0[0], f0[1]) + 1.6, f0[1]); cam.dist = 9; cam.pitch = 0.3; cam.yaw = f0[2] + Math.PI; }
    else if (S.modus === "all") {
      cam.look.lerp(_v.set(0, groundAt(0, 0) + 2, 10), Math.min(1, dt * 2));
      cam.dist = lerp(cam.dist, 230, Math.min(1, dt * 2)); cam.pitch = lerp(cam.pitch, 0.95, Math.min(1, dt * 2));
    } else {
      const D = Fahrzeuge.DATEN[F.key], kd0 = (D.kam && D.kam.d) || 6.5, kh = (D.kam && D.kam.h) || 1;
      cam.look.lerp(_v.set(F.x, groundAt(F.x, F.z) + kh + 0.6, F.z), Math.min(1, dt * 6));
      if (S.dreh) { cam.dist = lerp(cam.dist, kd0 + 2, Math.min(1, dt * 3)); cam.pitch = lerp(cam.pitch, 0.3, Math.min(1, dt * 3)); }
      const dyaw = Math.atan2(Math.sin(F.yaw + Math.PI - cam.yaw), Math.cos(F.yaw + Math.PI - cam.yaw));
      cam.yaw += dyaw * Math.min(1, dt * 2.2); cam.dist = lerp(cam.dist, kd0 + 2, Math.min(1, dt * 3)); cam.pitch = lerp(cam.pitch, 0.3, Math.min(1, dt * 3));
      if (S.dreh && Math.abs(cam.dist - kd0 - 2) < 0.2 && Math.abs(dyaw) < 0.05) S.dreh = false;
    }
    av.x = cam.look.x; av.z = cam.look.z; av.speed = 0;
    const cp = Math.cos(cam.pitch), kx = Math.sin(cam.yaw) * cp, ky = Math.sin(cam.pitch), kz = Math.cos(cam.yaw) * cp;
    const frei = S.modus === "all" ? cam.dist : kameraFrei(cam.look.x, cam.look.y, cam.look.z, kx, ky, kz, cam.dist);
    cam.frei = cam.frei === undefined ? frei : frei < cam.frei ? lerp(cam.frei, frei, Math.min(1, dt * 14)) : lerp(cam.frei, frei, Math.min(1, dt * 2.5));
    const kd = Math.min(cam.dist, cam.frei);
    camera.position.set(cam.look.x + kx * kd, cam.look.y + ky * kd, cam.look.z + kz * kd);
    const boden = Math.max(groundAt(camera.position.x, camera.position.z), Gewaesser.spiegel(camera.position.x, camera.position.z)) + 0.5;
    if (camera.position.y < boden) camera.position.y = boden;
    camera.lookAt(cam.look);
    if (!S.gemeldet) { S.gemeldet = true; try { parent.postMessage({ t: "weltBereit" }, "*"); } catch (_) {} }
    return true;
  }
  /* ---------- Bauen (nur mit #bauen): Werkzeuge für das Erzeugen der Welt ---------- */
  if (BAUEN) window.WB = {
    get world() { return world; }, av, create, addTerrain, rebuildTerrain, groundAt, Wege, Gewaesser, setGround, setEnv, save: () => JSON.stringify(world),
    setzen(x, z, yaw = 0) { av.x = x; av.z = z; av.yaw = yaw; },
  };
  /* ---------- Bild: weich und rundlich, mit weniger Einzelheiten (Kuwahara-Malfilter) ---------- */
  let PP = null; const _sz = new T.Vector2();
  function bild() {
    if (BAUEN) { renderer.render(scene, camera); return; }
    renderer.getDrawingBufferSize(_sz); const w = Math.max(2, Math.round(_sz.x * 0.6)), h = Math.max(2, Math.round(_sz.y * 0.6));
    if (!PP) {
      const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      rt.texture.encoding = renderer.outputEncoding;
      const mat = new T.ShaderMaterial({ uniforms: { tD: { value: rt.texture }, px: { value: new T.Vector2(1 / w, 1 / h) } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `uniform sampler2D tD; uniform vec2 px; varying vec2 vUv;
          void main(){
            vec3 m0=vec3(0.),m1=vec3(0.),m2=vec3(0.),m3=vec3(0.), q0=vec3(0.),q1=vec3(0.),q2=vec3(0.),q3=vec3(0.); float n0=0.,n1=0.,n2=0.,n3=0.;
            for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
              float fi = float(i), fj = float(j); if (fi*fi + fj*fj > 10.5) continue;
              vec3 c = texture2D(tD, vUv + vec2(fi, fj) * px * 1.15).rgb, c2 = c * c;
              if (i <= 0 && j <= 0) { m0 += c; q0 += c2; n0 += 1.; }
              if (i >= 0 && j <= 0) { m1 += c; q1 += c2; n1 += 1.; }
              if (i <= 0 && j >= 0) { m2 += c; q2 += c2; n2 += 1.; }
              if (i >= 0 && j >= 0) { m3 += c; q3 += c2; n3 += 1.; }
            }
            m0/=n0; m1/=n1; m2/=n2; m3/=n3;
            vec3 v0=q0/n0-m0*m0, v1=q1/n1-m1*m1, v2=q2/n2-m2*m2, v3=q3/n3-m3*m3;
            float s0=v0.r+v0.g+v0.b, s1=v1.r+v1.g+v1.b, s2=v2.r+v2.g+v2.b, s3=v3.r+v3.g+v3.b;
            // weich gewichtet statt hart gewählt: keine eckigen Kanten
            float w0=1./pow(max(s0,0.)+.0015,2.), w1=1./pow(max(s1,0.)+.0015,2.), w2=1./pow(max(s2,0.)+.0015,2.), w3=1./pow(max(s3,0.)+.0015,2.);
            vec3 c = (m0*w0+m1*w1+m2*w2+m3*w3)/(w0+w1+w2+w3);
            float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, 1.12);
            gl_FragColor = vec4(c, 1.0);
          }` });
      const sc = new T.Scene(); sc.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
      PP = { rt, mat, sc, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
    }
    if (PP.rt.width !== w || PP.rt.height !== h) { PP.rt.setSize(w, h); PP.mat.uniforms.px.value.set(1 / w, 1 / h); }
    renderer.setRenderTarget(PP.rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(PP.sc, PP.cam);
  }
  window.SPIEL_DEBUG = S; S.kam = () => [camera.position.toArray().map(v => +v.toFixed(1)), cam.look.toArray().map(v => +v.toFixed(1)), +cam.dist.toFixed(1), +cam.pitch.toFixed(2)];
  return { bild, laden, ruhig, takt, routeVorbereiten, S, get aktiv() { return S.aktiv; }, FIG, FIG_NAME };
})();
