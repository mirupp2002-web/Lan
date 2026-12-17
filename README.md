# LAN-Turniere

Turnier-Website für unsere LAN-Party: Turnierpläne ansehen, Ergebnisse eintragen, Gesamtwertung.

## Online stellen (Cloudflare, kostenlos)
1. Kostenloses Konto auf cloudflare.com anlegen.
2. Im Dashboard: **Workers & Pages → Create → Import a repository** → GitHub verbinden → dieses Repo wählen → **Deploy**.
3. Die Datenbank (D1) wird beim ersten Deploy automatisch angelegt (`wrangler.toml`).
4. Die Seite läuft unter `https://lan-turniere.<dein-name>.workers.dev`. Jede Änderung im Repo wird automatisch neu veröffentlicht.

## Lokal im WLAN (Notfall, ohne Internet)
1. Node.js installieren (nodejs.org).
2. Ordner `dist` öffnen und `start.bat` doppelklicken (oder `node server.js`).
3. Die angezeigte Adresse (z. B. `http://192.168.0.23:8080`) auf den Handys öffnen. Daten liegen in `dist/daten.json`.

## Entwickeln
Code in `src/`, danach `node build.js` → erzeugt `dist/index.html`, `dist/worker.js`, `dist/server.js`.
