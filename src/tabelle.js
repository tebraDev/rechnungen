// Liest Kunden, Leistungen und Rechnungen aus Excel (.xlsx) und CSV. Welche Spalte was ist, steht in der Titelzeile.
// Alles läuft lokal im Browser. Dazu die Beispieldateien, die das Tool zum Herunterladen anbietet.
import {parse, r2, num, T, addDays, today} from './core.js';
import {unzip} from './word.js';
import {zeilen, dekodiere} from './bank.js';
import {mappe} from './treuhand.js';
import {landCode} from './kunden.js';
import {sag} from './sprache.js';

export const TABELLE = /\.(xlsx|xlsm|xls|csv|tsv|txt|ods|numbers)$/i;
// Titel ohne Zeichen und Zusätze: «Preis inkl. MWST (CHF)» wird «preis»
const roh = s => String(s ?? '').toLowerCase().replace(/ß/g,'ss').replace(/[éèê]/g,'e');
const glatt = s => roh(s).replace(/\b(inkl|exkl|incl|excl|zzgl|inklusive|exklusive|including|excluding|ohne|mit|in)\b\.?|\b(mwst|mehrwertsteuer|vat|tva|ttc|ht)\b\.?|\b(chf|fr|sfr)\b\.?/g,'').replace(/[^a-z0-9äöü]/g,'');
const ohneMwst = s => /\b(exkl|excl|excluding|exklusive|zzgl|netto|net|ht)\b|\b(ohne|before) (mwst|mehrwertsteuer|vat)|^netto/.test(roh(s));
const NR = '(nr|nummer|no|number)', ADRESSE = {
  plzort:/^(plz(und)?(ort|stadt|wohnort)|postleitzahlort|zip(code)?city|postcode(city|town)|npa(lieu|localite))$/, plz:/^(plz|postleitzahl|zip|zipcode|postcode|postalcode|npa)$/, ort:/^(ort|ortschaft|wohnort|stadt|city|town|lieu|localite)$/,
  strasse:/^(strasse|str|strasse(und)?(haus)?(nr|nummer)|adresse1?|anschrift|street|streetaddress|streetandnumber|address(line)?1?|rue)$/, haus:/^(haus(nr|nummer)|(house|street|building)(no|number))$/, postfach:/^(postfach|pobox)$/, land:/^(land|country|pays)$/,
  zusatz:/^(zusatz|adresszusatz|abteilung|name2|adresse2|address(line)?2|department|addition|additionalline)$/, mail:/^(mail|email|emailadresse|mailadresse|emailaddress)$/,
  ref:/^(ansprechperson(en)?|ansprechpartner(in)?|kontakt(person)?|ihre?ref(erenz)?|zuhanden|zh|zhd|contact(person|name|s)?)$/,
  zu:/^(gehörtzu|(zuständige)?(haus|liegenschafts)?verwaltung|belongsto|(property)?manag(er|ement)|propertymanagement)$/ };
const FELD = {
  kunden:{kdnr:new RegExp(`^(kunden?${NR}|kd${NR}|customer(id|${NR})|id)$`), firma:/^(firma|firmenname|unternehmen|organisation|company(name)?|customer(name)?|kunden?|kundenname|name(oder)?firma|firma(oder)?name|name(or)?company|societe)$/, vorname:/^(vorname|firstname|givenname|prenom)$/, name:/^(name|nachname|familienname|lastname|surname|familyname|nom)$/, anrede:/^(anrede|salutation|title)$/, ...ADRESSE},
  leistungen:{nr:new RegExp(`^(${NR}|(artikel|art|leistungs?|produkt|listen|positions?|pos|item|article|product|service)${NR}|pos|position|code|sku)$`), text:/^(bezeichnung|leistung(en)?|artikel(bezeichnung|name)?|produkt(name|bezeichnung)?|service|item|product(name)?|article|name|text|wasmachstoderlieferstdu)$/, detail:/^(beschreibung|details?|einzelheiten|zusatz|zusatztext|langtext|description)$/, preis:/^((einzel|stück|verkaufs?|vk|netto|brutto|einheits|standard)?preis|ansatz|betrag|(unit|sales|net|gross)?price|rate|prix)$/},
  rechnungen:{nr:new RegExp(`^((rechnungs?|beleg|dokument|dok|offert(en)?|angebots?|invoice|quote|document)${NR}|rechnung|beleg|invoice|${NR})$`), art:/^(art|typ|type|(beleg|dokument|dokumenten)(art|typ)|documenttype)$/, datum:/^(datum|(rechnungs?|beleg|dokument|offert|ausstellungs)datum|date|(invoice|issue|document)date)$/,
    faellig:/^(fällig(am|keit|keitsdatum)?|zahlbarbis|gültigbis|due(date)?|payableby|validuntil)$/, leistung:/^((leistungs?|liefer|ausführungs)datum|(arbeit)?ausgeführt(am)?|servicedate|dateofservice|deliverydate|workdoneon)$/, bezahlt:/^(bezahlt(am)?|zahlungsdatum|zahlungseingang|zahlung(am)?|paid(on|date)?|paymentdate|datepaid)$/, status:/^(status|zustand|state)$/,
    kdnr:new RegExp(`^(kunden?${NR}|kd${NR}|customer(id|${NR}))$`), firma:/^(kunden?|kundenname|firma|firmenname|name|name(oder)?firma|empfänger|rechnungan|customer(name)?|company(name)?|name(or)?company|client|billto)$/, ...ADRESSE, objekt:/^(objekt|objektadresse|kommission|projekt|wooderwofür|site|property|project|whereorwhatfor)$/,
    text:/^(bezeichnung|leistung(en)?|beschreibung|artikel|position(en)?|text|betreff|service|item|description|subject)$/, menge:/^(menge|anzahl|stück|stk|quantity|qty)$/, einheit:/^(einheit|unit)$/, preis:/^((einzel|stück|einheits)preis|preis|ansatz|(unit)?price|rate)$/, total:/^(total|betrag|summe|gesamt(betrag|total|summe)?|rechnungs(betrag|total|summe)|totalbetrag|endbetrag|brutto(betrag)?|netto(betrag)?|(total|invoice|net|gross)?amount|(invoice|grand)total)$/, bemerkung:/^(bemerkung(en)?|notiz(en)?|kommentar|notes?|comments?|remarks?)$/},
};
// Welche Spalte zu welchem Feld gehört. «Nr.» gleich nach der Strasse ist die Hausnummer.
function spalten(kopf,art){
  const k = kopf.map(glatt), aus = {}, weg = new Set(), nimm = (f,i) => { aus[f] = i; weg.add(i); };
  if (art !== 'leistungen') { const i = k.findIndex((s,i) => i && /^(nr|no|nummer|number)$/.test(s) && /^(strasse|str|street|rue|adresse|address)$/.test(k[i-1])); if (i > 0) nimm('haus',i); }
  for (const [f,re] of Object.entries(FELD[art])) { if (f in aus) continue; const l = k.map((s,i) => i).filter(i => k[i] && !weg.has(i) && re.test(k[i])); if (!l.length) continue;
    // Gibt es den Preis mit und ohne MWST, gilt der mit
    nimm(f,/^(preis|total)$/.test(f) ? l.find(i => !ohneMwst(kopf[i])) ?? l[0] : f === 'nr' ? l.find(i => !/^(nr|no|nummer|number)$/.test(k[i])) ?? l[0] : l[0]); }
  if (art === 'kunden' && !('kdnr' in aus)) { const i = k.findIndex((s,i) => !weg.has(i) && /^(nr|no|nummer|number)$/.test(s)); if (i >= 0) nimm('kdnr',i); }
  if (art === 'leistungen' && !('text' in aus) && 'detail' in aus) { aus.text = aus.detail; delete aus.detail; const i = k.findIndex((s,i) => !weg.has(i) && FELD.leistungen.detail.test(s)); if (i >= 0) nimm('detail',i); }
  return aus;
}
const hat = (s,...l) => l.some(f => f in s);
// Was für eine Tabelle ist das? Rechnungen haben ein Datum oder ausdrücklich eine Rechnungsnummer, Kunden eine Adresse, Leistungen einen Text mit Preis.
function erkenne(kopf,name){
  const r = spalten(kopf,'rechnungen'), k = spalten(kopf,'kunden'), l = spalten(kopf,'leistungen'), wort = glatt(name);
  if (hat(r,'nr') && hat(r,'datum') && hat(r,'total','preis','firma','text') || hat(r,'nr') && /^(rechnung|invoice|beleg)/.test(glatt(kopf[r.nr])) && hat(r,'total','preis')) return ['rechnungen',r];
  const kunde = hat(k,'firma','name','vorname') && !hat(r,'preis','total') && (hat(k,'plz','ort','plzort','strasse','mail','vorname','ref','zu','kdnr') || 'firma' in k || /kunde|customer|adress|kontakt/.test(wort)), leistung = 'text' in l && (hat(l,'preis') || !/^name$/.test(glatt(kopf[l.text])));
  return kunde ? ['kunden',k] : leistung ? ['leistungen',l] : hat(k,'name') ? ['kunden',k] : null;
}
const TAG = s => { let m = s.match(/^(\d{4})-(\d\d?)-(\d\d?)/), j, mo, t; if (m) [,j,mo,t] = m; else { m = s.match(/^(\d{1,2})[./-]\s*(\d{1,2})[./-]\s*(\d{4}|\d\d)(?!\d)/); if (!m) return ''; [,t,mo,j] = m; if (j.length === 2) j = '20'+j; }
  const d = `${j}-${mo.padStart(2,'0')}-${t.padStart(2,'0')}`, x = new Date(d+'T00:00:00Z'); return !isNaN(x) && x.toISOString().slice(0,10) === d ? d : ''; };
const betrag = s => { const n = parse(s.replace(/\s*(CHF|Fr\.?)\s*$/i,'')); return !s || n === null ? '' : r2(n).toFixed(2); };
// «1.200» ist in einer CSV-Datei ein Betrag mit drei Stellen nach dem Punkt oder ein Tausender
const dreistellig = s => /^\D*[1-9]\d{0,2}[.,]\d{3}$/.test(s);
const adresse = z => {
  const a = {zusatz:z('zusatz'), strasse:z('strasse').replace(/\s*\n\s*/g,', '), nr:z('haus'), postfach:z('postfach'), plz:z('plz').replace(/^CH-?\s*/i,''), ort:z('ort'), land:landCode(z('land'))}; let m;
  if (!a.plz && !a.ort && (m = z('plzort').match(/^(?:[A-Z]{1,2}-)?(\d{4,5})\s+(.+)$/))) [,a.plz,a.ort] = m; else if (!a.ort && z('plzort')) a.ort = z('plzort');
  if (!a.plz && !a.ort && (m = a.strasse.match(/^(.*?),\s*(?:CH-)?(\d{4,5})\s+([^,]+)$/))) [,a.strasse,a.plz,a.ort] = m;
  if (!a.nr && (m = a.strasse.match(/^(.*\p{L}\.?)\s+(\d+\s?[a-zA-Z]?(?:[-/]\d+\s?[a-zA-Z]?)?)$/u))) [,a.strasse,a.nr] = m;
  return a; };
const leute = s => s.split(/[\n;]/).map(x => x.trim()).filter(Boolean);
function kunde(z){
  const person = [z('vorname'),z('name')].filter(Boolean).join(' '), anrede = /^(frau|herrn?|mrs|mr|ms)\.?$/i.test(z('anrede')) ? z('anrede').replace(/^herrn$/i,'Herr') : '', firma = z('firma');
  return {...adresse(z), name:firma || person, ref:[...(firma && person && person !== firma ? [[anrede,person].filter(Boolean).join(' ')] : []),...leute(z('ref'))], mail:z('mail').replace(/^mailto:/i,''), zu:z('zu'), kdnr:z('kdnr')};
}
const ART = [[/^(offerte|angebot|kostenvoranschlag|quote|quotation|estimate)/,'offerte'],[/^(auftrag|order)/,'auftrag'],[/^(lieferschein|delivery)/,'lieferschein'],[/^(mahnung|zahlungserinnerung|(payment)?reminder)/,'mahnung'],[/^(rechnung|faktura|invoice|$)/,'rechnung']];
const STATUS = [[/^(unbezahlt|nichtbezahlt|offen|ausstehend|überfällig|gesendet|verschickt|versendet|nein|no|open|unpaid|notpaid|overdue|sent|outstanding)/,'Offen'],[/^(bezahlt|beglichen|ja|yes|x$|paid|settled)/,'Bezahlt'],[/^(storniert|storno|annulliert|cancel+ed|void)/,'Storniert'],[/^(angenommen|akzeptiert|accepted)/,'Angenommen'],[/^(abgelehnt|absage|declined|rejected)/,'Abgelehnt'],[/^(erledigt|geliefert|done|delivered|completed)/,'Erledigt']];
const von = (l,s) => l.find(([re]) => re.test(glatt(s)))?.[1];
function rechnungen(reihen,name,ohne,gleichArt){
  const m = new Map(); let last = null;
  for (const z of reihen) { const nr = z('nr'), text = z('text'); if (/^(total|summe|gesamt)/i.test(nr) || !nr && /^(total|summe|gesamt)/i.test(text)) continue;
    // Zeile ohne eigene Nummer, Datum und Kunde: weitere Leistung zur Rechnung darüber
    let d = !nr && !z('datum') && !z('firma') && last; if (!d) { const typ = von(ART,z('art')) || 'rechnung', k = nr ? typ+nr.toLowerCase() : Symbol(); d = m.get(k); if (!d) m.set(k,d = {name, typ, nr, datum:'', leistung:'', faellig:'', bezahltAm:'', status:'', ref:'', objekt:'', vermerk:'', kunde:null, zeilen:[], ohne, gleichArt}); } last = d;
    const am = TAG(z('bezahlt')), s = z('status'), neu = {datum:TAG(z('datum')), leistung:TAG(z('leistung')), faellig:TAG(z('faellig')), bezahltAm:am, status:s ? von(STATUS,s) || '' : am ? 'Bezahlt' : z('bezahlt') ? von(STATUS,z('bezahlt')) || '' : '', ref:leute(z('ref'))[0] || '', objekt:z('objekt').replace(/\s*\n\s*/g,', '), vermerk:z('bemerkung')};
    for (const [f,v] of Object.entries(neu)) if (!d[f]) d[f] = v; if (!d.kunde?.name && z('firma') || !d.kunde) d.kunde = kunde(z);
    d.zeilen.push({text, menge:z('menge'), einheit:z('einheit'), preis:betrag(z('preis')), total:betrag(z('total')), drei:dreistellig(z('preis')) || dreistellig(z('total'))}); }
  return [...m.values()].map(d => { const l = d.zeilen; delete d.zeilen; d.stated = null; d.drei = l.some(q => q.drei); const tot = l.filter(q => q.total), gleich = l.length > 1 && tot.length === l.length && tot.every(q => q.total === tot[0].total), ohne = l.every(q => !q.preis);
    d.pos = []; const nurEins = ohne && tot.length === 1 && l.length > 1; // mehrere Zeilen, aber nur ein Total für alles
    if (!nurEins) for (const q of l) { if (!q.preis && !q.total) { if (q.text && d.pos.length) d.pos.at(-1).text += '\n'+q.text; continue; } if (!q.text && l.length === 1) continue;
      const n = parse(q.menge), ok = n !== null && n !== 0; d.pos.push({text:q.text || 'Ohne Bezeichnung', menge:ok ? q.menge : '1', einheit:q.einheit, preis:q.preis || r2(num(q.total)/(ok ? n : 1)).toFixed(2)}); }
    const summe = r2(d.pos.reduce((a,p) => a + r2(num(p.menge)*num(p.preis)),0)), alle = r2(tot.reduce((a,q) => a + num(q.total),0));
    if (tot.length) d.stated = tot.length === 1 || gleich && (summe === num(tot[0].total) || !ohne) ? num(tot[0].total) : alle;
    if (gleich && Math.abs(alle - summe) < .06) d.stated = alle; if (gleich && ohne) d.unklar = true;
    if (!d.pos.length && d.stated !== null) { d.nurTotal = true; d.pos = [{text:l.map(q => q.text).filter(Boolean).join('\n') || `Gemäss ${T[d.typ].name} ${d.nr}`, menge:'1', preis:d.stated.toFixed(2)}]; }
    d.status = T[d.typ] && (d.typ === 'rechnung' ? /^(Offen|Bezahlt|Storniert)$/ : d.typ === 'offerte' ? /^(Offen|Angenommen|Abgelehnt)$/ : /^(Offen|Erledigt)$/).test(d.status) ? d.status : ''; if (d.status !== 'Bezahlt') d.bezahltAm = ''; return d; });
}
/* ---- Excel lesen ---- */
const holeAlle = (e,n) => [...e.getElementsByTagNameNS('*',n)], xml = s => { const x = new DOMParser().parseFromString(s,'application/xml'); if (x.getElementsByTagName('parsererror').length) throw new Error('nicht lesbar'); return x; };
const rid = e => [...e.attributes].find(a => a.localName === 'id' && a.prefix)?.value, textVon = e => holeAlle(e,'t').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
const istDatum = f => /[dmyj]/i.test(f.replace(/"[^"]*"|\[[^\]]*\]|\\./g,'')) && !/general|standard/i.test(f);
async function leseExcel(buf){
  const teil = async n => { try { return xml(await unzip(buf,n)); } catch { return null; } };
  const wb = await teil('xl/workbook.xml'); if (!wb) throw new Error('keine Excel-Datei. Bitte als .xlsx oder CSV speichern');
  const rel = new Map(holeAlle(await teil('xl/_rels/workbook.xml.rels') || wb,'Relationship').map(r => [r.getAttribute('Id'),r.getAttribute('Target').replace(/^\/?(xl\/)?/,'xl/')])), ss = await teil('xl/sharedStrings.xml'), worte = ss ? holeAlle(ss,'si').map(textVon) : [];
  const st = await teil('xl/styles.xml'), eigen = new Map(st ? holeAlle(st,'numFmt').map(f => [+f.getAttribute('numFmtId'),f.getAttribute('formatCode') || '']) : []), xfs = st ? holeAlle(holeAlle(st,'cellXfs')[0] || st,'xf').map(f => +f.getAttribute('numFmtId')) : [];
  const ab1904 = /^(1|true)$/.test(holeAlle(wb,'workbookPr')[0]?.getAttribute('date1904') || ''), aus = [];
  for (const s of holeAlle(wb,'sheet')) { if (/hidden/i.test(s.getAttribute('state') || '')) continue; const x = await teil(rel.get(rid(s))); if (!x) continue; const z = [];
    for (const r of holeAlle(x,'row')) { const reihe = []; let i = 0;
      for (const c of holeAlle(r,'c')) { const b = (c.getAttribute('r') || '').match(/^[A-Z]+/)?.[0]; if (b) i = [...b].reduce((a,q) => a*26 + q.charCodeAt(0)-64,0) - 1;
        const t = c.getAttribute('t'), v = holeAlle(c,'v')[0]?.textContent ?? '', f = xfs[+c.getAttribute('s')] || 0, fmt = eigen.get(f); let w = t === 's' ? worte[+v] ?? '' : t === 'inlineStr' ? textVon(c) : t === 'e' ? '' : t === 'b' ? (v === '1' ? 'ja' : 'nein') : v;
        if (!t || t === 'n') if (w && Number.isFinite(+w)) { if (f >= 14 && f <= 17 || f === 22 || fmt && istDatum(fmt)) w = addDays(ab1904 ? '1904-01-01' : '1899-12-30',Math.floor(+w)); else { w = String(+(+w).toPrecision(12)); if (/^0+$/.test(fmt || '')) w = w.padStart(fmt.length,'0'); } }
        reihe[i++] = w.replace(/\r/g,'').trim(); }
      z.push(Array.from(reihe,q => q ?? '')); }
    aus.push({blatt:s.getAttribute('name') || '', z}); }
  return aus;
}
// Excel am Mac speichert CSV teils in einer eigenen Schrift, dort ist ü ein anderes Zeichen
function csvText(b){ const t = dekodiere(b); if (!/[\u2030\u0160\u0161\u0178\u20ac\u2026\u2020]/.test(t)) return t; const u = new Uint8Array(b), n = l => u.reduce((a,c) => a + l.includes(c),0);
  try { new TextDecoder('utf-8',{fatal:true}).decode(b); return t; } catch { return n([0x80,0x85,0x86,0x8a,0x9a,0x9f]) > n([0xc4,0xd6,0xdc,0xe4,0xf6,0xfc]) ? new TextDecoder('macintosh').decode(b) : t; } }
const titelzeile = (z,name) => { for (let i = 0; i < Math.min(z.length,20); i++) { const a = z[i].filter(Boolean).length && erkenne(z[i],name); if (a) return {i, art:a[0], s:a[1], n:Object.keys(a[1]).length}; } return null; };
// Ergebnis je Blatt: Art, Einträge und unbekannte Spalten. «ohne» heisst: Die Preise sind laut Titel ohne MWST.
export async function leseTabelle(f){
  const b = await f.arrayBuffer(), k = new TextDecoder('latin1').decode(b.slice(0,8)), base = f.name.replace(/\.\w+$/,''); let l;
  if (k.startsWith('\xd0\xcf\x11\xe0')) throw new Error('altes Excel-Format. Bitte in Excel als .xlsx speichern');
  if (k.startsWith('%PDF')) throw new Error('PDF-Datei. Das Tool liest Excel (.xlsx) und CSV');
  if (k.startsWith('PK')) l = await leseExcel(b);
  else { const t = csvText(b).replace(/^\uFEFF/,''), c = [';',',','\t'].map(s => { const z = zeilen(t,s); return {z, n:titelzeile(z,base)?.n || 0}; }).sort((a,b) => b.n - a.n); l = [{blatt:'', z:c[0].z}]; }
  const aus = [], name = f.name, leer = l.every(q => !q.z.some(r => r.some(Boolean)));
  for (const {blatt,z} of l) { const q = titelzeile(z,blatt || base); if (!q) continue; const kopf = z[q.i], benutzt = new Set(Object.values(q.s)), reihen = z.slice(q.i+1).filter(r => r.some(Boolean)).map(r => f => (r[q.s[f]] ?? '').trim());
    const fremd = kopf.filter((c,i) => c && !benutzt.has(i) && z.slice(q.i+1).some(r => r[i])).map(c => c.replace(/\s+/g,' ')), ex = f => f in q.s && ohneMwst(kopf[q.s[f]]), ohne = 'preis' in q.s ? ex('preis') : ex('total'), gleichArt = !('preis' in q.s && 'total' in q.s) || ex('preis') === ex('total');
    aus.push({art:q.art, name, fremd, l:q.art === 'rechnungen' ? rechnungen(reihen,name,ohne,gleichArt) : q.art === 'kunden' ? reihen.map(kunde).filter(x => x.name || x.ort || x.strasse || x.mail) : reihen.filter(z => z('text') || z('detail')).map(z => ({nr:z('nr'), text:[z('text'),z('detail')].filter((x,i,a) => x && a.indexOf(x) === i).join('\n').split('\n').map(x => x.trim()).filter(Boolean).join('\n'), ohne, preis:betrag(z('preis')), falsch:!!z('preis') && !betrag(z('preis')) ? z('preis') : '', drei:dreistellig(z('preis'))}))}); }
  if (!aus.length) throw new Error(leer ? 'die Datei ist leer' : 'keine bekannten Spaltentitel gefunden. In der ersten Zeile müssen Titel stehen wie in der Beispieldatei');
  return aus;
}
/* ---- Beispieldateien ---- */
export const BLATT = {kunden:'Kunden', leistungen:'Leistungen', rechnungen:'Rechnungen'};
// Alle Angaben sind erfunden. Das Jahr passt zum heutigen Tag.
export function beispiel(art){
  const j = +today().slice(0,4)-1, tag = t => ({d:`${j}-${t}`});
  return {
    kunden:[['Name oder Firma','Ansprechperson','E-Mail','Zusatz','Strasse','Nr.','PLZ','Ort','Gehört zu'],['Muster AG','Frau Keller','info@example.ch','Abteilung Unterhalt','Industriestrasse','12','6000','Musterwil',''],['Verwaltung Sonnmatt AG','Herr Vogel','verwaltung@example.ch','','Bahnhofstrasse','3','6000','Musterwil',''],['Familie Beispiel','','','','Lindenstrasse','8a','6010','Beispielwil','Verwaltung Sonnmatt AG']],
    leistungen:[['Nummer','Bezeichnung','Einzelheiten','Preis inkl. MWST'],['1','Arbeitsstunde','',120],['2','Anfahrt','Pauschale bis 20 km',45],['3','Kleinmaterial','',15.5]],
    rechnungen:[['Art','Nummer','Datum','Kunde','Bezeichnung','Menge','Einheit','Preis inkl. MWST','Status','Bezahlt am'],['Rechnung',`${String(j).slice(2)}-0041`,tag('11-12'),'Muster AG','Arbeitsstunde',3,sag('Std.'),120,sag('Bezahlt'),tag('12-02')],['Rechnung',`${String(j).slice(2)}-0041`,tag('11-12'),'Muster AG','Anfahrt',1,'',45,sag('Bezahlt'),tag('12-02')],['Rechnung',`${String(j).slice(2)}-0042`,tag('12-18'),'Familie Beispiel','Kleinmaterial',2,sag('Stück'),15.5,sag('Offen'),'']],
  }[art];
}
const punkt = d => d.slice(8)+'.'+d.slice(5,7)+'.'+d.slice(0,4);
export const zelle = v => v?.d ? punkt(v.d) : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v ?? '');
// Strichpunkt und BOM: So öffnet Excel die Datei in der Schweiz mit einem Doppelklick richtig
export const beispielCsv = art => new Blob(['\uFEFF'+beispiel(art).map(r => r.map(v => { const s = zelle(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; }).join(';')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
export const beispielExcel = () => mappe(Object.keys(BLATT).map(a => { const [k,...r] = beispiel(a), i = k.length; return [BLATT[a],[k.map(b => ({b})),...r],Array.from({length:i},(_,n) => Math.max(11,...[k,...r].map(z => zelle(z[n]).length+3))),1]; }));
