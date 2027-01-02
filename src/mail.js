// E-Mail zu einem Dokument: Vorlage je Art, Platzhalter ersetzen, mailto-Adresse bauen.
// Ein Browser darf dem E-Mail-Programm keinen Anhang mitgeben (mailto kennt das nicht). Am Handy geht es über «Teilen», dafür ohne Empfänger.
import {T, chf, dt, totals} from './core.js';
import {worte, sprache, endung} from './dokumentsprache.js';
const gross = t => t[0].toUpperCase()+t.slice(1);
// Platzhalter: Name im Text, Beschriftung des Knopfs. In englischen Texten heissen sie englisch.
export const PLATZ = {de:{Ansprechperson:'Ansprechperson', Kunde:'Name des Kunden', Dokument:'Art, zum Beispiel Rechnung', Nummer:'Nummer', Datum:'Datum', Betrag:'Betrag', Frist:'Zahlbar oder gültig bis', Objekt:'Wo oder wofür', ErsteRechnung:'Nummer der ersten Rechnung', Name:'Dein Name', Firma:'Deine Firma'}};
// Deutsch steht vorne: Schlüssel übersetzt uebersetze.mjs nicht
const ENGLISCH = {Ansprechperson:'ContactPerson', Kunde:'Customer', Dokument:'Document', Nummer:'Number', Datum:'Date', Betrag:'Amount', Frist:'DueDate', Objekt:'Place', ErsteRechnung:'FirstInvoice', Name:'MyName', Firma:'Company'};
PLATZ.en = Object.fromEntries(Object.entries(ENGLISCH).map(([d,e]) => [e,PLATZ.de[d]]));
// Feld in den Einstellungen, zum Beispiel mailBetreffRechnung, mailTextRechnungEn
export const feld = {betreff:(typ,l = 'de') => `mailBetreff${gross(typ)}${endung(l)}`, text:(typ,l = 'de') => `mailText${gross(typ)}${endung(l)}`};
// Referenz und Bezug sind die früheren Namen von Ansprechperson und ErsteRechnung
function werte(d,s){
  const w = {Ansprechperson:d.ref, ErsteRechnung:d.bezug, Referenz:d.ref, Kunde:d.kunde.name, Dokument:worte(d).name[d.typ], Nummer:d.nr, Datum:dt(d.datum), Betrag:T[d.typ].prices ? chf(totals(d,s).total) : '', Frist:T[d.typ].due && d.faellig ? dt(d.faellig) : '', Objekt:d.objekt, Bezug:d.bezug, Name:s.inhaber, Firma:s.firma};
  for (const [de,e] of Object.entries(ENGLISCH)) w[e] = w[de]; return w;
}
// Fehlt eine Angabe, fällt die ganze Zeile weg, damit kein halber Satz stehen bleibt. Ohne Ansprechperson bleibt die Anrede («Guten Tag»).
export function fuelle(text,d,s){
  const w = werte(d,s), wert = k => (w[k] || '').trim();
  return text.split('\n').filter(z => !(z.match(/\{\w+\}/g) || []).some(p => { const k = p.slice(1,-1); return k in w && !['Referenz','Ansprechperson','ContactPerson'].includes(k) && !wert(k); }))
    .map(z => z.replace(/\{(\w+)\}/g,(p,k) => k in w ? wert(k) : p).replace(/ {2,}/g,' ').replace(/ +([,.;:!?])/g,'$1').trimEnd()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function entwurf(d,s){ const l = sprache(d), name = worte(d).name[d.typ]; return {betreff:fuelle(s[feld.betreff(d.typ,l)] || `${name} ${d.nr}`,d,s).replace(/\s*\n\s*/g,' ') || `${name} ${d.nr}`, text:fuelle(s[feld.text(d.typ,l)] || '',d,s)}; }
// Mehrere Adressen mit Komma oder Strichpunkt
export const adressen = t => (t || '').split(/[,;]/).map(a => a.trim()).filter(Boolean);
export const gueltig = t => adressen(t).every(a => /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]{2,}$/.test(a));
export const mailto = (an,betreff,text) => `mailto:${adressen(an).map(a => encodeURIComponent(a).replace(/%40/g,'@')).join(',')}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text.replace(/\r?\n/g,'\r\n'))}`;
