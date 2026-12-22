# Party-Video "Jeder gegen jeden" (Beamer-Video 7, Opus-Version)

46 s, 1080p, 30 fps, mit Ton. Deathmatch in der LAN-Halle (Michi, Loises, Xari, Lugga, Rupp, Thorsten). Thorsten geht die Munition aus, eine Stange fährt
aus dem Boden, beim Drop (Sekunde 15) wird die Halle zur Disco. Freihändiger Dreh mit Drehzahlmesser bei 30 bis 34 s, danach tanzen alle, am Ende die MVP-Karte.
Fertige Datei: `public/killcam-party-opus.mp4` (Clip 6 in der Beamer-Schleife, ohne eigenen Button).

## Aufbau
- `src/timing.js` Beat-Raster (128 BPM, 16 Takte ab Sekunde 15) und Zeitlupen, `src/film.js` Kampfszenen, Auslöser, wer wann die Waffe fallen lässt,
  `src/moves.js` Tanzbewegungen und Thorstens Stangen-Choreografie, `src/cam.js` Schnittliste, `src/world.js` Halle, Disco, Licht, `src/hud.js` Einblendungen.
- `anim.js`, `motion.js`, `body.js`, `chars.js`, `guns.js`, `fx.js`, `tex.js` stammen aus `killcam-nuke/` (hier angepasst: Schulter-Gewichte, Handgriff, Mundbewegung, Stofffalten).
- **Nicht im Repo** (`.gitignore`, Fotos von Freunden gehören nie ins Repo): `faces/` und `assets/`. Es sind dieselben Ordner wie beim Nuke-Video.

## Neu erzeugen
```
npm i && node build.js
node tools/check.js audio/events.json                       # Sprünge in der Bewegung prüfen, Ereignisse für den Ton schreiben
node tools/render.js --still "14.8;33.5" out/bild.png        # Standbilder (out/bild-0.jpg, ...)
tools/renderall.sh out/parts                                 # ganzes Video, 4 parallel
(cd audio && python3 mix.py ../out/party.wav)                # Ton (numpy, scipy, soundfile), alles selbst erzeugt
tools/assemble.sh out/parts out/party.wav ../public/killcam-party-opus.mp4
```
Cloudflare Workers erlauben höchstens 25 MiB je Datei, deshalb ca. 3300 kbit/s.
