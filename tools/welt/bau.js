// Erzeugt die Spielwelt mit den Werkzeugen von Wolferlschlag (welt.html#bauen) und gibt sie als JSON zurück.
async (OPT) => {
  const W = window.WB, sleep = ms => new Promise(r => setTimeout(r, ms));
  const at = (x, z, yaw = 0) => W.setzen(x, z, yaw);
  const mk = (spec, x, z, yaw = 0) => { at(x, z, yaw); const c = W.create(Object.assign({ forward: 0, right: 0 }, spec), "Spielwelt"); return c; };
  const ter = (f, x, z) => { at(x, z, 0); return W.addTerrain(Object.assign({ forward: 0, right: 0 }, f), "Spielwelt"); };
  const log = [];
  // ---------- Landschaft ----------
  W.setGround("grass"); W.world.ground = "grass";
  [[125, 40, 70, 16], [-130, 130, 80, 9], [70, -175, 60, 7], [-170, -150, 90, 13], [190, 170, 90, 12], [-220, 20, 70, 10]].forEach(([x, z, r, h]) => ter({ type: "hill", radius: r, height: h }, x, z));
  [[0, -560, 280, 150], [-330, -480, 210, 120], [300, -500, 230, 130], [-560, -300, 220, 90], [560, -320, 220, 95]].forEach(([x, z, r, h]) => ter({ type: "mountain", radius: r, height: h }, x, z));
  W.rebuildTerrain();
  ter({ type: "see", radius: 36, tiefe: 4 }, -112, -42);
  W.rebuildTerrain(); await sleep(300);
  // ---------- Wegpunkte und Wanderweg ----------
  const WP = OPT.wp;
  const anker = WP.map(([x, z]) => mk({ name: "Wegstein", parts: [{ shape: "rock", pos: [0, 0.2, 0], size: [0.5, 0.4, 0.45], mat: "stone", color: "#8f8a80" }], physics: { anchored: true } }, x + 3.2, z));
  const wege = [];
  for (let i = 0; i < anker.length - 1; i++) { const t = W.addTerrain({ type: "schotterweg", von: anker[i].id, nach: anker[i + 1].id }, "Wanderweg"); wege.push(t); log.push(t ? t.id + " " + (t.pfad ? t.pfad.length : 0) : "kein Weg " + i); }
  W.rebuildTerrain(); await sleep(300);
  // Route: Wege aneinanderhängen (Richtung prüfen)
  let route = [];
  for (const t of wege) { if (!t || !t.pfad) continue; let p = t.pfad.map(q => [q[0], q[1]]); if (route.length) { const e = route[route.length - 1], a = p[0], b = p[p.length - 1]; if (Math.hypot(b[0] - e[0], b[1] - e[1]) < Math.hypot(a[0] - e[0], a[1] - e[1])) p.reverse(); } route.push(...p); }
  // gleichmäßig auf 1 m
  const L = [0]; for (let i = 1; i < route.length; i++) L.push(L[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  const tot = L[L.length - 1], R = [];
  const bei = s => { let k = 0; while (k < L.length - 2 && L[k + 1] < s) k++; const u = (s - L[k]) / Math.max(1e-6, L[k + 1] - L[k]); return [route[k][0] + (route[k + 1][0] - route[k][0]) * u, route[k][1] + (route[k + 1][1] - route[k][1]) * u]; };
  for (let s = 0; s <= tot; s += 1) R.push(bei(s).map(v => Math.round(v * 100) / 100));
  // Felder
  const N = OPT.felder, rand0 = 13, felder = [];
  for (let i = 0; i < N; i++) { const s = rand0 + (tot - rand0 - 22) * i / (N - 1), p = bei(s), q = bei(Math.min(tot, s + 1.5)), r = bei(Math.max(0, s - 1.5)); felder.push([Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, Math.round(Math.atan2(q[0] - r[0], q[1] - r[1]) * 1000) / 1000]); }
  felder.forEach(([x, z, yaw], i) => {
    const big = OPT.gates.includes(i) || i === 0 || i === N - 1, r = big ? 2.7 : 2.25;
    const c = mk({ name: "Steinplatte", parts: [{ shape: "cylinder", pos: [0, 0.05, 0], size: [r * 2, 0.12, r * 2], mat: "flagstone", color: "#b9b3a7" }], physics: { anchored: true } }, x, z, yaw);
    if (c) c.instances[0].rot = yaw;
    if (OPT.gates.includes(i) || i === N - 1) { // Torbogen aus Bruchstein über dem Weg
      const parts = [], Rb = 3.3, H0 = 4.0;
      for (const sx of [-1, 1]) parts.push({ shape: "roundbox", pos: [sx * Rb, H0 / 2, 0], size: [0.75, H0, 0.8], mat: "stonewall", color: "#a8a196", round: 0.04 });
      const n = 9; for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, am = (a0 + a1) / 2; parts.push({ shape: "roundbox", pos: [Math.cos(am) * Rb, H0 + Math.sin(am) * Rb, 0], size: [0.75, Rb * (a1 - a0) * 1.08, 0.8], rot: [0, 0, am * 180 / Math.PI], mat: "stonewall", color: "#a8a196", round: 0.04 }); }
      const g = mk({ name: "Torbogen", parts, physics: { anchored: true } }, x, z, yaw); if (g) g.instances[0].rot = yaw;
    }
  });
  // ---------- Stationen ----------
  const S = OPT.stationen;
  for (const st of S) {
    const c = mk(st.spec, st.x, st.z, st.yaw || 0);
    log.push((c ? c.id + " " + c.name + " x" + c.instances.length : "FEHLT " + (st.spec.name || st.spec.tier || st.spec.fahrzeug)));
    await sleep(30);
  }
  // Wege und Steg
  for (const w of OPT.extraWege || []) { at(w.x, w.z, w.yaw || 0); const t = W.addTerrain(Object.assign({ forward: 0, right: 0 }, w.f), "Spielwelt"); log.push(t ? "weg " + t.id : "kein extra weg"); }
  W.rebuildTerrain();
  // Löwen-Denkmal hinter dem letzten Feld
  const e = felder[N - 1], ly = e[2], lx = R[R.length - 1][0], lz = R[R.length - 1][1];
  const sockel = mk({ name: "Denkmalsockel", parts: [{ shape: "roundbox", pos: [0, 0.3, 0], size: [5.2, 0.6, 3.6], mat: "flagstone", color: "#b9b3a7", round: 0.05 }, { shape: "roundbox", pos: [0, 1.35, 0], size: [3.6, 1.5, 2.2], mat: "marble", color: "#d8d2c6", round: 0.04 }, { shape: "roundbox", pos: [0, 2.17, 0], size: [3.9, 0.16, 2.5], mat: "marble", color: "#d8d2c6", round: 0.03 }], physics: { anchored: true } }, lx, lz, ly);
  if (sockel) sockel.instances[0].rot = ly + Math.PI;
  W.world.spiel = { route: R, felder, loewe: { x: lx, z: lz, y: 2.25, yaw: ly + Math.PI, s: 1.6 } };
  W.world.avatar = { x: felder[0][0], z: felder[0][1], yaw: felder[0][2] };
  W.world.env = { time: 12.5, weather: "clear" };
  await sleep(1500);
  return { log, n: R.length, tot, json: W.save() };
}
