s=open('/tmp/wolf/index.html').read()
mod=open('/home/claude/welt/spiel_modul.js').read()
def rep_all(a,b):
    global s
    assert a in s, a
    s=s.replace(a,b)
def rep(a,b):
    global s
    assert a in s, a[:60]
    s=s.replace(a,b,1)
rep("/* ======================= Start ======================= */", mod+"\n/* ======================= Start ======================= */")
rep("const loaded = load();","SPIEL.ruhig(); const loaded = SPIEL.laden(); SPIEL.routeVorbereiten();")
rep("function updateAvatar(dt, t) {\n","function updateAvatar(dt, t) {\n  if (SPIEL.takt(dt, t)) return;\n")
rep("function pick(cx, cy) {\n","function pick(cx, cy) {\n  if (!SPIEL.S.bauen) return;\n")
rep("    spec, koerper, modell, platzieren, bereit, weg,","    laden, faerben, spec, koerper, modell, platzieren, bereit, weg,")
rep("</head>","<style>body>*:not(#scene):not(script):not(#filmUT){display:none!important}#filmUT{position:fixed;left:50%;bottom:7%;transform:translateX(-50%);width:min(92vw,760px);text-align:center;font:600 19px/1.35 system-ui,sans-serif;color:#fff;text-shadow:0 2px 6px #000,0 0 2px #000;transition:opacity .3s;pointer-events:none;z-index:5}#filmUT b{display:block;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:#ffd27a;margin-bottom:3px}#scene{position:fixed;inset:0;width:100%;height:100%}</style>\n</head>")
rep("return { start, takt, vorRender,","return { modellLaden, start, takt, vorRender,")
rep("  Palast.vorRender();\n  renderer.render(scene, camera);","  Palast.vorRender();\n  SPIEL.bild();")
rep("</head>","<style>body.spiel #scene{pointer-events:none;touch-action:none}</style>\n</head>")
rep("SPIEL.ruhig(); const loaded","if (!SPIEL.S.bauen) document.body.classList.add('spiel'); SPIEL.ruhig(); const loaded")
rep('Sound.init = function () {\n  if (this.ctx || !this.on) return;','Sound.init = function () {\n  if (this.ctx || !this.on || !SPIEL.S.bauen) return; // im Spiel keine Umgebungsgeräusche')
rep_all('const max = Math.min(window.devicePixelRatio || 1, 2);','const max = Math.min(window.devicePixelRatio || 1, PRMAX);')
rep('if (life > 0.2) updateCreature(w, u, dt, t);','if (life > 0.2 && (SPIEL.S.bauen || t - u.born < 2.5)) updateCreature(w, u, dt, t); // im Spiel stehen die Tiere still')
# Schärfe: im Spiel nie unter die volle Auflösung (max. 2) fallen, Absenken erst bei sehr wenig Bildern
rep('const quality = { mode: "auto", pr: Math.min(window.devicePixelRatio || 1, 1.5),','const HANDY = matchMedia("(pointer: coarse)").matches, PRMAX = HANDY ? 1.5 : 2, PRMIN = HANDY ? 1 : 1.5;\nconst quality = { mode: "auto", pr: Math.min(window.devicePixelRatio || 1, PRMAX),')
rep('if (quality.fps < 42 && quality.pr > 0.55) {','if (quality.fps < 24 && quality.pr > Math.min(max, PRMIN) + 0.01) {')
rep('quality.pr = clamp(quality.pr, 0.5, max);','quality.pr = clamp(quality.pr, Math.min(max, PRMIN), max);')
open('/home/claude/welt/welt.html','w').write(s)
