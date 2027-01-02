// Liest Positionen und Rechnungsangaben aus bestehenden Word-Dateien (.docx, .docm und .doc), alles lokal im Browser
import {r2, chf} from './core.js';
import {katalogText} from './einzelheiten.js';
import {leseDoc} from './word97.js';
import {ohneAnrede} from './kunden.js';
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
// want: ein Dateiname (Ergebnis Text) oder ein Muster (Ergebnis Liste mit Rohdaten)
export async function unzip(buf,want){
  const liste = want instanceof RegExp ? [] : null;
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e,true) !== 0x06054b50) e--; if (e < 0) throw new Error('keine Word-Datei');
  let p = v.getUint32(e+16,true); const n = v.getUint16(e+10,true);
  for (let i = 0; i < n; i++) { const nl = v.getUint16(p+28,true), name = new TextDecoder().decode(u.subarray(p+46,p+46+nl));
    if (liste ? want.test(name) && !name.startsWith('__MACOSX') : name === want) { const m = v.getUint16(p+10,true), size = v.getUint32(p+20,true), o = v.getUint32(p+42,true), s = o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true), d = u.subarray(s,s+size);
      const r = m === 0 ? new Response(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))); if (!liste) return r.text(); liste.push(await r.arrayBuffer()); }
    p += 46 + nl + v.getUint16(p+30,true) + v.getUint16(p+32,true); }
  if (liste) return liste; throw new Error('kein Word-Inhalt');
}
const is = (e,n) => e.namespaceURI === W && e.localName === n;
const up = (e,n) => { for (e = e.parentNode; e; e = e.parentNode) if (e.namespaceURI === W && e.localName === n) return e; return null; };
function paraText(p){ let s = ''; const walk = n => { for (const c of n.childNodes) { if (c.nodeType !== 1 || c.localName === 'Fallback' || is(c,'del') || is(c,'txbxContent') || is(c,'instrText')) continue; if (is(c,'t')) s += c.textContent; else if (is(c,'tab') && !is(n,'tabs')) s += '\t'; else if (is(c,'br') || is(c,'cr')) s += '\n'; else if (is(c,'noBreakHyphen')) s += '-'; else walk(c); } }; walk(p); return s.replace(/\u00a0/g,' '); }
export const money = s => { const m = String(s||'').replace(/\b(CHF|Fr\.?|SFr\.?)\s*/gi,'').replace(/[’'`´\s]/g,'').match(/^-?\d+(?:[.,](\d{1,2}|[-–—]+))?[-–—]*$/); if (!m) return null; const n = parseFloat(m[0].replace(/[.,]?[–—-]+$/,'').replace(',','.')); return Number.isFinite(n) ? n : null; };
const STOP = /^(total|zwischen-?total|subtotal|summe|netto|brutto|betrag|rabatt|skonto|mwst|mehrwertsteuer|zzgl|inkl\.? mwst|übertrag|gesamttotal|gesamtbetrag|rundung)\b/i;
const isoDate = s => { const m = (s||'').match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}|\d{2})\b/); if (!m) return ''; const y = m[3].length === 2 ? '20'+m[3] : m[3], d = `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; return isNaN(new Date(d)) ? '' : d; };
function columns(cells){ const c = {}; for (const {t,at} of cells) { const s = t.trim().toLowerCase();
  if (/^(bezeichnung|beschreibung|leistung|text|artikelbezeichnung)/.test(s)) c.text = at; else if (/^(stück|stk|menge|anzahl|anz)/.test(s)) c.menge = at; else if (/(gesamt|total|betrag|summe)/.test(s)) c.total = at; else if (/preis|ansatz/.test(s)) c.preis = at; else if (/^artikel/.test(s)) c.art = at; else if (/^pos/.test(s)) c.pos = at; }
  return c.text !== undefined && (c.preis !== undefined || c.total !== undefined) ? c : null; }
function fromTable(tbl,out){
  let col = null, last = null;
  for (const tr of [...tbl.getElementsByTagNameNS(W,'tr')].filter(r => up(r,'tbl') === tbl)) {
    let at = 0; const cells = [...tr.getElementsByTagNameNS(W,'tc')].filter(c => up(c,'tr') === tr).map(tc => { const g = [...tc.getElementsByTagNameNS(W,'gridSpan')].find(x => up(x,'tc') === tc), c = {at, t:[...tc.getElementsByTagNameNS(W,'p')].filter(p => up(p,'tc') === tc).map(paraText).join('\n').trim()}; at += g ? +g.getAttributeNS(W,'val') || 1 : 1; return c; });
    const h = columns(cells); if (h) { col = h; last = null; continue; }
    const get = k => col && col[k] !== undefined ? (cells.find(c => c.at === col[k])?.t || '') : ''; let text, preis, total, menge;
    if (cells.some(c => STOP.test(c.t))) { last = null; continue; }
    if (col) { text = get('text'); preis = money(get('preis')); total = money(get('total')); menge = get('menge'); }
    else { // Tabelle ohne Titelzeile: Text, Stück, Preis, Betrag an den Zahlen erkennen
      const f = cells.filter(c => c.t); if (f.length < 3) continue; const z = f.at(-1), y = f.at(-2); total = /\d[.,](\d\d|[-–])/.test(z.t) ? money(z.t) : null; preis = /\d[.,](\d\d|[-–])/.test(y.t) ? money(y.t) : null; if (total === null || preis === null) continue;
      const rest = f.slice(0,-2); text = rest.map(c => c.t).sort((a,b) => b.length-a.length)[0]; menge = rest.at(-1).t !== text ? rest.at(-1).t : '1'; }
    text = text.split('\n').map(l => l.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'); if (!text || /^\[/.test(text) || STOP.test(text)) continue;
    const q = parseFloat((menge||'').replace(',','.')); if (preis === null && total !== null) preis = r2(total / (q || 1));
    if (preis === null) { if (last && !(menge||'').trim()) last.text += '\n' + text; continue; }
    if (!(q > 0)) menge = '1'; last = {text, menge:menge.replace(/\s+/g,' ').trim() || '1', preis:preis.toFixed(2)}; out.push(last);
  }
}
// Rechnungen mit Tabulatoren statt Tabelle
function fromTabs(lines,out){ let on = false, last = null; for (const l of lines) { if (/bezeichnung/i.test(l) && /preis|betrag|total/i.test(l)) { on = true; continue; } if (!on) continue; const s = l.split(/\t+| {3,}/).map(x => x.trim()).filter(Boolean); if (!s.length) continue; if (s.some(x => STOP.test(x))) break;
    const z = s.length >= 3 && money(s.at(-1)), y = s.length >= 3 && money(s.at(-2));
    if (typeof z === 'number' && typeof y === 'number') { const rest = s.slice(0,-2), text = [...rest].sort((a,b) => b.length-a.length)[0]; const m = rest.at(-1); last = {text, menge:m !== text && parseFloat(m) > 0 ? m : '1', preis:y.toFixed(2)}; out.push(last); }
    else if (last && s.length === 1) last.text += '\n' + s[0]; } }
// Das Format steht im Inhalt, nicht im Dateinamen: manche .doc ist in Wahrheit ein .docx oder ein Textdokument
async function inhalt(buf){
  const kopf = new TextDecoder('latin1').decode(new Uint8Array(buf,0,Math.min(8,buf.byteLength)));
  if (kopf === '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') { try { return leseDoc(buf); } catch (e) { throw e instanceof RangeError || e instanceof TypeError ? new Error('nicht lesbar') : e; } }
  if (kopf.startsWith('{\\rtf')) throw new Error('RTF-Datei, bitte in Word als .docx speichern');
  if (kopf.startsWith('%PDF')) throw new Error('PDF-Datei, das Tool liest nur Word-Dateien');
  const x = new DOMParser().parseFromString(await unzip(buf,'word/document.xml'),'application/xml'); if (x.getElementsByTagName('parsererror').length) throw new Error('nicht lesbar'); return x;
}
export async function readWord(file,own){
  const x = await inhalt(await file.arrayBuffer());
  const pos = []; for (const t of x.getElementsByTagNameNS(W,'tbl')) fromTable(t,pos);
  const paras = [...x.getElementsByTagNameNS(W,'p')].filter(p => { for (let e = p.parentNode; e; e = e.parentNode) if (e.localName === 'Fallback') return false; return true; });
  const lines = paras.flatMap(p => paraText(p).split('\n')); if (!pos.length) fromTabs(lines,pos);
  const all = lines.join('\n'), find = re => (all.match(re)?.[1] || '').trim(), base = file.name.replace(/\.(docx?|docm)$/i,'');
  const typ = /^\s*(offerte|angebot|kostenvoranschlag)\b/im.test(all) && !/^\s*rechnung\b/im.test(all) ? 'offerte' : /lieferschein/i.test(all) && !/^\s*rechnung\b/im.test(all) ? 'lieferschein' : 'rechnung';
  const nr = find(/(?:Rechnung|Offerte|Angebot|Lieferschein)(?:s-?nummer)?[ \t]*(?:Nr\.?|Nummer)?[ \t:]*([A-Z]{0,3}\d[\w./-]*)/i) || (base.match(/\d{2,4}-\d{2,5}/)||[''])[0];
  const seg = lines.map(l => l.split(/\t+| {4,}/).map(s => s.trim()).filter(Boolean)), label = /^(datum|unsere referenz|ihre referenz|ihre? ref|ihr zeichen|ihre? ansprech\w+|ihre? kontakt\w+|kommission|rechnung|offerte|mobil|tel|e-?mail|www\.|pos\.?$|artikel$|bezeichnung|leistungsdatum|zahlbar|mwst|objekt|objektadresse)\b/i; let kunde = {name:'',zusatz:'',strasse:'',nr:'',postfach:'',plz:'',ort:'',land:'CH'};
  const mine = s => own.some(o => o && s.toLowerCase().includes(o.toLowerCase()));
  for (let i = 0; i < seg.length; i++) { const s = seg[i].at(-1) || '', m = s.match(/^(?:CH-?\s?)?(\d{4})\s+(\p{L}[\p{L} .'’-]+\d?)$/u); if (!m) continue; const b = []; for (let j = i-1; j >= 0 && b.length < 7; j--) { const t = seg[j].at(-1); if (!t) { if (b.length || i-j > 1) break; continue; } if (label.test(t) || money(t) !== null) break; b.unshift(t); }
    if (!b.length || b.some(mine)) continue; kunde.plz = m[1]; kunde.ort = m[2].trim(); kunde.name = b.shift(); const z = [];
    for (const l of b) { const a = l.match(/^(.*\p{L}\.?)\s+(\d+\s?[a-zA-Z]?(?:[-/]\d+)?)$/u); if (/postfach/i.test(l)) kunde.postfach = l; else if (a && !kunde.strasse && !/^(abt|z\.)/i.test(l)) { kunde.strasse = a[1]; kunde.nr = a[2]; } else z.push(l); } kunde.zusatz = z.join('\n'); ohneAnrede(kunde); break; }
  const val = re => find(re).split(/\t| {4,}/)[0].trim(), stated = [...all.matchAll(/total[^\n\d]{0,40}[\n\t ]*(?:CHF|Fr\.?)?[\n\t ]*(\d[\d'’ ]*[.,]\d\d)/gi)].map(m => money(m[1])).filter(n => n !== null).at(-1) ?? null;
  // In einer Tabelle steht der Wert in der nächsten Zelle, also auf der nächsten Zeile
  const IHRE = '(?:Ihre? Ref(?:erenz|\\.)?(?![\\p{L}])|Ihr Zeichen|Ihre? (?:Ansprech|Kontakt)(?:person|partner(?:in)?))', naechste = find(new RegExp(IHRE+'[ \\t:]*\\n([^\\n]+)','iu'));
  // Wer die Ware geholt hat oder wann montiert wurde, steht unter der Tabelle und wird zur Bemerkung
  const vermerk = paras.filter(p => !up(p,'tbl')).flatMap(p => paraText(p).split('\n')).map(l => l.replace(/\s+/g,' ').trim()).filter(l => /^(abgeholt|ausgehändigt|übergeben|geliefert|ausgeführt|montiert)[\s:]+\S/i.test(l)).join('\n');
  return {name:file.name, vermerk, typ, nr, datum:isoDate(find(/Datum[ \t:]*([^\n]+)/i)) || isoDate(all), leistung:isoDate(find(/(?:Leistungsdatum|Lieferdatum|Ausgeführt|Abgeholt|Montiert)([^\n]+)/i)), ref:val(new RegExp(IHRE+'[ \\t:]*([^\\n]*)','iu')) || (/^[^\d:]{3,60}$/.test(naechste) && !label.test(naechste) ? naechste.trim() : ''), objekt:val(/(?:Kommission|Objekt)[ \t:]*([^\n]*)/i), kunde, pos, stated, summe:r2(pos.reduce((a,p) => a + r2((parseFloat(p.menge.replace(',','.'))||0)*p.preis),0)), changed:file.lastModified};
}
// Gleiche Positionen zusammenfassen (Gross/Klein, Satzzeichen und Abstände egal). Der Preis der neuesten Rechnung gilt.
export function collect(files){
  const m = new Map(); for (const f of [...files].sort((a,b) => (a.datum||'').localeCompare(b.datum||''))) for (const p of f.pos) { const text = katalogText(p.text) || p.text, k = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''), o = m.get(k) || {n:0,preise:new Set()}; o.n++; o.text = text; o.preis = p.preis; o.preise.add(p.preis); m.set(k,o); }
  return [...m.values()].map(o => { const l = [...o.preise].map(Number).sort((a,b) => a-b); return {text:o.text, preis:o.preis, n:o.n, spanne:l.length > 1 ? `${chf(l[0])} bis ${chf(l.at(-1))}` : '', an:true}; }).sort((a,b) => b.n-a.n || a.text.localeCompare(b.text,'de'));
}
