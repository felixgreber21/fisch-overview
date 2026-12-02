# Datenquellen – Prüfbericht

Stand der Prüfung: **01.12.2026**. Alle Abrufe wurden mit Node (`fetch`) real ausgeführt. „Getestet = ja“ heißt: Endpunkt am Prüftag abgerufen, Antwort gelesen, Felder und Einheiten mit der Anzeige der Quelle verglichen.

## Übersicht

| ID | Quelle | Endpunkt | Felder (genutzt) | Einheit | Lizenz / Nutzung | Getestet |
|---|---|---|---|---|---|---|
| `vowis-bodensee` | Land Vorarlberg, Wasserwirtschaft – „Wasser Online“, Bodenseemessstation Bregenz (HZB 200337) | `https://vowis.vorarlberg.at/stationswrapper/bodensee` (HTML, serverseitig gerendert) | Aktueller Wert (Datum/Uhrzeit MEZ), Wasserstand, Wassertemperatur 0,5 m und 2,5 m, Tabellen „Tagesmittelwerte Wasserstand“ und „Wassertemperatur“ des laufenden Jahres | cm über Pegelnullpunkt 392,14 m ü. A.; °C | Land Vorarlberg. Ausdrücklich **Rohdaten**, nicht auf Plausibilität geprüft. Quelle wird in der App genannt. | ja |
| `vowis-abfluss` | Land Vorarlberg, Wasserwirtschaft – Stationstabelle Abfluss | `https://vowis.vorarlberg.at/stationsInfo/tbl_Abflussstationen.aspx` (HTML-Tabelle) | Zeile „Lustenau (Hofsteig), 200220 / Rheintalbinnenkanal“: Messzeitpunkt (MEZ), Abfluss, Wasserstand, Wassertemperatur, Jährlichkeitsklasse | m³/s, cm, °C | wie oben (Rohdaten) | ja |
| `vowis-station-200220` | Land Vorarlberg – Stationsseite Lustenau (Hofsteig) | `https://vowis.vorarlberg.at/stationsInfo/_Abfluss/ofwStation.aspx?hzbnr=200220` | Stammdaten: Pegelnullpunkt 399,52 m ü. A., Fluss-km 1,85, MQ 1,98 m³/s, HQ1 35 m³/s … HQ300 170 m³/s | m³/s | wie oben | ja (nur Stammdaten, nicht im Abruf-Skript) |
| `ages-badegewaesser` | AGES – Badegewässer-Datenbank | `https://www.ages.at/typo3temp/badegewaesser_db.json` | je Badestelle `MESSWERTE[]`: `D` (Datum), `W` (Wassertemperatur), `S` (Sichttiefe) | °C, m | AGES, öffentlich. Messungen nur in der Badesaison (letzte am 24.08.2026). | ja |
| `open-meteo` | Open-Meteo Forecast API | `https://api.open-meteo.com/v1/forecast` mit `elevation=<Seehöhe>`, `past_days=60`, `forecast_days=3`, `timezone=Europe/Vienna` | `temperature_2m`, `surface_pressure`, `wind_speed_10m`, `wind_gusts_10m`, `cloud_cover`, `precipitation`, `snowfall`, `freezing_level_height`, `weather_code` | °C, hPa, km/h, %, mm, cm, m, WMO-Code | CC BY 4.0, nicht-kommerziell kostenlos. Attribution in der App (Footer). | ja |
| `open-meteo-elevation` | Open-Meteo Elevation API (Copernicus DEM 90 m) | `https://api.open-meteo.com/v1/elevation` | `elevation` | m | CC BY 4.0 | ja (nur zur Gegenprüfung der Höhen) |
| `astro-lokal` | Eigene Berechnung (Sonne/Mond) | – | Sonnenauf-/-untergang, Dämmerung, Mondphase, Mondauf-/-untergang | – | Algorithmen nach den Formeln von *Astronomy Answers* (aa.quae.nl), wie sie auch SunCalc (BSD-2, V. Agafonkin) verwendet. Eigene Implementierung, kein CDN. | ja (Unit-Test gegen Referenzwerte) |
| `sentinel-2` | Copernicus Sentinel-2 L2A über AWS Open Data (Element 84 Earth Search) | STAC `https://earth-search.aws.element84.com/v1/search`, Cloud-Optimized GeoTIFFs `sentinel-cogs.s3.us-west-2.amazonaws.com` (HTTP-Range) | SCL (Szenenklasse), B02/B03/B04 (10 m), B05 (20 m); `earthsearch:boa_offset_applied` beachtet | Reflexion (Wert × 0,0001) | Copernicus-Daten frei mit Quellenangabe | ja (02.12.2026, 5 Seen) |
| `copernicus-lwq` | Copernicus Land Monitoring – Lake Water Quality | – | Trübung/Farbe Bodensee | – | ersetzt durch eigene Sentinel-2-Auswertung (kein Konto nötig) | nein |

## Abweichungen von deinen Annahmen

1. **Bodensee: maschinenlesbare Quelle gefunden, kein PDF-Parsing nötig.** Die neue VoWIS-Seite `stationswrapper/bodensee` liefert die aktuellen Werte und die Tagesmittel des Jahres als HTML-Tabelle. Die PDF-Tabellen unter `vowis.vorarlberg.at/images/see/aktuell_*.pdf` sind **veraltet**: Das Temperatur-PDF namens „aktuell“ enthält am 01.12.2026 die Daten von **2025**, und im Kopf steht fälschlich „in cm“.
2. **Plausibilität am Prüftag:** Der „Aktuelle Wert“ der Wassertemperatur in 0,5 m zeigte am 01.12.2026 um 15:05 **13,8 °C**, das Tagesmittel vom Vortag aber 8,6 °C und der Wert in 2,5 m 9 °C. Ein Sprung von über 5 °C in einem Tag ist für den Bodensee im Dezember unplausibel. Das Abruf-Skript prüft das deshalb, markiert den Wert als „unplausibel“ und zeigt stattdessen das letzte Tagesmittel mit Hinweis an (siehe `scripts/lib/parsers.mjs`, `checkLakeTempPlausibility`).
3. **IGKB-Web-App (m.igkb.org) / BOWIS:** nicht weiter verfolgt, weil die Vorarlberger Quelle für den Pegel Bregenz direkt verfügbar ist.
4. **Koblacher Kanal:** Laut Vorarlberg-Atlas (zitiert im Wikipedia-Artikel „Vorarlberger Rheintalbinnenkanal“) heißt der Oberlauf des **Rheintalbinnenkanals** „Koblacher Kanal“. Der einzige amtliche Pegel **am selben Gewässer** ist **Lustenau (Hofsteig), HZB 200220**, bei Fluss-km 1,85, also rund 17 km flussab von Koblach. Er misst Abfluss, Wasserstand und Wassertemperatur. Die App zeigt diese Werte ausdrücklich als „Pegel Lustenau, flussab – nicht direkt am Angelplatz“. Die Ehbach-Pegel (Meiningen, Brederis) liegen an einem anderen Gewässer und werden nicht verwendet.
5. **Alpseen:** Weder Land Vorarlberg (VoWIS) noch AGES (keine EU-Badestelle) noch ein öffentlicher Kraftwerksbetreiber-Feed liefern Wasserstand oder -temperatur für Spullersee, Formarinsee oder Seewaldsee. Für den Spullersee (ÖBB-Speicher) gibt es keine öffentliche Schnittstelle. Ergebnis: **keine Messdaten**, nur die Schätzung (siehe `docs/MODELLE.md`).
6. **AGES-Sichttiefe für den Bodensee:** vorhanden (Badestellen in Bregenz). Die App nutzt die Badestelle **„Bodensee, Strandbad Bregenz“ (AT3420000300030050)**. Außerhalb der Saison ist der Wert alt und wird mit Datum angezeigt.
7. **GitHub `timezone`-Feld:** steht in der offiziellen Doku (Workflow syntax → `on.schedule`: „You can optionally specify a timezone using an IANA timezone string“). Es wird also **nicht** auf UTC umgerechnet. Hinweis aus der Doku: Bei der Sommerzeit-Umstellung werden ausgefallene Uhrzeiten auf die nächste gültige Zeit verschoben. Das betrifft 23:50 und 11:50 nicht.
8. **60-Tage-Regel:** Laut GitHub-Doku („Disabling and enabling a workflow“) werden geplante Workflows in **öffentlichen** Repos nach 60 Tagen ohne Repository-Aktivität automatisch deaktiviert. Das greift hier. Gegenmaßnahmen siehe README, Abschnitt „Warum läuft der Zeitplan nicht mehr?“.

## Quellen für Gewässer-Stammdaten, Arten und Bestand

| Zweck | Quelle | URL | Abgerufen |
|---|---|---|---|
| Bodensee-Arten (rund 36 Arten im Obersee) | IBKF – „Fische des Bodensees“ | https://ibkf.org/fische-des-bodensees-2/ | 01.12.2026 |
| Felchen: Schonung seit 2024, Regeln ab 01.01.2027 | IBKF – Medienmitteilung vom 18.06.2026 | https://ibkf.org/wp-content/uploads/2026/06/PM_IBKF-2026.pdf | 01.12.2026 |
| Fischereikarte Bodensee (Vorarlberg) | IGKB | https://www.igkb.org/fileadmin/user_upload/Downloads/Daten_und_Karten/Fischereikarten/Fischereikarte_Bereich_Vorarlberg_2021_.pdf | nur Fundstelle, nicht ausgewertet |
| Spullersee, Formarinsee: Arten, Tageskarten, Bewirtschafter Formarinsee | Lech Zürs Tourismus – „Fischen in Lech Zürs“ | https://www.lechzuers.com/de/sommer/aktivitaeten/fischen | 01.12.2026 |
| Lage/Höhe Spullersee, Formarinsee, Seewaldsee | de.wikipedia.org (Seewaldsee mit Einzelnachweis VOGIS), gegengeprüft mit Open-Meteo-DEM | Artikel „Spullersee“, „Formarinsee“, „Seewaldsee (Fontanella)“ | 01.12.2026 |
| Seewaldsee: Arten (Hecht, Karpfen, Regenbogenforelle), Saison 1.5.–30.11. | Biosphärenpark Großes Walsertal / vorarlberg-alpenregion.at (nur als Suchergebnis-Auszug lesbar, die Seite lieferte beim Direktabruf 404) | https://vorarlberg-alpenregion.at/en/fontanella-faschina/info/lake-seewaldsee.html | 01.12.2026 |
| Koblacher Kanal = Oberlauf Rheintalbinnenkanal | Wikipedia „Vorarlberger Rheintalbinnenkanal“ mit Einzelnachweis Vorarlberg-Atlas | https://atlas.vorarlberg.at/portal/map/Wasser/Gew%C3%A4sser | 01.12.2026 |
| Temperaturbereiche je Art | LfU Bayern (Reinartz 2007): „Auswirkungen der Gewässererwärmung auf die Physiologie und Ökologie der Süßwasserfische Bayerns“, Kap. 3.2.8 (auf Basis von Küttel et al. 2002) | https://www.nid.bayern.de/doc/Auswirkungen%20der%20Gew%C3%A4ssererw%C3%A4rmung-Literaturstudie%20LFU%20Bayern_Datum.pdf | 01.12.2026 |
| Lufttemperatur → Seetemperatur in Alpenseen | Livingstone, Lotter & Walker (1999), Arctic, Antarctic, and Alpine Research 31(4) – Sommer-Oberflächentemperatur folgt der Lufttemperatur, liegt einige Grad darüber | https://boris.unibe.ch/82638 | 01.12.2026 (Abstract) |
| Köderfarbe × Wassertrübung (Walleye) | Gray et al., Journal of Great Lakes Research: „You can't just use gold: Elevated turbidity alters successful lure color for recreational Walleye fishing“ | https://repository.library.noaa.gov/view/noaa/37441 | 01.12.2026 (Zusammenfassung) |

**Nicht belegbar gefunden:**
- **„Sielsee“:** Es gibt keinen Treffer für einen See dieses Namens in Vorarlberg (Wikipedia-Kategorie, Kleinseen-Broschüre des Landes 2010, Suchmaschinen). Treffer gibt es nur für Rhede (Niedersachsen) und Dornumersiel. Der Eintrag ist in `config/waters.json` als `"status": "unbestaetigt"` angelegt und **in der App ausgeblendet**, bis geklärt ist, welcher See gemeint ist.
- **Arten im Koblacher Kanal:** keine amtliche Quelle gefunden. Nur nutzergenerierte Angaben (Fishbrain), die nicht übernommen wurden.
- **Bestand Alpseen und Koblacher Kanal:** keine Daten. Das IRKA-Alpenrhein-Monitoring betrifft den Alpenrhein-Hauptstrom und lässt sich nicht auf den Binnenkanal übertragen.
- **Temperaturbereiche für Seesaibling, Felchen und Wels:** in der LfU-Studie nicht enthalten. Der Temperaturfaktor hat für diese Arten Gewicht 0.
