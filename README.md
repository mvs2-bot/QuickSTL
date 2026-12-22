# QuickSTL

STL-Dateien im Browser ansehen und vermessen: [mvs2-bot.github.io/QuickSTL](https://mvs2-bot.github.io/QuickSTL/). Die Datei bleibt auf dem Gerät, nichts wird hochgeladen.

## Funktionen

- **Ansicht:** drehen, zoomen, verschieben; 3D, Vorne, Oben, Seite; perspektivisch oder orthografisch; Volumen oder Gitter; vier Farben; Bauplatte mit 10-mm-Raster
- **Maße:** X, Y, Z in mm, Volumen in cm³, Anzahl Dreiecke
- **Filament:** grobe Schätzung in Gramm (PLA, 1,2 mm Wand, 15 % Füllung), kein Ersatz für den Slicer
- **Öffnen:** über „STL öffnen“ oder Datei auf die Ansicht ziehen
- **Offline:** nach dem ersten Laden ohne Internet nutzbar, als App installierbar

## Technik

Reines HTML/CSS/JS ohne Build. three.js 0.128.0 kommt mit Prüfsumme (SRI) von jsDelivr und liegt danach im Cache des Service Workers. Neue three.js-Version: Adressen und Prüfsummen in `index.html` und `CDN` in `sw.js` gemeinsam ändern. Hell/Dunkel gilt gemeinsam mit den anderen mvs2-Apps.
