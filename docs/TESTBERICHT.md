# Testbericht (01.12.2026)

Getestet unter Windows 11 mit Node 26.14 und im eingebauten Browser-Fenster (Chromium) bei 390 × 844 px.

## Real getestet

| Was | Wie | Ergebnis |
|---|---|---|
| Alle Datenquellen live | `node scripts/fetch-data.mjs --example` (mehrfach) | VoWIS Bodensee, VoWIS Abflusstabelle, AGES-JSON, Open-Meteo: alle „ok“ |
| Datenvalidierung | `node scripts/validate-data.mjs` + Unit-Test mit absichtlich kaputten Daten | ok; kaputte Daten werden erkannt |
| Unit-Tests | `node --test tests/` | **35/35 grün**: Parser (mit echten HTML/JSON-Antworten als Fixtures), Plausibilität, Temperaturmodell, Eis-Heuristik, Sonne/Mond (gegen Finsternisse 2026), Score-Faktoren, Warnungen, Regeln, Köder-Empfehlung, Kontrast ≥ 4,5:1 (hell/dunkel), relative Pfade, Service-Worker-Dateiliste, keine Secrets |
| Unplausibler Messwert | Bodensee 0,5 m: 13,8 °C bzw. 13,2 °C nach 8,6 °C Tagesmittel | verworfen, Tagesmittel mit Hinweis angezeigt |
| Startseite Bodensee, Spullersee, Koblacher Kanal | Browser, 390 px | Kennzahlen, Diagramm, Zeitfenster, „Warum“, Wetter, Bestand, Gewässer-Steckbrief |
| Schätzung klar getrennt | Spullersee | gestrichelte, schraffierte Karte, „≈“, Badge „Schätzung – nicht gemessen“, „Wie berechnet?“ |
| Eiswarnung statt Score | Spullersee/Formarinsee/Seewaldsee (Anfang Dezember) | „Eis nicht betreten“, kein Score |
| Gewässer ohne belegte Arten | Koblacher Kanal | kein Score, Hinweis auf eigene Zielarten |
| Köder anlegen, Empfehlung | 3 Testköder per Formular | Top-Liste mit Begründung und Evidenz-Label, Fehlliste |
| Tagebuch | Eintrag mit Komma-Eingabe („2,5“ °C, „31,5“ cm), Fehleingabe 50 °C | gespeichert bzw. Fehlermeldung; Vergleich Modell gegen Messung erscheint |
| Export/Import | `exportAll()` im Browser, Import-Prüfung mit ungültiger Datei | Export enthält Köder und Tagebuch; ungültige Datei wird abgelehnt |
| Dunkelmodus | Umschalter in „Info“ | Tintenfarben, lesbar |
| Offline | Service Worker aktiv (`?sw=1`), Server gestoppt, neu geladen | App und alle Gewässerdaten kommen aus dem Cache |
| Icons | PNGs erzeugt und angesehen | ok |

## Während des Tests gefundene und behobene Fehler
- Formular wurde nativ abgeschickt: Ein Feld `name="id"` überdeckte `form.id`.
- `type="number"` verwarf deutsche Kommazahlen. Jetzt Textfeld mit Dezimaltastatur.
- Die Bodensee-Tagesmittel-Tabellen wurden vertauscht erkannt. Jetzt werden sie über die Überschrift gefunden.
- Daten waren beim allerersten Besuch noch nicht offline verfügbar. Jetzt speichert der Service Worker sie beim Installieren vorab.
- Kontrast `--ink-3` auf `--paper-2` lag bei 4,46:1. Jetzt ≥ 4,5:1.

## Nachtrag: Redesign + 7-Tage-Prognose
- 36/36 Unit-Tests grün. Neu dabei: Prognosetage mit fortgeschriebener Temperatur und die Winter-Plausibilität am Bodensee.
- Echter Abruf mit `forecast_days=8` und Tageswerten für 6 Gewässer (inklusive Sihlsee); Validierung ok.
- Im Browser bei 390 px, hell und dunkel, angesehen: Startseite (Bodensee, Spullersee mit Eis-Anmerkung), 7-Tage-Leiste, Quellen-Seite.

## Nicht getestet
- **Lighthouse:** nicht ausgeführt. Dafür hätte ich Lighthouse (npm-Paket) herunterladen müssen. Ersatzweise geprüft: Kontrast per Test, Fokus-Reihenfolge und Beschriftungen über den Barrierefreiheitsbaum, Touch-Ziele ≥ 44 px per CSS. Empfehlung: nach dem Deployment in Chrome DevTools → Lighthouse laufen lassen.
- **Echte Geräte** (iPhone-Safari, Android-Chrome), Installation auf dem Home-Bildschirm, `beforeinstallprompt`.
- **GitHub-Workflow** (Zeitplan mit `timezone`, Commit, Pages-Deployment, Keepalive): nicht ausgeführt, weil kein GitHub-Repo verbunden war (git ist auf diesem PC nicht installiert). Die YAML-Struktur ist geprüft, die Aktionsversionen sind die aktuellen Releases.
- **Offline-Hinweis beim Kaltstart:** Im Vorschaufenster kamen die Antworten beim Neuladen aus dessen HTTP-Cache, deshalb erschien der Hinweis „Offline“ dort nicht. Im Flugmodus greift zusätzlich `navigator.onLine`. Auf einem echten Gerät nicht geprüft.
- **Datei-Download beim Export** (Speichern-Dialog) und Import über die Dateiauswahl: nur die Logik dahinter getestet.
- **Hochwasser- und Gewitter-Warnung im Browser:** nur per Unit-Test (am Prüftag gab es weder Hochwasser noch Gewitter).
