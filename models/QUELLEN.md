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

## Neues Spielbrett (Landschaft, Dörfer, Tiere)
- Die Landschaft ist frei gestaltet; der Umriss Bayerns (Natural Earth, gemeinfrei) und grobe Höhen (SRTM) dienen nur als Orientierung. Erzeugt mit `tools/gelaende.py`.
- Wege-, Stein-, Putz-, Dachziegel-, Schindel-, Holz- und Mauertexturen: [Poly Haven](https://polyhaven.com), CC0 (über „Wolferlschlag“).
- Häuser, Kirchen mit Zwiebelturm, Schloss, Bierzelt, Riesenrad, Tempel, Bergbahn und Boote sind im Spiel aus einfachen Formen gebaut.
- Tiere (Kuh, Schaf, Ziege, Pferd): Microsoft Rocketbox Library, MIT-Lizenz (über „Wolferlschlag“, Texturen verkleinert). Die Bewegungen werden im Spiel berechnet.

### MIT-Lizenz (Microsoft Rocketbox)
Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Spielwelt (welt.html)
Die Spielwelt läuft auf der Technik von „Wolferlschlag“ (eigenes Artefakt des Projekts) mit three.js r128.
Bäume, Gras, Blumen, Wiesenboden und Baustoff-Fotos: Poly Haven (CC0). Tiere: Microsoft Rocketbox Library (MIT, Lizenz oben).
Fahrzeuge (CC BY 4.0): Traktor („Tractor“ von sheldon.bean), Oldtimer-Traktor („Tractor“ von le0tard), Sportwagen und Coupé („Saba V12 '95“ und „Tiara GT '83 Tuned“ von Daniel Zhabotinsky), Motorrad („Three Cylinder Naked Street Bike“ von Jamie Hamel-Smith), Custom-Motorrad („Motorcycle - Custom Bike JAWA“ von kreems), Fischerboot („Fisher boat“ von Batuhan13), Ruderboot („Rowing Boat“ von J.J.West).
Löwe: 3D-Scan von noe-3d.at (CC0).
Hinweis: Im Repository fehlen noch einige Texturen der Spielwelt; vollständig ist die Fassung im Claude-Artefakt.

## Einspieler: Personen der Geschichte (`film/*.glb`)

Die acht Personen der Löwenbacher Geschichte sind Figuren der **Microsoft Rocketbox Avatar Library** (MIT-Lizenz, Copyright (c) 2020 Microsoft Corporation), https://github.com/microsoft/Microsoft-Rocketbox:

| Person | Rocketbox-Figur |
|---|---|
| Maria Seidl | Business_Female_03 |
| Kathi Brunner | Female_Adult_13 |
| Vroni Maier | Female_Adult_14 |
| Dr. Gerda Lindner | Business_Female_02 |
| Sepp Gruber | Male_Adult_05 |
| Hans Wimmer | Male_Adult_13 |
| Lukas Hofer | Male_Adult_16 |
| Toni | Business_Male_04 |

Die Bewegungen (`film/anim_f.glb`, `film/anim_m.glb`) sind Motion-Capture-Aufnahmen aus derselben Bibliothek (Gesten beim Sprechen und Zuhören, Leerlauf, Klatschen, Jubeln, Winken, Lachen).
Für das Spiel umgewandelt: FBX → glTF, Texturen verkleinert, von den Gesichts-Blendshapes nur vier behalten (Mund offen, „O“, Blinzeln, Lächeln), Bewegungen gekürzt und auf 12 Bilder/s ausgedünnt.

MIT-Lizenz: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
