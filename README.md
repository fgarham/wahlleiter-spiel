# Das Wahlleiter-Spiel

Ein kooperatives digitales Brettspiel, das mit den Aufgaben des Wahlleiters bei einer CSU-Ortshauptversammlung mit Neuwahlen vertraut macht – von der Einladung bis zur Niederschrift.

**Spielen:** einfach die Seite im Browser öffnen (siehe Link unter „About“ bzw. GitHub Pages). Keine Installation, kein Login. Läuft auf PC, Tablet und Smartphone.

## So wird gespielt

- 1 bis 6 Personen spielen als Team an einem Gerät und würfeln reihum. Löwe Leo (goldene Mähne mit blauen Akzenten) moderiert und kommentiert.
- Jede Person wählt eine echte 3D-Spielfigur (live mit three.js gerendert) (Flugzeug, Raumschiff, Brezn, Maßkrug, Windrad, Kruzifix) und übernimmt eine Rolle mit eigener Fähigkeit: Wahlleiter/in, Schriftführer/in, Vorsitz Wahlausschuss, Schatzmeister/in, Digitalbeauftragte/r oder Ortsgeschäftsführer/in.
- Das Spielbrett ist eine topografische Karte Bayerns mit Wahrzeichen und bayerischen Symbolen (Neuschwanstein, Zugspitze, Oktoberfest, Allianz Arena, Walhalla, Maibaum, Wegkreuz …). Die Route führt über 40 Städte von Aschaffenburg nach München, die Kamera folgt der Figur am Zug.
- Die Route folgt der Tagesordnung in sechs Phasen: Vorbereitung, Eröffnung & Stimmrecht, Wahlausschuss, Berichte & Entlastung, Neuwahlen, Abschluss.
- Feldarten: **?** Quiz, **§** Aufgabe (Mehrfachauswahl oder Reihenfolge), **!** Ereignis (mit lustigen Szenarien aus dem Versammlungsalltag), **☎** Joker.
- **✓ Meilensteine** sind Pflichtstopps: Erst wenn das Team die Meilenstein-Aufgabe löst, ist der Weg für alle frei.
- Richtige Antworten bringen Punkte, falsche kosten gemeinsame „Satzungstreue“. Ist sie aufgebraucht, gilt die Wahl als angefochten.
- Gewonnen ist, wenn alle Figuren im Ziel sind. Am Ende zeigt die „Niederschrift der Spielrunde“ alle Fehler mit richtiger Lösung und Fundstelle.

## Grundlagen

Leitfaden „Parteiinterne Wahlen 2027 in den CSU-Ortsverbänden“ (Stand November 2026) mit Anlagen 1–4 sowie die CSU-Satzung. Das Spiel ersetzt nicht die Rücksprache mit der Bezirks- bzw. BWK-Geschäftsstelle.

## Technik

Schrift: CSU-Schrift 2000 (Georg Salden) als Web-Font im Ordner `fonts/` – Nutzung nur im Rahmen der Lizenz der CSU. Dunkles Design mit blauen Rauten (Blau #0080C9 wie im Leitfaden) und 3D-Spielbrett in Vogelperspektive. Eine einzige Datei `index.html` (HTML, CSS, JavaScript), ohne Server. Fragen und Antworten stehen im Skript in den Listen `C` (Feldkarten), `G` (Meilensteine) und `EV` (Ereignisse) und lassen sich dort ergänzen. Der Spielstand wird lokal im Browser gespeichert. Soundeffekte lassen sich unter „Ton“ ausschalten. Personen in den Ereigniskarten sind erfunden.

## 3D-Figuren, Karte und Wahrzeichen

Spielfiguren (`models/`), Wahrzeichen (`lm/`) und Karte (`map/`) stammen aus frei lizenzierten Quellen bzw. sind selbst erstellt – Herkunft und Lizenzen siehe `models/QUELLEN.md`. Die 3moji-Modelle und die daraus gerenderten Wahrzeichen-Bilder stehen unter CC BY-SA 4.0 (Namensnennung, Weitergabe unter gleichen Bedingungen). Gerendert werden sie mit three.js (`lib/`). Ohne WebGL zeigt das Spiel automatisch gezeichnete Ersatzfiguren. Wichtig: Die Seite muss über einen Webserver laufen (z. B. GitHub Pages) – direkt per Doppelklick als Datei geöffnet, blockiert der Browser das Laden der Modelle.
