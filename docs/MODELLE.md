# Modelle: Temperaturschätzung und Fangchance

## 1. Geschätzte Wassertemperatur (nur Gewässer ohne Messdaten)

**Methode** (`src/lib/tempmodel.js`, Parameter in `config/temp-model.json`):

1. Open-Meteo liefert stündliche Lufttemperaturen der letzten 60 Tage plus 3 Prognosetage, **auf Seehöhe** gerechnet (Parameter `elevation`).
2. Daraus werden Tagesmittel gebildet. Tage mit weniger als 18 Stundenwerten werden verworfen.
3. Exponentiell gewichteter gleitender Mittelwert (EWMA) mit τ = 10 Tagen. Er bildet die Trägheit des Wassers grob nach.
4. Jahreszeitlicher Aufschlag: im Sommer +2 °C, in den Übergangsmonaten gestuft, im Winter 0.
5. Begrenzung auf 0–26 °C. Ausgabe mit Spanne (±3 °C im Sommer, ±4 °C sonst).

**Literatur:**
- Livingstone, Lotter & Walker (1999): In 10 Schweizer Alpenseen folgte die sommerliche Oberflächentemperatur der Lufttemperatur und lag einige Grad darüber. → Begründung für den Aufschlag im Sommer.
- Piccolroaz, Toffolon & Majone (2013), *air2water*: Seeoberflächentemperatur aus Lufttemperatur mit einem einfachen Speichermodell – braucht aber Kalibrierung an Messungen.

**Ehrliche Einordnung:** Es gibt keine Messungen für Spullersee, Formarinsee und Seewaldsee. Deshalb ist das Modell **nicht kalibriert**. τ, Aufschlag und Spanne sind begründete, aber grobe Annahmen. Ein Stausee wie der Spullersee wird zusätzlich vom Kraftwerksbetrieb beeinflusst, was das Modell nicht abbildet. In der App heißt der Wert deshalb immer „Schätzung – nicht gemessen“, steht in einer gestrichelten, schraffierten Karte und ist mit „≈“ markiert. Zum Überprüfen: Thermometer-Messungen im Tagebuch eintragen, die App zeigt dann Modell gegen Messung.

**Eis** (Heuristik): wahrscheinlich, wenn die Frostsumme der letzten 30 Tage ≥ 40 K·d und das EWMA ≤ 0,5 °C ist. Möglich, wenn das EWMA ≤ 1,5 °C oder die Frostsumme ≥ 15 K·d ist. In beiden Fällen zeigt die App die Warnung „Eis nicht betreten“ statt einer Fangchance. Bewusst vorsichtig gewählt und nicht kalibriert.

## 1b. Wasserfarbe aus Sentinel-2 (seit 02.12.2026)

`scripts/lib/satellite.mjs`, `scripts/lib/cog.mjs`, Parameter in `config/satellite.json`.

1. STAC-Suche (Earth Search, AWS Open Data) nach Sentinel-2-L2A-Szenen der letzten 30 Tage am Satellitenpunkt des Gewässers (Bodensee: ca. 1,5 km vor Bregenz; Alpseen/Sihlsee: Seekoordinate; Kanal: zu schmal, kein Wert).
2. Je Szene, neueste zuerst: Szenenklassifikation (SCL) 3×3 Pixel. Wolken, Wolkenschatten oder Zirren → nächste Szene. Schnee/Eis → Ergebnis „Eis / Schnee“, das zusätzlich die Eiswarnung auslöst (Aufnahme ≤ 14 Tage alt). Wasser → Reflexionen der Bänder B2, B3, B4 und B5 (Median 3×3).
3. Zu dunkel (Gelände- oder Wolkenschatten, im Winter bei Bergseen häufig) oder zu hell (Eis, Dunst) → nächste Szene.
4. Einordnung (**Heuristik**, Schwellen nicht kalibriert): NDTI = (Rot − Grün)/(Rot + Grün) (Lacaux et al. 2007) über −0,05 und Grün > 0,03 → „bräunlich“. NDCI = (RE1 − Rot)/(RE1 + Rot) (Mishra & Mishra 2012) über 0,1 bei Grün > Rot → „grünlich“. Sonst „klar“.
5. Der Farbpunkt in der App ist die aufgehellte Satellitenfarbe des Wassers (nur zur Anschauung).

Getestet am 01./02.12.2026 mit echten Szenen: Bodensee klar (01.12.), Spullersee klar (08.11., neuere Szenen im Bergschatten verworfen), Formarinsee und Seewaldsee Eis/Schnee, Sihlsee klar (28.11., Szene vom 01.12. als zu hell verworfen).

## 2. Fangchance (Score 0–100)

**Seit 02.12.2026 allgemein:** Je Stunde wird für jede belegte Art (plus eigene Zielarten) ein Wert berechnet. Angezeigt wird das **Mittel der drei besten Arten**. Arten mit Fangverbot oder außerhalb der Saison zählen nicht. Ohne belegte Arten gilt das Profil „Fische allgemein“ ohne Temperaturfaktor.

**Luftdruck – Studienlage (Recherche 02.12.2026):**
- Kuparinen, Klefoth & Arlinghaus (2010), kontrolliertes Ganzsee-Experiment mit Hecht: **kein Effekt** des Luftdrucks. Fänge höher in der Dämmerung, bei Voll- und Neumond sowie bei kühlem Wasser und starkem Wind (zusammengefasst in Arlinghaus et al. 2017, Fisheries Research 186).
- Røste (2020, Masterarbeit NMBU): höhere Fangwahrscheinlichkeit bei **niedrigem** Luftdruck (nicht begutachtet).
- Mehrjährige Fangstatistik Escanaba Lake (Zander/Walleye): Luftdruck nicht signifikant (nur über eine Zusammenfassung gefunden, Original nicht geprüft).
- Fazit: Der Luftdruck ist aufgenommen (fallend 1,0 · stabil 0,75 · steigend 0,5 · Frontdurchgang ≥ 4 hPa/6 h 0,4–0,6), aber nur mit Gewicht 0,15 und dem Label **schwach**. Dämmerung und Mondphase sind durch Kuparinen et al. (2010) jetzt als **schwach belegt** gekennzeichnet statt als Heuristik.

`src/lib/score.js`, Konfiguration in `config/species.json`. Je Art und Stunde wird ein gewichteter Mittelwert der **verfügbaren** Faktoren gebildet:

| Faktor | Gewicht | Evidenz | Quelle / Begründung |
|---|---|---|---|
| Wassertemperatur gegen Optimumsbereich der Art | 0,5 (bei Schätzung 0,25) | **stark** | LfU Bayern 2007 (Reinartz), Kap. 3.2.8, auf Basis Küttel et al. 2002 |
| Tageszeit / Dämmerung (±90 min um Auf-/Untergang) | 0,25 | Heuristik | keine Quelle gefunden |
| Wetterstabilität / Luftdrucktrend (Δ 6 h) | 0,1 | Heuristik | keine belastbare Studie gefunden |
| Pegeltrend / Trübung | 0,1 | Heuristik | nur bei Messdaten |
| Mondphase | 0,05 | Heuristik | keine geprüfte Studie |

- Temperaturfaktor: 1 im Optimumsbereich, linear auf 0 bis zur kritischen Grenze. Ist eine Grenze nicht belegt, gibt es auf dieser Seite keinen Abzug (Seeforelle, Trüsche) oder einen ausdrücklich als Heuristik markierten Abfall (Hecht, Zander, Brachse, Aitel – `zero_lo_heuristik`).
- Für Seesaibling, Felchen, Aal und Wels fehlen belegte Werte, deshalb hat der Temperaturfaktor dort Gewicht 0 und die App zeigt „ohne Temperaturfaktor“.
- **Statt eines Scores** erscheint eine Warnung bei Gewitter (WMO-Code 95/96/99), bei möglichem oder wahrscheinlichem Eis, bei Hochwasser (Bodensee ≥ HW2 460 cm; Kanal ≥ HQ1 35 m³/s laut VoWIS) und bei hinterlegten Fangverboten bzw. außerhalb einer Fangsaison (`config/rules.json`).
- Beste Zeitfenster: 2–3 h, nicht überlappend, höchstens 3, für heute nur ab jetzt.
- Wortlaut ohne Garantie: „eher günstig“ ab 75, „mittel“ ab 55, „eher ungünstig“ ab 35.

**Bekannte Schwäche:** Weil die Temperatur das größte Gewicht hat, bleibt der Score auch nachts hoch, solange die Temperatur im Optimum liegt. Das ist gewollt transparent (die Aufschlüsselung „Warum“ zeigt es), kann aber zu optimistisch wirken. Die Gewichte sind in `config/species.json` änderbar.

## 3. Köder-Empfehlung

`src/lib/lures.js`, Regeln in `config/lure-rules.json`. Eine Regel greift abhängig von Wasserfarbe, Monat, Art und Wassertemperatur. Jeder Köder bekommt Punkte für passende Farbe, Lauftiefe und passenden Typ, dazu +2, wenn du ihn selbst der Art zugeordnet hast. Ausgegeben werden die Top 3 aus deinem Bestand mit Begründung und Evidenz-Label, außerdem die Eigenschaften, die im Bestand fehlen.

Die Farbregel (weiß/gelb/schwarz) stammt aus einer **Walleye-Studie** vom Eriesee (Gray et al., Journal of Great Lakes Research). Das ist eine andere Art auf einem anderen Kontinent, und in kontrollierten Fahrten zeigte sich bei klarem Wasser kein Farbunterschied. Deshalb hat sie nur das Label **schwach**.
