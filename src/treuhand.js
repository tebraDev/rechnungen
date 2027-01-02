// Auswertung und Export für die Treuhand: ZIP und Excel ohne Zusatzbibliothek
import {sag} from './sprache.js';
import {imZeitraum, summen, bonSumme} from './kasse.js';
import {totals, r2, dt, usedPos, lineTotal, key} from './core.js';
export function report(docs,s,von,bis,art,bons = []){
  const inv = docs.filter(d => d.typ === 'rechnung' && d.status !== 'Entwurf').sort((a,b) => a.datum.localeCompare(b.datum) || a.nr.localeCompare(b.nr,'de',{numeric:true}));
  const row = d => { const t = totals(d,s), x = d.status === 'Storniert' ? 0 : 1; return {d, netto:x*t.netto, satz:t.satz, mwst:x*t.mwst, total:x*t.total}; }, inside = v => v && v >= von && v <= bis;
  const rows = inv.filter(d => art === 'zahlung' ? d.status === 'Bezahlt' && inside(d.bezahltAm) : inside(d.datum)).map(row);
  // offen am Stichtag: gestellt bis dahin und nicht bis dahin bezahlt
  const offen = inv.filter(d => d.datum <= bis && (d.status === 'Offen' || (d.status === 'Bezahlt' && d.bezahltAm > bis))).map(row);
  const m = new Map(); for (const r of rows) { const o = m.get(r.satz) || {satz:r.satz,n:0,netto:0,mwst:0,total:0}; o.n++; for (const k of ['netto','mwst','total']) o[k] = r2(o[k]+r[k]); m.set(r.satz,o); }
  const sum = l => l.reduce((a,r) => ({netto:r2(a.netto+r.netto), mwst:r2(a.mwst+r.mwst), total:r2(a.total+r.total)}),{netto:0,mwst:0,total:0});
  // Die Kasse zählt zum Umsatz und zur MWST dazu. Bezahlt ist dort am selben Tag, darum gilt sie bei beiden Abrechnungsarten.
  const kl = imZeitraum(bons,von,bis), kasse = {...summen(kl), rows:kl.map(b => ({d:{...b, bezahltAm:b.datum}, ...bonSumme(b)}))}, alle = new Map([...m].map(([k,o]) => [k,{...o, bons:0}]));
  for (const z of kasse.saetze) { const o = alle.get(z.satz) || {satz:z.satz, n:0, bons:0, netto:0, mwst:0, total:0}; o.bons = z.n; for (const k of ['netto','mwst','total']) o[k] = r2(o[k]+z[k]); alle.set(z.satz,o); }
  const summe = sum(rows);
  return {rows, offen, kasse, gesamt:sum([summe,kasse]), saetze:[...alle.values()].sort((a,b) => b.satz-a.satz), summe, offenSumme:sum(offen), ohneDatum:inv.filter(d => d.status === 'Bezahlt' && !d.bezahltAm)};
}
// Umsatz pro Kunde, höchster zuerst. wer(d) gibt {id, name}: Rechnungen an Bewohner zählen bei ihrer Verwaltung. Stornierte zählen nicht.
export function proKunde(r,wer){
  const m = new Map(), key = w => w.id || 'n:'+w.name.trim().toLowerCase();
  for (const q of r.rows) { if (q.d.status === 'Storniert') continue; const w = wer(q.d), k = key(w), o = m.get(k) || {...w, n:0, netto:0, offen:0, letzte:''}; o.n++; o.netto = r2(o.netto+q.netto); if (q.d.datum > o.letzte) o.letzte = q.d.datum; m.set(k,o); }
  for (const q of r.offen) { const o = m.get(key(wer(q.d))); if (o) o.offen = r2(o.offen+q.total); }
  const summe = [...m.values()].reduce((a,o) => a+o.netto,0);
  return [...m.values()].map(o => ({...o, schnitt:r2(o.netto/o.n), anteil:summe > 0 ? Math.max(0,o.netto/summe*100) : 0})).sort((a,b) => b.netto-a.netto || a.name.localeCompare(b.name,'de'));
}
// Umsatz je Monat, vom ersten bis zum letzten Monat mit Rechnungen, auch leere dazwischen
export function proMonat(r,art){
  const m = new Map(); for (const q of r.rows) { const k = (art === 'zahlung' ? q.d.bezahltAm : q.d.datum).slice(0,7); m.set(k,r2((m.get(k) || 0)+q.netto)); }
  const l = [...m.keys()].sort(), aus = []; if (!l.length) return aus; let [j,n] = l[0].split('-').map(Number);
  for (let k = l[0]; k <= l.at(-1); k = `${j}-${String(n).padStart(2,'0')}`) { aus.push({monat:k, netto:m.get(k) || 0}); if (++n > 12) { n = 1; j++; } } return aus;
}
// Umsatz je Leistung: gleiche erste Zeile gehört zusammen, Modell und Einzelheiten darunter zählen nicht. Rabatt und MWST sind abgezogen.
export function proLeistung(r){
  const m = new Map(); for (const q of r.rows) { if (q.d.status === 'Storniert') continue; const l = usedPos(q.d), sub = l.reduce((a,p) => a+lineTotal(p),0), f = sub ? q.netto/sub : 0, da = new Set();
    for (const p of l) { const name = (p.text || '').trim().split('\n')[0], k = key(name); if (!k) continue; const o = m.get(k) || {name, n:0, netto:0}; if (!da.has(k)) { o.n += q.netto < 0 ? -1 : 1; da.add(k); } o.netto += lineTotal(p)*f; m.set(k,o); } }
  return [...m.values()].map(o => ({...o, netto:r2(o.netto)})).filter(o => o.n || o.netto).sort((a,b) => b.netto-a.netto || a.name.localeCompare(b.name,'de'));
}
// Wie viele Tage es bis zur Zahlung dauert. null, wenn bei keiner Rechnung ein Zahlungsdatum steht.
export function zahlTage(r){ const l = r.rows.filter(q => q.d.status === 'Bezahlt' && q.d.bezahltAm >= q.d.datum).map(q => (Date.parse(q.d.bezahltAm)-Date.parse(q.d.datum))/864e5); return l.length ? {n:l.length, tage:Math.round(l.reduce((a,b) => a+b,0)/l.length)} : null; }
const CRC = Array.from({length:256},(_,n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = u => { let c = ~0; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files,type = 'application/zip'){
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0, dl = 0; const now = new Date(), time = now.getHours()<<11 | now.getMinutes()<<5, date = (now.getFullYear()-1980)<<9 | (now.getMonth()+1)<<5 | now.getDate();
  for (const f of files) { const n = enc.encode(f.name), u = typeof f.data === 'string' ? enc.encode(f.data) : f.data, c = crc(u);
    const h = (sig,extra) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let p = 0; const w16 = v => { b.setUint16(p,v,true); p += 2; }, w32 = v => { b.setUint32(p,v,true); p += 4; }; w32(sig); if (extra) w16(20); w16(20); w16(0x800); w16(0); w16(time); w16(date); w32(c); w32(u.length); w32(u.length); w16(n.length); w16(0); if (extra) { w16(0); w16(0); w16(0); w32(0); w32(off); } return new Uint8Array(b.buffer); };
    const l = h(0x04034b50), d = h(0x02014b50,true); parts.push(l,n,u); dir.push(d,n); dl += d.length+n.length; off += l.length+n.length+u.length; }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,dl,true); e.setUint32(16,off,true);
  return new Blob([...parts,...dir,e.buffer],{type});
}
const x = s => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const col = i => String.fromCharCode(65+i), serial = iso => Math.round((Date.parse(iso+'T00:00:00Z') - Date.UTC(1899,11,30))/864e5);
// Zellen: Text, Zahl, {d:'2027-01-15'} Datum, {b:Text|Zahl} fett, {f:Formel,v:Wert} Summe
function sheet(rows,widths,head){
  const cell = (v,ref) => { if (v === '' || v === null || v === undefined) return ''; if (v.d !== undefined) return v.d ? `<c r="${ref}" s="2"><v>${serial(v.d)}</v></c>` : ''; if (v.f) return `<c r="${ref}" s="4"><f>${x(v.f)}</f><v>${v.v}</v></c>`; const b = v.b !== undefined, w = b ? v.b : v; return typeof w === 'number' ? `<c r="${ref}" s="${b ? 4 : 3}"><v>${w}</v></c>` : `<c r="${ref}" t="inlineStr" s="${b ? 1 : 0}"><is><t xml:space="preserve">${x(w)}</t></is></c>`; };
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0">${head ? `<pane ySplit="${head}" topLeftCell="A${head+1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews><cols>${widths.map((w,i) => `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r,i) => `<row r="${i+1}">${r.map((v,j) => cell(v,col(j)+(i+1))).join('')}</row>`).join('')}</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}
export function excel(r,s,von,bis,art,kunden = []){
  const firma = [s.firma,s.inhaber].filter(Boolean).join(', '), zeit = `${dt(von)} bis ${dt(bis)}`, H = a => a.map(b => ({b}));
  const kd = d => [d.kunde.name,(d.kunde.zusatz||'').split('\n')[0]].filter(Boolean).join(', ');
  const total = (n,c,v) => n ? {f:`SUM(${c}5:${c}${4+n})`,v} : {b:0};
  const list = (title,rows,sum) => [[{b:title}],[firma+', '+zeit],[],H(['Nummer','Datum','Leistung','Kunde','Ort','Netto CHF','MWST %','MWST CHF','Total CHF','Status','Fällig','Bezahlt am']),
    ...rows.map(q => [q.d.nr,{d:q.d.datum},{d:q.d.leistung},kd(q.d),q.d.kunde.ort,q.netto,q.satz,q.mwst,q.total,sag(q.d.status),{d:q.d.faellig},{d:q.d.bezahltAm||''}]),
    [{b:'Total'},'','','','',total(rows.length,'F',sum.netto),'',total(rows.length,'H',sum.mwst),total(rows.length,'I',sum.total)]];
  const W = [13,12,12,44,16,13,9,12,13,11,12,12];
  const sheets = [['Rechnungen',list('Rechnungsjournal',r.rows,r.summe),W,4],['MWST',[[{b:'MWST-Übersicht'}],[firma+', '+zeit],[art === 'zahlung' ? 'Nach Zahlungseingang (vereinnahmt)' : 'Nach Rechnungsdatum (vereinbart)'],[],H(['MWST-Satz %','Rechnungen','Kassenbons','Netto CHF','MWST CHF','Total CHF']),...r.saetze.map(q => [q.satz,String(q.n),String(q.bons),q.netto,q.mwst,q.total]),[{b:'Total'},'','',{b:r.gesamt.netto},{b:r.gesamt.mwst},{b:r.gesamt.total}]],[34,12,12,14,14,14],0],['Kunden',[[{b:'Umsatz pro Kunde'}],[firma+', '+zeit],[],H(['Kunde','Rechnungen','Umsatz exkl. MWST','Anteil %','Durchschnitt CHF','Offen CHF','Letzte Rechnung']),...kunden.map(k => [k.name || 'Ohne Kunde',String(k.n),k.netto,r2(k.anteil),k.schnitt,k.offen,{d:k.letzte}])],[44,12,18,11,17,13,16],4],['Offene Posten',list('Offene Posten per '+dt(bis),r.offen,r.offenSumme),W,4],...(r.kasse.n ? [['Kasse',[[{b:'Kasse'}],[firma+', '+zeit],[],H(['Bon','Datum','Zeit','Verkauft','Zahlungsart','Netto CHF','MWST %','MWST CHF','Total CHF']),
    ...r.kasse.rows.map(q => [q.d.nr,{d:q.d.datum},q.d.zeit,q.d.zu ? `Storno zu ${q.d.zu}` : q.d.pos.map(p => p.text.split('\n')[0]).join(', '),sag(q.d.zahlart),q.netto,q.satz,q.mwst,q.total]),[{b:'Total'},'','','','',total(r.kasse.n,'F',r.kasse.netto),'',total(r.kasse.n,'H',r.kasse.mwst),total(r.kasse.n,'I',r.kasse.total)],
    [],H(['Zahlungsart','Bons','Total CHF']),...r.kasse.arten.filter(a => a.n).map(a => [sag(a.art),String(a.n),a.total])],[13,12,9,44,13,13,9,12,13],4]] : [])];
  return mappe(sheets);
}
// Excel-Datei aus Blättern: [Name, Zeilen, Spaltenbreiten, feste Zeilen oben]
export function mappe(sheets){
  const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip([{name:'[Content_Types].xml',data:`${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/>${sheets.map((_,i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${ct}worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',data:`${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',data:`${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((q,i) => `<sheet name="${q[0]}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',data:`${X}<Relationships xmlns="${P}/relationships">${sheets.map((_,i) => `<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${R}/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',data:`${X}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>`},
    ...sheets.map((q,i) => ({name:`xl/worksheets/sheet${i+1}.xml`,data:sheet(q[1],q[2],q[3])}))],ct+'sheet');
}
