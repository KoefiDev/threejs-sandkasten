# three.js Sandkasten

Ein Browser-Spielplatz für den Workshop: links JavaScript schreiben, rechts sofort die 3D-Szene sehen.
Komplett statisch: kein Build-Schritt, kein Server-Code, keine Installation.

## Funktionen

- **Live-Editor** (Monaco, der Editor aus VS Code) mit **IntelliSense** für three.js, Addons und lil-gui: Autovervollständigung, Parameter-Hinweise, Doku beim Drüberfahren. Dazu Auto-Ausführen, Strg+Enter und Autosave im Browser
- **8 Beispiele** in der Galerie (englischer Code ohne Kommentare):
  1. Hallo Würfel: Szene, Kamera, Renderer
  2. Licht & Schatten: Lichttypen, Schatten, OrbitControls
  3. PBR-Materialien: Roughness/Metalness-Raster mit Reglern (Brücke zum Principled BSDF)
  4. Fotorealistisch: HDRI-Beleuchtung, Tone Mapping inkl. AgX (wie Blender 4)
  5. Eigenes Modell aus Blender: .glb per Drag & Drop, automatische Kamera, Animationen
  6. Interaktion: Raycasting, Hover/Klick, HTML/CSS-Overlay
  7. Generatives Wellenfeld: InstancedMesh mit 3.600 Würfeln
  8. Neon-Glow: Post-Processing mit Bloom
- **Eigene Dateien:** `.glb`, `.hdr` oder Texturen in die Vorschau ziehen, im Code mit
  `await sandbox.getModel()` bzw. `await sandbox.getFile('hdr')` abrufen. Die Dateien bleiben im Browser.
- **Konsole** unter der Vorschau, mit lesbaren Fehlermeldungen, Tipps und Sprung zur Zeile
- **Teilen per Link:** Der Code wird komprimiert in die URL geschrieben
- **Als HTML speichern:** eigenständige Datei, die per Doppelklick läuft (z.B. zum Abgeben)

## Starten

**Lokal ohne Installation (Windows):**

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Dann http://localhost:8080 öffnen.

**Online stellen (empfohlen für den Workshop):** Den Ordner `sandbox/` auf einen beliebigen
statischen Hoster legen, z.B.

- **GitHub Pages:** Repository anlegen, Ordnerinhalt hochladen, *Settings → Pages → Deploy from branch*
- **Netlify Drop:** https://app.netlify.com/drop öffnen und den Ordner hineinziehen
- Schul-Webspace per FTP

## Lokal vs. CDN

Bibliotheken (`vendor/`) und Beispiel-Dateien (`assets/`) liegen im Ordner. Über einen Webserver
geöffnet (lokal oder online), lädt die Seite **nichts von fremden Servern**. Läuft der Sandkasten
z.B. auf einem Laptop im Schul-WLAN, reicht das lokale Netz.

Zwei Ausnahmen nutzen automatisch das CDN (jsDelivr), brauchen also Internet:

- **Doppelklick auf `index.html`** (`file://`): Browser blockieren dort lokale ES-Module.
- **„Als HTML speichern“**: Die exportierte Datei wird ja woanders hin kopiert.

## Anpassen

- **Beispiele** stehen in [`js/examples.js`](js/examples.js). Jedes ist ein Objekt mit `id`, `title`,
  `description`, `level`, `tags`, `colors` (Verlauf der Galerie-Karte) und `code`.
  Im Beispiel-Code keine Backticks und kein Dollar-Klammer-Muster verwenden (wegen `String.raw`).
- **Eigene Dateien für alle** (Modelle, HDRIs, Texturen) in `assets/` legen und im Code mit
  `sandbox.asset('pfad/datei.glb')` laden. Herkunft und Lizenzen der mitgelieferten Dateien: [`assets/CREDITS.md`](assets/CREDITS.md).
- **Erlaubte Imports:** `SOURCES` oben in [`js/app.js`](js/app.js) (Import Map für lokal und CDN).
- **IntelliSense-Typen** stammen aus `@types/three` (gleiche Version wie three.js) und stecken gebündelt in `vendor/types/types.js`. Neu erzeugen mit [`tools/build-types.ps1`](tools/build-types.ps1) (Anleitung oben in der Datei).
- **three.js-Version wechseln:** neues npm-Paket herunterladen, `build/three.module.js` und
  `examples/jsm/` nach `vendor/three/` kopieren und `THREE_VERSION` in `app.js` anpassen.

## Dateien

```
sandbox/
├── index.html        Seitengerüst, Galerie und Hilfe-Dialog
├── css/style.css     Layout und Theme (hell/dunkel automatisch)
├── js/app.js         Editor, Vorschau, Konsole, Drag & Drop, Teilen
├── js/examples.js    Galerie-Beispiele
├── vendor/           three.js 0.170.0, lil-gui 0.20.0, Monaco 0.52.2, three.js-Typen (mit Lizenzen)
├── assets/           HDRIs und Helm-Modell für die Beispiele
├── tools/            Skript zum Neu-Erzeugen der IntelliSense-Typen
└── serve.ps1         Mini-Webserver für Windows
```
