---
name: Rechnungstool
description: Helles, neutrales Büroprogramm. Weisse Karten auf Hellgrau, Blau nur für Handlung und Auswahl.
colors:
  ink: "#1b2430"
  muted: "#5b6676"
  line: "#e3e6eb"
  field-border: "#858f9d"
  button-border: "#c9cfd8"
  blue: "#1f4fc4"
  blue-hover: "#1a43a8"
  blue-tint: "#e9effd"
  ground: "#f6f7f9"
  gray-tint: "#eef0f3"
  surface: "#ffffff"
  red: "#b01f27"
  red-tint: "#fdeaea"
  green: "#1d6b38"
  green-tint: "#e3f4e9"
typography:
  title:
    fontFamily: "Inter, Segoe UI, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  figure:
    fontFamily: "Inter, Segoe UI, Arial, sans-serif"
    fontSize: "23px"
    fontWeight: 600
    lineHeight: 1.3
  section:
    fontFamily: "Inter, Segoe UI, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, Segoe UI, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Inter, Segoe UI, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
rounded:
  tag: "6px"
  control: "8px"
  card: "10px"
  dialog: "12px"
spacing:
  gap: "10px"
  card: "20px"
  page: "36px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
    height: "42px"
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  nav-active:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue}"
    rounded: "{rounded.control}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "20px"
  tag-open:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue}"
    rounded: "{rounded.tag}"
  tag-late:
    backgroundColor: "{colors.red-tint}"
    textColor: "{colors.red}"
    rounded: "{rounded.tag}"
  tag-paid:
    backgroundColor: "{colors.green-tint}"
    textColor: "{colors.green}"
    rounded: "{rounded.tag}"
---

## Overview

Das Tool sieht aus wie ein vertrautes Büroprogramm. Wer es öffnet, muss nichts Neues lernen. Oben stehen vier Kennzahlen, darunter die Liste. Die Gestaltung wurde vom Nutzer als «Das Übliche» gewählt. Vertrautheit ist Absicht.

Massgebend sind die Werte in `src/style.css`.

## Colors

- Blau steht für Handlung (Hauptknopf, Link) und Auswahl (Navigation, Filter) sowie für den Status «Offen».
- Rot steht nur für überfällig, Fehler und Löschen. Grün steht nur für erledigt.
- Seitengrund ist Hellgrau, Inhalte liegen auf weissen Karten.
- Die Farbe der Firma (`--firma`) erscheint nur auf den A4-Dokumenten.

## Typography

Inter ist eingebettet, weil das Tool ohne Internet läuft. Gewichte: 400, 500 und 600. Am Handy sind Text und Felder 16px gross. Tabellenziffern gelten nur für Beträge und Daten, weil sie den Bindestrich verbreitern.

Die A4-Dokumente nutzen «Beleg»: Inter in 400 und 600 mit gleich breiten Ziffern (`src/schrift/beleg.py`). Dieselbe Datei steckt im PDF, darum sehen Bildschirm und PDF auf jedem Gerät gleich aus. Der QR-Zahlteil nutzt «Dokument Sans» (Liberation Sans, von der Norm erlaubt), ebenfalls eingebettet. Nie auf eine Schrift des Geräts verlassen: Android hat kein Arial. Lange Positionen und Texte laufen auf der nächsten Seite weiter, nichts wird abgeschnitten. Helle Firmenfarben werden für Text abgedunkelt (`lesbar`).

Aufbau: Logo links, Absender klein rechts. Darunter Daten links und Empfänger rechts, dann ein Titel von 17pt, die Tabelle und das Total zwischen zwei Linien. Die Firmenfarbe erscheint nur im Logo und in der Linie unter dem Tabellenkopf. Ab Seite 2 steht oben, wozu das Blatt gehört. Die Seite mit dem Zahlteil hat oben nur diese eine Zeile mit der Seitenzahl, sonst nichts.

## Layout

- Über 900px: Seitenleiste mit 232px, Inhalt bis 1240px, beim Schreiben bis 1640px mit Vorschau daneben.
- Bis 1180px: Formular und Vorschau nacheinander, feste Leiste unten mit Total.
- Bis 900px: Navigation unten, Tabellenzeilen werden zweispaltig, erfasste Blöcke sind zugeklappt. Inhalt geht vor Bedienung: Die Kopfzeile rollt weg, fünf Ziele mit Symbol stehen unten, Filter liegen hinter einem Knopf, Zeilen zeigen Knöpfe nur bei Überfälligem. Tippflächen sind mindestens 44px hoch, ausser Textlinks.

## Elevation & Depth

Karten haben einen Rand und keinen Schatten. Schatten gibt es nur bei Vorschlägen und Dialogen.

## Shapes

Status 6px, Knöpfe und Felder 8px, Karten 10px, Dialoge 12px.

## Components

- **Auswahlmenüs** (`menu`): Zeilen ohne Kasten, Schliessen als Kreuz oben rechts, Gruppen durch eine Linie getrennt, Löschen rot am Schluss. «Mehr» zeigt Symbol und eine Zeile Erklärung. Ist die Kasse eingeschaltet, steht sie am Handy unten in der Leiste und die Leistungen stehen unter «Mehr». Umrandete Knöpfe untereinander gibt es nur bei Rückfragen (`frage`).
- **Neues Dokument:** Der Hauptknopf heisst «Rechnung speichern» (am Handy über die ganze Breite unten). Erst danach ist es offen und zeigt Status, E-Mail und PDF. Vorher steht es als «Angefangen» in der Liste. Das Wort «Entwurf» erscheint nirgends.
- **Wortwahl:** Auch wer keine IT-Kenntnisse hat, muss jedes Feld verstehen. Ein Wort pro Sache: «Zahlungserinnerung» (nicht Mahnung), «Kopieren» (nicht Klonen), «Leistungen» für die gespeicherte Liste, «Angefangen» (nicht Entwurf), «Sicherungskopie» (nicht Datendatei), «Zahlung erhalten» als Knopf neben dem Status «Bezahlt». Technische Namen wie camt.053 stehen nur in der Hilfe und in Fehlermeldungen. `test/verstaendlich.cjs` prüft das.
- **Schriftgrösse:** Feldnamen und Felder 16 px, sonst nichts unter 14 px (Ausnahme: Versionszeile, Menü unter 340 px Breite).
- **Meldungen:** Mit Knopf bleiben sie 20 Sekunden und lassen sich schliessen. In den Einstellungen steht «Gespeichert» oder der Fehler direkt am Feld. Es steht dort nur bei Werten, die das Tool brauchen kann; andere speichert es nicht. Was Geld oder Daten betrifft, fragt nach oder bleibt stehen (Teilzahlung, gelöschte Dokumente, PDF anhängen).
- **Kennzahlen:** Offen und Überfällig filtern die Liste beim Antippen, die anderen zwei sind reine Anzeige.
- **Ähnliche Leistungen:** Gleicher Preis und fast gleicher Name ergeben einen Vorschlag (`vorschlag`, `src/aehnlich.js`), beim Import und in der Liste «Leistungen». Das Tool nimmt nie von selbst zusammen. Dokumente bleiben unverändert, «Getrennt lassen» fragt nicht nochmals, «Rückgängig» geht immer.
- **Leistungen aufräumen:** Unter «Leistungen» steht der Knopf «Leistungen aufräumen». Er zeigt jede Beschreibung, in der ein Name, eine Adresse oder eine andere Angabe zu einem einzelnen Auftrag steckt, mit dem Text danach. Geändert wird erst nach «Aufräumen», danach geht «Rückgängig». Material, Mass und Schlüsselzahl bleiben. Rechnungen und angefangene Dokumente ändern sich nicht. Heissen zwei Leistungen danach gleich und kosten gleich viel, schlägt das Tool das Zusammennehmen vor und nimmt sie nicht von selbst zusammen.
- **Mehrere auswählen:** Gleich in allen drei Listen (Dokumente, Kunden, Leistungen). Der Knopf schaltet um: Ein Tipp auf die Zeile hakt sie an, unten steht die Leiste mit Anzahl, «Alle auswählen», «Ändern», «Löschen» und «Fertig». «Alle» meint, was Suche und Filter gerade zeigen. Vor dem Ändern steht da, wie viele es betrifft, danach geht immer «Rückgängig». Verschickte Rechnungen bietet das Löschen zuerst zum Stornieren an, angefangene Dokumente bekommen keinen neuen Status.
- **Status:** farbiges Feld mit Wort, nie nur Farbe.
- **Vorschläge:** Nummer, Text, Preis. Eine genaue Nummer ist vorgewählt, Enter übernimmt sie.
- **Bitte um Installation:** blaue Hinweiskarte oben in der Ansicht mit «Installieren» (oder «So geht es») und «Später», nie ein Fenster, das von selbst aufgeht. Beide Knöpfe sind weiss, der Hauptknopf der Ansicht bleibt der einzige blaue.
- **Kasse:** Eigene grosse Tasten (`.taste`), unabhängig von den Leistungen der Rechnungen, «Neue Taste» gestrichelt am Schluss, daneben der Verkauf, am Handy Total und «Kassieren» fest unten. Ein Bon (`.bon`) ist schwarz auf weiss, ohne Logo und Firmenfarbe, weil Bondrucker nur schwarz drucken.
- **Hauptknopf:** einer pro Ansicht.

- **Demo:** Sie liegt unter derselben Adresse wie das Tool, hat aber einen eigenen Speicher, der mit dem Tab endet. Sie liest und ändert nichts vom Tool, kennt keine Anmeldung und hat keine Verbindung nach aussen (`test/demo-getrennt.cjs`).

## Do's and Don'ts

- Neue Inhalte auf eine weisse Karte setzen, keine Karte in einer Karte.
- Keine Firmenfarbe in der Oberfläche verwenden.
- Keine Schriften, Bilder oder Skripte nachladen.
- Den QR-Einzahlungsschein nicht gestalten.
- Auf den Dokumenten nur Linien oben und unten verwenden, mehr kann der PDF-Export nicht zeichnen.

## Webseite (`webseite/willkommen.html`, `webseite/welcome.html`)

Gleiche Welt wie das Tool: Inter, Weiss, ein Blau, feine Linien. Die Seite will überzeugen, darum gelten nur dort grössere Schriften: Titel 40 bis 82 px, Abschnitte 32 bis 56 px, «Bring Your Own Storage.» bis 116 px, Text 18 px, nichts unter 16 px. Der Anfang ist eine blaue Fläche mit einer Linie, an der ein einziger Auftrag entlangläuft: Offerte, Rechnung, Überfällig, Bezahlt. Am Handy läuft die Linie nach unten. Gleich danach steht der Speicher (BYOS, Entscheid des Betreibers): links die volle blaue Fläche «Bei dir», rechts der leere gestrichelte Rahmen «Bei uns». Jede Aussage dort muss zu `datenschutz.html` und zum Code passen. Blau als grosse Fläche kommt nur an diesen Stellen vor. Die Schilder tragen die Statusfarben des Tools. Bilder sind echte Dokumente und Ansichten aus der Demo, mit Zahlen, die zueinander passen. Der Zahlungsabgleich mit camt ist der zweite Höhepunkt: links ein gekürzter Auszug aus der Bankdatei (einzige Stelle mit Festbreitenschrift, weil es echte Daten sind), rechts die Ansicht «Zahlungen». Danach folgen Umsatz, Übernahme aus Word und die Kasse, jeweils Text neben einer Ansicht aus der Demo. Die Kasse ist ein Zusatz für Läden und steht darum zuletzt. Auf der Webseite steht nur, was geprüft ist: der direkte Druck auf einen Bondrucker erst, wenn er mit einem echten Gerät klappt.

## Sprachen

Das Tool gibt es auf Deutsch und Englisch. Der Quelltext ist deutsch, `src/en.json` enthält die Übersetzung, `uebersetze.mjs` setzt sie beim Bauen ein. Ein neuer deutscher Text braucht immer einen englischen, sonst schlägt `test/sprache.cjs` fehl (`node uebersetze.mjs` zeigt die fehlenden).

- Anzahl mit Wort nur über `mz(n,'Rechnung')`, gespeicherte Werte (Status, Einheiten) nur über `sag(wert)` anzeigen und nie übersetzt speichern.
- Die Sprache eines Dokuments (`d.sprache`, Wörter in `src/dokumentsprache.js`) ist unabhängig von der Sprache des Tools. Ordner und Datendatei heissen in jeder Sprache gleich.
- Englisch: britische Schreibweise, einfache ganze Sätze, Anführungszeichen “ ”. Beträge und Daten bleiben schweizerisch (1’200.50, 31.12.2026).
- Rechnung invoice, Offerte quote, Auftragsbestätigung order confirmation, Lieferschein delivery note, Zahlungserinnerung payment reminder, Einzahlungsschein payment slip, Treuhand accountant, Verwaltung property manager, Leistungen services, stornieren cancel, MWST VAT, Kontoauszug bank statement.
