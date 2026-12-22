# CLAUDE.md – QuickSTL

Werkzeug-Seite: STL-, STEP-, 3MF- und OBJ-Dateien im Browser ansehen und vermessen (nichts wird hochgeladen). Unter `/QuickSTL/` auf GitHub Pages.
Kein Build, kein npm, kein Login: reines HTML/CSS/JS, three.js `0.128.0` (inkl. OrbitControls, STLLoader) per CDN.
Sprache in UI, Kommentaren und Commits: Deutsch. Ausführliche Beschreibung: `README.md`.

## Arbeitsweise
- **Git: immer direkt auf `main`** (vorher `git pull --rebase`), keine Feature-Branches, keine Pull Requests, nie Force-Push.
- Nicht das ganze Repo einlesen: per `grep -n` gezielt die betroffene Stelle öffnen.
- Vor dem Push selbst prüfen: JS-Syntax (`node --check`, Inline-Skripte), IDs/Referenzen, Hell + Dunkel, alle drei Anzeigearten.
- **Bei Änderungen an gecachten Dateien die Version in `sw.js` hochzählen** (`CACHE = 'quickstl-vN'`, neue Datei in `ASSETS`). three.js-Version: Adressen + SRI in `index.html` und `CDN` in `sw.js` gemeinsam ändern. occt-import-js: Adresse + SRI in `formate.js`, `STEP` und `STEP_CACHE` in `sw.js`.
- Bei Änderung an Architektur oder Dateistruktur diese Datei im selben Commit anpassen (max. 150 Zeilen).
- Keine Secrets. Keine Schlüssel oder privaten Daten im Repo.

## Dateien
| Datei | Inhalt |
| --- | --- |
| `index.html` | komplette Seite: Theme-Vorab-Skript, CSS (`<style>`), Markup, Viewer-Logik |
| `formate.js` | liest 3MF (ZIP + XML, Bambu-Pfade `p:path`) und OBJ ohne Bibliothek, STEP über occt-import-js (WASM vom CDN, erst bei Bedarf, im Worker aus einem Blob): `QSFormate.lesen()` gibt Teile mit Dreiecks-Punkten in mm |
| `/shared/ios-nav.js` | zentral aus `mvs2-bot.github.io/shared/` geladen (keine Kopie mehr, im SW-Cache); nur dort ändern |
| `sw.js` | Service Worker (Offline, inkl. three.js vom CDN; STEP-Modul im eigenen Cache `quickstl-step-…` ab dem ersten Gebrauch) |
| `manifest.json`, `icon.svg`, `icons/` | PWA |

## Hinweise
- Gezeichnet wird nur bei Änderungen (Szene geändert → als „dirty“ markieren, sonst bleibt das Bild alt). Druck-Einstellungen in `localStorage['quickstl-druck']`. `.stl`-Dateizuordnung über `file_handlers` im Manifest und `launchQueue`.
- Viewer `.stage` (Canvas, `touch-action: none` für Drehen/Zoomen) links, Seitenleiste 300 px rechts; unter 820 px einspaltig.

## Design
- Apple-Designsprache wie das mvs2-Dashboard: Systemschrift, Karten auf Grau, Linien-Symbole statt Emojis, Theme in `localStorage['overall-theme']`.
- Neue Farben nur als CSS-Variable (hell **und** dunkel), nicht hart im Markup. `prefers-reduced-motion` beachten.

## Anzeigearten (Handy · Tablet · Desktop)
- Umsetzung hier: Inhalt bis 1080 px, ab 1600 px 1440 px mit Seitenleiste 360 px und größerem Viewer; Touch-Block `(pointer: coarse)` am Ende des `<style>`.
- Verbindlich für jede Änderung: `mvs2-bot.github.io/docs/ANZEIGEARTEN.md`. Handy < 768 px · Tablet = iPad Pro hoch und quer (Touch) · Desktop = MacBook (wenig Höhe) und QHD-Monitor (viel Breite, Inhalt begrenzen).
- Layout nach Breite (`768` / `1024` / `1600 px`), Bedienung nach Eingabe: `(pointer: coarse)` → Tippflächen ≥ 44 px, nichts nur per Hover; Hover-Effekte nur bei `(hover: hover) and (pointer: fine)`.
- Vor dem Push alle drei prüfen (Playwright): 390×844 · 834×1194 und 1194×834 mit Touch (iPad Pro 11″) · 1470×830 und 2560×1440.
