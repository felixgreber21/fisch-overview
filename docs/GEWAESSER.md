# Gewässer – Prüfbericht

Geprüft am **01.12.2026**. Die Quellen stehen je Feld in `config/waters.json`, die Datenquellen in `docs/QUELLEN.md`.

| Gewässer | Typ | Bundesland | Koordinaten (WGS84) | Höhe | Bewirtschafter | Zielarten (Beleg) | Messdaten |
|---|---|---|---|---|---|---|---|
| Bodensee (Obersee, Bregenz) | See | Vorarlberg (Anrainer: D, CH) | 47,5066 N, 9,7343 O (AGES-Badestelle Strandbad Bregenz) | ca. 395 m (Pegelnullpunkt 392,14 m + Wasserstand) | **unbekannt** (IGKB-Fischereikarte Bereich Vorarlberg als Verweis) | 29 Arten laut IBKF (**amtlich**) | Pegel + Temperatur (VoWIS), Sichttiefe (AGES) |
| Spullersee | Stausee (ÖBB-Bahnstrom) | Vorarlberg (Dalaas, Wald am Arlberg) | 47,1556 N, 10,0772 O | 1826 m (Wikipedia) / 1810 m (Tourismus) / 1818 m (DEM) | **unbekannt**; Tageskarten über Hejfish oder Lech Zürs Tourismus | Bach-, See-, Regenbogenforelle, See-, Bachsaibling (**Tourismusverband**) | keine |
| Formarinsee | See | Vorarlberg (Dalaas) | 47,1678 N, 9,9911 O | 1793 m | **Fischereiverein Klostertal** (laut Lech Zürs Tourismus) | Regenbogen-, Bachforelle; See-, Bachsaibling (**Tourismusverband**) | keine |
| Seewaldsee | See | Vorarlberg (Fontanella) | 47,2464 N, 9,9280 O | 1132 m (VOGIS) | **unbekannt** | Hecht, Karpfen, Regenbogenforelle (**Tourismus, nur Suchergebnis-Auszug – schwach**) | keine |
| Koblacher Kanal | Kanal (Oberlauf Rheintalbinnenkanal) | Vorarlberg (Koblach) | 47,3133 N, 9,5995 O (Ursprung laut Wikipedia/Vorarlberg-Atlas) | ca. 422 m (DEM) | **unbekannt** | **keine Belege** | Pegel Lustenau (Hofsteig), ca. 17 km flussab: Abfluss, Wasserstand, Temperatur |
| Sihlsee (gemeldet als „Sielsee/Siehlsee“) | Stausee (Etzelwerk) | **Kanton Schwyz, Schweiz** – anderes Fischereirecht | 47,1225 N, 8,7856 O | 889 m (Stauziel) | **Fischereiverein Einsiedeln** (Pächter, laut Kanton Schwyz); Patentpflicht, kein Uferfischen ohne Bootspatent | **keine Belege** gefunden | keine (Schätzung) |

## Befunde, die du wissen solltest

1. **Seewaldsee – zwei Seen mit diesem Namen.** Der Vorarlberger See liegt in **Fontanella** (Großes Walsertal, 1132 m). Ein zweiter Seewaldsee liegt in **St. Koloman, Bundesland Salzburg** (ca. 1074 m). Er ist eine AGES-Badestelle (AT3230001200200010) mit Temperatur und Sichttiefe in der Saison. Ich habe **Fontanella** angenommen, weil die übrigen Alpseen in derselben Region liegen. Falls du den Salzburger See meinst: Dort gilt Salzburger Fischereirecht, und die AGES-Daten wären nutzbar.
2. **Update 02.12.2026:** Laut Rückmeldung „Siehlsee“ → eingetragen als **Sihlsee (Kanton Schwyz)**. Falls der Sieglsee (Tirol) gemeint war, bitte melden. Ursprünglicher Befund: **Sielsee – nicht auffindbar.** Er steht weder in der Kleinseen-Broschüre des Landes Vorarlberg noch in der Wikipedia-Kategorie der Vorarlberger Seen noch in Suchmaschinen. Treffer gibt es nur in Niedersachsen. Er ist in der App ausgeblendet (`"status": "unbestaetigt"`). Ähnliche Namen in der Region: **Zürsersee** (Lech, 2160 m, laut Lech Zürs Tourismus befischbar, Seesaibling und Seeforelle), **Sünser See**, **Silvretta-Stausee**, **Sieglsee** (Tirol). Sag mir, welcher gemeint ist, dann ist es nur ein JSON-Eintrag.
3. **Koblacher Kanal:** Laut Vorarlberg-Atlas ist das der Oberlauf des Rheintalbinnenkanals. Es gibt keine Messstelle in Koblach. Der amtliche Pegel am selben Gewässer steht in Lustenau und wird mit diesem Hinweis angezeigt. Für die Arten gibt es keine amtliche Quelle. Du kannst eigene Zielarten festlegen; sie werden als „eigene Angabe“ markiert.
4. **Alpseen: Artenangaben nur vom Tourismus.** Amtliche Fischbestandsangaben (z. B. Land Vorarlberg, Fischereiverband) habe ich für Spullersee, Formarinsee und Seewaldsee nicht gefunden. Die App kennzeichnet die Belegqualität bei jedem Gewässer.
5. **Bodensee-Bewirtschafter:** Am Vorarlberger Ufer ist die Ausgabestelle der Angelerlaubnis nicht verifiziert. Als Verweis dient die IGKB-Fischereikarte.

## Neues Gewässer hinzufügen

Ein Eintrag in `config/waters.json` (Felder wie bei den bestehenden Einträgen, `"status": "aktiv"`). Arten-IDs müssen in `config/species.json` vorkommen. Wenn eine amtliche Messstelle existiert, braucht es zusätzlich einen Parser in `scripts/lib/parsers.mjs` und einen Abschnitt in `scripts/fetch-data.mjs`. Ohne Messstelle reicht der Eintrag: Wetter und Temperaturschätzung laufen automatisch.
