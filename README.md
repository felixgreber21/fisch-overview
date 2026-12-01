# Fischbuch Vorarlberg

Installierbare Web-App (PWA) für Angler in Vorarlberg (plus Sihlsee, CH): Gewässer wählen, aktuelle Lage sehen (Wasserstand, Wassertemperatur, Klarheit), Fangchancen mit Tagesverlauf und **7-Tage-Vorschau**, Bestand und Datenlage, Köder-Empfehlungen aus den **eigenen** Ködern und ein Tagebuch. Statisch, ohne Server und ohne Konto. Ein nicht-kommerzielles Hobbyprojekt.

> **Keine Rechtsberatung.** In Vorarlberg darf nur mit schriftlicher Erlaubnis des Revier-Bewirtschafters gefischt werden. Regeln beim Bewirtschafter und bei der Behörde prüfen.

## In 7 Schritten online

Voraussetzung: ein kostenloses GitHub-Konto und **git** auf dem PC (Windows: `winget install Git.Git`, danach ein neues Terminal öffnen).

1. **Repo auf GitHub anlegen:** github.com → oben rechts **+** → **New repository** → Name, z. B. `fischbuch` → **Public** → **ohne** README → **Create repository**.
2. **Ordner hochladen:** In diesem Ordner ein Terminal öffnen und eingeben (`<user>` und `<repo>` ersetzen):
   ```
   git init
   git add .
   git commit -m "Erste Version"
   git branch -M main
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
3. **Settings → Pages → Source: „GitHub Actions“** auswählen.
4. **Settings → Actions → General → Workflow permissions: „Read and write permissions“** → **Save**.
5. Tab **Actions** → links den Workflow **„Daten holen & veröffentlichen“** wählen → **Run workflow** → **Run workflow**. Nach 1–2 Minuten ist er grün.
6. **Link öffnen:** `https://<user>.github.io/<repo>/` (steht auch unter Settings → Pages).
7. **Aufs Handy holen:**
   - **iPhone:** Link in **Safari** öffnen → **Teilen** → **„Zum Home-Bildschirm“**. Das ist wichtig: Safari löscht Daten von Webseiten nach 7 Tagen ohne Nutzung. Vom Home-Bildschirm aus gilt das nicht, und die App funktioniert offline.
   - **Android:** Link in **Chrome** öffnen → Menü **⋮** → **„App installieren“**.

Das Repo enthält schon **Beispieldaten** (echte Abrufe vom 01.12.2026). Die App zeigt sie mit dem Hinweis „Beispiel, nicht live“ an, bis der erste Workflow-Lauf sie ersetzt.

## Wie die Daten aktuell bleiben

Der Workflow `.github/workflows/update.yml` läuft **täglich um 23:50 und 11:50 (Wiener Zeit)** und
1. führt die Unit-Tests aus,
2. holt die Daten (`scripts/fetch-data.mjs`),
3. prüft sie (`scripts/validate-data.mjs`). Bei ungültigem oder leerem JSON **bricht er ab**, ohne zu committen oder zu veröffentlichen,
4. committet die Änderungen in `data/`,
5. veröffentlicht die Seite auf GitHub Pages.

Der 23:50-Lauf bereitet den neuen Tag vor, der 11:50-Lauf aktualisiert die Messwerte. GitHub kann geplante Läufe verzögern oder auslassen. Die App zeigt deshalb je Quelle „Stand: …“ und warnt, wenn die Daten älter als 18 Stunden sind. Bei Bedarf kannst du den Workflow jederzeit von Hand starten (Schritt 5).

Fällt eine Quelle aus, bleibt der letzte gültige Wert **mit seinem Zeitstempel** stehen. Werte werden nie erfunden oder interpoliert.

### Warum läuft der Zeitplan nicht mehr?

GitHub deaktiviert geplante Workflows in **öffentlichen** Repos, wenn **60 Tage lang keine Repository-Aktivität** stattfand (GitHub-Doku „Disabling and enabling a workflow“). Das betrifft dieses Projekt. Zwei Gegenmaßnahmen sind eingebaut:
- Jeder Lauf committet die neuen Daten (mindestens die Abrufzeit in `data/meta.json` ändert sich). Damit gibt es zweimal täglich Aktivität im Repository.
- Zusätzlich ruft jeder geplante Lauf die API „Workflow aktivieren“ auf (Keepalive, Berechtigung `actions: write`). Ob dieser Aufruf die 60-Tage-Frist zurücksetzt, steht nicht in der Doku – er ist eine zusätzliche Absicherung.

Falls der Workflow trotzdem deaktiviert wurde: **Actions** → Workflow wählen → **Enable workflow**.

## Lokal testen

Voraussetzung: [Node.js](https://nodejs.org/) ab Version 20. Es gibt keine Abhängigkeiten und nichts zu installieren.

```
node --test tests/                 # Unit-Tests (Score, Temperaturmodell, Parser, Regeln, Köder)
node scripts/fetch-data.mjs        # echte Daten holen (mit --example als Beispiel markieren)
node scripts/validate-data.mjs     # Daten prüfen
node scripts/dev-server.mjs        # http://localhost:8080/fisch-app/
```

Der Testserver liefert die App unter einem Unterpfad aus, wie GitHub Pages. Der Service Worker ist lokal aus, außer du hängst `?sw=1` an die Adresse.

## Aufbau

| Ordner/Datei | Inhalt |
|---|---|
| `index.html`, `src/`, `assets/` | App (Vanilla JS als ES-Module, CSS, ohne Build-Schritt) |
| `src/lib/` | Rechenkern, auch von Node genutzt: Sonne/Mond, Score, Temperaturmodell, Regeln, Köder |
| `config/` | Gewässer, Arten, Modellparameter, Köderregeln, Regeln (Phase 2), Quellen |
| `data/` | vom Workflow erzeugte JSON-Dateien (die App liest nur diese) |
| `scripts/` | Datenabruf, Validierung, Testserver, Icon-Erzeugung |
| `tests/` | Unit-Tests (Node-Testrunner, ohne Zusatzpakete), Fixtures aus echten Abrufen |
| `docs/` | `QUELLEN.md` (geprüfte Quellen), `GEWAESSER.md` (Prüfbericht), `MODELLE.md`, `ANNAHMEN.md` |

**Neues Gewässer:** ein Eintrag in `config/waters.json` (siehe `docs/GEWAESSER.md`).

## Deine Daten

Köder, Tagebuch und Einstellungen liegen nur im Browser deines Handys (IndexedDB). Die App bittet den Browser um dauerhaften Speicher. Unter **Info → Datensicherung** kannst du eine JSON-Datei exportieren und wieder importieren. Mach das regelmäßig; die App erinnert dich nach 30 Tagen daran.

## Quellen und Lizenzen

Wetter: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) · Pegel und Temperatur: Land Vorarlberg, Wasserwirtschaft (Rohdaten) · Sichttiefe: AGES · Bodensee-Fischerei: IBKF, IGKB · Temperaturbereiche: LfU Bayern · Schrift: Source Serif 4 (SIL OFL 1.1) · Code: MIT. Details stehen in `docs/QUELLEN.md`.
