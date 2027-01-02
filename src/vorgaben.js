// Vorgaben für eine neue Firma. Hier stehen bewusst keine Firmendaten: Name, Adresse, Logo, Farbe, IBAN und MWST
// gibt man beim Setup ein. Sie liegen in der Datendatei des Benutzers.
export const DEFAULTS = {
  updated:0, firma:'', inhaber:'', strasse:'', nr:'', plz:'', ort:'', tel:'', mail:'', web:'', bank:'', iban:'', logo:'', farbe:'#2f5d50',
  uid:'', mwstSatz:8.1, mwstAb:'', tageRechnung:30, tageOfferte:30, tageMahnung:10,
  referenz:'scor', qrSeite:'eigene',
  textRechnung:'Vielen Dank für Ihren Auftrag.', textOfferte:'Vielen Dank für Ihre Anfrage. Wir freuen uns auf Ihren Auftrag.',
  textAuftrag:'Vielen Dank für Ihren Auftrag. Wir bestätigen Ihnen die oben aufgeführten Leistungen.', textLieferschein:'Ware erhalten:',
  textMahnung:'Sicher haben Sie unsere Rechnung übersehen. Falls Sie den Betrag bereits überwiesen haben, betrachten Sie dieses Schreiben als gegenstandslos.',
  // Bemerkung auf neuen Dokumenten. Bewusst ohne Zusagen oder Bedingungen, die nicht für jede Firma stimmen
  bemerkungRechnung:'Bei Fragen zur Rechnung sind wir gerne für Sie da.', bemerkungOfferte:'Bei Fragen zur Offerte sind wir gerne für Sie da.',
  bemerkungAuftrag:'Bitte prüfen Sie die Angaben und melden Sie uns Abweichungen möglichst rasch.', bemerkungLieferschein:'Bitte prüfen Sie die Ware und melden Sie uns Mängel möglichst rasch.',
  bemerkungMahnung:'Bei Fragen zur Rechnung melden Sie sich bitte bei uns.',
  // E-Mail-Vorlagen, Platzhalter siehe mail.js
  mailBetreffRechnung:'Rechnung {Nummer} von {Firma}', mailTextRechnung:'Guten Tag {Ansprechperson}\n\nIm Anhang erhalten Sie unsere Rechnung {Nummer} vom {Datum}.\nDer Betrag von CHF {Betrag} ist zahlbar bis {Frist}.\n\nVielen Dank für Ihren Auftrag.\n\nFreundliche Grüsse\n{Name}\n{Firma}',
  mailBetreffOfferte:'Offerte {Nummer} von {Firma}', mailTextOfferte:'Guten Tag {Ansprechperson}\n\nVielen Dank für Ihre Anfrage. Im Anhang erhalten Sie unsere Offerte {Nummer} über CHF {Betrag}.\nDie Offerte ist gültig bis {Frist}.\n\nBei Fragen sind wir gerne für Sie da.\n\nFreundliche Grüsse\n{Name}\n{Firma}',
  mailBetreffAuftrag:'Auftragsbestätigung {Nummer} von {Firma}', mailTextAuftrag:'Guten Tag {Ansprechperson}\n\nVielen Dank für Ihren Auftrag. Im Anhang erhalten Sie unsere Auftragsbestätigung {Nummer}.\n\nBei Fragen sind wir gerne für Sie da.\n\nFreundliche Grüsse\n{Name}\n{Firma}',
  mailBetreffLieferschein:'Lieferschein {Nummer} von {Firma}', mailTextLieferschein:'Guten Tag {Ansprechperson}\n\nIm Anhang erhalten Sie unseren Lieferschein {Nummer} vom {Datum}.\n\nFreundliche Grüsse\n{Name}\n{Firma}',
  mailBetreffMahnung:'Zahlungserinnerung zur Rechnung {ErsteRechnung}', mailTextMahnung:'Guten Tag {Ansprechperson}\n\nSicher haben Sie unsere Rechnung {ErsteRechnung} übersehen. Im Anhang erhalten Sie dazu eine Zahlungserinnerung.\nBitte überweisen Sie den Betrag von CHF {Betrag} bis {Frist}.\n\nFalls Sie bereits bezahlt haben, betrachten Sie diese Nachricht als gegenstandslos.\n\nFreundliche Grüsse\n{Name}\n{Firma}',
  kasse:'', // 'an' oder 'aus'. Leer: ausgeblendet, ausser es gibt schon Verkäufe oder Tasten
  bonBreite:'80', bonDrucker:'', bonText:'Vielen Dank!', // Kasse: Papierbreite in mm oder 'A4'
  sprache:'de', // Sprache neuer Dokumente
  // Dieselben Texte für englische Dokumente
  textRechnungEn:'Thank you for your order.', textOfferteEn:'Thank you for your enquiry. We look forward to receiving your order.',
  textAuftragEn:'Thank you for your order. We confirm the services listed above.', textLieferscheinEn:'Goods received:',
  textMahnungEn:'You may have overlooked our invoice. If you have already paid, please disregard this letter.',
  bemerkungRechnungEn:'If you have any questions about this invoice, please contact us.', bemerkungOfferteEn:'If you have any questions about this quote, please contact us.',
  bemerkungAuftragEn:'Please check the details and let us know soon if anything is not right.', bemerkungLieferscheinEn:'Please check the goods and let us know soon if anything is damaged or missing.',
  bemerkungMahnungEn:'If you have any questions about the invoice, please contact us.',
  mailBetreffRechnungEn:'Invoice {Number} from {Company}', mailTextRechnungEn:'Hello {ContactPerson}\n\nPlease find attached our invoice {Number} dated {Date}.\nThe amount of CHF {Amount} is payable by {DueDate}.\n\nThank you for your order.\n\nKind regards\n{MyName}\n{Company}',
  mailBetreffOfferteEn:'Quote {Number} from {Company}', mailTextOfferteEn:'Hello {ContactPerson}\n\nThank you for your enquiry. Please find attached our quote {Number} for CHF {Amount}.\nThe quote is valid until {DueDate}.\n\nIf you have any questions, please contact us.\n\nKind regards\n{MyName}\n{Company}',
  mailBetreffAuftragEn:'Order confirmation {Number} from {Company}', mailTextAuftragEn:'Hello {ContactPerson}\n\nThank you for your order. Please find attached our order confirmation {Number}.\n\nIf you have any questions, please contact us.\n\nKind regards\n{MyName}\n{Company}',
  mailBetreffLieferscheinEn:'Delivery note {Number} from {Company}', mailTextLieferscheinEn:'Hello {ContactPerson}\n\nPlease find attached our delivery note {Number} dated {Date}.\n\nKind regards\n{MyName}\n{Company}',
  mailBetreffMahnungEn:'Payment reminder for invoice {FirstInvoice}', mailTextMahnungEn:'Hello {ContactPerson}\n\nYou may have overlooked our invoice {FirstInvoice}. Please find attached a payment reminder.\nPlease pay the amount of CHF {Amount} by {DueDate}.\n\nIf you have already paid, please disregard this message.\n\nKind regards\n{MyName}\n{Company}',
};
// Frühere Fassungen der Vorgaben in gespeicherten Einstellungen nachführen. Eigene Texte bleiben, wie sie sind.
export function nachfuehren(s){
  if (s.textOfferte === 'Vielen Dank für Ihre Anfrage. Gerne offerieren wir Ihnen wie folgt. Wir freuen uns auf Ihren Auftrag.') s.textOfferte = DEFAULTS.textOfferte;
  for (const k of Object.keys(s)) if (/^mail(Betreff|Text)/.test(k) && typeof s[k] === 'string') s[k] = s[k].replaceAll('{Referenz}','{Ansprechperson}').replaceAll('{Bezug}','{ErsteRechnung}');
  return s;
}
