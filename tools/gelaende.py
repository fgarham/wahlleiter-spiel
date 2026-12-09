"""Gelände für das neue Spielbrett: frei gestaltete Landschaft im Umriss Bayerns.
Der echte Höhenverlauf (SRTM) dient nur als grobe Orientierung (Franken hügelig, Alpen im Süden).
Ausgabe (Raster 518x512, gleiche Projektion wie FPOS):
  map/gelaende.png  R,G = Höhe (16 bit, (h+4)*1000), B = weiche Maske innen (0..255)
  map/flur.png      R = Wald (0..255), G = See-Nummer, B = Alm/Fels-Neigung frei
  map/seen.json     Wasserspiegel je See
  map/baeume.json   [x%, y%, Größe, Art(1=Fichte,0=Laub)]
"""
import json, math, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt, label, binary_dilation

pj = json.load(open('/tmp/map/proj.json')); W, H, X0, Y0, Z = pj['W'], pj['H'], pj['X0'], pj['Y0'], pj['Z']; N = 256 * 2 ** Z
OUT = '/home/claude/wahlleiter-spiel/map/'
xs = np.arange(W) + X0 + .5; ys = np.arange(H) + Y0 + .5
lon = xs / N * 360 - 180; lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * ys / N))))
LON, LAT = np.meshgrid(lon, lat)
dem = np.zeros((H, W), np.float32)
for t, (lo0, la1) in {'38_02': (5, 55), '39_02': (10, 55), '38_03': (5, 50), '39_03': (10, 50)}.items():
    a = np.array(Image.open(f'/tmp/dem/srtm_{t}.tif'), dtype=np.float32); n = a.shape[0]; res = 5 / 6000
    sel = (LON >= lo0) & (LON < lo0 + 5) & (LAT <= la1) & (LAT > la1 - 5)
    fx = (LON[sel] - lo0) / res - .5; fy = (la1 - LAT[sel]) / res - .5
    x0 = np.clip(np.floor(fx).astype(int), 0, n - 2); y0 = np.clip(np.floor(fy).astype(int), 0, n - 2); dx = fx - x0; dy = fy - y0
    dem[sel] = a[y0, x0] * (1 - dx) * (1 - dy) + a[y0, x0 + 1] * dx * (1 - dy) + a[y0 + 1, x0] * (1 - dx) * dy + a[y0 + 1, x0 + 1] * dx * dy; del a
dem[dem < -100] = 300

def mxp(lo): return (lo + 180) / 360 * N - X0
def myp(la):
    s = math.sin(math.radians(la)); return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * N - Y0
P = lambda lo, la: (mxp(lo), myp(la))

F = 4; gw, gh = W // F, H // F
def down(a): return np.array(Image.fromarray(a.astype(np.float32)).resize((gw, gh), Image.BILINEAR))
# --- Umriss: Bayern, stark geglättet (nur die Silhouette zählt)
a1 = json.load(open('/tmp/map/ne/ne_10m_admin_1_states_provinces.geojson'))
g = [f for f in a1['features'] if f['properties'].get('name') == 'Bayern'][0]['geometry']
polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
mk = Image.new('L', (W, H), 0); md = ImageDraw.Draw(mk)
for poly in polys:
    md.polygon([P(*c) for c in poly[0]], fill=255)
m = down(np.array(mk, np.float32) / 255)
m = gaussian_filter(m, 3.2) > .5                       # weiche, vereinfachte Silhouette
# Land etwas über die Grenze hinaus verbreitern (im Süden deutlich: Platz für die Alpen hinter dem Weg)
yy0 = np.arange(gh)[:, None] / gh + np.zeros((1, gw))
grow = 7 + 13 * np.clip((yy0 - .72) / .14, 0, 1)
m = m | (distance_transform_edt(~m) < grow)
m = gaussian_filter(m.astype(np.float32), 3.0) > .5
sd = distance_transform_edt(m) - distance_transform_edt(~m)  # + innen, - außen (Rasterpunkte)

# --- grobe Höhenorientierung aus SRTM
e = gaussian_filter(down(dem), 5)
rng = np.random.default_rng(11)
def fbm(shape, scales, seed):
    r = np.random.default_rng(seed); out = np.zeros(shape, np.float32); amp = 1; tot = 0
    for s in scales:
        n = gaussian_filter(r.standard_normal(shape).astype(np.float32), s); n /= n.std() + 1e-6
        out += amp * n; tot += amp; amp *= .55
    return out / tot
yy, xx = np.mgrid[0:gh, 0:gw]; v = yy / gh; u = xx / gw
alp = np.clip((e - 750) / 900, 0, 1) ** 1.2                   # Alpenanteil
base = .0105 * np.maximum(0, e - 120) ** .82
hills = fbm((gh, gw), [9, 4.5, 2.2], 3) * (0.85 + 0.7 * np.clip((0.55 - v) / 0.3, 0, 1)) * (1 - alp)  # Franken hügeliger
ridge = 1 - np.abs(fbm((gh, gw), [6, 3, 1.5], 5)); ridge = ridge ** 2
h = base + hills * 0.9 + ridge * alp * 3.2 + alp * 1.2
h = gaussian_filter(h, .8)

# --- Seen (Natural Earth), als runde, weiche Wasserflächen
lk = Image.new('L', (W, H), 0); ld = ImageDraw.Draw(lk)
def bbox_ok(cs): return any(8.0 < x[0] < 14.8 and 46.6 < x[1] < 51.2 for x in cs)
for fn in ['ne_10m_lakes_europe', 'ne_10m_lakes']:
    for f in json.load(open(f'/tmp/map/ne/{fn}.geojson'))['features']:
        gg = f['geometry']; ps = gg['coordinates'] if gg['type'] == 'MultiPolygon' else [gg['coordinates']]
        for poly in ps:
            if bbox_ok(poly[0]): ld.polygon([P(*x) for x in poly[0]], fill=255)
lake = gaussian_filter(down(np.array(lk, np.float32) / 255), 1.2) > .3
lake = binary_dilation(lake, iterations=1) & (sd > 5)
lab, nl = label(lake)
seen = []; lid = np.zeros((gh, gw), np.uint8)
k = 0
for i in range(1, nl + 1):
    s = lab == i
    if s.sum() < 6: continue
    k += 1
    ring = binary_dilation(s, iterations=3) & ~s
    lvl = float(np.percentile(h[ring], 25))
    soft = gaussian_filter(s.astype(np.float32), 1.4)
    near = gaussian_filter(binary_dilation(s, iterations=4).astype(np.float32), 2)
    h = h * (1 - near * .85) + (lvl + .12) * near * .85          # flaches Ufer rund um den See
    h = np.where(s | (soft > .25), np.minimum(h, lvl - .05 - .7 * soft), h)
    lid[binary_dilation(s, iterations=1)] = k
    cy, cx = np.argwhere(s).mean(0)
    seen.append({'id': k, 'level': round(lvl, 3), 'x': round(cx / gw * 100, 2), 'y': round(cy / gh * 100, 2), 'n': int(s.sum())})
print('seen', len(seen), [(s['n']) for s in seen])

# --- weicher Rand: Land fällt zum Rand hin sanft ab
edge = np.clip((sd + 3) / 13, 0, 1); edge = edge * edge * (3 - 2 * edge)
h = h * edge + (-2.95) * (1 - edge)
hq = np.clip((h + 4) * 1000, 0, 65535).astype(np.uint16)
mask8 = (np.clip((sd + 4) / 14, 0, 1) * 255).astype(np.uint8)
Image.fromarray(np.stack([(hq >> 8).astype(np.uint8), (hq & 255).astype(np.uint8), mask8], -1), 'RGB').save(OUT + 'gelaende.png', optimize=True)
print('h', h[m].min(), h[m].max())

# --- Wald: Satellitenhelligkeit (Blue Marble) als Vorlage, dazu Rauschen
bm = Image.new('RGB', (6 * 256, 6 * 256))
for x in range(133, 139):
    for y in range(85, 91): bm.paste(Image.open(f'/tmp/map/tiles/8_{x}_{y}.jpeg').convert('RGB'), ((x - 133) * 256, (y - 85) * 256))
cx0, cy0 = X0 / 2 - 133 * 256, Y0 / 2 - 85 * 256
sat = np.array(bm.crop((int(cx0), int(cy0), int(cx0 + W / 2) + 1, int(cy0 + H / 2) + 1)).resize((gw, gh), Image.BILINEAR).convert('L'), np.float32)
satb = gaussian_filter(sat, 2)
forest = np.clip((np.percentile(satb[m], 52) - satb) / 14, 0, 1) + fbm((gh, gw), [3, 1.5], 9) * .25
forest = np.clip(forest, 0, 1) * (h < 7.2) * (lid == 0) * (sd > 4)
forest = gaussian_filter(forest, 1.0)
Image.fromarray(np.stack([(forest * 255).astype(np.uint8), lid, np.zeros_like(lid)], -1), 'RGB').save(OUT + 'flur.png', optimize=True)
json.dump(seen, open(OUT + 'seen.json', 'w'))

# --- Baumstandorte
rng2 = np.random.default_rng(7); pts = []
fz = np.kron(forest, np.ones((2, 2)))  # feiner wählen
cand = np.argwhere(forest > .45)
idx = rng2.choice(len(cand), size=min(4200, len(cand)), replace=False)
for yy_, xx_ in cand[idx]:
    jx, jy = rng2.random(2)
    hh = h[yy_, xx_]
    nad = 1 if (hh > 3.2 or rng2.random() < .6) else 0
    pts.append([round((xx_ + jx) / gw * 100, 2), round((yy_ + jy) / gh * 100, 2), round(float(.8 + rng2.random() * .45), 2), nad])
cand = np.argwhere((forest < .12) & (sd > 6) & (lid == 0) & (h < 4.5))
idx = rng2.choice(len(cand), size=650, replace=False)
for yy_, xx_ in cand[idx]:
    jx, jy = rng2.random(2)
    pts.append([round((xx_ + jx) / gw * 100, 2), round((yy_ + jy) / gh * 100, 2), round(float(.75 + rng2.random() * .4), 2), 0])
json.dump(pts, open(OUT + 'baeume.json', 'w'), separators=(',', ':'))
print('baeume', len(pts))
prev = np.clip((h + 2) / 12, 0, 1)
Image.fromarray((np.stack([prev * 255 * (1 - forest * .4), prev * 255, prev * 255 + (lid > 0) * 120], -1).clip(0, 255)).astype(np.uint8)).save('/tmp/map/gel_prev.png')
