# Killcam "Nuke · 5 gegen 1" (Beamer-Video 6)

45 s, 1080p, mit Ton. CS2-Optik auf Nuke (Außenbereich): Michi, Loises, Xari, Lugga und Rupp schießen auf
Thorsten Reichart (Trikot FC Dettenschwang), er weicht aus wie ein Ninja, grätscht alle um, Rote Karte, MVP-Karte.
Fertige Datei: `public/killcam-nuke.mp4` (läuft als Clip 5 in der Beamer-Schleife, ohne eigenen Button).

## Aufbau
- `src/` three.js-Szene. `film.js` = Choreografie als Funktion der Weltzeit `s`, `timing.js` = Zeitlupen-Kurve (`s` <-> Filmzeit `t`),
  `cam.js` = Schnittliste, `hud.js` = CS2-HUD, `fx.js` = Kugeln/Staub, `motion.js`/`anim.js` = Posen und IK, `chars.js`/`body.js` = Figuren.
- `node build.js main` bündelt nach `dist/bundle.js` (esbuild; `npm i` vorher).
- **Nicht im Repo** (liegt in `.gitignore`, Fotos von Freunden gehören nie ins Repo): `faces/` (Gesichtstexturen aus den Fotos) und
  `assets/` (Ready-Player-Me-Avatar, HDRs). Ohne diese Ordner lässt sich das Video nicht neu rendern.

## Bild rendern (CPU, Playwright + SwiftShader)
```
node tools/render.js teil.mp4 30 --from 0 --to 6 --w 1920 --h 1080 --msaa 4     # 6-s-Teile, 2,3 bis 6,5 s je Bild
node tools/render.js --still "4.3;21.5" out.png                                    # Standbilder (out-0.jpg, ...)
```
Mehrere Teile parallel rendern (je ein Kern). Teile heißen `c_00.mp4`, `c_06.mp4` ... `c_42.mp4` (zuletzt 42-45).

## Ton (selbst erzeugt, numpy/scipy/soundfile)
`audio/`: `events.json` (Schüsse, Zischer, Grätschen in Filmzeit, erzeugt mit `node tools/events.js audio/events.json`),
`timing.py` (Zeitlupen-Kurve wie `timing.js`), `sfx.py` (Klänge), `mix.py` (Mischung), `analyze.py` (Spektrogramm-Bericht).
```
cd audio && python mix.py nuke_mix.wav        # ca. 15 s; --table zeigt Pegel je Spur
```
Dinge, die physisch langsamer werden (Schüsse, Zischer, Schritte, Grätschen), liegen im "Weltbus" und werden mit der Zeitlupen-Kurve verzerrt,
Musik/Effekte im "Filmbus". Beat-Raster: die fünf Treffer liegen genau auf Taktanfängen (8 Schläge, ca. 162 BPM).
Ziel: ca. -16 LUFS, Spitze unter -1 dBFS.

## Zusammenbau
```
tools/assemble.sh TEILE_ORDNER audio/nuke_mix.wav public/killcam-nuke.mp4      # 2-Pass, 3300k Video + AAC 128k, ca. 19 MB
```
Cloudflare Workers erlauben höchstens 25 MiB je Datei, deshalb nicht über ca. 20 MB gehen.

# Killcam "Stange" (Beamer-Video 7)

45 s, 1080p, mit Ton: LAN-Deathmatch, Thorstens Magazin ist leer, eine Stange fährt aus, alle feiern.
Fertige Datei: `public/killcam-stange.mp4` (Clip 6 in der Beamer-Schleife). Quelle: `src/stange/` (nutzt Figuren, Posen und Waffen von oben;
braucht dieselben `faces/` und `assets/`). Zeitleiste in `src/stange/time.js`.
```
node build.js stange
node tools/render.js teil.mp4 30 --page stange.html --from 0 --to 6 --msaa 4      # Teile c_00 ... c_42
node tools/render.js --page stange.html --still "13.4;34.2" out.png                # Standbilder
node tools/events.js audio/stange_events.json stange.html && cd audio && python stange_mix.py stange_mix.wav
tools/assemble.sh TEILE_ORDNER audio/stange_mix.wav ../public/killcam-stange.mp4
```

# "Sonnenuntergang" (Beamer-Video 8)

15 s, 1080p, mit Ton: Michi und Thorsten gehen Hand in Hand über die Wiese, setzen sich und sehen sich den Sonnenuntergang an.
Fertige Datei: `public/killcam-sonnenuntergang.mp4` (Clip 7 in der Beamer-Schleife). Quelle: `src/sonne/` (Figuren über `outfit: 'natur'`,
braucht dieselben `faces/` und `assets/`): `land.js` Tal/Burg/See/Himmel, `meadow.js` Gras/Blumen/Bäume, `film.js` Bewegung,
`main.js` Kamera und Bildaufbau (4 Teilbilder je Frame, Nebel-Raymarching, Lichtstrahlen, Tiefenschärfe, Bloom), `time.js` Zeitleiste.
```
node build.js sonne
node tools/render.js c_00.mp4 30 --page sonne.html --msaa 0 --q "sub=4" --from 0 --to 3.8     # 4 Teile parallel, ca. 12 s je Bild
node tools/render.js --page sonne.html --msaa 0 --q "sub=4" --still "5.4;14" out.png          # Standbilder
cd audio && python sonne_mix.py sonne_mix.wav
tools/assemble.sh TEILE_ORDNER audio/sonne_mix.wav ../public/killcam-sonnenuntergang.mp4 8000k 14000k 20000k
```

# Liebesgeschichte "Thorsten & Michi" (Folgen zu je 15 s)

Look wie "Sonnenuntergang", 1080p, mit Ton. Fertige Dateien: `public/liebe-N-*.mp4`; Folge 3 ist `killcam-sonnenuntergang.mp4`.

| Folge | Inhalt | Bühne |
|---|---|---|
| 1 | Kennenlernen: beide greifen auf der LAN nach der letzten Steckdose | `stage.js` + `folge1/hall.js` |
| 2 | Spaghetti-Date im Innenhof, eine lange Nudel, Kuss | `stage.js` + `folge2/hof.js` |
| 4 | Hochzeit unterm Blütenbaum mit Netzwerkkabel | `wiese.js` |
| 5 | Zwei (erfundene) Kinder, Schwingen, Zocken | `wiese.js` |
| 6 | Alt und grau auf der Bank | `wiese.js` + `bank.js` |
| 7 | Leere Bank, Stein mit "GG", zwei Schmetterlinge | `wiese.js` + `bank.js` |

`src/kino/`: `stage.js` (Innenräume: Lichtschächte, Tiefenschärfe, Bloom), `wiese.js` (Landschaft aus "Sonnenuntergang" mit austauschbarer Handlung),
`cast.js` (Figuren, Kleidung, Mimik), `moves.js` (Gehen, Sitzen, Anlehnen), `sets.js` (Requisiten). Je Folge `src/folgeN/time.js` (Zeitleiste) und `main.js`.
```
node build.js folge2
node tools/render.js --page folge2.html --msaa 0 --q "sub=1" --still "5.4;14" out.png             # Standbilder
node tools/render.js TEILE_ORDNER 30 --page folge2.html --msaa 0 --q "sub=4" --part 0/4           # Stücke zu 1 s; 0/4 bis 3/4 parallel, fertige werden übersprungen
cd audio && python folge2_mix.py ../out/folge2.wav                                               # Baukasten: audio/liebe.py
tools/assemble.sh TEILE_ORDNER out/folge2.wav ../public/liebe-2-spaghetti.mp4 8000k 14000k 20000k
```
