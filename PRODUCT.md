# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Inhaberinnen und Inhaber von Schweizer Kleinbetrieben, die Rechnungen und Offerten selbst schreiben, am Computer und am Handy, ohne Buchhaltungskenntnisse.

Weitere Beteiligte: Kunden erhalten das fertige Dokument als PDF oder auf Papier, das Treuhandbüro erhält den Export.

## Product Purpose

Rechnungen, Offerten, Auftragsbestätigungen, Lieferscheine und Zahlungserinnerungen erstellen, wiederfinden und für die Treuhand auswerten.

**Annahme:** Das Tool erfüllt seinen Zweck, wenn eine korrekte Rechnung mit wenigen Eingaben fertig ist und man jederzeit sieht, was noch offen ist.

## Positioning

Eine einzige HTML-Datei ohne eigenen Server. Die Daten liegen im Ordner, in der Dropbox, im OneDrive oder im Google Drive der Person, nicht bei einem Anbieter.

## Operating Context

- Beim Setup erfasst jede Firma Adresse, Logo, Farbe, IBAN und MWST selbst.
- Bestehende Word-Rechnungen lassen sich einlesen, ebenso Kunden, Leistungen und Rechnungen aus Excel (.xlsx) und CSV.
- Zahlungseingänge kommen als Kontoauszug aus dem E-Banking (camt oder CSV). Eine Rechnung wird nie ohne Bestätigung als bezahlt markiert.
- Dokumente werden als A4-Seiten gedruckt oder als PDF gespeichert, Rechnungen mit QR-Einzahlungsschein.
- Zum Ansehen und Testen dient `demo/rechnungstool-demo.html` mit erfundenen Daten.

## Capabilities and Constraints

- Firmenunabhängig: keine Firmen-, Kunden- oder anderen heiklen Angaben in Code, Tests, Texten, Bildern oder Verlauf. Beispiele sind immer erfunden.
- Die Oberfläche läuft als einzelne Datei, auch direkt vom Datenträger. CSS und JavaScript werden eingebettet. Ohne Anmeldung bei einem Cloud-Dienst funktioniert alles ohne Internet, also keine nachgeladenen Schriften, Skripte oder Bilder.
- Die Verbindung mit einem lokalen Ordner geht nur in Chrome und Edge am Computer. Andere Geräte nutzen Dropbox, OneDrive oder Google Drive. OneDrive und Google Drive brauchen eine Webadresse.
- Farbe und Logo der Firma (`--firma` in `src/style.css` wird überschrieben) erscheinen nur auf den Dokumenten. Die Dokumente müssen mit jeder Farbe und mit oder ohne Logo funktionieren. Die Oberfläche hat eigene, feste Farben, siehe `DESIGN.md`.
- Gespeicherte Positionen haben eine Nummer. Sie wird fortlaufend vergeben, lässt sich ändern und bleibt gleich. Sie dient nur der Eingabe und steht nicht auf den Dokumenten.
- Masse und Aufbau des QR-Einzahlungsscheins sind durch die Schweizer QR-Rechnung vorgegeben und werden nicht gestaltet.
- `dist/` enthält nur die fertige Datei `rechnungstool.html`, die Demo liegt in `demo/`. Beide entstehen mit `npm run build` und sind nicht eingecheckt. Veröffentlicht werden sie nach jedem Merge.

## Brand Commitments

- Das Tool trägt keine Firmenmarke. Der Name in der Oberfläche sowie Name, Logo und Farbe auf Dokumenten stammen von der Firma, die es benutzt.
- Bestehender Ton: Die Oberfläche spricht die Person mit «du» an, Dokumente sprechen Kunden mit «Sie» an. Schweizer Rechtschreibung (ss statt ß).

## Evidence on Hand

- Es gibt nur erfundene Demodaten (`src/demo.js`).
- Keine Kundenstimmen, Nutzerzahlen oder Bewertungen. Nichts davon erfinden.

## Product Principles

**Annahmen, abgeleitet aus dem bestehenden Tool:**

- Die häufigste Aufgabe, eine neue Rechnung, bleibt der kürzeste Weg.
- Beträge, MWST und Fristen sind immer nachvollziehbar.
- Es ist jederzeit klar, wo die Daten liegen und ob sie gespeichert sind.
- Am Handy lässt sich alles Wesentliche erledigen, nicht nur ansehen.
