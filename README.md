# QuickSTL

STL-, STEP-, 3MF- und OBJ-Dateien im Browser ansehen und vermessen: [mvs2-bot.github.io/QuickSTL](https://mvs2-bot.github.io/QuickSTL/). Die Datei bleibt auf dem Gerät, nichts wird hochgeladen.

## Funktionen

- **Ansicht:** drehen, zoomen, verschieben; 3D, Vorne, Oben, Seite; perspektivisch oder orthografisch; Volumen oder Gitter; vier Farben; Bauplatte mit 10-mm-Raster
- **Maße:** X, Y, Z in mm, Volumen in cm³, Anzahl Dreiecke
- **Messen:** zwei Punkte antippen, rastet an Ecken ein
- **Schnitt:** Modell in X, Y oder Z aufschneiden und hineinsehen
- **Drehen und ablegen:** um 90° drehen oder eine Fläche antippen, die auf dem Bett liegen soll; gedrehtes Modell als STL speichern
- **Automatisch ausrichten:** sucht die Lage mit wenig Überhang und großer Auflage
- **Größe:** in Prozent, auf ein Zielmaß oder von Zoll auf Millimeter umrechnen
- **Druck-Check:** passt es aufs Bett, Überhänge über 45° farbig, offene Kanten im Netz
- **Bild:** Ansicht als PNG speichern
- **Filament:** Material, Füllung und Preis einstellbar (localStorage `quickstl-druck`); grobe Schätzung in Gramm und Euro (1,2 mm Wand), kein Ersatz für den Slicer
- **Öffnen:** STL, STEP (`.step`, `.stp`, auch Baugruppen), 3MF (auch Projekte aus Bambu Studio) und OBJ; mehrere Teile einzeln wählbar; über „Datei öffnen“ oder Datei auf die Ansicht ziehen; als installierte App auch per Doppelklick auf die Datei (Chrome, Edge)
- **Offline:** nach dem ersten Laden ohne Internet nutzbar (STEP, sobald einmal eine STEP-Datei geöffnet wurde), als App installierbar

## Technik

STEP liest [occt-import-js](https://github.com/kovacsv/occt-import-js) 0.0.23 (OpenCASCADE als WebAssembly, LGPL-2.1), mit Prüfsumme von jsDelivr, geladen erst bei der ersten STEP-Datei (rund 3 MB) und gerechnet in einem Worker. Rundungen werden dabei fein in Dreiecke zerlegt (Abweichung höchstens 0,05 % der Teilegröße).

Reines HTML/CSS/JS ohne Build. three.js 0.128.0 kommt mit Prüfsumme (SRI) von jsDelivr und liegt danach im Cache des Service Workers. Neue three.js-Version: Adressen und Prüfsummen in `index.html` und `CDN` in `sw.js` gemeinsam ändern. Hell/Dunkel gilt gemeinsam mit den anderen mvs2-Apps.
