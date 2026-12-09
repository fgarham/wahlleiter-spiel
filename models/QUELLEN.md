# Herkunft von Karte, Spielfiguren und Wahrzeichen

## Spielfiguren (live in 3D gerendert)

| Figur | Datei | Original | Urheber | Lizenz |
|---|---|---|---|---|
| Flugzeug | `models/flugzeug.json` | `airplane.gltf` (3moji) | Jeremy Edelblut | CC BY-SA 4.0 |
| Raumschiff | `models/raumschiff.json` | `rocket.gltf` (3moji) | Jeremy Edelblut | CC BY-SA 4.0 |
| Brezn | `models/brezn.json` | `pretzel.gltf` (3moji) | Jeremy Edelblut | CC BY-SA 4.0 |
| Maßkrug | `models/masskrug.json` | `beer_mug.gltf` (3moji) | Jeremy Edelblut | CC BY-SA 4.0 |
| Windrad | `models/windrad.json` | `windturbine_tall.gltf` (KayKit Space Base) | Kay Lousberg | CC0 |
| Kruzifix | `lib/proc.js` | eigenes Modell (bayerisches Wegkreuz) | – | – |

3moji: https://3moji.org · https://github.com/jeremytoys/3moji — die 3moji-Modelle wurden nur verkleinert (Geometrie quantisiert/vereinfacht) und ins glTF-JSON-Format umgepackt; sie stehen weiterhin unter CC BY-SA 4.0.
KayKit: über https://github.com/series-ai/jam-ready-assets (mit `License.txt`).

## Wahrzeichen und bayerische Symbole (`lm/*.webp`)

Aus 3D-Modellen von **3moji** (Jeremy Edelblut, CC BY-SA 4.0) gerenderte Bilder: Schloss, Berge, Seilbahn, Riesenrad, Stadion, Kirche, Kuh, Hirsch, Bäume, Maßkrüge, Brezn, Segelboot, Löwe, Krone, Christbaum, Trauben, Walhalla (klassisches Gebäude), Schiff, Theatermasken, Gams, Trompete, Akkordeon, Traktor, ICE, Häuser, Festzelt, Pferd, Schwein, Glocke. Diese Bilder stehen ebenfalls unter **CC BY-SA 4.0**.
**Maibaum** und **Wegkreuz** sind eigene Modelle (`lib/proc.js`).

## Karte (`map/bayern.webp`)

- Höhenmodell: CGIAR-CSI SRTM 90 m Version 4.1 (Jarvis A., H.I. Reuter, A. Nelson, E. Guevara, 2008), abgeleitet aus NASA/USGS-SRTM. Nutzung für nicht-kommerzielle Zwecke mit Quellenangabe.
- Landesgrenze, Staatsgrenzen, Flüsse und Seen: Natural Earth (gemeinfrei).
- Höhenschichten, Schummerung und Höhenlinien selbst berechnet.

## Software

three.js (MIT-Lizenz) im Ordner `lib/`.

## 3D-Relief und Landschaft (aus dem Projekt „Wolferlschlag“)
- Baumbilder (Fichte „fir_tree_01“, Laubbaum „jacaranda_tree“), Wiesenboden und Felstexturen: [Poly Haven](https://polyhaven.com), CC0. Für Wolferlschlag umgerechnet und hier als Billboard-Bäume und Geländetexturen verwendet (Ordner `tex/`).
- Rauschfunktion für die sanften Hügel nach dem Vorbild von Wolferlschlag.
- Höhen: SRTM 90 m (CGIAR-CSI v4.1), für das Spielbrett kräftig überhöht.
