// Angaben, die nur zu einem Auftrag gehören. Material, Mass und Schlüsselzahl bleiben bei der Leistung.
const key = t => String(t || '').trim().toLowerCase().replace(/\s+/g,' ');

const PRODUKT = /^(inkl\.?|inklusive|gemäss|gemaess|nach muster|nachgemacht|modell|aluminium|pro\b)\b/i;
const MASS = /^(?:\d+(?:[.,]\d+)?\s*\/\s*)+\d+(?:[.,]\d+)?\s*(?:mm|cm|m)\b/i;
const SCHLUESSEL = /\binkl(?:usive)?\.?\s*\d+\s*schlüssel/i;
const STRASSE = /\b[\p{L}][\p{L}.'’-]*(?:strasse|str\.|weg|gasse|platz|allee|rain|matte)\s+\d+[a-z]?\b/iu;
const PLZORT = /\b\d{4}\s+\p{L}[\p{L} .'’-]+/u;
const ANREDE = /^(?:familie|herrn?|frau)\s+\p{L}/iu;
const MARKE = /^(?:gravur|für|fuer|name|empfänger|empfaenger)\s*:/i;
const BELEG = /\b(?:[OALM])?\d{2}-\d{3,5}\b/;
const TUER = /\b[\p{L}]*t(?:ü|ue)re?\b/iu;

const produkt = z => PRODUKT.test(z) || MASS.test(z) || SCHLUESSEL.test(z) || /\b\d+(?:[.,]\d+)?\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:mm|cm)\b/i.test(z);

// Eine spätere Zeile, die nicht zur wiederverwendbaren Leistung gehört
export function istAuftrag(zeile, namen = []){
  const z = String(zeile || '').trim(); if (!z || produkt(z)) return false;
  if (STRASSE.test(z) || PLZORT.test(z) || ANREDE.test(z) || MARKE.test(z) || BELEG.test(z)) return true;
  if (TUER.test(z) && /\d/.test(z)) return true;
  const k = key(z); return namen.some(n => n && key(n) === k);
}

const zeilen = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);

// Erste Zeile: ein klarer Zusatz nach dem Komma, sonst bleibt sie stehen
function erste(z, namen){
  const m = z.match(/^(.*\S)\s*[,;–-]\s+(.+)$/); if (!m || produkt(m[2]) || !istAuftrag(m[2], namen)) return z;
  return m[1];
}

export function katalogText(text, namen = []){
  const l = zeilen(text); if (!l.length) return '';
  return [erste(l[0], namen), ...l.slice(1).filter(z => !istAuftrag(z, namen))].join('\n');
}

export const hatAuftrag = (text, namen = []) => katalogText(text, namen) !== zeilen(text).join('\n');

// Trennung nur, wenn die Produktzeilen vorne stehen und die Auftragszeilen geschlossen am Schluss
export function teilen(text, namen = []){
  const l = zeilen(text), roh = l.join('\n'); if (l.length < 2) return {text:roh, zusatz:'', klar:false};
  const art = l.map((z,i) => i && istAuftrag(z, namen));
  const start = art.findIndex(Boolean); if (start < 1) return {text:roh, zusatz:'', klar:false};
  if (art.slice(start).some(x => !x) || art.slice(1, start).some(Boolean)) return {text:roh, zusatz:'', klar:false};
  const kopf = [erste(l[0], namen), ...l.slice(1, start)].join('\n');
  return {text:kopf, zusatz:l.slice(start).join('\n'), klar:true};
}

export function namenVon(data){
  const n = new Set();
  for (const k of data.kunden || []) if (k.name) n.add(k.name.trim());
  for (const d of data.docs || []) { if (d.kunde?.name) n.add(d.kunde.name.trim()); if (d.fuer) n.add(d.fuer.trim()); }
  return [...n].filter(Boolean);
}

export const zeilenText = p => [p?.text, p?.zusatz].map(s => String(s ?? '').trim()).filter(Boolean).join('\n');

// Leistungen, deren Text Auftragsangaben enthält
export function aufraeumenListe(data){
  const namen = namenVon(data);
  return Object.values(data.items || {}).filter(p => !p.weg && hatAuftrag(p.text, namen)).map(p => ({p, text:katalogText(p.text, namen), weg:zeilen(p.text).filter(z => !katalogText(p.text, namen).split('\n').includes(z))}));
}
