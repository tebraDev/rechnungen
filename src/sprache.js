// Sprache des Tools: Deutsch oder Englisch. Der Quelltext ist deutsch. Beim Bauen setzt uebersetze.mjs um jeden Text,
// der in en.json steht, ein L("…"). Die Sprache der Rechnungen ist davon unabhängig (d.sprache, siehe dokumentsprache.js).
import en from './en.json';
// Die Demo hat ihre eigene Sprachwahl und lässt die des Tools in Ruhe
const demo = typeof DEMO !== 'undefined' && DEMO, KEY = demo ? 'rechnungstool-demo-sprache' : 'rechnungstool-sprache', lager = () => demo ? sessionStorage : localStorage;
function wahl(){
  try {
    const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'de') { lager().setItem(KEY,q); history.replaceState(history.state,'',location.pathname+location.hash); }
    // Wer das Tool schon auf Deutsch benutzt, behält es so. Sonst gilt beim ersten Besuch die Sprache des Browsers.
    const da = lager().getItem(KEY); if (da) return da;
    const neu = !demo && localStorage.getItem('rechnungstool') || /^(de|gsw)/i.test(navigator.language || 'de') ? 'de' : 'en'; lager().setItem(KEY,neu); return neu;
  } catch { return /^(de|gsw)/i.test(globalThis.navigator?.language || 'de') ? 'de' : 'en'; }
}
export const EN = wahl() === 'en', LOC = EN ? 'en-GB' : 'de-CH';
export const merken = s => { try { lager().setItem(KEY,s); return true; } catch { return false; } };
const fuellen = (t,a) => a.length ? t.replace(/\{(\d+)(k?)\}/g,(m,i,k) => i in a ? (k ? String(a[i]).toLowerCase() : a[i]) : m) : t;
export const L = (t,...a) => fuellen(EN ? en.texte[t] ?? t : t,a);
// {0k} setzt den Wert kleingeschrieben ein (Save invoice)
// Wörter, die zugleich gespeicherte Werte sind (Status, Einheiten), werden nur beim Anzeigen übersetzt
export const sag = w => EN ? en.werte[w] ?? w : w;
// Feste Teile der Seite (index.html)
export function seite(){ if (!EN) return; document.documentElement.lang = 'en'; const w = document.createTreeWalker(document.body,4);
  for (let n; n = w.nextNode();) { const t = n.data.trim(); if (t && en.texte[t] && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) n.data = n.data.replace(t,en.texte[t]); }
  document.querySelectorAll('[aria-label]').forEach(e => { const t = en.texte[e.ariaLabel]; if (t) e.ariaLabel = t; }); }
// Wort zur Anzahl: mz(3,'Rechnung') gibt «Rechnungen» oder «invoices»
const MZ = {Bon:['Bon','Bons','receipt','receipts'], Beleg:['Beleg','Belegen','record','records'], Tag:['Tag','Tagen','day','days'], Kunde:['Kunde','Kunden','customer','customers'], Leistung:['Leistung','Leistungen','service','services'], Rechnung:['Rechnung','Rechnungen','invoice','invoices'], Dokument:['Dokument','Dokumente','document','documents'], Datei:['Datei','Dateien','file','files'], Zahlung:['Zahlung','Zahlungen','payment','payments'], Zahlungseingang:['Zahlungseingang','Zahlungseingänge','incoming payment','incoming payments'], 'angefangenes Dokument':['angefangenes Dokument','angefangene Dokumente','started document','started documents']};
export const mz = (n,w) => MZ[w][(EN ? 2 : 0) + (n === 1 ? 0 : 1)];
