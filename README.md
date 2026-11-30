# Visualsampler

Gestengesteuerter p5.js-/Tone.js-Sampler mit lokaler ml5-Handerkennung.
Die Samples und Klangmuster bleiben erhalten.
Beim Einschalten beginnt ein Loop am nächsten Sechzehntel. Sollte die
Handerkennung den Hauptthread kurz blockieren, werden bereits verpasste
Audio-Ticks übersprungen, statt sie gleichzeitig nachzuholen.

## Bedienung

- **Kamera + Ton starten** fragt ausschließlich Videozugriff an.
- Zwei offene Hände mit Abstand im selben Klangfeld starten dessen Loop.
- Eine Faust im Klangfeld stoppt ihn. Nach dem Stoppen kurz warten.
- Im Feld **Alle Geräusche Stoppen** werden sämtliche Loops beendet.
- **Ohne Kamera spielen** aktiviert dieselben Klänge über die Klangbuttons.
- Beim Verbergen/Verlassen der Seite werden Kamera und Ton beendet.

Kamera und Ton brauchen HTTPS oder localhost und die Freigabe des Browsers.
Im iframe muss der einbettende Ursprung `allow="camera; autoplay"` erlauben.
Im Portfolio startet das Programm zusammen mit einem separaten Anleitungsfenster.
Mit `?portfolio=1` füllt die Leinwand die gesamte Programmfläche. Vor dem Start
erscheint „Kamera freigeben, um zu spielen“ in Pixelschrift; Anweisungstexte,
manuelle Klangbuttons und normale Statusmeldungen sind dort ausgeblendet.
Fehler bleiben sichtbar. Die Standalone-Ansicht ohne diesen Parameter behält
ihre Anleitung und alternative Klangbuttons. Mikrofonzugriff ist nicht nötig.
Die Portfolio-Ansicht fragt beim Öffnen automatisch Videozugriff an. Audio wird
parallel aktiviert, soweit die Autoplay-Regeln des Browsers dies erlauben.
Andernfalls steht dort „Zum Spielen klicken“; dieser Klick aktiviert nur den
Ton und verwendet die bereits angefragte Kamera weiter. Späte Freigaben nach
dem Schließen stoppen ihre Tracks sofort. Die Pixelschrift liegt lokal unter
`fonts/`, einschließlich ihrer SIL-OFL-Lizenz.
Minimieren/Schließen entlädt dort das Programm; das Wiederöffnen startet eine neue
Session. Das Programm lädt p5.js, ml5, Tone.js und Erkennungsmodelle über deren
externe Quellen. Es werden keine Aufnahmen gespeichert oder hochgeladen.

## Visuals

`visuals.js` zeichnet aus den aktiven Instrumentzuständen Neon-Ringe, Wellen,
Orbitsegmente und Partikel. Die Bewegung folgt dem Transporttempo. Für
`prefers-reduced-motion` bleiben die Formen stehen; aktive Klänge werden weiter
angezeigt. Der Renderer begrenzt die Zeichenarbeit und respektiert die
vorhandenen Außenfelder der Steuerung.

`index.html`, `style.css`, `sketch.js`, `visuals.js` und `fonts/` gemeinsam veröffentlichen.

Tests für Gestenzuordnung und reduzierte Bewegung: `node --test sampler.test.cjs`.
Die Handerkennung lässt sich automatisiert nur mit simulierten Händen prüfen;
ein Praxischeck mit echten Händen und der gewünschten Kamera bleibt sinnvoll.
