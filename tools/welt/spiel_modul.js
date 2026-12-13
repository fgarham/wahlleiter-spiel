/* ======================= Wahlleiter-Spiel =======================
   Die Spielwelt läuft auf der Technik von Wolferlschlag. Das Spiel selbst (Würfel, Fragen, Team) liegt in der Seite darüber
   und schickt seinen Zustand per Nachricht. Hier fahren die Spielfiguren (echte Fahrzeugmodelle) den Wanderweg entlang,
   die Kamera folgt der Figur am Zug wie in der Grundeinstellung von Wolferlschlag. */
const SPIEL = (() => {
  const BAUEN = /bauen/.test(location.hash);
  const S = { aktiv: true, bauen: BAUEN, route: null, felder: [], len: [], figuren: [], cur: 0, modus: "follow", bereit: false, decals: [], boegen: [], offen: [] };
  // Spielfiguren: Löwen (Scan eines Löwen-Denkmals, CC0) in sechs Farben, glänzend lackiert wie Brettspielfiguren
  const FIG = ["blau", "rot", "gruen", "lila", "gold", "weiss"];
  const FIG_NAME = { blau: "Blauer Löwe", rot: "Roter Löwe", gruen: "Grüner Löwe", lila: "Lila Löwe", gold: "Goldener Löwe", weiss: "Weißer Löwe" };
  const LACK = { blau: ["#1f6fd0", 0.1, 0.32], rot: ["#cf2f28", 0.1, 0.32], gruen: ["#22994f", 0.1, 0.34], lila: ["#7d4fc9", 0.1, 0.32], gold: ["#d9a531", 0.85, 0.28], weiss: ["#f1ece2", 0.05, 0.38] };
  const LOEWE_H = 2.9;
  // Welt laden: fertige Welt aus welt.json, oder leer zum Bauen
  function laden() {
    world.echtzeit = { an: false };
    if (BAUEN) { world.ground = "grass"; world.env = { time: 12.5, weather: "clear" }; return false; }
    try {
      const x = new XMLHttpRequest(); x.open("GET", "welt.json", false); x.send();
      const w = JSON.parse(x.responseText); world = Object.assign(world, w); world.terrain = w.terrain || []; world.echtzeit = { an: false }; world.menschen = { an: false, gemieden: [], p: {} };
      if (w.spiel) { S.route = w.spiel.route; S.felder = w.spiel.felder; S.spuren = w.spiel.spuren || [{ route: w.spiel.route, felder: w.spiel.felder }]; }
      // Schlichtes Spielbrett: schwarzer Boden statt Wiese, keine Wege (eine weiße Linie zeigt den Weg), kein Gras, nichts bewegt sich
      world.ground = "earth";
      const WEGE = new Set(["pfad", "weg", "waldweg", "feldweg", "schotterweg", "pflasterweg", "gehweg", "strasse", "dorfstrasse"]);
      world.terrain = world.terrain.filter(t => !WEGE.has(t.type));
      world.creations = (world.creations || []).filter(c => { const P = (c.spec || c).parts; return !(Array.isArray(P) && P.length && P.every(p => p && p.shape === "grass")); });
      world.creations = world.creations.filter(c => !(c.spec || c).fahrzeug); // keine Boote
      for (const c of world.creations) { const sp = c.spec || c; if (sp.animation === "sway") sp.animation = "none"; }
      return true;
    } catch (e) { console.error("Welt fehlt", e); return false; }
  }
  // Abschalten, was nicht zur Spielwelt gehört: Palast, Leute, Marc Aurel, Echtzeit-Wetter
  const SCHWARZ = lin("#0b0b0c");
  function schlicht() {
    groundTarget.color.copy(SCHWARZ); groundMat.color.copy(SCHWARZ); coarseMat.color.copy(SCHWARZ);
    groundMat.roughness = coarseMat.roughness = 1; groundMat.metalness = coarseMat.metalness = 0;
    JAHR.wind.value = 0;
  }
  function linieBauen() {
    if (S.linie || !S.route || S.route.length < 2) return;
    // Linie vom Start- bis zum Zielstein
    const R = S.route, fs = S.spuren[0].fs || [], s0 = fs[0] || 0, s1 = fs.length ? fs[fs.length - 1] : S.len[S.len.length - 1];
    const pos = [], idx = [], b = 0.22;
    for (let s = s0, k = 0; s <= s1 + 0.01; s += 0.8, k++) {
      const p = punktSp(S.spuren[0], s), nx = Math.cos(p.yaw), nz = -Math.sin(p.yaw), y = groundAt(p.x, p.z) + 0.06;
      pos.push(p.x - nx * b, y, p.z - nz * b, p.x + nx * b, y, p.z + nz * b);
      if (k) { const i = k * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.renderOrder = 3; m.frustumCulled = false; scene.add(m); S.linie = m;
  }
  // Bäume zwischen Kamera und Figur ausblenden, damit die Sicht frei bleibt
  let baeume = null, baumT = 0;
  function sichtFrei(ziel) {
    if (!baeume || baumT++ % 120 === 0) { baeume = []; for (const w of root.children) { const sp = w.userData && w.userData.spec; if (sp && Array.isArray(sp.parts) && sp.parts.some(p => p && p.shape === "tree")) baeume.push(w); } }
    if (!ziel) { for (const w of baeume) w.visible = true; return; }
    const cx = camera.position.x, cz = camera.position.z, dx = ziel.x - cx, dz = ziel.z - cz, L2 = dx * dx + dz * dz || 1;
    for (const w of baeume) {
      const px = w.position.x - cx, pz = w.position.z - cz, u = (px * dx + pz * dz) / L2;
      let weg = false; if (u > -0.15 && u < 0.92) { const qx = px - u * dx, qz = pz - u * dz; weg = qx * qx + qz * qz < 30; }
      w.visible = !weg;
    }
  }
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
    const laenge = R => { const L = [0]; for (let i = 1; i < R.length; i++) L.push(L[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); return L; };
    S.len = laenge(S.route);
    for (const sp of S.spuren) { sp.len = laenge(sp.route); sp.fs = sp.felder.map(([x, z]) => { let b = 0, bd = 1e12; for (let k = 0; k < sp.route.length; k++) { const d = (sp.route[k][0] - x) ** 2 + (sp.route[k][1] - z) ** 2; if (d < bd) { bd = d; b = k; } } return sp.len[b]; }); }
    S.wegPunkte = []; for (const sp of S.spuren) for (let i = 0; i < sp.route.length; i += 3) S.wegPunkte.push(sp.route[i]);
    S.alleSteine = []; const gesehen = {}; for (const sp of S.spuren) for (const f of sp.felder) { const k = Math.round(f[0]) + "," + Math.round(f[1]); if (!gesehen[k]) { gesehen[k] = 1; S.alleSteine.push(f); } }
  }
  function punktSp(sp, s) { const L = sp.len, R = sp.route; s = clamp(s, 0, L[L.length - 1]);
    let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
    const t = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]); return { x: lerp(R[lo][0], R[hi][0], t), z: lerp(R[lo][1], R[hi][1], t), yaw: Math.atan2(R[hi][0] - R[lo][0], R[hi][1] - R[lo][1]) }; }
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
    const gezeigt = {};
    S.spuren.forEach(sp => D.LAY.forEach((k, i) => {
      const [x, z, yaw] = sp.felder[i], schl = Math.round(x) + "," + Math.round(z); if (gezeigt[schl]) return; gezeigt[schl] = 1;
      const gi = D.GATES.findIndex(g => g.at === i), big = gi >= 0 || k === "S" || k === "Z";
      const sym = { S: "▶", q: "?", t: "§", e: "!", j: "☎", g: "✓", Z: "★" }[k];
      const col = k === "S" || k === "Z" ? "#e8a33c" : gi >= 0 ? "#1f8ee0" : PHC[D.phasen[i]];
      const r = big ? 2.3 : 1.9;
      const m = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshStandardMaterial({ map: symbolBild(sym, col, k === "S" || k === "Z"), transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -yaw + Math.PI; m.position.set(x, groundAt(x, z) + 0.395, z); m.renderOrder = 2; m.receiveShadow = true;
      scene.add(m); S.decals.push(m);
    }));
    // Schlusssteine der Torbögen leuchten blau, nach dem Meilenstein grün
    D.GATES.forEach((g, gi) => {
      const [x, z, yaw] = S.felder[g.at], st = new T.Mesh(new T.BoxGeometry(0.5, 0.62, 0.62), new T.MeshStandardMaterial({ color: 0x5cc4ff, emissive: 0x0080c9, emissiveIntensity: 0.8, roughness: 0.4 }));
      st.position.set(x, groundAt(x, z) + 7.3, z); st.rotation.y = yaw; st.castShadow = true; scene.add(st); S.boegen.push(st);
    });
  }
  /* ---------- Spielfiguren ---------- */
  function figurBauen(i, key) {
    const g = new T.Group(); scene.add(g);
    const F = { g, key, s: 0, ziel: 0, v: 0, seite: 0, yaw: 0, x: 0, z: 0, bereit: false, wipp: Math.random() * 6 };
    Palast.modellLaden("loewe").then(M => {
      const geo = M.haupt; if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox, k = LOEWE_H / Math.max(0.01, bb.max.y - bb.min.y), [c, met, rau] = LACK[key];
      const stoff = new T.MeshStandardMaterial({ color: lin(c), metalness: met, roughness: rau, envMapIntensity: 1.2 });
      const m = new T.Mesh(geo, stoff); m.castShadow = m.receiveShadow = true;
      m.scale.setScalar(k); m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k + 0.16, -(bb.min.z + bb.max.z) / 2 * k);
      const fuss = new T.Mesh(new T.CylinderGeometry(1.25, 1.35, 0.16, 40), new T.MeshStandardMaterial({ color: lin(c), metalness: met, roughness: rau * 0.8 }));
      fuss.position.y = 0.08; fuss.castShadow = fuss.receiveShadow = true;
      const kipp = new T.Group(); kipp.add(m, fuss); g.add(kipp); F.kipp = kipp; F.bereit = true;
    }).catch(e => console.warn("Löwe fehlt", e));
    return F;
  }
  function figurenAbgleichen(pl) {
    pl.forEach((p, i) => {
      const key = FIG[(p.f ?? i) % FIG.length];
      if (!S.figuren[i] || S.figuren[i].key !== key) {
        if (S.figuren[i]) scene.remove(S.figuren[i].g);
        const F = figurBauen(i, key); S.figuren[i] = F;
      }
      const F = S.figuren[i], sp = S.spuren[(p.r || 0) % S.spuren.length];
      if (F.sp !== sp) { F.sp = sp; F.s = F.ziel = sp.fs[Math.min(p.pos, sp.fs.length - 1)]; }
    });
    while (S.figuren.length > pl.length) scene.remove(S.figuren.pop().g);
  }
  function sync(st) {
    if (!S.route) return;
    if (!S.figuren.length) S.dreh = true;
    figurenAbgleichen(st.pl);
    const ort = p => { const f = S.spuren[(p.r || 0) % S.spuren.length].felder[Math.min(p.pos, 21)] || [0, 0]; return Math.round(f[0]) + "," + Math.round(f[1]); };
    const auf = {}, n = {}; st.pl.forEach(p => n[ort(p)] = (n[ort(p)] || 0) + 1);
    st.pl.forEach((p, i) => { const F = S.figuren[i], o = ort(p), k = auf[o] = (auf[o] || 0) + 1; F.ziel = F.sp.fs[Math.min(p.pos, F.sp.fs.length - 1)]; if (st.sofort) F.s = F.ziel; F.seiteZiel = n[o] > 1 ? (k - 1 - (n[o] - 1) / 2) * 2.6 : 0; });
    if (st.cur !== S.cur || st.sofort) { S.cur = st.cur; S.dreh = true; }
    (st.open || []).forEach((o, gi) => { const b = S.boegen[gi]; if (b) { b.material.color.set(o ? 0x8ff0c2 : 0x5cc4ff); b.material.emissive.set(o ? 0x1d7a4a : 0x0080c9); } });
  }
  addEventListener("message", e => {
    const d = e.data; if (!d || typeof d !== "object") return;
    if (d.t === "daten") { S.D = d.D; felderZeigen(d.D); }
    else if (d.t === "sync") sync(d);
    else if (d.t === "modus") { S.modus = d.m; S.dreh = true; }
    else if (d.t === "film") FILM.start(d.F);
    else if (d.t === "filmStopp") { if (FILM.aktiv) { FILM.stopp(); } }
    else if (d.t === "filmVorladen") FILM.vorladen(d.cast || []);
  });
  /* ---------- Takt: Figuren fahren, Kamera folgt ---------- */
  const _v = new T.Vector3();
  function takt(dt, t) {
    if (BAUEN) return false;
    loeweSetzen(); schlicht(); linieBauen();
    avatar.visible = false;
    for (const F of S.figuren) {
      const d = F.ziel - F.s, vmax = 11, a = 6;
      const want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * a * Math.abs(d)));
      F.v = lerp(F.v, want, Math.min(1, dt * 3)); if (Math.abs(d) < 0.05 && Math.abs(F.v) < 0.3) { F.v = 0; F.s = F.ziel; }
      F.s += F.v * dt; F.seite = lerp(F.seite || 0, F.seiteZiel || 0, Math.min(1, dt * 2));
      if (!F.sp) continue;
      const p = punktSp(F.sp, F.s), q = punktSp(F.sp, F.s + 2.2);
      let yaw = Math.atan2(q.x - p.x, q.z - p.z); if (F.v < -0.2) yaw += 0; F.yaw = F.yaw === undefined ? yaw : F.yaw + Math.atan2(Math.sin(yaw - F.yaw), Math.cos(yaw - F.yaw)) * Math.min(1, dt * 6);
      const nx = Math.cos(F.yaw), nz = -Math.sin(F.yaw);
      F.x = p.x + nx * F.seite; F.z = p.z + nz * F.seite;
      const y = groundAt(F.x, F.z), yv = groundAt(F.x + Math.sin(F.yaw) * 1.5, F.z + Math.cos(F.yaw) * 1.5), yh = groundAt(F.x - Math.sin(F.yaw) * 1.5, F.z - Math.cos(F.yaw) * 1.5);
      let auf = 0; for (const q of S.alleSteine) if (Math.hypot(q[0] - F.x, q[1] - F.z) < 2.3) { auf = 0.38; break; }
      F.g.position.set(F.x, y + auf + 0.02, F.z); F.g.rotation.set(0, 0, 0); F.g.rotateY(F.yaw); F.g.rotateX(-Math.atan2(yv - yh, 3));
      if (F.kipp) { const h = Math.abs(F.v) > 0.3 ? Math.abs(Math.sin(t * 9 + F.wipp)) * 0.35 : 0; F.kipp.position.y = lerp(F.kipp.position.y, h, Math.min(1, dt * 12)); }
    }
    if (FILM.aktiv) { sichtFrei(null); FILM.takt(dt, t); return true; }
    { const Fa = S.figuren[S.cur]; sichtFrei(S.modus === "all" ? null : Fa ? { x: Fa.x, z: Fa.z } : null); }
    // Kamera: wie die Grundeinstellung von Wolferlschlag, hinter der Figur am Zug
    const F = S.figuren[S.cur];
    if (!F) { const f0 = S.felder[0] || [0, 0, 0]; cam.look.set(f0[0], groundAt(f0[0], f0[1]) + 1.6, f0[1]); cam.dist = 26; cam.pitch = 0.62; cam.yaw = f0[2] + Math.PI; }
    else if (S.modus === "all") {
      cam.look.lerp(_v.set(0, groundAt(0, 0) + 2, 10), Math.min(1, dt * 2));
      cam.dist = lerp(cam.dist, 230, Math.min(1, dt * 2)); cam.pitch = lerp(cam.pitch, 0.95, Math.min(1, dt * 2));
    } else {
      const kd0 = 6.5, kh = 1.2;
      cam.look.lerp(_v.set(F.x, groundAt(F.x, F.z) + kh + 0.6, F.z), Math.min(1, dt * 6));
      if (S.dreh) { cam.dist = lerp(cam.dist, kd0 + 18, Math.min(1, dt * 2)); cam.pitch = lerp(cam.pitch, 0.62, Math.min(1, dt * 2)); }
      const dyaw = Math.atan2(Math.sin(F.yaw + Math.PI - cam.yaw), Math.cos(F.yaw + Math.PI - cam.yaw));
      cam.yaw += dyaw * Math.min(1, dt * 2.2); cam.dist = lerp(cam.dist, kd0 + 18, Math.min(1, dt * 2)); cam.pitch = lerp(cam.pitch, 0.62, Math.min(1, dt * 2));
      if (S.dreh && Math.abs(cam.dist - kd0 - 18) < 0.4 && Math.abs(dyaw) < 0.05) S.dreh = false;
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
  /* ---------- Film: kurze Einspieler mit Figuren aus der Microsoft Rocketbox Library (MIT) ---------- */
  const FILM = (() => {
    const PFAD = "film/", GESCHL = { maria: "f", kathi: "f", vroni: "f", gerda: "f", sepp: "m", hans: "m", lukas: "m", toni: "m" };
    const NAME = { maria: "Maria", kathi: "Kathi", vroni: "Vroni", gerda: "Gerda", sepp: "Sepp", hans: "Hans", lukas: "Lukas", toni: "Toni" };
    const cache = {}, animC = {};
    // Figuren liegen als {glb: base64} in .json (Bilder als eigene Dateien) – ohne data:-Adressen, die manche Umgebungen sperren
    const ld = u => new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open("GET", PFAD + u); x.responseType = "text";
      x.onload = () => { try { if (x.status >= 400) throw new Error("HTTP " + x.status); const b = atob(JSON.parse(x.responseText).glb), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); new T.GLTFLoader().parse(a.buffer, PFAD, ok, no); } catch (e) { no(e); } };
      x.onerror = () => no(new Error("Netz")); x.send(); });
    const animSet = g => animC[g] || (animC[g] = ld("anim_" + g + ".json").then(G => { const m = {}; for (const c of G.animations) { c.tracks = c.tracks.filter(t => t.name.indexOf("Bip01") === 0); m[c.name] = c; } return m; }));
    function person(k) {
      return cache[k] || (cache[k] = Promise.all([ld(k + ".json"), animSet(GESCHL[k])]).then(([G, A]) => {
        const m = G.scene; m.scale.setScalar(0.01); let kopf = null, gesicht = null;
        m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.morphTargetDictionary) gesicht = o; for (const st of [].concat(o.material)) st.envMapIntensity = 0.75; } if (o.name === "Bip01_Head") kopf = o; });
        const g = new T.Group(); g.add(m);
        return { k, g, m, A, kopf, gesicht, mixer: new T.AnimationMixer(m), akt: null, blink: 1 + Math.random() * 3, bz: 0, mund: 0, spricht: false, ph: Math.random() * 9 };
      }));
    }
    const F = { aktiv: false, P: [], zeilen: [], i: -1, tz: 0, kpos: new T.Vector3(), klook: new T.Vector3(), zpos: new T.Vector3(), zlook: new T.Vector3(), schnitt: true };
    let ut = null;
    function untertitel(name, txt) {
      if (!ut) { ut = document.createElement("div"); ut.id = "filmUT"; document.body.appendChild(ut); }
      ut.innerHTML = txt ? (name ? `<b>${name}</b>` : "") + `<span>${txt}</span>` : ""; ut.style.opacity = txt ? 1 : 0;
    }
    function spiel(P, name, fade = 0.45) {
      const c = P.A[name] || P.A.idle_neutral_01; if (!c) return;
      const a = P.mixer.clipAction(c); if (P.akt === a) return;
      a.reset(); a.setLoop(T.LoopRepeat, Infinity); a.time = Math.random() * Math.min(2, c.duration * 0.3); a.play();
      if (P.akt) a.crossFadeFrom(P.akt, fade, true); P.akt = a;
    }
    const morph = (P, n, v) => { const G = P.gesicht; if (!G) return; const i = G.morphTargetDictionary[n]; if (i !== undefined) G.morphTargetInfluences[i] = v; };
    function bloecke() { const L = []; for (const c of world.creations || []) for (const i of c.instances || []) L.push([i.x, i.z]); return L; }
    function buehne(ort, n) {
      ort = clamp(ort, 0, S.felder.length - 1);
      const B = bloecke(), stuetzen = [];
      const tore = ((S.D && S.D.GATES) || []).map(g => g.at).concat([S.felder.length - 1]);
      for (const gi of tore) { const g = S.felder[gi]; if (!g) continue; const gx = Math.cos(g[2]), gz = -Math.sin(g[2]); stuetzen.push([g[0] + gx * 3.3, g[1] + gz * 3.3], [g[0] - gx * 3.3, g[1] - gz * 3.3]); }
      const alle = B.concat(stuetzen, stuetzen, stuetzen);
      const sBasis = (() => { const f = S.felder[ort]; let bi = 0, bd = 1e9; for (let i = 0; i < S.route.length; i += 2) { const d = Math.hypot(S.route[i][0] - f[0], S.route[i][1] - f[1]); if (d < bd) { bd = d; bi = i; } } return S.len[bi]; })();
      const minAbst = (x, z) => { let d = 99; for (const q of alle) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) d = e; } return d; };
      let best = null;
      for (const off of [0, 6, -6, 11, -11]) for (const sg of [1, -1]) for (const ab of [7, 10, 14, 19, 24]) {
        const p = punktBei(sBasis + off), dx = Math.sin(p.yaw), dz = Math.cos(p.yaw), nx = dz, nz = -dx;
        const cx = p.x + nx * sg * ab, cz = p.z + nz * sg * ab;
        let d = minAbst(cx, cz); for (const q of S.alleSteine) d = Math.min(d, Math.hypot(q[0] - cx, q[1] - cz) - 1.5); for (const q of S.wegPunkte) d = Math.min(d, Math.hypot(q[0] - cx, q[1] - cz) - 1.2);
        let h = 0; for (const [ox, oz] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) h = Math.max(h, Math.abs(groundAt(cx + ox, cz + oz) - groundAt(cx, cz)));
        const nass = Gewaesser.spiegel(cx, cz) > groundAt(cx, cz) - 0.05 ? 50 : 0;
        // freie Sicht von der Kamera (auf der Wegseite) zur Gruppe
        let sicht = 9; for (let k = 0.15; k <= 1.0001; k += 0.08) { const x = cx - nx * sg * 11 * k, z = cz - nz * sg * 11 * k; sicht = Math.min(sicht, minAbst(x, z)); }
        const wert = Math.min(d, 6) + Math.min(sicht, 3) * 1.6 - h * 3 - nass - Math.abs(off) * 0.12 - ab * 0.05;
        if (!best || wert > best.wert) best = { wert, cx, cz, sg, nx, nz, dx, dz };
      }
      const { cx, cz, sg, nx, nz, dx, dz } = best, vx = cx - nx * sg * 6, vz = cz - nz * sg * 6, plaetze = [];
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 1.25, tief = Math.abs(o) * 0.35;
        const px = cx + dx * o + nx * sg * tief, pz = cz + dz * o + nz * sg * tief;
        const zx = lerp(vx, cx + nx * sg * 1.5, 0.55), zz = lerp(vz, cz + nz * sg * 1.5, 0.55);
        plaetze.push({ x: px, z: pz, y: groundAt(px, pz), r: Math.atan2(zx - px, zz - pz) });
      }
      return { cx, cz, vx, vz, plaetze };
    }
    async function start(D) {
      stopp(true); F.aktiv = true; F.D = D; F.i = -1; F.tz = 0; F.laedt = true; F.schnitt = true; untertitel("", "Film wird geladen …");
      try {
        const P = await Promise.all(D.cast.map(person));
        if (!F.aktiv || F.D !== D) return;
        const B = buehne(D.ort, P.length); F.B = B; F.P = P;
        P.forEach((p, i) => { const q = B.plaetze[i]; p.g.position.set(q.x, q.y, q.z); p.g.rotation.set(0, q.r, 0); scene.add(p.g); p.akt && p.akt.stop(); p.akt = null; spiel(p, "idle_neutral_01", 0); p.mixer.update(0.01); });
        for (const fg of S.figuren) fg.g.visible = false;
        F.laedt = false; untertitel("", ""); naechste();
      } catch (e) { console.warn("Film fehlt", e); ende(); }
    }
    function naechste() {
      F.i++; const z = F.D.zeilen[F.i]; if (!z) return ende();
      F.tz = 0; F.dauer = z.d || clamp(1.4 + z.txt.length * 0.058, 2.6, 7.5);
      F.P.forEach(p => { p.spricht = p.k === z.w; spiel(p, p.spricht ? (z.a || "gestic_talk_neutral_01") : (z.alle || (z.hoer && z.hoer[p.k]) || (Math.random() < 0.5 ? "gestic_listen_accept_01" : "idle_neutral_01"))); });
      untertitel(z.w ? NAME[z.w] : "", z.txt); F.schuss = z.kam || (F.i === 0 ? "weit" : F.i % 3 === 2 ? "zwei" : "nah"); F.schnitt = true;
    }
    const _h = new T.Vector3(), _a = new T.Vector3();
    function kopfPos(p, v) { if (p.kopf) p.kopf.getWorldPosition(v); else v.set(p.g.position.x, p.g.position.y + 1.65, p.g.position.z); return v; }
    function kamera(dt) {
      const B = F.B, z = F.D.zeilen[F.i] || {}, sp = F.P.find(p => p.k === z.w) || F.P[0];
      if (F.schuss === "weit" || !sp) {
        const gy = groundAt(B.cx, B.cz); F.zlook.set(B.cx, gy + 1.1, B.cz);
        const hf = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), breit = (F.P.length - 1) * 1.25 + 1.8;
        const ab = Math.max(4.5, breit * 0.42 / Math.tan(hf / 2)), ux = (B.vx - B.cx) / 6, uz = (B.vz - B.cz) / 6;
        F.zpos.set(B.cx + ux * ab, gy + 1.55 + ab * 0.05, B.cz + uz * ab);
      } else {
        kopfPos(sp, _h); const r = sp.g.rotation.y, fx = Math.sin(r), fz = Math.cos(r);
        const nah = F.schuss === "nah", ab = nah ? 1.65 : 3.4, seit = nah ? 0.45 : 1.1;
        F.zpos.set(_h.x + fx * ab + fz * seit, _h.y + (nah ? 0.02 : 0.25), _h.z + fz * ab - fx * seit);
        F.zlook.set(_h.x - fz * (nah ? 0.05 : 0.6), _h.y - (nah ? 0.08 : 0.35), _h.z + fx * (nah ? 0.05 : 0.6));
      }
      if (F.schnitt) { F.kpos.copy(F.zpos); F.klook.copy(F.zlook); F.schnitt = false; }
      else { const k = Math.min(1, dt * 0.9); F.kpos.lerp(F.zpos, k); F.klook.lerp(F.zlook, Math.min(1, dt * 2)); }
      // langsame Kamerafahrt
      _a.copy(F.kpos).sub(F.klook).multiplyScalar(-0.012 * F.tz).add(F.kpos);
      camera.position.copy(_a); const boden = groundAt(_a.x, _a.z) + 0.4; if (camera.position.y < boden) camera.position.y = boden;
      camera.lookAt(F.klook);
    }
    function takt(dt, t) {
      if (F.laedt || !F.P.length) { return; }
      F.tz += dt; if (F.tz >= F.dauer) naechste(); if (!F.aktiv) return;
      for (const p of F.P) {
        p.mixer.update(dt);
        p.blink -= dt; if (p.blink < 0) { p.bz = 0.16; p.blink = 2 + Math.random() * 4; } p.bz = Math.max(0, p.bz - dt); morph(p, "AU_45_Blink", p.bz > 0 ? Math.sin((p.bz / 0.16) * Math.PI) : 0);
        const ziel = p.spricht && F.tz < F.dauer - 0.5 ? (0.18 + 0.5 * Math.abs(Math.sin(t * 10.5 + p.ph)) * (0.6 + 0.4 * Math.sin(t * 3.1 + p.ph))) : 0;
        p.mund = lerp(p.mund, ziel, Math.min(1, dt * 18)); morph(p, "AA_VI_10_aa", p.mund); morph(p, "AA_VI_13_O", p.spricht ? p.mund * 0.35 * (0.5 + 0.5 * Math.sin(t * 4 + p.ph)) : 0);
        morph(p, "HB_07_MouthSmile", F.D.laecheln ? 0.35 : 0);
      }
      kamera(dt);
    }
    function ende() { stopp(); try { parent.postMessage({ t: "filmEnde" }, "*"); } catch (_) {} }
    function stopp(still) {
      for (const p of F.P) { try { scene.remove(p.g); p.mixer.stopAllAction(); p.akt = null;
        p.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const st of [].concat(o.material)) { for (const k of ["map", "normalMap", "alphaMap"]) if (st[k]) st[k].dispose(); st.dispose(); } } }); } catch (e) { console.warn(e); } delete cache[p.k]; }
      F.P = []; F.aktiv = false; F.laedt = false; untertitel("", ""); for (const fg of S.figuren) fg.g.visible = true; if (!still) { S.dreh = true; cam.frei = undefined; }
    }
    return { start, stopp, takt, vorladen: L => L.forEach(person), sprung: () => { F.tz = F.dauer; }, get aktiv() { return F.aktiv; } };
  })();
  /* ---------- Bauen (nur mit #bauen): Werkzeuge für das Erzeugen der Welt ---------- */
  if (BAUEN) window.WB = {
    get world() { return world; }, av, create, addTerrain, rebuildTerrain, groundAt, Wege, Gewaesser, setGround, setEnv, save: () => JSON.stringify(world),
    setzen(x, z, yaw = 0) { av.x = x; av.z = z; av.yaw = yaw; },
  };
  function bild() { renderer.render(scene, camera); }
  window.SPIEL_DEBUG = S; S.film = FILM; S.kam = () => [camera.position.toArray().map(v => +v.toFixed(1)), cam.look.toArray().map(v => +v.toFixed(1)), +cam.dist.toFixed(1), +cam.pitch.toFixed(2)];
  return { bild, laden, ruhig, takt, routeVorbereiten, S, get aktiv() { return S.aktiv; }, FIG, FIG_NAME };
})();
