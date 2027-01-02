# Rechnungstool

Rechnungen, Offerten, Auftragsbestätigungen, Lieferscheine und Zahlungserinnerungen in einer einzigen HTML-Datei. Kein eigener Server. Ohne Anmeldung bei einem Cloud-Dienst ist keine Internetverbindung nötig.

## Benutzen

Online: [Rechnungstool öffnen](https://tebradev.github.io/rechnungen/), [Demo](https://tebradev.github.io/rechnungen/demo.html), [Vorstellung](https://tebradev.github.io/rechnungen/willkommen.html) ([English](https://tebradev.github.io/rechnungen/welcome.html)).

Als Datei: `npm install && npm run build`, dann `dist/rechnungstool.html` im Browser öffnen und mit Dropbox, OneDrive oder Google Drive verbinden, oder am Computer mit Chrome oder Edge einen lokalen Ordner wählen. Danach die eigene Firma erfassen (Adresse, Logo, Farbe, IBAN, MWST), falls noch keine Datendatei vorhanden ist. Die Daten liegen dort in `rechnungstool-daten.json`, Tageskopien in `Backup/`, Exporte in `Treuhand/`.

Das Tool ist firmenunabhängig: Im Code stehen keine Firmendaten. Echte Daten (`rechnungstool-daten.json`) gehören nicht in dieses Repo.

## Als App installieren

Unter der eigenen Webadresse lässt sich das Tool als App installieren (PWA). Es bittet selbst darum, auf dem Startbildschirm und über der Liste der Dokumente. «Später» gilt 14 Tage. Danach geht es auch unter «Einstellungen» und am Handy unter «Mehr». Chrome, Edge und verwandte Browser installieren auf einen Tipp. Auf iPhone, iPad und in Safari am Mac geht das nur über das Menü des Browsers, dort zeigt das Tool die Schritte. Safari gibt der App einen eigenen, leeren Speicher, darum muss man sich darin nochmals anmelden.

Name, Beschreibung, Bilder und Kurzbefehle («Neue Rechnung», «Neue Offerte», «Zahlungen», «Kunden», über `?auf=` in der Adresse) stehen in `webseite/app.webmanifest` und `app-en.webmanifest`. Chrome zeigt im Installationsfenster nur JPEG und PNG, höchstens 8 Bilder je Gerätetyp mit gleichem Seitenverhältnis und rund 324 Zeichen Beschreibung. Die Bilder zeigen die Demo.

`webseite/sw.js` legt nur das leere Tool ab, damit es ohne Internet startet, nie Rechnungen oder Kunden. Mit Internet öffnet immer die neuste Fassung. War das Tool ohne Internet offen und gibt es inzwischen eine neuere, lädt es sich neu, bevor es mit dem Speicherort abgleicht. So schreibt keine alte Fassung über neuere Daten. Dafür muss die Version in `package.json` bei jeder Änderung steigen.

## Speichern

Änderungen an Dokumenten, Kunden, Leistungen, Tasten der Kasse und Einstellungen gelten erst nach «Speichern». Neue Kunden, Ansprechpersonen und Leistungen kommen dann automatisch in ihre Listen. Wer ohne Speichern weggeht, wird gefragt. Einzelne Knöpfe wie «Zahlung erhalten» oder «Stornieren» wirken sofort. Ungespeichertes liegt nur als Kopie auf dem Gerät (`rechnungstool-offen`), nie in der Cloud, und wird nach einem Absturz zum Weiterbearbeiten angeboten (`S.halt` in `src/store.js`, `halte` in `src/app.js`).

## Leistungen

Jede gespeicherte Leistung (im Code: Position) hat eine Nummer. In einem Dokument setzt das Feld «Listen-Nr.» Text und Preis ein. Die Leistung enthält nur, was bei jedem Auftrag gleich ist, zum Beispiel Material, Mass oder Anzahl Schlüssel. Name, Adresse und andere Angaben zu diesem einen Auftrag stehen in der Zeile unter «Angaben zu dieser Zeile» und erscheinen auf dem Dokument unter der Bezeichnung. Der Text lässt sich danach für dieses Dokument ändern, die gespeicherte Leistung bleibt gleich. Ohne Nummer kommt ein freier Text beim Speichern des Dokuments als neue Leistung in die Liste, aber nur wenn darin keine solchen Auftragsangaben stehen. «Leistungen aufräumen» zeigt zuerst, welche Beschreibungen Namen, Adressen oder ähnliche Angaben enthalten, und ändert die Liste erst nach Bestätigung. Bestehende Rechnungen bleiben unverändert. Die Suche findet auch alle Wörter im ganzen Text, in beliebiger Reihenfolge. Die Nummer lässt sich unter «Leistungen» ändern.

## Kunden

Kunden haben Adresse, Ansprechpersonen («Ihre Referenz», die Liste wächst mit jedem Dokument und lässt sich beim Kunden bearbeiten) und freiwillig «Gehört zu», zum Beispiel ein Bewohner zu seiner Verwaltung. «Rechnung an» im Dokument schaltet zwischen dem Kunden selbst und der Verwaltung um. Suche und Filter finden alle Rechnungen einer Verwaltung, auch die direkt an Bewohner. Steht die Adresse eines Kunden schon als Objekt auf Rechnungen an einen anderen, schlägt die Liste «Kunden» vor, ihn dort zuzuordnen. Jedes Dokument behält eine eigene Kopie der Adresse. Ändert sich ein Kunde, passt das Tool nur Entwürfe an. Kunden aus älteren Daten und aus Word-Dateien legt es selbst an (`src/kunden.js`).

## Aus Word übernehmen

Der Word-Import übernimmt auch den Satz unter der Tabelle, wer etwas abgeholt hat oder wann geliefert oder montiert wurde, als Bemerkung. Wählt man schon übernommene Dateien nochmals, trägt er ihn nach, wo noch keine Bemerkung steht.

## Aus Excel oder CSV übernehmen

Unter «Daten übernehmen» liest das Tool Kunden, Leistungen und Rechnungen aus `.xlsx` und CSV (`src/tabelle.js`), auch mehrere Blätter oder Dateien auf einmal. Was eine Tabelle enthält, erkennt es an den Spaltentiteln auf Deutsch und Englisch (`FELD`); Spalten ohne Feld im Tool nennt es. Mehrere Zeilen mit derselben Rechnungsnummer ergeben eine Rechnung. Preise ohne MWST rechnet es um, erkannt am Titel oder von Hand umgeschaltet. Schon gespeicherte Kunden werden nur ergänzt, gespeicherte Preise ändern sich nur, wenn man sie ankreuzt. Die Beispieldateien entstehen in `beispiel()`; `test/tabelle.cjs` liest sie in beiden Sprachen wieder ein. Kommt eine Spalte dazu, gehört sie in `FELD` und ins Beispiel.

## Reihenfolge und Umsatz

Dokumente stehen nach Nummer, die neuste Rechnung zuoberst. Offerten und andere Arten haben eine eigene Zählung und reihen sich nach Datum ein. «Treuhand» zeigt den Umsatz pro Kunde für den gewählten Zeitraum, ohne MWST und ohne stornierte Rechnungen. Rechnungen direkt an Bewohner zählen bei ihrer Verwaltung. Die Excel-Liste enthält dasselbe im Blatt «Kunden». Darunter stehen Umsatz pro Monat und pro Leistung, der Schnitt pro Rechnung, die Dauer bis zur Zahlung, das Vorjahr und die angenommenen Offerten, soweit es Angaben dazu gibt.

## Kasse

Standardmässig ausgeblendet. Man schaltet sie beim Erfassen der Firma oder in den Einstellungen ein (`settings.kasse`); wer schon Verkäufe oder Tasten hat, behält sie. Für Verkäufe im Laden (`src/kasse.js`, Ansichten in `src/kassenansicht.js`): eigene Tasten (`tasten` in der Datendatei, getrennt von den Leistungen der Rechnungen, mit oder ohne festen Preis), freier Betrag, Bargeld mit Rückgeld oder Twint, Bon drucken. Bargeld wird auf 5 Rappen gerundet. Der MWST-Satz wird beim Verkauf fest gespeichert. Bons (`bons` in der Datendatei, Nummern `K27-0001`) werden nie einzeln geändert oder gelöscht, ein Storno legt einen Gegenbon mit Minus an. «Abschluss» zeigt und druckt Tag, Monat oder Jahr mit jedem Bon. Umsatz und MWST zählen unter «Treuhand» mit, im Excel gibt es dafür das Blatt «Kasse». Gedruckt wird über den Druckdialog des Geräts auf 80 mm, 58 mm oder A4. Steht in den Einstellungen die Adresse eines Epson-Bondruckers mit Netzwerkanschluss, schickt das Tool den Bon direkt dorthin (`src/bondrucker.js`, ePOS-Print XML an `/cgi-bin/epos/service.cgi`), ohne App und ohne Druckdialog. Über https braucht das einen Browser, der nach dem Zugriff auf das eigene Netz fragt (Chrome, Edge), sonst einen Drucker mit eigenem Zertifikat und die Adresse mit `https://`. Zwei Geräte ohne Internet können dieselbe Bonnummer vergeben, darum am besten an einem Gerät kassieren.

## Mehrere auf einmal

«Mehrere auswählen» gibt es bei Dokumenten, Kunden und Leistungen. Löschen geht überall. Ändern lassen sich bei Dokumenten Status, Zahlungsdatum und Frist, bei Kunden Verwaltung und Ansprechperson, bei Leistungen der Preis (in Prozent oder fest). Alles lässt sich direkt danach rückgängig machen.

## Neu anfangen und nur Einstellungen

Unter «Daten sichern» löscht «Alles löschen ausser Einstellungen» alle Dokumente, Kunden, Leistungen, Tasten und Bons, zum Beispiel nach dem Ausprobieren. Vorher entsteht eine Sicherungskopie (`Backup/rechnungstool-vor-dem-loeschen-….json` oder ein Download). Der Zeitpunkt steht als `geleert` in der Datendatei: `merge` lässt danach alles weg, was älter ist, darum holt auch ein anderes Gerät nichts zurück. Beim Zurückholen einer älteren Sicherungskopie fragt das Tool nach. «Nur Einstellungen speichern» legt `rechnungstool-einstellungen.json` ohne Kunden und Belege ab, «Sicherungskopie zurückholen» liest sie ein und ersetzt die Einstellungen.

## Als E-Mail senden

«E-Mail senden» setzt Adresse, Betreff und Text aus der Vorlage zur Art des Dokuments zusammen. Die Vorlagen stehen in den Einstellungen, Platzhalter wie `{Nummer}` in `src/mail.js`. Ein Browser darf über `mailto:` keinen Anhang mitgeben und über «Teilen» keinen Empfänger. Ein Tipp öffnet direkt das E-Mail-Programm, unter «Mehr» lässt sich der Text zuerst bearbeiten. Am Handy gibt es zwei Wege: mit PDF im Anhang (Adresse liegt in der Zwischenablage) oder mit Adresse (PDF wird heruntergeladen). Am Computer gibt es den zweiten.

## Zahlungen abgleichen

Unter «Zahlungen» liest das Tool einen Kontoauszug aus dem E-Banking: camt.053, camt.054 oder camt.052 (XML, auch als ZIP) oder CSV. Vorgewählt ist eine Rechnung nur, wenn Referenz oder Rechnungsnummer und Betrag stimmen. Alles andere ist ein Vorschlag. Gespeichert werden nur Status und Zahlungsdatum, die Bankdatei selbst nicht. Bei überfälligen Rechnungen erstellt «Mahnung» eine Zahlungserinnerung.

CSV-Dateien werden an üblichen Spaltennamen erkannt. Der Aufbau von PostFinance ist nach einer öffentlichen Beschreibung nachgestellt, andere nach üblichen Mustern. Mit echten Exporten ist noch keine geprüft. camt ist zuverlässiger.

## Anmeldung bei Google, Microsoft und Dropbox

Wer das Tool benutzt, tippt nur auf «Mit … anmelden». Die Kennungen dafür hinterlegt der Betreiber einmalig in `zugaenge.json`, danach `npm run build`. Im Repo ist die Datei leer: Wer das Tool selbst betreibt, legt eigene Kennungen an. Ohne sie läuft das Tool mit Browser-Speicher und lokalem Ordner. Die Kennungen sind öffentlich und kein Geheimnis, sie gelten nur für die Webadressen, die beim Dienst eingetragen sind. `.github/zugaenge-webseite.json` gehört zu `tebradev.github.io/rechnungen`, bitte nicht für eigene Fassungen verwenden. Ein Client Secret oder App secret gehört nie in dieses Repo. Dienste ohne Kennung bietet das Tool nicht an.

Das Tool läuft auf Deutsch und Englisch. Beim ersten Besuch gilt die Sprache des Browsers, umstellen kann man sie am Start und in den Einstellungen. `?lang=en` oder `?lang=de` in der Adresse legt sie fest. Jede Rechnung und Offerte hat ihre eigene Sprache. Regeln dazu stehen in `DESIGN.md` unter «Sprachen».

Hilfe, Datenschutz und Nutzungsbedingungen gibt es auch auf Englisch (`help.html`, `privacy.html`, `terms.html`). Die Bilder mit `-en` im Namen zeigen dieselben Ansichten auf Englisch.

Die Vorstellung des Tools für neue Benutzer ist `webseite/willkommen.html`, auf Englisch `webseite/welcome.html`. Beide haben denselben Aufbau und teilen `webseite/seite.css`; eine Änderung gehört immer in beide. Die Bilder in `webseite/bilder/` zeigen einen Auftrag mit erfundenen Daten aus der Demo, von der Offerte bis zur Zahlung.

Die Einrichtung pro Dienst und die Lösungen zu häufigen Fehlermeldungen stehen Schritt für Schritt in `webseite/betreiber.html`, die Hilfe für Benutzer in `webseite/hilfe.html`. Eine Kurzfassung für Benutzer zeigt das Tool beim Start unter «Probleme beim Anmelden?» (`HILFE` in `src/app.js`).

| | Google Drive | OneDrive | Dropbox |
| --- | --- | --- | --- |
| Kennung | Client-ID, Typ Webanwendung | Anwendungs-ID, Plattform SPA, mit persönlichen Konten | App key, «Scoped access», «Full Dropbox» |
| Webadresse eintragen | Autorisierte Weiterleitungs-URI | Umleitungs-URI | Redirect URI |
| Rechte | `drive.file`: nur Dateien, die das Tool selbst angelegt hat | `Files.ReadWrite` | `files.metadata.read`, `files.content.read`, `files.content.write` |
| Freigeben | Drive API aktivieren, App veröffentlichen | nichts weiter | «Enable additional users», ab 50 Personen Prüfung durch Dropbox |
| Dauer der Anmeldung | rund 1 Stunde | höchstens 24 Stunden | dauerhaft |

Google und Microsoft gehen nur über eine Webadresse (https). Als Datei auf dem Gerät bleibt Dropbox, dort mit einem Code zum Einfügen. Alle Anmeldungen laufen direkt im Browser, der Zugang bleibt dort gespeichert, bis man sich abmeldet.

Läuft die Anmeldung ab, erneuert das Tool sie beim Öffnen über die Anmeldeseite des Dienstes, meist ohne Eingabe. Mitten in der Arbeit wechselt es nie von selbst die Seite, sondern zeigt «Verbindung erneuern». Die Änderungen liegen bis dahin im Browser.

Gibt es noch keine Datendatei, legt das Tool den Ordner «Rechnungen» an. Bei OneDrive und Dropbox lässt sich ein anderer wählen. Bei Google verschiebt «Speicherort ändern» den ganzen Ordner. Er behält seine Kennung, darum darf man ihn auch in Google Drive selbst verschieben oder umbenennen. Bei Dropbox werden Änderungen von zwei Geräten dank Versionsprüfung zusammengeführt.

Eine Dateiversion lässt sich bei Google und OneDrive nicht verlässlich beim Schreiben mitprüfen. Darum vergleicht das Tool sie direkt davor und trägt beim nächsten Abgleich nach, was ein anderes Gerät im gleichen Moment überschrieben hat.

## Entwickeln

```
npm install
npm run build
npm test
```

Die Tests brauchen Playwright mit Chromium sowie Python mit `python-docx`.

| Datei | Inhalt |
| --- | --- |
| `src/vorgaben.js` | Vorgaben und Standardtexte für neue Firmen |
| `src/core.js` | Beträge, MWST, Nummern, Suche in Positionen, Prüfung vor dem Verschicken, Zusammenführen der Daten |
| `src/store.js` | Ordner, Datendatei, Backup |
| `zugaenge.json` | Kennungen des Betreibers für die Anmeldung, im Repo leer |
| `src/cloud.js` | Die drei Cloud-Dienste, welcher verbunden ist |
| `src/anmeldung.js` | Anmeldung über die Webadresse, Anfragen und Fehler |
| `src/installieren.js`, `webseite/sw.js`, `webseite/app.webmanifest`, `webseite/app-en.webmanifest` | Installieren als App, Start ohne Internet |
| `src/lauf.js` | Anzeige, dass etwas läuft: Balken oben, Ring im Knopf, Fortschritt |
| `src/dropbox.js`, `src/onedrive.js`, `src/google.js` | je ein Dienst mit gleicher Schnittstelle |
| `src/demo.js` | Erfundene Daten für `demo/rechnungstool-demo.html` |
| `src/paper.js`, `src/pdf.js` | A4-Seiten mit QR-Einzahlungsschein, PDF |
| `src/word.js` | Einlesen bestehender Word-Rechnungen |
| `src/tabelle.js` | Excel und CSV lesen, Beispieldateien |
| `src/bank.js` | Kontoauszüge lesen und Rechnungen zuordnen |
| `src/treuhand.js` | Auswertung, Excel und ZIP |
| `src/app.js`, `src/style.css` | Oberfläche, Gestaltung siehe `DESIGN.md` |
| `src/schrift/`, `src/beleg.js` | Schriften mit Lizenz, eingebettet: Inter für die Oberfläche, Beleg (Inter) für Dokumente, Dokument Sans für den QR-Zahlteil |

## Webseite

Nach jeder Änderung an `main` baut `.github/workflows/webseite.yml` das Tool und veröffentlicht es mit GitHub Pages: `dist/rechnungstool.html` als `index.html`, die Demo als `demo.html`, dazu alles aus `webseite/` (Vorstellung, Hilfe, Datenschutz, Nutzungsbedingungen, Dateien für die App). Ein Secret braucht es nicht, nur einmalig unter «Settings», «Pages» als Quelle «GitHub Actions». In Forks läuft der Ablauf nicht.

## Unterstützen

Das Tool ist gratis, auch für Firmen. Wer will, unterstützt es freiwillig, mit Ethereum (ETH, nur im Ethereum-Netz):

```
0x4E3ADfda948494EE8caF37a90F798be68a4Ed5CF
```

Die Adresse steht als `spenden` in `package.json`, in `webseite/willkommen.html`, `webseite/welcome.html` und hier, der QR-Code in `webseite/bilder/spende.svg`. `test/webseite.cjs` prüft, dass alle gleich sind. Wer das Tool selbst betreibt, trägt die eigene ein.

## Mitmachen und Sicherheit

Fehler und Ideen gehören in die Issues, Hinweise für Änderungen stehen in `CONTRIBUTING.md`. Nie echte Rechnungen, Kunden, Kontoauszüge oder Screenshots davon hochladen. Sicherheitslücken bitte vertraulich melden, siehe `SECURITY.md`.

## Lizenz

GNU Affero General Public License, Version 3 (`LICENSE`). Wer eine geänderte Fassung weitergibt oder online anbietet, muss auch deren Quellcode offenlegen. Ohne Gewähr: Rechnungen, MWST und Zahlungsangaben bitte selbst prüfen.

Bausteine anderer mit eigener Lizenz: swissqrbill und svg-engine (MIT, Roger Schönbächler), die Schriften in `src/schrift/` (SIL Open Font License 1.1) und das Design-Werkzeug Impeccable in `.claude/` (Apache 2.0, Lizenz in `.claude/skills/impeccable/`). Ihre Texte stehen, soweit eingebaut, am Ende der fertigen HTML-Datei.
