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
  const ARTEN_W = OPT.wegArten || [];
  for (let i = 0; i < anker.length - 1; i++) { const t = W.addTerrain({ type: ARTEN_W[i] || "feldweg", von: anker[i].id, nach: anker[i + 1].id }, "Wanderweg"); wege.push(t); log.push(t ? t.id + " " + (t.pfad ? t.pfad.length : 0) : "kein Weg " + i); }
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
    const c = mk({ name: "Steinplatte", parts: [{ shape: "cylinder", pos: [0, 0.13, 0], size: [r * 2, 0.24, r * 2], mat: "flagstone", color: "#9c9486" }], physics: { anchored: true } }, x, z, yaw);
    if (c) c.instances[0].rot = yaw;
    if (OPT.gates.includes(i) || i === N - 1) { // Torbogen aus Bruchstein über dem Weg
      const parts = [], Rb = 3.3, H0 = 4.0;
      for (const sx of [-1, 1]) parts.push({ shape: "roundbox", pos: [sx * Rb, H0 / 2, 0], size: [0.75, H0, 0.8], mat: "stonewall", color: "#8e8578", round: 0.04 });
      const n = 9; for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, am = (a0 + a1) / 2; parts.push({ shape: "roundbox", pos: [Math.cos(am) * Rb, H0 + Math.sin(am) * Rb, 0], size: [0.75, Rb * (a1 - a0) * 1.08, 0.8], rot: [0, 0, am * 180 / Math.PI], mat: "stonewall", color: "#8e8578", round: 0.04 }); }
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
  // ---------- Leben am Wegrand ----------
  {
    const rnd = (() => { let a = 1234567; return () => ((a = (a * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();
    const frei = (x, z, dmin) => { for (let i = 0; i < R.length; i += 2) if (Math.hypot(R[i][0] - x, R[i][1] - z) < dmin) return false; for (const f of felder) if (Math.hypot(f[0] - x, f[1] - z) < dmin + 2) return false; return Math.hypot(x + 112, z + 42) > 42; };
    const BAUM = (typ, h, leaf) => ({ name: "Baum am Weg", parts: [{ shape: "tree", pos: [0, 0, 0], tree: Object.assign({ type: typ, height: h }, leaf ? { leaf } : {}) }], physics: { anchored: true } });
    const D = {
      busch: () => ({ name: "Strauch", animation: "sway", parts: [{ shape: "tree", pos: [0, 0, 0], tree: { type: "bush", height: 1.8 + rnd() * 1.4, trunk: 0.12, leaf: ["#3d5a28", "#4a6a2a", "#566f2c"][Math.floor(rnd() * 3)], leaf2: "#5e7a34", density: 1.3, leafSize: 0.9 } }], physics: { anchored: true } }),
      blumen: () => ({ name: "Blumen am Weg", parts: [{ shape: "grass", pos: [0, 0, 0], grass: { type: "blumen", radius: 3 + rnd() * 2.5, dichte: 0.9, kanal: Math.floor(rnd() * 4) } }], physics: { anchored: true } }),
      obst: () => BAUM("oval", 6 + rnd() * 3),
      laub: () => BAUM(rnd() < 0.5 ? "round" : "oval", 9 + rnd() * 6),
      nadel: () => BAUM("cone", 8 + rnd() * 8),
      stein: () => ({ name: "Feldstein", parts: [{ shape: "rock", pos: [0, 0.3, 0], size: [1 + rnd() * 1.4, 0.6 + rnd() * 0.6, 0.9 + rnd() * 1.1], mat: "rock", color: "#8a877c" }], physics: { anchored: true } }),
      schilf: () => ({ name: "Schilf", parts: [{ shape: "grass", pos: [0, 0, 0], grass: { type: "reed", radius: 2.2, height: 1.6 } }], physics: { anchored: true } }),
      laterne: () => ({ name: "Laterne", parts: [{ shape: "cylinder", pos: [0, 0.1, 0], size: [0.34, 0.2, 0.34], mat: "metal", color: "#2c2b29" }, { shape: "cylinder", pos: [0, 1.2, 0], size: [0.09, 2.1, 0.09], mat: "metal", color: "#2c2b29" }, { shape: "roundbox", pos: [0, 2.52, 0], size: [0.32, 0.46, 0.32], mat: "glass", color: "#e8eef0" }, { shape: "sphere", pos: [0, 2.48, 0], size: [0.13, 0.17, 0.13], mat: "light", color: "#ffd59a", glow: true }, { shape: "pyramid", pos: [0, 2.86, 0], size: [0.46, 0.22, 0.46], mat: "metal", color: "#2c2b29" }], physics: { anchored: true } }),
      zaun: (len) => { const p = [], n = Math.max(2, Math.round(len / 2.4)); for (let k = 0; k <= n; k++) p.push({ shape: "roundbox", pos: [0, 0.55, -len / 2 + len * k / n], size: [0.12, 1.1, 0.12], mat: "wood", color: "#6e5638", round: 0.02 }); for (const y of [0.45, 0.85]) p.push({ shape: "roundbox", pos: [0, y, 0], size: [0.06, 0.12, len], mat: "wood", color: "#7d6443", round: 0.015 }); return { name: "Weidezaun", parts: p, physics: { anchored: true } }; },
    };
    // Mischung je Wegabschnitt (Anteil der Strecke)
    const MIX = OPT.deko || [];
    const mix = t => (MIX.find(m => t <= m.bis) || MIX[MIX.length - 1]).arten;
    let side = 1, n = 0;
    for (let s = 4; s < tot - 4; s += 3.2 + rnd() * 2.6) {
      side = rnd() < 0.7 ? -side : side;
      const p = bei(s), q = bei(Math.min(tot, s + 1)), dx = q[0] - p[0], dz = q[1] - p[1], dl = Math.hypot(dx, dz) || 1, nx = dz / dl, nz = -dx / dl;
      const arten = mix(s / tot), art = arten[Math.floor(rnd() * arten.length)];
      const nah = art === "laterne" ? 3.4 : art === "blumen" ? 5.5 : art === "busch" || art === "stein" ? 4.4 : art === "zaun" ? 5 : 6.5;
      const off = nah + (art === "laterne" ? 0 : rnd() * (art === "laub" || art === "nadel" ? 9 : 4));
      const x = p[0] + nx * off * side, z = p[1] + nz * off * side;
      if (!frei(x, z, nah - 0.6)) continue;
      const yaw = Math.atan2(dx, dz);
      const c = art === "zaun" ? mk(D.zaun(7), x, z, yaw) : mk(D[art](), x, z, rnd() * 6.28);
      if (c && art === "zaun") c.instances[0].rot = yaw;
      if (c && art === "laterne") c.instances[0].rot = 0;
      n++;
      if (art === "laterne") { const x2 = p[0] - nx * off * side, z2 = p[1] - nz * off * side; if (frei(x2, z2, nah - 0.6)) { mk(D.laterne(), x2, z2, 0); n++; } }
    }
    log.push("Deko " + n);
    // Tiere in Wegnähe
    for (const t of OPT.nahTiere || []) {
      const s = t.t * tot, p = bei(s), q = bei(Math.min(tot, s + 1)), dx = q[0] - p[0], dz = q[1] - p[1], dl = Math.hypot(dx, dz) || 1;
      const x = p[0] + dz / dl * t.off, z = p[1] - dx / dl * t.off;
      const c = mk(t.spec, x, z, rnd() * 6.28); log.push(c ? "Tiere " + c.name + " x" + c.instances.length : "FEHLT Tier");
    }
  }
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
