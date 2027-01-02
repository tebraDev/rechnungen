// Erfundene Daten für die Demo. Alle Daten hängen vom heutigen Tag ab, damit offene und überfällige Rechnungen immer passen.
import {EN} from './sprache.js';
import {endung} from './dokumentsprache.js';
import {abgleich, setze} from './kunden.js';
import {bonNummer, korbTotal} from './kasse.js';
import {empty, addDays, today, nextNumber, harvest, overdue, totals, scor} from './core.js';
// Alles steckt in Funktionen, damit esbuild es aus dem richtigen Tool ganz weglässt.
function vorlage(){
const K = [
  ['Verwaltung Sonnmatt AG','Abteilung Unterhalt','Bahnhofstrasse','14','6002','Musterlingen','Frau Keller'],
  ['Restaurant Beispielhof','','Dorfplatz','3','6010','Beispielwil','Herr Amstutz'],
  ['Gemeinde Musterwil','Liegenschaften','Rathausgasse','1','4999','Musterwil','Herr Vogel'],
  ['Familie Beispiel','','Seeweg','22','6005','Musterlingen',''],
  ['Praxis Dr. Muster','','Lindenstrasse','8','6003','Musterlingen','Frau Dr. Muster'],
  ['Schreinerei Probst & Söhne','','Industriestrasse','41','6020','Beispielwil','Herr Probst'],
  ['Lea Beispiel','','Seeweg','10','6005','Musterlingen',''],
].map(([name,zusatz,strasse,nr,plz,ort,ref]) => ({ref, kunde:{name,zusatz,strasse,nr,postfach:'',plz,ort,land:'CH'}}));
const P = {
  zyl:['Sicherheitszylinder ersetzt\nInklusive 3 Schlüssel','148.00'], sch:['Schlüssel nachgemacht\nNach Muster','18.50'], mon:['Montage vor Ort\nPro Stunde','110.00'], weg:['Anfahrt','45.00'],
  oeff:['Türöffnung\nOhne Beschädigung','190.00'], gar:['Türschliesser montiert\nInklusive Einstellung','285.00'], bri:['Briefkastenschloss ersetzt','62.00'], sch2:['Türschild graviert\nAluminium, 120 × 40 mm','54.00'],
  anl:['Schliessanlage geplant und geliefert\n12 Zylinder, 36 Schlüssel\nInklusive Schliessplan','2480.00'], war:['Wartung Eingangstüre\nReinigen, schmieren, einstellen','95.00'],
};
const pos = (...l) => l.map(([k,menge = 1,preis]) => ({text:P[k][0], menge:String(menge), preis:preis || P[k][1]}));
// [Art, Kunde, vor wie vielen Tagen, Status, Objekt, Positionen, Zusatzangaben]
const D = [
  ['rechnung',2,395,'Bezahlt','Schulhaus Dorf, Eingang Süd',pos(['gar'],['mon',2],['weg'])], ['rechnung',6,352,'Bezahlt','Seeweg 10, Wohnung 4',pos(['zyl'],['weg'])],
  ['rechnung',4,318,'Bezahlt','Praxisräume',pos(['zyl',3],['mon',1.5],['weg'])], ['rechnung',3,276,'Bezahlt','',pos(['oeff'],['weg'])],
  ['rechnung',5,240,'Bezahlt','Werkstatt',pos(['sch',12],['sch2',2])], ['rechnung',1,203,'Storniert','Restaurant, Keller',pos(['zyl'])], ['rechnung',1,201,'Bezahlt','Restaurant, Keller',pos(['zyl',2],['mon'],['weg'])],
  ['rechnung',0,166,'Bezahlt','Bahnhofstrasse 14, Haus B',pos(['bri',6],['sch',18],['mon',2],['weg'])], ['rechnung',2,121,'Bezahlt','Werkhof',pos(['war',4],['weg'])],
  ['offerte',2,98,'Angenommen','Gemeindehaus, neue Schliessanlage',pos(['anl'],['mon',8],['weg'])], ['auftrag',2,90,'Erledigt','Gemeindehaus, neue Schliessanlage',pos(['anl'],['mon',8],['weg']),{von:'offerte'}],
  ['lieferschein',2,73,'Erledigt','Gemeindehaus, neue Schliessanlage',pos(['anl']),{von:'auftrag'}], ['rechnung',2,70,'Bezahlt','Gemeindehaus, neue Schliessanlage',pos(['anl'],['mon',8],['weg']),{von:'auftrag',rabatt:'5'}],
  ['rechnung',5,58,'Offen','Büro 1. Stock',pos(['gar',2],['mon',1.5],['weg'])], ['offerte',3,51,'Abgelehnt','Einfamilienhaus',pos(['zyl',4],['mon',2])], ['mahnung',5,20,'Offen','Büro 1. Stock',pos(['gar',2],['mon',1.5],['weg']),{von:'rechnung'}],
  ['rechnung',4,34,'Bezahlt','Eingang Praxis',pos(['sch2',3],['mon',.5])], ['rechnung',3,17,'Offen','Garage',pos(['zyl'],['sch',4],['weg'])], ['offerte',1,12,'Offen','Hintereingang und Terrasse',pos(['zyl',2],['gar'],['mon',3],['weg'])],
  ['rechnung',0,6,'Offen','Seeweg 10, Wohnung 4',pos(['zyl',6],['sch',12],['mon',3],['weg']),{fuer:'Lea Beispiel'}], ['offerte',4,3,'Entwurf','Praxis, zweiter Eingang',pos(['zyl'],['mon'])], ['rechnung',1,0,'Entwurf','Restaurant, Büro',pos(['bri'],['sch',2])],
];
return {K,D,P};
}
function logo(){ const c = document.createElement('canvas'); c.width = 620; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#274690'; x.beginPath(); x.roundRect(0,10,140,140,30); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 13; x.lineCap = 'round'; x.beginPath(); x.arc(70,55,22,0,7); x.moveTo(70,77); x.lineTo(70,126); x.moveTo(70,122); x.lineTo(92,122); x.moveTo(70,101); x.lineTo(87,101); x.stroke();
  x.fillStyle = '#1e2930'; x.font = 'bold 62px Arial, Helvetica, sans-serif'; x.textBaseline = 'middle'; x.fillText('Musterwerk',170,84); return c.toDataURL('image/png'); }
export function demoData(){
  const {K,D} = vorlage(), data = empty(), t = today(), s = data.settings;
  Object.assign(s,{updated:1, firma:'Musterwerk GmbH', inhaber:'Alex Muster', strasse:'Musterstrasse', nr:'12', plz:'6000', ort:'Musterlingen', tel:'041 000 00 00', mail:'info@example.com', web:'www.example.com', bank:'Musterbank', iban:'CH93 0076 2011 6238 5295 7', logo:logo(), farbe:'#274690', uid:'CHE-000.000.000', mwstAb:'2024-01-01', sprache:EN ? 'en' : 'de'});
  const last = {};
  for (const [typ,k,vor,status,objekt,p,z = {}] of [...D].sort((a,b) => b[2]-a[2])) {
    const datum = addDays(t,-vor), frist = {rechnung:30, offerte:30, mahnung:10}[typ], von = z.von && last[z.von+k];
    const d = {id:'demo-'+data.docs.length, typ, nr:nextNumber(data.docs,typ,datum), status, datum, leistung:typ === 'offerte' ? '' : von && typ !== 'lieferschein' && typ !== 'auftrag' ? von.leistung : datum, leistungBis:'', faellig:frist ? addDays(datum,frist) : '', ref:K[k].ref, objekt,
      kunde:{...K[k].kunde}, pos:p, rabatt:z.rabatt || '', ...(z.fuer && {an:'dritte', fuer:z.fuer}), bemerkung:'', schluss:s['text'+typ[0].toUpperCase()+typ.slice(1)+endung(s.sprache)], ...(EN && {sprache:'en'}), bezug:von?.nr || '', updated:Date.now() - vor*864e5 - 1000};
    if (status === 'Bezahlt') d.bezahltAm = addDays(datum,Math.min(vor,14 + vor%15)); data.docs.push(d); last[typ+k] = d;
  }
  // Im Laden verkauft der Betrieb anderes als auf Rechnung
  const LADEN = [['Schlüssel kopieren','18.50'],['Schlüssel gravieren','12.00'],['Namensschild gravieren','54.00'],['Schuhe neu besohlen','62.00'],['Absätze erneuern','28.00'],['Näharbeiten',''],['Schuhcreme','9.50'],['Uhrenbatterie ersetzt','15.00']];
  s.kasse = 'an'; s.bonText = 'Danke für deinen Besuch.';
  data.tasten = LADEN.map(([text,preis],i) => ({id:'demo-taste-'+i, text, preis, platz:i+1, updated:1}));
  // Verkäufe der letzten sechs Wochen, sonntags ist zu. Heute hat der Laden immer schon verkauft, damit der Tagesabschluss etwas zeigt.
  const KORB = [[[0,2]],[[3,1]],[[0,1],[1,1]],[[4,1],[6,1]],[[2,1]],[[7,1]],[[0,3]],[[5,1]],[[3,1],[6,2]],[[0,1]],[[7,2],[0,1]]], ZEIT = ['08:12','09:05','09:48','10:26'];
  const bon = (datum,zeit,p,zahlart,mehr) => { const b = {id:'demo-bon-'+data.bons.length, nr:bonNummer(data.bons,datum), datum, zeit, pos:p, zahlart, satz:8.1, updated:1, ...mehr}; data.bons.push(b); return b; };
  let n = 0;
  for (let vor = 42; vor >= 0; vor--) { const datum = addDays(t,-vor); if (vor && !new Date(datum).getUTCDay()) continue;
    for (let i = 0; i < (vor ? 1 + vor%3 : 4); i++, n++) { const p = KORB[n%KORB.length].map(([k,menge]) => ({text:LADEN[k][0], menge:String(menge), preis:LADEN[k][1] || '48.00'})), bar = n%5 > 1, total = korbTotal(p);
      const b = bon(datum,ZEIT[i],p,bar ? 'Bargeld' : 'Twint',bar && {gegeben:[20,50,100,200].find(x => x >= total)}); if (vor === 8 && !i) bon(datum,'09:20',p.map(x => ({...x, menge:'-'+x.menge})),b.zahlart,{zu:b.nr}); } }
  abgleich(data); const v = data.kunden.find(k => k.name.startsWith('Verwaltung')); setze(data.kunden.find(k => k.name === 'Lea Beispiel'),{zu:v.id}); setze(v,{mail:'rechnungen@sonnmatt.example'}); harvest(data); return data;
}
// Erfundener Kontoauszug (camt.053) passend zu den offenen Rechnungen der Demo
export function beispielAuszug(data){
  if (!DEMO) return ''; const t = today(), l = data.docs.filter(d => d.typ === 'rechnung' && d.status === 'Offen' && !overdue(d)), iban = data.settings.iban.replace(/\s/g,'');
  const z = (datum,betrag,von,rmt) => `<Ntry><Amt Ccy="CHF">${betrag.toFixed(2)}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>${datum}</Dt></BookgDt><NtryDtls><TxDtls><Amt Ccy="CHF">${betrag.toFixed(2)}</Amt><RltdPties><Dbtr><Pty><Nm>${von.replace(/&/g,'&amp;')}</Nm></Pty></Dbtr></RltdPties><RmtInf>${rmt}</RmtInf></TxDtls></NtryDtls></Ntry>`;
  return `<?xml version="1.0" encoding="UTF-8"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt><Stmt><Acct><Id><IBAN>${iban}</IBAN></Id></Acct>${l.map((d,i) => z(addDays(t,-i),totals(d,data.settings).total,d.kunde.name,i % 2 ? '<Ustrd>Vielen Dank</Ustrd>' : `<Strd><CdtrRefInf><Ref>${scor(d.nr)}</Ref></CdtrRefInf></Strd>`)).join('')}${z(addDays(t,-4),82.5,'Bäckerei Muster','<Ustrd>Rückerstattung</Ustrd>')}</Stmt></BkToCstmrStmt></Document>`;
}
