
# AlarmMonitor Horoskop & Straßensperrungen

Eine Web-App für die Anzeige auf einem Alarmmonitor einer Rettungswache (DIVERA 24/7 Umgebung). Die Seite zeigt täglich um 05:00 Uhr ein neues, zufälliges Horoskop aus einer CSV-Datei und aktuelle Straßensperrungen auf einer Karte mit Liste an: Autobahnen über die Autobahn-API des Bundes, Sperrungen in Orten und auf Land-/Bundesstraßen über TomTom. Zusätzlich wird ein QR‑Code für eine Feedback-Seite angezeigt.

Die Seite ist für einen Monitor ohne Bedienung gebaut: Alles passt ohne Scrollen auf den Bildschirm.

Hinweis: Dieses Projekt ist ein Spaßprojekt, um Kolleg:innen mit etwas Humor und aktuellen Verkehrsinformationen durch den oft fordernden Dienstalltag zu begleiten.


## Features
- Tägliche, deterministische Zufallsauswahl aus `horoskop.csv`
- Tageswechsel um 05:00 Uhr (lokale Zeit); automatischer Reload genau zu diesem Zeitpunkt
- Dynamischer Wachenname per URL-Parameter (`?wachenname=...`)
- QR‑Code neben dem Horoskop, verlinkt auf `feedback.html`
- Feedback-Seite öffnet das E‑Mail‑Programm mit vorbefülltem Betreff und Nachricht
- **Karte mit aktuellen Straßensperrungen** (Leaflet + OpenStreetMap), nummeriert und mit kleiner Liste daneben
- **Autobahnen A3, A5, A60, A67, A671**, gefiltert nach relevanten Orten (z. B. Mainz, Wiesbaden, Rüsselsheim)
- **Sperrungen in Orten und auf Land-/Bundesstraßen** im Umkreis der Wache (TomTom), mit Ortsname
- Neuladen der Sperrungen alle 10 Minuten


## Projektstruktur
```
.
├── css/
│   ├── bootstrap.min.css         # Styles für BootStrap
│   ├── feedback.css              # Styles für Feedback-Seite
│   ├── index.css                 # Styles 
│   └── leaflet.css               # Styles für OSM-Karte
├── js/
│   ├── bootstrap.bundle.min.js
│   ├── bootstrap.min.js          
│   ├── fireworks.js              # Feuerwerk
│   ├── index.js                  # Logik: CSV laden, Auswahl, Auto-Reload, QR setzen, Sperrungen abrufen, Karte
│   ├── leaflet.js
│   ├── popper.min.js
│   └── snowflakes.js             # Schneefall vom 15.12. bis 02.02.
├── config.php.example            # Vorlage für config.php (TomTom-Key und Gebiet); config.php ist nicht im Git
├── feedback.html                 # Feedback-Formular (mailto:)
├── horoskop.csv                  # Datenquelle (Überschrift;Text)
├── index.php                     # Startseite (Horoskop + QR-Code + Sperrungs-Karte)
└── tomtom.php                    # Proxy für die TomTom-API (Key bleibt auf dem Server, Cache, Ortsnamen)
```

## Wachenname per URL-Parameter

Die Startseite (`index.php`) akzeptiert einen GET-Parameter `wachenname`, um den Namen der Rettungswache dynamisch anzuzeigen:

```
https://deinedomain.de/index.php?wachenname=Gustavsburg
```

## Sperrungsanzeige

Alle Sperrungen werden als rote Linien auf einer Karte eingezeichnet. Die roten Nummern auf der Karte gehören zu den Einträgen in der Liste daneben. Karte und Liste werden alle 10 Minuten neu geladen. Ist die Liste zu lang, wird ihre Schrift automatisch verkleinert (bis 50 %), damit sie in die Höhe der Karte passt. Gleiche Einträge und beide Fahrtrichtungen derselben Strecke werden zusammengefasst.

### Autobahnen (Autobahn-API des Bundes)

Die App ruft aktuelle Sperrungen von der offiziellen Autobahn-API für die Autobahnen A3, A5, A60, A67 und A671 ab. Es werden nur Sperrungen angezeigt, die für die Rettungswache relevant sind. Die Relevanz wird anhand von Ortsnamen und Anschlussstellen im Titel, Untertitel oder der Beschreibung der Sperrung geprüft.

**Relevante Orte:**

```
const relevanteStichwoerter = [
  "Mainz", "Rüsselsheim", "Wiesbaden", "Darmstadt", "Raunheim", "Groß-Gerau",
  "Büttelborn", "Bischofsheim", "Mörfelden-Walldorf", "Mörfelden", "Walldorf",
  "Langen", "Weiterstadt", "Ginsheim-Gustavsburg", "Mainz -> Wiesbaden"
];
```

Nur Sperrungen, die einen dieser Begriffe enthalten, werden angezeigt.

**Angezeigte Informationen pro Sperrung:**
- Titel und Untertitel der Sperrung
- Beginn und Ende (aus der Beschreibung, hervorgehoben)

### Orte, Land- und Bundesstraßen (TomTom)

Für Sperrungen abseits der Autobahn wird die TomTom Traffic API genutzt. Angezeigt werden alle Sperrungen im eingestellten Gebiet (aktuell ca. 5 km um die Wache), Autobahnen werden ausgeblendet, weil sie schon über die Bundes-API kommen.

**Einrichtung:**
1. Kostenlosen API-Key auf developer.tomtom.com anlegen (Traffic API und Search API freigeschaltet)
2. `config.php.example` nach `config.php` kopieren
3. Key (`tomtom_api_key`) und Gebiet (`tomtom_bbox`, Format `minLon,minLat,maxLon,maxLat`) eintragen

**Funktionsweise von `tomtom.php`:**
- Der Browser fragt `tomtom.php` ab, nicht TomTom direkt. So ist der API-Key nicht im Browser sichtbar.
- Die Antwort wird 5 Minuten im Temp-Ordner des Servers zwischengespeichert, damit mehrere Monitore das TomTom-Kontingent nicht aufbrauchen.
- Der Ort jeder Sperrung wird über ihre Koordinaten nachgeschlagen (TomTom Reverse Geocoding, gleicher Key) und dauerhaft in `tomtom-orte.json` im Temp-Ordner gemerkt. Die Datei darf jederzeit gelöscht werden.

**Angezeigte Informationen pro Sperrung:**
- Ort, Straßennummer, Strecke (von → nach)
- Grund (z. B. „Gesperrt“, „Baustelle“), ggf. „(beide Richtungen)“
- Beginn und Ende

## CSV-Format
- Trennzeichen: Semikolon `;`
- Erste Zeile (Header) wird erkannt und übersprungen
- Jede weitere Zeile: `Überschrift;Text`

Beispiel:
```
Überschrift;Text
Tageshoroskop;Heute ist euer Tag! Zumindest bis der Melder geht.
Spruch des Tages;Ein guter Tag, um den Kollegen daran zu erinnern, dass 'gleich zurück' relativ ist.
```

## Funktionsweise der Auswahl
- Die Auswahl ist „willkürlich", aber pro Tag stabil (deterministisch)
- Der Tageswechsel findet um 05:00 Uhr lokaler Zeit statt (nicht um Mitternacht)
- Ein Timer lädt die Seite genau um 05:00 neu, sodass automatisch das neue Horoskop erscheint

## Voraussetzungen
- **PHP** (für `index.php` mit dem `wachenname`-Parameter und `tomtom.php`)
- `allow_url_fopen` muss in PHP aktiv sein, damit `tomtom.php` die TomTom-API abrufen kann
- TomTom-API-Key in `config.php` (siehe [Sperrungsanzeige](#sperrungsanzeige))

## Feedback-Konfiguration
- In `feedback.html` wird ein `mailto:` Link erzeugt
- Passe die Zieladresse bei Bedarf in `feedback.html` an (Variable `to`, aktuell `feedback@deinedomain.de`)

## Anpassungen
- QR‑Bildgröße (aktuell 200px): an zwei Stellen gleich setzen, in `index.php` (`#feedback-qr` width/height) und in `index.js` (`const size`, die Größe, die beim QR-Dienst abgefragt wird). Auf schmalen Bildschirmen schrumpft der Code automatisch mit seiner Spalte (`#feedback-qr` in `index.css`).
- Tageswechselzeit (aktuell 05:00): `dayKeyWithCutoff(5)` und `scheduleDailyReload(5)` in `index.js`
- Relevante Autobahnen und Orte: Liste in `refreshClosures()` und `relevanteStichwoerter` in `index.js`
- Abrufintervall der Sperrungen (aktuell 10 Minuten): `setInterval` in `index.js`
- TomTom-Gebiet: `tomtom_bbox` in `config.php`
- Karte: Startposition `setView(...)` in `index.js` (danach wird auf das TomTom-Gebiet gezoomt), Höhe von Karte und Liste `55vh` in `index.css`
- Layout: Bootstrap-Grid in `index.php`

## Lizenz
MIT License – siehe [LICENSE](./LICENSE).

## Hinweis / Disclaimer
- Dieses Projekt dient ausschließlich der Unterhaltung. Es stellt keine medizinische Beratung dar und ist nicht für den klinischen Einsatz geeignet.
- Inhalte können ungenau, satirisch oder unvollständig sein.
- Keine Verbindung zu DIVERA 24/7: Dieses Projekt steht in keinem Zusammenhang mit, wird nicht unterstützt, gesponsert oder autorisiert von DIVERA 24/7 oder deren Betreiber:innen.
- Alle genannten Namen und Marken sind Eigentum der jeweiligen Rechteinhaber:innen.

English:
- This project is for entertainment purposes only. It does not constitute medical advice and is not intended for clinical use.
- Content may be inaccurate, satirical, or incomplete.
- No affiliation with DIVERA 24/7: This project is not affiliated with, endorsed by, sponsored by, or authorized by DIVERA 24/7 or its operators.
- All product names, logos, and brands are property of their respective owners.
