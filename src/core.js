// Reine Rechen- und Datenlogik (ohne Oberfläche)
import {DEFAULTS, nachfuehren} from './vorgaben.js';
import {worte} from './dokumentsprache.js';
import {hatAuftrag, namenVon} from './einzelheiten.js';
export const T = {
  rechnung:     {name:'Rechnung', plural:'Rechnungen', pre:'', date:'Rechnungsdatum', due:'Zahlbar bis', prices:true, qr:true, next:['lieferschein','mahnung']},
  offerte:      {name:'Offerte', plural:'Offerten', pre:'O', date:'Offertdatum', due:'Gültig bis', prices:true, next:['auftrag','rechnung']},
  auftrag:      {name:'Auftragsbestätigung', plural:'Auftragsbestätigungen', pre:'A', date:'Datum', due:'', prices:true, next:['lieferschein','rechnung']},
  lieferschein: {name:'Lieferschein', plural:'Lieferscheine', pre:'L', date:'Lieferdatum', due:'', prices:false, next:['rechnung']},
  mahnung:      {name:'Zahlungserinnerung', plural:'Zahlungserinnerungen', pre:'M', date:'Datum', due:'Zahlbar bis', prices:true, qr:true, next:[]},
};
export const STATUS = {
  rechnung:['Entwurf','Offen','Bezahlt','Storniert'], offerte:['Entwurf','Offen','Angenommen','Abgelehnt'],
  auftrag:['Entwurf','Offen','Erledigt'], lieferschein:['Entwurf','Offen','Erledigt'], mahnung:['Entwurf','Offen','Erledigt'],
};
export {DEFAULTS};
export const empty = () => ({app:'rechnungstool', v:1, settings:{...DEFAULTS}, docs:[], kunden:[], bons:[], tasten:[], deleted:{}, items:{}});
export const r2 = n => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100;
// Zahl aus einer Eingabe wie 1’200.50, 1.200,50 oder CHF 45.-; null, wenn sie nicht eindeutig lesbar ist
export function parse(v){
  let s = String(v ?? '').replace(/['’‘`\s]/g,'').replace(/^(CHF|Fr\.?)/i,'').replace(/^[−–]/,'-').replace(/[.,][-–—]+$/,''); if (!s) return 0;
  if (!/^-?[\d.,]*\d[.,]?$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf('.'),s.lastIndexOf(',')), z = s[last], other = z === ',' ? '.' : ',';
  if (last >= 0) {
    const [ganz,rest] = s.split(z).length > 2 ? [s,''] : [s.slice(0,last),s.slice(last+1)]; // mehrmals dasselbe Zeichen trennt Tausender
    if (/[.,]/.test(ganz) && !(ganz === s ? /^-?\d{1,3}([.,]\d{3})+$/.test(s) && !s.includes(other) : new RegExp(`^-?\\d{1,3}(\\${other}\\d{3})+$`).test(ganz))) return null;
    s = ganz.replace(/[.,]/g,'') + (rest ? '.'+rest : '');
  }
  const n = Number(s); return Number.isFinite(n) ? n : null;
}
export const num = v => { const p = parse(v); if (p !== null) return p; const n = parseFloat(String(v).replace(/['’\s]/g,'').replace(',','.')); return Number.isFinite(n) ? n : 0; };
export const chf = n => { const [a,b] = Math.abs(n).toFixed(2).split('.'); return (n < 0 ? '-' : '') + a.replace(/\B(?=(\d{3})+$)/g,'’') + '.' + b; };
// Firmenfarbe für Text auf Weiss: helle Farben so weit abdunkeln, dass man sie gut lesen kann (Kontrast 4.5)
export function lesbar(hex){
  let c = /^#[0-9a-f]{6}$/i.test(hex) ? [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)) : [47,93,80];
  const hell = c => { const [r,g,b] = c.map(v => (v /= 255) <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4); return .2126*r + .7152*g + .0722*b; };
  while (1.05/(hell(c)+.05) < 4.5) c = c.map(v => Math.floor(v*.95)); return '#' + c.map(v => v.toString(16).padStart(2,'0')).join('');
}
export const dt = s => /^\d{4}-\d\d-\d\d$/.test(s||'') ? s.slice(8)+'.'+s.slice(5,7)+'.'+s.slice(0,4) : '';
export const addDays = (s,n) => { const d = new Date(s+'T00:00:00Z'); if (isNaN(d)) return ''; d.setUTCDate(d.getUTCDate()+(parseInt(n,10)||0)); return d.toISOString().slice(0,10); };
export const today = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
export const lineTotal = p => r2(num(p.menge) * num(p.preis));
// «8 Std.» in Zahl und Einheit trennen. Was keine Zahl ist, bleibt ganz im ersten Teil.
export const teileMenge = v => { const m = String(v ?? '').match(/^\s*(-?\d[\d.,'’]*)\s*([a-zäöü²³][^\d]*)?$/i); return m ? [m[1],(m[2] || '').trim()] : [String(v ?? '').trim(),'']; };
export const usedPos = d => d.pos.filter(p => (p.text||'').trim() || (p.zusatz||'').trim() || num(p.preis));
export const zeilenText = p => [p?.text, p?.zusatz].map(s => String(s ?? '').trim()).filter(Boolean).join('\n');
// Der Satz bleibt bei gespeicherten Dokumenten fest. Ältere ohne eigenen Satz behalten den, der vor der ersten Änderung galt (mwstVorher).
export const satzVon = (d,s) => num(d.satz != null && (d.status !== 'Entwurf' || d.typ === 'mahnung') ? d.satz : d.status === 'Entwurf' ? s.mwstSatz : s.mwstVorher ?? s.mwstSatz);
// Schweizer Normalsatz früherer Jahre, für übernommene Rechnungen
export const satzAm = (datum,satz) => satz !== 8.1 || !datum || datum >= '2024-01-01' ? satz : datum >= '2018-01-01' ? 7.7 : 8;
// MWST gilt nur für Leistungen ab Beginn der Steuerpflicht
export const rate = (d,s) => d.ohneMwst || !s.mwstAb ? 0 : ((d.leistung || d.datum) >= s.mwstAb ? satzVon(d,s) : 0);
// Gespeicherte Dokumente ohne MWST behalten das, auch wenn die Firma später steuerpflichtig wird. Entwürfe rechnen mit den heutigen Einstellungen.
export function festeMwst(data,s = data.settings){
  let c = false; for (const d of data.docs) {
    if (!T[d.typ]?.prices || d.status === 'Entwurf' || d.ohneMwst || rate(d,s) || d.satz === 0) continue;
    d.satz = 0; d.updated = Math.max(Date.now(),(d.updated || 0)+1); c = true;
  } return c;
}
export function totals(d,s){
  const sub = r2(usedPos(d).reduce((a,p) => a + lineTotal(p), 0));
  const rab = r2(sub * Math.min(100,Math.max(0,num(d.rabatt))) / 100), total = r2(sub - rab), satz = rate(d,s);
  const mwst = r2(total * satz / (100 + satz));
  return {sub, rab, total, satz, mwst, netto:r2(total - mwst)};
}
export function nextNumber(docs,typ,jahr){
  const pre = T[typ].pre + jahr.slice(2,4) + '-'; let max = 0;
  for (const d of docs) if (d.typ === typ && (d.nr||'').startsWith(pre)) { const n = parseInt(d.nr.slice(pre.length),10); if (n > max) max = n; }
  return pre + String(max+1).padStart(4,'0');
}
// Was an einem Dokument nicht stimmt: Feld und Hinweis. Mit fertig=true auch, was vor dem Verschicken noch fehlt.
export function check(d,docs,fertig){
  const t = T[d.typ], w = [], add = (f,text,wo,folge = '') => w.push({f,text,wo,folge}), leer = v => !String(v ?? '').trim();
  if (fertig && leer(d.kunde.name)) add('kunde.name','Name oder Firma fehlt.','Kunde');
  if (t.qr && !leer(d.kunde.name) && leer(d.kunde.plz)) add('kunde.plz','PLZ fehlt.','Kunde',' Ohne sie fehlt die Adresse auf dem Einzahlungsschein.');
  if (t.qr && !leer(d.kunde.name) && leer(d.kunde.ort)) add('kunde.ort','Ort fehlt.','Kunde',' Ohne sie fehlt die Adresse auf dem Einzahlungsschein.');
  if (leer(d.nr)) add('nr','Nummer fehlt.','Nummer'); else if (docs.some(x => x !== d && x.typ === d.typ && x.nr === d.nr)) add('nr',`Die Nummer ${d.nr} gibt es schon.`,'Nummer');
  if (!d.datum) add('datum','Datum fehlt.',t.date); else if (t.due && d.faellig && d.faellig < d.datum) add('faellig',`Liegt vor dem ${t.date} (${dt(d.datum)}).`,t.due);
  d.pos.forEach((p,i) => { const wo = 'Zeile '+(i+1);
    if (parse(p.menge) === null && !/^\s*-?\d+([.,]\d+)?\s*[a-zäöü²³.]+\s*$/i.test(p.menge)) add(`${i}.menge`,'Bitte eine Zahl eingeben, zum Beispiel 2 oder 1.5.',wo);
    if (!t.prices) return;
    if (parse(p.preis) === null) add(`${i}.preis`,'Bitte einen Betrag eingeben, zum Beispiel 1’200.50.',wo);
    else if (/^\D*\d{1,3}[.,]\d{3}$/.test(String(p.preis).trim())) add(`${i}.preis`,`Wird als ${chf(num(p.preis))} gelesen. Für Tausender 1’200 schreiben.`,wo); });
  if (t.prices) { const r = parse(d.rabatt); if (r === null || r < 0 || r > 100) add('rabatt','Bitte eine Zahl von 0 bis 100 eingeben.','Rabatt'); }
  if (fertig) { if (!usedPos(d).length) add('0.text','Es ist noch nichts eingetragen.','Arbeit und Material'); else if (t.prices && !d.pos.some(p => lineTotal(p)) && !w.some(x => x.f.endsWith('.preis'))) add('0.preis','Es steht noch kein Betrag.','Arbeit und Material'); }
  return w;
}
// Neuste Nummer zuoberst. Stehen verschiedene Arten zusammen, geben die Rechnungen die Reihenfolge vor und der Rest reiht sich nach Datum ein,
// weil jede Art ihre eigene Zählung hat: O26-0003 kann neuer sein als 26-0142.
const nrAb = (a,b) => (b.nr||'').replace(/^\D+/,'').localeCompare((a.nr||'').replace(/^\D+/,''),'de',{numeric:true}) || b.datum.localeCompare(a.datum);
export function nachNummer(l){
  if (l.every(d => d.typ === l[0].typ)) return [...l].sort(nrAb);
  const aus = l.filter(d => d.typ === 'rechnung').sort(nrAb), rest = l.filter(d => d.typ !== 'rechnung').sort((a,b) => a.datum.localeCompare(b.datum) || nrAb(b,a));
  for (const d of rest) { const i = aus.findIndex(x => x.datum <= d.datum); aus.splice(i < 0 ? aus.length : i,0,d); } return aus;
}
export const overdue = (d,t=today()) => (d.typ === 'rechnung') && d.status === 'Offen' && d.faellig && d.faellig < t;
const mod97 = s => { let m = 0; for (const c of s) for (const x of (/[A-Z]/.test(c) ? String(c.charCodeAt(0)-55) : c)) m = (m*10 + Number(x)) % 97; return m; };
export const ibanOk = i => { const s = (i||'').replace(/\s/g,'').toUpperCase(); return /^(CH|LI)\d{7}[0-9A-Z]{12}$/.test(s) && mod97(s.slice(4)+s.slice(0,4)) === 1; };
export const qrIban = i => { const n = Number((i||'').replace(/\s/g,'').slice(4,9)); return n >= 30000 && n <= 31999; };
export const scor = nr => { const r = (nr||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,21); return r ? 'RF' + String(98 - mod97(r+'RF00')).padStart(2,'0') + r : ''; };
export function qrData(d,s){
  const t = totals(d,s), k = d.kunde, nr = d.typ === 'mahnung' && d.bezug || d.nr; // Erinnerung zahlt die ursprüngliche Rechnung
  const b = {currency:'CHF', creditor:{account:s.iban.replace(/\s/g,''), name:[s.firma,s.inhaber].filter(Boolean).join(', ').slice(0,70), address:s.strasse, buildingNumber:s.nr, zip:s.plz, city:s.ort, country:'CH'}, message:(worte(d).name.rechnung+' '+nr).slice(0,140)};
  if (t.total > 0) b.amount = t.total;
  if (s.referenz === 'scor' && scor(nr)) b.reference = scor(nr);
  if (k.name && k.plz && k.ort) {
    const street = k.strasse || k.postfach;
    b.debtor = {name:k.name.slice(0,70), address:(street||'').slice(0,70), zip:k.plz, city:k.ort.slice(0,35), country:(k.land||'CH').toUpperCase()};
    if (k.strasse && k.nr) b.debtor.buildingNumber = k.nr;
  }
  return b;
}
// Alles löschen ausser den Einstellungen. «geleert» merkt den Zeitpunkt: Was älter ist, kommt beim Zusammenführen mit
// anderen Geräten, Tabs oder der Datei am Speicherort nicht zurück. Das gilt auch für die Bons der Kasse.
const LISTEN = ['docs','kunden','bons','tasten'];
function ohneAlte(d,g){ const o = {...d}; for (const k of LISTEN) o[k] = (d[k] || []).filter(x => x.updated > g); o.items = Object.fromEntries(Object.entries(d.items || {}).filter(([,p]) => p.updated > g)); o.deleted = Object.fromEntries(Object.entries(d.deleted || {}).filter(([,ts]) => ts > g)); return o; }
const menge = d => LISTEN.reduce((n,k) => n + (d[k]?.length || 0),0) + Object.keys(d.items || {}).length + Object.keys(d.deleted || {}).length;
export function leere(data,g = Date.now()){ const n = menge(data), neu = data.geleert !== g; Object.assign(data,ohneAlte(data,g),{geleert:g}); return neu || menge(data) !== n; }
// Sicherungskopie von vor dem Löschen: Was darin älter ist als das Löschen, gilt erst nach der Rückfrage wieder
export const vorDemLeeren = (data,b) => !!data.geleert && [...LISTEN.flatMap(k => b[k] || []),...Object.values(b.items || {})].some(x => !x.weg && !(x.updated > data.geleert));
export function hebe(data,b){ const g = data.geleert, neu = x => x.updated > g ? x : {...x, updated:g+1}, o = {...b}; for (const k of LISTEN) o[k] = (b[k] || []).map(neu); o.items = Object.fromEntries(Object.entries(b.items || {}).map(([k,p]) => [k,neu(p)])); return o; }
// Datei nur mit den Einstellungen, zum Beispiel für ein zweites Gerät oder einen leeren Start
export const nurEinstellungen = data => ({app:'rechnungstool', v:1, nur:'einstellungen', settings:data.settings, docs:[]});
export function setzeEinstellungen(data,b){ data.settings = nachfuehren({...DEFAULTS, ...b.settings, updated:Math.max(Date.now(),(data.settings.updated || 0)+1)}); }
// Zusammenführen: pro Dokument gewinnt der neuere Stand, Löschungen bleiben erhalten
export function merge(a,b){
  if (!b || b.v !== 1 || !b.settings || !Array.isArray(b.docs)) throw Object.assign(new Error('Keine gültige Datendatei'),{name:'KeineDaten'});
  let changed = false; const g = Math.max(a.geleert || 0,b.geleert || 0); if (g) { changed = leere(a,g); b = ohneAlte(b,g); }
  const m = new Map(a.docs.map(d => [d.id,d]));
  for (const [id,ts] of Object.entries(b.deleted||{})) if (!(a.deleted[id] >= ts)) { a.deleted[id] = ts; changed = true; }
  for (const d of b.docs) {
    const x = m.get(d.id);
    if (!x) { if (!(a.deleted[d.id] >= d.updated)) { a.docs.push(structuredClone(d)); m.set(d.id,d); changed = true; } }
    else if (d.updated > x.updated) { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, structuredClone(d)); changed = true; }
  }
  a.kunden ||= []; for (const k of b.kunden || []) { const x = a.kunden.find(q => q.id === k.id);
    if (!x) { if (!(a.deleted[k.id] >= k.updated)) { a.kunden.push(structuredClone(k)); changed = true; } continue; }
    const p = {...x.personen}; if (k.updated > x.updated) { Object.assign(x,k); changed = true; }
    for (const [n,q] of Object.entries(k.personen || {})) if (!(p[n]?.am >= q.am)) { p[n] = {...q}; changed = true; } if (Object.keys(p).length) x.personen = p; } // Ansprechpersonen einzeln: Zwei Geräte können gleichzeitig neue dazunehmen
  { const n = a.kunden.length; a.kunden = a.kunden.filter(k => !(a.deleted[k.id] >= k.updated)); if (a.kunden.length !== n) changed = true; }
  // Verkäufe der Kasse werden nie einzeln gelöscht, darum kommen sie immer dazu
  a.bons ||= []; { const da = new Map(a.bons.map(x => [x.id,x])); for (const n of b.bons || []) { const x = da.get(n.id); if (!x) { a.bons.push(structuredClone(n)); changed = true; } else if (n.updated > x.updated) { Object.assign(x,structuredClone(n)); changed = true; } } }
  // Tasten der Kasse: Die neuere Fassung gilt, eine gelöschte Taste bleibt als «weg» vermerkt
  a.tasten ||= []; for (const n of b.tasten || []) { const x = a.tasten.find(q => q.id === n.id); if (!x) { a.tasten.push({...n}); changed = true; } else if (n.updated > x.updated) { Object.assign(x,n); changed = true; } }
  for (const [k,p] of Object.entries(b.items||{})) {
    const o = a.items[k], q = o?.updated >= p.updated ? o : {...p}, n = nrVon(o,p);
    if (q !== o || n && (n.nr !== o.nr || n.nrAm !== o.nrAm)) changed = true;
    a.items[k] = n ? {...q, nr:n.nr, nrAm:n.nrAm, nrHand:n.nrHand} : q;
  }
  if (nummern(a)) changed = true;
  const n = a.docs.length; a.docs = a.docs.filter(d => !(a.deleted[d.id] >= d.updated)); if (a.docs.length !== n) changed = true;
  if ((b.settings.updated||0) > (a.settings.updated||0) || (!a.settings.firma && b.settings.firma)) { a.settings = nachfuehren({...DEFAULTS, ...b.settings}); changed = true; }
  return changed;
}
// Dokumente aus einer Sicherungskopie, die hier gelöscht wurden. Zurückgeholt behalten sie ihre Nummer und gelten als neuer als das Löschen.
export const geloeschte = (a,b) => (b.docs || []).filter(d => a.deleted[d.id] >= d.updated && !a.docs.some(x => x.id === d.id));
export function hole(a,docs,b){ for (const d of docs) { a.docs.push({...structuredClone(d), updated:a.deleted[d.id]+1}); delete a.deleted[d.id];
  const k = (b.kunden || []).find(q => q.id === d.kid); if (k && !a.kunden.some(q => q.id === k.id)) { a.kunden.push({...k, updated:Math.max(k.updated,(a.deleted[k.id] || 0)+1)}); delete a.deleted[k.id]; } } }
// Adresse eines Druckers im Netz, mit oder ohne http://
export const adresseOk = v => /^(https?:\/\/)?[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?\/?$/i.test(String(v).trim());
// Was ein Feld der Einstellungen nicht annehmen kann. Leer heisst: in Ordnung.
export function pruefe(k,v){
  v = String(v ?? '').trim(); if (!v) return k === 'mwstSatz' ? 'Bitte eine Zahl eingeben, zum Beispiel 8.1.' : '';
  if (k.startsWith('tage')) return /^\d{1,3}$/.test(v) && +v <= 365 ? '' : 'Bitte nur eine Zahl bis 365 eingeben, zum Beispiel 30.';
  if (k === 'mwstSatz') { const n = parse(v); return n === null || n < 0 || n > 30 ? 'Bitte eine Zahl eingeben, zum Beispiel 8.1.' : ''; }
  if (k === 'iban') return !ibanOk(v) ? 'Diese IBAN stimmt nicht. Bitte nochmals abschreiben, sie beginnt mit CH oder LI und hat 21 Zeichen.' : qrIban(v) ? 'Das ist eine QR-IBAN. Nimm die normale IBAN deines Kontos. Sie steht auf deiner Bankkarte oder im E-Banking.' : '';
  if (k === 'bonDrucker') return adresseOk(v) ? '' : 'Die Adresse sieht so aus: 192.168.1.50.';
  if (k === 'mail') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Bitte die E-Mail-Adresse prüfen.';
  if (k === 'uid') return /^CHE[-\s]?\d{3}[.\s]?\d{3}[.\s]?\d{3}(\s*(MWST|TVA|IVA))?$/i.test(v) ? '' : 'Die Nummer sieht so aus: CHE-123.456.789.';
  return '';
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
// Positionsnummern: werden fortlaufend vergeben und bleiben fest. Von Hand gesetzte gehen vor (die neuere), sonst gilt die ältere Vergabe.
const nrVon = (o,p) => !o?.nr ? (p.nr ? p : null) : !p.nr ? o : !o.nrHand !== !p.nrHand ? (o.nrHand ? o : p) : (o.nrHand ? p.nrAm > o.nrAm : p.nrAm < o.nrAm) ? p : o;
const frei = data => String(Math.max(0,...Object.values(data.items).map(p => /^\d{1,9}$/.test(p.nr||'') ? +p.nr : 0)) + 1);
const nrKey = n => (n||'').trim().toLowerCase();
export function nummern(data){
  const live = Object.entries(data.items).filter(([,p]) => !p.weg), belegt = new Set(); let c = false;
  const rang = (a,b) => !!b[1].nrHand - !!a[1].nrHand || a[1].nrAm - b[1].nrAm || a[0].localeCompare(b[0],'de');
  for (const [,p] of live.filter(([,p]) => p.nr).sort(rang)) { const n = nrKey(p.nr); if (belegt.has(n)) { p.nr = ''; c = true; } else belegt.add(n); }
  for (const [,p] of live.filter(([,p]) => !p.nr).sort((a,b) => a[0].localeCompare(b[0],'de'))) { p.nr = frei(data); p.nrAm = Date.now(); p.nrHand = false; c = true; }
  return c;
}
export const mitNummer = (data,nr) => nrKey(nr) ? Object.values(data.items).find(p => !p.weg && nrKey(p.nr) === nrKey(nr)) : undefined;
export function setzeNummer(data,text,nr){ const p = data.items[key(text)]; if (p && nrKey(nr) && p.nr !== nr.trim()) Object.assign(p,{nr:nr.trim(), nrAm:Date.now(), nrHand:true}); }
// Suche: genaue Nummer zuerst, dann Nummer oder Text am Anfang, dann alle Wörter irgendwo im ganzen Text
export function finde(data,q){
  const w = q.toLowerCase().split(/\s+/).filter(Boolean), z = w.join(' '), l = itemList(data); if (!z) return l;
  const r = p => { const t = key(p.text), n = nrKey(p.nr); return n === z ? 0 : n.startsWith(z) ? 1 : t.startsWith(z) ? 2 : w.every(x => t.includes(x) || n === x) ? 3 : 9; };
  return l.map(p => [r(p),p]).filter(([x]) => x < 9).sort((a,b) => a[0] - b[0]).map(([,p]) => p);
}
// Positionen merken: gleicher Text = gleiche Position, der neueste Preis gilt
export const key = t => t.trim().toLowerCase().replace(/\s+/g,' ');
export function remember(data,p,ts,force,stumm){
  const text = (p.text||'').trim(); if (!text) return false; const o = data.items[key(text)];
  if (o && (o.weg ? !force : o.updated >= ts || (o.preis === p.preis && o.text === text))) return false;
  data.items[key(text)] = {...(o?.nr ? {nr:o.nr, nrAm:o.nrAm, nrHand:o.nrHand} : {}), text, preis:p.preis || (o && !o.weg ? o.preis : ''), updated:ts, ...(o?.allein && !o.weg && o.preis === p.preis && {allein:true})}; if (!stumm) nummern(data); return true;
}
export const forget = (data,text) => { data.items[key(text)] = {...data.items[key(text)], text, preis:'', weg:true, updated:Date.now()}; };
// Preis erhöhen oder senken (in Prozent, auf 5 Rappen gerundet) oder neu setzen. Ohne Preis gibt es nichts zu rechnen.
export const neuerPreis = (preis,art,z) => art === 'fest' ? r2(z).toFixed(2) : !String(preis ?? '').trim() ? '' : (Math.round(r2(num(preis) * (1 + (art === 'rauf' ? z : -z) / 100)) * 20) / 20).toFixed(2);
export function setzePreise(data,l){ for (const [text,preis] of l) { const p = data.items[key(text)]; if (!p || p.weg) continue; Object.assign(p,{preis, updated:Math.max(Date.now(),p.updated+1)}); delete p.allein; } }
// «Getrennt lassen»: diese Leistung nicht nochmals zum Zusammennehmen vorschlagen
export const allein = (data,text) => { const p = data.items[key(text)]; if (p && !p.weg) Object.assign(p,{allein:true, updated:Date.now()}); };
// Mehrere Leistungen durch eine ersetzen. Die erste gibt die Nummer, der Preis ist bei allen gleich.
export function zusammen(data,l,text){ const nr = l[0].nr, preis = l[0].preis; for (const p of l) if (key(p.text) !== key(text)) forget(data,p.text); remember(data,{text,preis},Date.now(),true); setzeNummer(data,text,nr); allein(data,text); }
// Alles seit dem Stand «vor» rückgängig machen, so dass es auch auf den anderen Geräten gilt
export function zurueck(data,vor){ const now = Date.now(); for (const [k,p] of Object.entries(data.items)) { const o = vor[k]; if (!o) { if (!p.weg) forget(data,p.text); } else if (JSON.stringify(o) !== JSON.stringify(p)) data.items[k] = {...o, updated:now, ...(o.nr !== p.nr && {nrAm:now, nrHand:true})}; } nummern(data); }
export const itemList = data => Object.values(data.items).filter(p => !p.weg).sort((a,b) => (a.nr||'').localeCompare(b.nr||'','de',{numeric:true}) || a.text.localeCompare(b.text,'de'));
// Position mit Nummer im Dokument angepasst: Sind nur die Einzelheiten anders, gilt es nur dort und die gespeicherte bleibt.
// Ist die erste Zeile anders, ist es eine neue Position und kommt in die Liste.
const titel = t => key((t || '').trim().split('\n')[0]);
export function angepasst(data,p){ const da = data.items[key(p.text || '')]; if (!p.nr || da && !da.weg) return false; const von = mitNummer(data,p.nr); return !von || titel(von.text) === titel(p.text); }
// Was schon in der Liste steht, ändert nur ein angefangenes Dokument. Sonst käme der alte Preis zurück, sobald eine alte Rechnung bezahlt wird.
// offen: dieses Dokument wird gerade bearbeitet, halb getippte Texte gehören nicht in die Liste
export function harvest(data,offen){ let c = false; const da = new Set(Object.keys(data.items)), namen = namenVon(data); for (const d of data.docs) if (T[d.typ]?.prices && !d.neu && d.id !== offen) for (const p of d.pos) if (!hatAuftrag(p.text,namen) && !angepasst(data,p) && (d.status === 'Entwurf' || !da.has(key(p.text || '')))) c = remember(data,p,d.updated,false,true) || c; const f = festeMwst(data); return nummern(data) || f || c; }
