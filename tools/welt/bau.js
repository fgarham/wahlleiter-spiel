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
  // ---------- Mittellinie (bisheriger Wanderweg) ----------
  const route = OPT.mitte;
  const L = [0]; for (let i = 1; i < route.length; i++) L.push(L[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  const tot = L[L.length - 1];
  const bei = s => { s = Math.max(0, Math.min(tot, s)); let k = 0; while (k < L.length - 2 && L[k + 1] < s) k++; const u = (s - L[k]) / Math.max(1e-6, L[k + 1] - L[k]); return [route[k][0] + (route[k + 1][0] - route[k][0]) * u, route[k][1] + (route[k + 1][1] - route[k][1]) * u]; };
  const norm = s => { const a = bei(s - 2), b = bei(s + 2), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1; return [dz / d, -dx / d, dx / d, dz / d]; };
  // ---------- Knoten (gemeinsame Steine) und Spuren je Rolle ----------
  const SEG = OPT.spuren.seg;            // Steine je Spur zwischen den Knoten, z. B. [3,2,1,6,3,0]
  const NR = OPT.spuren.rollen, SP = OPT.spuren.abstand;
  const s0 = 13, s1 = tot - 22, units = SEG.reduce((a, n) => a + n + 1, 0), du = (s1 - s0) / units;
  const knotenS = [s0]; SEG.forEach(n => knotenS.push(knotenS[knotenS.length - 1] + (n + 1) * du));
  const see = [-112, -42, 36];
  const platte = (x, z, yaw, r) => { const c = mk({ name: "Steinplatte", parts: [{ shape: "cylinder", pos: [0, 0.13, 0], size: [r * 2, 0.24, r * 2], mat: "flagstone", color: "#9c9486" }], physics: { anchored: true } }, x, z, yaw); if (c) c.instances[0].rot = yaw; return c; };
  const torbogen = (x, z, yaw) => { const parts = [], Rb = 3.3, H0 = 4.0;
    for (const sx of [-1, 1]) parts.push({ shape: "roundbox", pos: [sx * Rb, H0 / 2, 0], size: [0.75, H0, 0.8], mat: "stonewall", color: "#8e8578", round: 0.04 });
    const n = 9; for (let k = 0; k < n; k++) { const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n, am = (a0 + a1) / 2; parts.push({ shape: "roundbox", pos: [Math.cos(am) * Rb, H0 + Math.sin(am) * Rb, 0], size: [0.75, Rb * (a1 - a0) * 1.08, 0.8], rot: [0, 0, am * 180 / Math.PI], mat: "stonewall", color: "#8e8578", round: 0.04 }); }
    const g = mk({ name: "Torbogen", parts, physics: { anchored: true } }, x, z, yaw); if (g) g.instances[0].rot = yaw; };
  // Knoten
  const knoten = knotenS.map((s, i) => { const p = bei(s), n = norm(s), yaw = Math.atan2(n[2], n[3]); const c = platte(p[0], p[1], yaw, 2.8); if (i > 0) torbogen(p[0], p[1], yaw); return { x: p[0], z: p[1], yaw, c }; });
  // Spursteine
  const spuren = [];
  for (let r = 0; r < NR; r++) {
    const off0 = (r - (NR - 1) / 2) * SP, steine = [knoten[0]];
    SEG.forEach((n, g) => {
      for (let k = 1; k <= n; k++) {
        const u = k / (n + 1), s = knotenS[g] + (knotenS[g + 1] - knotenS[g]) * u, p = bei(s), nm = norm(s);
        let off = off0 * Math.max(0.85, Math.pow(Math.sin(Math.PI * u), 0.8));
        let x = p[0] + nm[0] * off, z = p[1] + nm[1] * off;
        for (let t = 0; t < 8 && Math.hypot(x - see[0], z - see[1]) < see[2] + 7; t++) { off *= 0.75; x = p[0] + nm[0] * off; z = p[1] + nm[1] * off; }
        steine.push({ x, z, yaw: Math.atan2(nm[2], nm[3]), neu: true, phase: g });
      }
      steine.push(knoten[g + 1]);
    });
    for (const st of steine) if (st.neu) { st.c = platte(st.x, st.z, st.yaw, 2.05); }
    spuren.push(steine);
  }
  await sleep(200);
  // Wege zwischen den Steinen (gemeinsame Abschnitte nur einmal)
  const wegCache = {}, wegArt = OPT.spuren.wegArten || [];
  // Weiche Linie (Catmull-Rom) durch alle Steine einer Spur, als feste Trasse in den Weg geschrieben
  const cr = (p0, p1, p2, p3, u) => { const u2 = u * u, u3 = u2 * u; return [0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3)); };
  const verbinde = (st, i, art) => {
    const a = st[i], b = st[i + 1], key = a.c.id + ">" + b.c.id; if (wegCache[key] !== undefined) return wegCache[key];
    const P = q => [q.x, q.z], p0 = P(st[Math.max(0, i - 1)]), p1 = P(a), p2 = P(b), p3 = P(st[Math.min(st.length - 1, i + 2)]);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(3, Math.ceil(len / 1.5)), pts = [];
    for (let k = 0; k <= n; k++) pts.push(cr(p0, p1, p2, p3, k / n));
    const t = W.addTerrain({ type: art, von: a.c.id, nach: b.c.id }, "Wanderweg");
    if (t && t.pfad && t.pfad.length) {
      const Wd = t.pfad[0][3];
      t.pfad = pts.map(q => [+q[0].toFixed(2), +q[1].toFixed(2), +(W.groundAt(q[0], q[1]) + 0.02).toFixed(3), Wd, 0]);
      const m = t.pfad[t.pfad.length >> 1]; t.x = m[0]; t.z = m[1]; t.radius = Math.max(5, len / 2);
    }
    wegCache[key] = t; return t;
  };
  const spurWege = spuren.map(st => st.slice(1).map((b, i) => { const g = Math.min(SEG.length - 1, st.slice(0, i + 2).filter(q => !q.neu).length - 1); return verbinde(st, i, wegArt[g] || "weg"); }));
  W.rebuildTerrain(); await sleep(400);
  // Routen je Spur (1-m-Schritte) und Felder
  const rund = v => Math.round(v * 100) / 100;
  const SPIEL_SPUREN = spuren.map((st, r) => {
    let rt = [];
    spurWege[r].forEach((t, i) => { let p = t && t.pfad ? t.pfad.map(q => [q[0], q[1]]) : [[st[i].x, st[i].z], [st[i + 1].x, st[i + 1].z]];
      const a = st[i]; if (Math.hypot(p[p.length - 1][0] - a.x, p[p.length - 1][1] - a.z) < Math.hypot(p[0][0] - a.x, p[0][1] - a.z)) p.reverse();
      if (rt.length) p = p.slice(1); rt.push(...p); });
    const Lr = [0]; for (let i = 1; i < rt.length; i++) Lr.push(Lr[i - 1] + Math.hypot(rt[i][0] - rt[i - 1][0], rt[i][1] - rt[i - 1][1]));
    const tr = Lr[Lr.length - 1], beiR = s => { let k = 0; while (k < Lr.length - 2 && Lr[k + 1] < s) k++; const u = (s - Lr[k]) / Math.max(1e-6, Lr[k + 1] - Lr[k]); return [rt[k][0] + (rt[k + 1][0] - rt[k][0]) * u, rt[k][1] + (rt[k + 1][1] - rt[k][1]) * u]; };
    const R = []; for (let s = 0; s <= tr; s += 1) R.push(beiR(s).map(rund));
    const felder = st.map(q => { // Richtung aus der Route an der Stelle des Steins
      let bi = 0, bd = 1e9; R.forEach((p, i) => { const d = Math.hypot(p[0] - q.x, p[1] - q.z); if (d < bd) { bd = d; bi = i; } });
      const a = R[Math.max(0, bi - 2)], b = R[Math.min(R.length - 1, bi + 2)]; return [rund(q.x), rund(q.z), Math.round(Math.atan2(b[0] - a[0], b[1] - a[1]) * 1000) / 1000]; });
    return { route: R, felder };
  });
  log.push("Spuren " + SPIEL_SPUREN.map(s => s.route.length + "m/" + s.felder.length).join(" "));
  const alleWegPunkte = []; SPIEL_SPUREN.forEach(s => s.route.forEach((p, i) => { if (i % 2 === 0) alleWegPunkte.push(p); }));
  const alleSteine = []; spuren.forEach(st => st.forEach(q => alleSteine.push([q.x, q.z])));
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
  // ---------- Leben zwischen und neben den Spuren ----------
  {
    const rnd = (() => { let a = 1234567; return () => ((a = (a * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();
    const frei = (x, z, dmin) => { for (const p of alleWegPunkte) if (Math.hypot(p[0] - x, p[1] - z) < dmin) return false; for (const f of alleSteine) if (Math.hypot(f[0] - x, f[1] - z) < dmin + 2.2) return false; return Math.hypot(x - see[0], z - see[1]) > see[2] + 6; };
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
    const MIX = OPT.deko || [];
    const mix = t => (MIX.find(m => t <= m.bis) || MIX[MIX.length - 1]).arten;
    let n = 0;
    for (let s = 6; s < tot - 4; s += 1.6 + rnd() * 1.6) {
      const p = bei(s), nm = norm(s), arten = mix(s / tot), art = arten[Math.floor(rnd() * arten.length)];
      if (art === "laterne") continue;
      const nah = art === "blumen" ? 4 : art === "busch" || art === "stein" ? 3.4 : art === "zaun" ? 4 : 5.5;
      const off = (rnd() * 2 - 1) * (NR / 2 * SP + 16);
      const x = p[0] + nm[0] * off, z = p[1] + nm[1] * off;
      if (!frei(x, z, nah)) continue;
      const yaw = Math.atan2(nm[2], nm[3]);
      const c = art === "zaun" ? mk(D.zaun(7), x, z, yaw) : mk(D[art](), x, z, rnd() * 6.28);
      if (c && art === "zaun") c.instances[0].rot = yaw;
      n++;
    }
    // Laternen am gemeinsamen Schlussweg
    for (let s = knotenS[SEG.length - 1] + 4; s < knotenS[SEG.length] - 2; s += 6) { const p = bei(s), nm = norm(s); for (const sg of [-1, 1]) { const x = p[0] + nm[0] * 3.4 * sg, z = p[1] + nm[1] * 3.4 * sg; if (frei(x, z, 2.2)) { mk(D.laterne(), x, z, 0); n++; } } }
    log.push("Deko " + n);
    for (const t of OPT.nahTiere || []) {
      const s = t.t * tot, p = bei(s), nm = norm(s), sg = Math.sign(t.off) || 1, x = p[0] + nm[0] * sg * (NR / 2 * SP + 9), z = p[1] + nm[1] * sg * (NR / 2 * SP + 9);
      const c = mk(t.spec, x, z, rnd() * 6.28); log.push(c ? "Tiere " + c.name + " x" + c.instances.length : "FEHLT Tier");
    }
  }
  W.rebuildTerrain();
  // ---------- Alles, was auf Steinen oder Wegen steht, entfernen ----------
  {
    const schutz = new Set(["Steinplatte", "Torbogen", "Denkmalsockel"]); let weg = 0;
    for (const c of W.world.creations || []) {
      if (schutz.has(c.name) || !c.instances) continue;
      const vorher = c.instances.length;
      c.instances = c.instances.filter(i => { for (const f of alleSteine) if (Math.hypot(f[0] - i.x, f[1] - i.z) < 3.6) return false; for (const p of alleWegPunkte) if (Math.hypot(p[0] - i.x, p[1] - i.z) < 2.2) return false; return true; });
      weg += vorher - c.instances.length;
    }
    W.world.creations = W.world.creations.filter(c => !c.instances || c.instances.length);
    log.push("entfernt " + weg);
  }
  // Löwen-Denkmal hinter dem Ziel
  const zk = knoten[knoten.length - 1], ly = zk.yaw, le = bei(tot - 6), lx = le[0], lz = le[1];
  const sockel = mk({ name: "Denkmalsockel", parts: [{ shape: "roundbox", pos: [0, 0.3, 0], size: [5.2, 0.6, 3.6], mat: "flagstone", color: "#b9b3a7", round: 0.05 }, { shape: "roundbox", pos: [0, 1.35, 0], size: [3.6, 1.5, 2.2], mat: "marble", color: "#d8d2c6", round: 0.04 }, { shape: "roundbox", pos: [0, 2.17, 0], size: [3.9, 0.16, 2.5], mat: "marble", color: "#d8d2c6", round: 0.03 }], physics: { anchored: true } }, lx, lz, ly);
  if (sockel) sockel.instances[0].rot = ly + Math.PI;
  W.world.spiel = { route: route, spuren: SPIEL_SPUREN, felder: SPIEL_SPUREN[0].felder, loewe: { x: lx, z: lz, y: 2.25, yaw: ly + Math.PI, s: 1.6 } };
  W.world.avatar = { x: knoten[0].x, z: knoten[0].z, yaw: knoten[0].yaw };
  W.world.env = { time: 12.5, weather: "clear" };
  await sleep(1500);
  return { log, n: route.length, tot, json: W.save() };
}
