// Sprache eines Dokuments für den Kunden: Deutsch oder Englisch, unabhängig von der Sprache des Tools. Hier stehen die festen Wörter auf dem Papier.
export const sprache = d => d?.sprache === 'en' ? 'en' : 'de';
export const endung = l => l === 'en' ? 'En' : ''; // Texte in den Einstellungen: textRechnung, textRechnungEn
const W = {
  de:{name:{rechnung:'Rechnung', offerte:'Offerte', auftrag:'Auftragsbestätigung', lieferschein:'Lieferschein', mahnung:'Zahlungserinnerung'},
    datum:{rechnung:'Rechnungsdatum', offerte:'Offertdatum', auftrag:'Datum', lieferschein:'Lieferdatum', mahnung:'Datum'}, frist:{rechnung:'Zahlbar bis', offerte:'Gültig bis', mahnung:'Zahlbar bis'},
    leistung:'Leistungsdatum', ausfuehrung:'Ausführung', bezugR:'Rechnung', bezugA:'Auftrag', ref:'Ihre Referenz', betrifft:'Betrifft', objekt:'Objekt', pos:'Pos.', bezeichnung:'Bezeichnung', menge:'Menge', preis:'Preis CHF', betrag:'Betrag CHF',
    fort:i => `Fortsetzung Position ${i}`, zwischen:'Zwischentotal', rabatt:'Rabatt', netto:'Netto exkl. MWST', mwst:'MWST', total:'Total CHF', inkl:' inkl. MWST', nummer:'MWST-Nr.', uid:'UID',
    zahlen:(bis,wo) => `Bitte bezahlen Sie den Betrag${bis ? ` bis <b>${bis}</b>` : ''}${wo}.`, unten:' mit dem QR-Einzahlungsschein unten', seite:n => ` mit dem QR-Einzahlungsschein auf Seite ${n}`,
    datumFeld:'Datum', unterschrift:'Unterschrift', gruss:'Freundliche Grüsse', trennen:'Vor der Einzahlung abzutrennen', von:(a,b) => `Seite ${a} von ${b}`, einheit:{}},
  en:{name:{rechnung:'Invoice', offerte:'Quote', auftrag:'Order confirmation', lieferschein:'Delivery note', mahnung:'Payment reminder'},
    datum:{rechnung:'Invoice date', offerte:'Quote date', auftrag:'Date', lieferschein:'Delivery date', mahnung:'Date'}, frist:{rechnung:'Payable by', offerte:'Valid until', mahnung:'Payable by'},
    leistung:'Service date', ausfuehrung:'Planned for', bezugR:'Invoice', bezugA:'Order', ref:'Your reference', betrifft:'Regarding', objekt:'Property', pos:'Item', bezeichnung:'Description', menge:'Quantity', preis:'Price CHF', betrag:'Amount CHF',
    fort:i => `Item ${i} continued`, zwischen:'Subtotal', rabatt:'Discount', netto:'Net excl. VAT', mwst:'VAT', total:'Total CHF', inkl:' incl. VAT', nummer:'VAT no.', uid:'UID',
    zahlen:(bis,wo) => `Please pay the amount${bis ? ` by <b>${bis}</b>` : ''}${wo}.`, unten:' using the QR payment slip below', seite:n => ` using the QR payment slip on page ${n}`,
    datumFeld:'Date', unterschrift:'Signature', gruss:'Kind regards', trennen:'Separate before paying in', von:(a,b) => `Page ${a} of ${b}`, einheit:{'Stück':'pcs', 'Std.':'hrs', Pauschal:'flat rate'}},
};
export const worte = d => W[sprache(d)];
