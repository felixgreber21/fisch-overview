# Annahmen

Entscheidungen, die ich ohne Rückfrage getroffen habe (Stand 01.12.2026). Jede lässt sich ändern.

| # | Annahme | Warum | Wo ändern |
|---|---|---|---|
| 1 | **Seewaldsee = Fontanella (Vorarlberg)**, nicht St. Koloman (Salzburg) | Die anderen Alpseen liegen in derselben Region (Klostertal/Lech/Walsertal) | `config/waters.json` |
| 2 | **„Sielsee/Siehlsee“ = Sihlsee (Kanton Schwyz, CH)** | Schreibweise passt am besten. Alternative wäre der Sieglsee (Tirol, Lechtal). Schweizer Recht, Pächter Fischereiverein Einsiedeln, Arten nicht belegt | `config/waters.json` |
| 2a | **7-Tage-Prognose aus Open-Meteo**, nicht bergfex | bergfex hat keine freie Schnittstelle, das Auslesen der Seite widerspräche deren Nutzungsbedingungen. Open-Meteo ist kostenlos (CC BY 4.0) und rechnet auf Seehöhe | `scripts/fetch-data.mjs` |
| 2b | **Prognosetage: gemessene Wassertemperatur wird fortgeschrieben** und zählt im Score nur halb | Für die Zukunft gibt es keine Messung; eine Annahme soll den Score nicht dominieren | `src/lib/score.js` |
| 2c | **Bodensee im Winter (Nov–März): 0,5 m und 2,5 m dürfen höchstens 1,5 K auseinanderliegen** | Der See ist dann durchmischt; der Sensor in 0,5 m driftete am 01.12.2026 von 13,8 auf 11,4 °C bei 9 °C in 2,5 m | `scripts/lib/parsers.mjs` |
| 2d | **Design: hell, Glas auf Aquarellpapier, Systemschrift (wie iOS), wenig Text**; Warnungen als ruhige Anmerkungen; Quellen, Methodik und Gewässer-Details auf eigenen Seiten | Wunsch nach „Apple-Stil, keep it simple“ | `assets/css/app.css`, `src/views/` |
| 2e | **Fangchance allgemein = Mittel der 3 besten Arten** (keine Fischauswahl mehr) | Wunsch nach einer einfachen, allgemeinen Zahl; das Mittel aus 3 statt nur der besten Art dämpft Ausreißer | `config/species.json` → `allgemein` |
| 2f | **Wasserfarbe aus Sentinel-2 statt Handeingabe**; Schwellen als Heuristik | Wunsch „Wasserfarbe vom Satelliten“. Copernicus-LWQ bräuchte ein Konto/Token; Sentinel-2 auf AWS ist ohne Konto abrufbar | `config/satellite.json` |
| 2g | **Luftdruck mit Gewicht 0,15, Label „schwach“** | Wunsch des Nutzers; Studienlage widersprüchlich (siehe MODELLE.md) | `config/species.json` → `luftdruck` |
| 3 | **Node „lts/*“ im Workflow** statt Node 20 | Node 20 ist seit April 2026 End-of-Life. Der Code läuft ab Node 20 (`engines`). Lokal getestet mit Node 26.14. | `.github/workflows/update.yml` |
| 4 | **Bodensee-Koordinaten = AGES-Badestelle Strandbad Bregenz** | Der Pegel ist nur in Gauß-Krüger angegeben; die AGES-Stelle liegt in der Nähe und ist amtlich | `config/waters.json` |
| 5 | **Seehöhe Bodensee 395 m** für das Wetter | Pegelnullpunkt 392,14 m + typischer Wasserstand um 3 m | `config/waters.json` |
| 6 | **Spullersee 1826 m** (Wikipedia) statt 1810 m (Tourismus) | Wert mit Infobox-Angabe; DEM 1818 m liegt dazwischen | `config/waters.json` |
| 7 | **Unplausible Bodensee-Temperatur → Tagesmittel vom Vortag**, klar markiert | Am Prüftag zeigte der 0,5-m-Sensor 13,8 °C nach 8,6 °C Tagesmittel. Plausibilitätsschwelle 3 K | `scripts/lib/parsers.mjs` |
| 8 | **VoWIS-Zeiten sind MEZ (UTC+1) ganzjährig** | Die Seite beschriftet die Spalten mit „[MEZ]“ | `src/lib/time.js` (`mezToMs`) |
| 9 | **Klarheit:** AGES-Sichttiefe wird angezeigt, aber **nicht** automatisch in „klar/trüb“ übersetzt | Für eine Umrechnung Sichttiefe → Kategorie habe ich keine Quelle gefunden. Die Farbregeln der Köder greifen nur bei deiner Eingabe | `src/views/lage.js` |
| 10 | **Eis „möglich“ blockiert die Fangchance ebenfalls** | Auftrag: bei Hinweisen auf Eis Warnung statt Fangchance. Lieber vorsichtig | `src/lib/score.js` (`dayBlockers`) |
| 11 | **Geschätzte Temperatur zählt im Score nur halb** | Die Unsicherheit soll den Score nicht dominieren | `src/lib/score.js` |
| 12 | **Datenlage-Label (gut/dünn/keine)** bewertet die Datenlage, nicht den Bestand selbst | Für Alpseen gibt es keine Bestandsdaten; das Label soll das ehrlich zeigen | `config/waters.json` → `bestand.label` |
| 13 | **Daten werden bei jedem Lauf committet** (meta.json enthält die Abrufzeit) | So ist der Stand im Repo nachvollziehbar, und das Repository bleibt „aktiv“ (60-Tage-Regel) | `scripts/fetch-data.mjs` |
| 14 | **Verlauf** (`data/history/*.json`) speichert nur echte Messwerte, 120 Tage | Für Trends am Kanal (Abfluss 24 h) | `scripts/fetch-data.mjs` |
| 15 | **Service Worker lokal aus** (außer mit `?sw=1`) | Damit Code-Änderungen beim Entwickeln sofort sichtbar sind; auf GitHub Pages immer an | `src/app.js` |
| 16 | **Schrift Source Serif 4** (SIL OFL 1.1), nur lateinischer Zeichensatz, selbst gehostet | Offlinefähig, freie Lizenz | `assets/fonts/` |
| 17 | **App-Name „Fischbuch Vorarlberg“** | Passt zum Feldbuch-Design | `index.html`, `manifest.webmanifest` |
| 18 | **Köder-Farben und Lauftiefen als Kategorien** (plus Freitext) | Nur so können Regeln Köder vergleichen | `config/lure-rules.json` |
| 19 | **Phase-2-Regeln: nur der IBKF-Felchenbeschluss** eingetragen | Die einzige amtliche Regel, die ich im Volltext geprüft habe. Das Felchen-Fangverbot (bis 31.12.2026) demonstriert die Ablaufwarnung | `config/rules.json` |
| 20 | **Kein Widerhaken-Verbot in `rules.json`** | Die Angabe stammt nur vom Tourismusverband (Lech Zürs) und ist deshalb nur Hinweistext | `config/waters.json` |
