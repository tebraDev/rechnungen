// Zahlungseingänge aus dem E-Banking lesen (camt.053/054/052 als XML oder ZIP, CSV) und mit den Rechnungen abgleichen.
// Alles läuft lokal im Browser. Die Datei wird nicht gespeichert.
import {scor, totals, r2, chf as chfText} from './core.js';
import {unzip, money} from './word.js';

const kinder = (e,n) => [...(e?.children || [])].filter(c => c.localName === n);
const tief = (e,...p) => { for (const n of p) e = kinder(e,n)[0]; return e; };
const alle = (e,n) => e ? [...e.getElementsByTagNameNS('*',n)].map(x => x.textContent.trim()).filter(Boolean) : [];
const tag10 = e => (e?.textContent.trim().match(/\d{4}-\d\d-\d\d/) || [''])[0];

export function leseCamt(xml){
  const x = new DOMParser().parseFromString(xml,'application/xml'); if (x.getElementsByTagName('parsererror').length) throw new Error('Die Datei ist beschädigt. Bitte im E-Banking nochmals herunterladen.');
  const kto = ['Stmt','Ntfctn','Rpt'].flatMap(n => [...x.getElementsByTagNameNS('*',n)]); if (!kto.length) throw new Error('Das ist kein Kontoauszug, den das Tool lesen kann. Lade im E-Banking den Kontoauszug als «XML» oder «CSV» herunter.');
  const aus = [], konten = new Set();
  for (const k of kto) { const iban = tief(k,'Acct','Id','IBAN')?.textContent.trim(); if (iban) konten.add(iban);
    for (const n of kinder(k,'Ntry')) {
      const ein = tief(n,'CdtDbtInd')?.textContent.trim() === 'CRDT', sts = tief(n,'Sts','Cd') || tief(n,'Sts'), storno = tief(n,'RvslInd')?.textContent.trim() === 'true';
      if (!ein || storno || sts?.textContent.trim() === 'PDNG') continue;
      const datum = tag10(tief(n,'BookgDt')) || tag10(tief(n,'ValDt')), tx = kinder(n,'NtryDtls').flatMap(d => kinder(d,'TxDtls')), amt = tief(n,'Amt');
      const zahl = (t,a) => ({datum, betrag:parseFloat(a?.textContent) || 0, whg:a?.getAttribute('Ccy') || 'CHF',
        von:alle(t && (tief(t,'RltdPties','UltmtDbtr') || tief(t,'RltdPties','Dbtr')),'Nm')[0] || '',
        refs:t ? [...t.getElementsByTagNameNS('*','CdtrRefInf')].flatMap(r => alle(r,'Ref')) : [],
        text:[...(t ? [...alle(t,'Ustrd'),...alle(t,'AddtlRmtInf'),...alle(t,'AddtlTxInf'),...alle(t,'EndToEndId').filter(q => q !== 'NOTPROVIDED')] : []),...kinder(n,'AddtlNtryInf').map(q => q.textContent.trim())].join(' ')});
      if (!tx.length) aus.push({...zahl(null,amt), sammel:+(tief(n,'NtryDtls','Btch','NbOfTxs')?.textContent || 0) > 1 || /sammel/i.test(tief(n,'AddtlNtryInf')?.textContent || '')});
      else for (const t of tx) { if (tief(t,'CdtDbtInd')?.textContent.trim() === 'DBIT') continue; const a = tief(t,'AmtDtls','TxAmt','Amt') || tief(t,'Amt'); aus.push(zahl(t,a || (tx.length === 1 ? amt : null))); }
    } }
  return {zahlungen:aus.filter(z => z.betrag > 0), konten:[...konten]};
}

export function zeilen(t,sep){ const out = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"' && !f.trim()) { f = ''; q = true; } else if (c === sep) { r.push(f.trim()); f = ''; } else if (c === '\n') { r.push(f.trim()); out.push(r); r = []; f = ''; } else if (c !== '\r') f += c; }
  if (f || r.length) { r.push(f.trim()); out.push(r); } return out; }
const datumVon = s => { let m = (s||'').match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return m[0]; m = (s||'').match(/^(\d{1,2})[./](\d{1,2})[./](\d{4}|\d\d)(?!\d)/); return m ? `${m[3].length === 2 ? '20'+m[3] : m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` : ''; };
const betragVon = s => { const t = (s||'').replace(/^\+/,'').replace(/[’'`´\s]/g,''), punkt = /,\d{3}(\D|$)/.test(t) && /\.\d{1,2}$/.test(t) ? t.replace(/,/g,'') : /\.\d{3}(\D|$)/.test(t) && /,\d{1,2}$/.test(t) ? t.replace(/\./g,'') : t; return money(punkt); };
const SPALTE = {
  datum:/^(buchungsdatum|buchung|datum|booked at|booking date|date|date de comptabilisation|data( di registrazione)?|abschlussdatum|trade date)\b/i,
  detail:/(einzelbetrag|betrag detail|individual amount|montant d[ée]tail|sous-montant)/i,
  gut:/^(gutschrift|haben|credit(?!\/)|cr[ée]dit|accredito|avere|eingang)/i, soll:/^(belastung|lastschrift|soll|debit|d[ée]bit|addebito|dare|ausgang)/i,
  betrag:/^(betrag|credit\/debit amount|amount|montant|importo|umsatz)/i, whg:/^(whg|w[äa]hrung|currency|monnaie|devise|valuta \(|moneta)/i,
};
export function leseCsv(t){
  for (const sep of [';',',','\t']) {
    const z = zeilen(t.replace(/^\uFEFF/,''),sep), k = z.findIndex(r => r.some(c => SPALTE.datum.test(c)) && r.some(c => SPALTE.gut.test(c) || SPALTE.betrag.test(c)) && r.length > 2); if (k < 0) continue;
    const kopf = z[k], s = n => kopf.findIndex(c => SPALTE[n].test(c) && !(n !== 'detail' && SPALTE.detail.test(c))), buch = kopf.findIndex(c => /^(buchungsdatum|booked at|booking date)/i.test(c)), [iD,iX,iG,iS,iB,iW] = [buch < 0 ? s('datum') : buch,s('detail'),s('gut'),s('soll'),s('betrag'),s('whg')];
    const chf = !kopf.some(c => /\b(EUR|USD|GBP)\b/.test(c)), frei = kopf.map((c,i) => i).filter(i => ![iD,iX,iG,iS,iB,iW].includes(i) && !/^(saldo|balance|solde|valut|value|date de valeur|iban|konto|abschluss|label|kategorie)/i.test(kopf[i]));
    const aus = []; let last = null;
    for (const r of z.slice(k+1)) {
      const datum = datumVon(r[iD]), text = r.filter((c,i) => c && (frei.includes(i) || i >= kopf.length)).join(' '), det = iX < 0 ? null : betragVon(r[iX]);
      if (!datum) { // Folgezeile: Details zur Buchung darüber, bei Sammelbuchungen mit Einzelbetrag
        if (!last || !r.some(Boolean)) continue; if (det > 0) last.teile.push({betrag:det,text}); else (last.teile.at(-1) || last).text += ' ' + r.filter(Boolean).join(' '); continue; }
      if (r.some(c => /^(reservation|reserviert|vorgemerkt|pending)$/i.test(c))) { last = null; continue; } // noch nicht gebucht
      const g = iG < 0 ? null : betragVon(r[iG]), b = g ?? (iG < 0 && iB >= 0 ? betragVon(r[iB]) : null);
      last = {datum, betrag:b || 0, whg:iW >= 0 && /^[A-Z]{3}$/.test(r[iW]) ? r[iW] : chf ? 'CHF' : '', text, teile:[]}; aus.push(last);
    }
    return {konten:[], zahlungen:aus.filter(p => p.betrag > 0).flatMap(({teile,...p}) => (teile.length > 1 && r2(teile.reduce((a,q) => a + q.betrag,0)) === r2(p.betrag) ? teile.map(q => ({...p,...q})) : [{...p, text:[p.text,...teile.map(q => q.text)].join(' ')}])).map(p => ({von:'', refs:[], ...p}))};
  }
  throw new Error('In dieser Datei stehen keine Zahlungen. Lade im E-Banking den Kontoauszug als «XML» oder «CSV» herunter.');
}

export function dekodiere(b){ const u = new Uint8Array(b); if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(b); try { return new TextDecoder('utf-8',{fatal:true}).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } }
export async function leseDatei(f){
  const b = await f.arrayBuffer(), k = new TextDecoder('latin1').decode(b.slice(0,5)); let teile = [];
  if (k.startsWith('PK')) { if (/\.xlsx?$/i.test(f.name)) throw new Error('Excel-Dateien gehen nicht. Lade im E-Banking den Kontoauszug als «XML» oder «CSV» herunter.'); const m = await unzip(b,/\.(xml|csv)$/i); if (!m.length) throw new Error('In der ZIP-Datei ist kein Kontoauszug (XML oder CSV).'); teile = m; }
  else if (k === '%PDF-') throw new Error('Einen Kontoauszug als PDF kann das Tool nicht lesen. Lade im E-Banking den Kontoauszug als «XML» oder «CSV» herunter.');
  else teile = [b];
  const r = teile.map(q => { const t = dekodiere(q); return /^\s*(\uFEFF)?\s*</.test(t) ? leseCamt(t) : leseCsv(t); });
  return {zahlungen:r.flatMap(q => q.zahlungen), konten:r.flatMap(q => q.konten)};
}
// Mehrere Dateien: dieselbe Zahlung steht oft in camt.053 und camt.054. Innerhalb einer Datei zählt jede.
export function zusammen(listen){ const da = new Map(), aus = [];
  for (const l of listen) { const hier = new Map(); for (const z of l) { const k = [z.datum,z.betrag.toFixed(2),z.refs.join(),z.von].join('|'), n = (hier.get(k)||0) + 1; hier.set(k,n); if (n > (da.get(k)||0)) { da.set(k,n); aus.push(z); } } }
  return aus; }

const glatt = s => (s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const nrMuster = nr => { const t = (nr||'').toUpperCase().match(/[A-Z]+|\d+/g); return !t || glatt(nr).length < 4 ? null : new RegExp('(?<![A-Z0-9])'+t.join('[-\\s./]{0,2}')+'(?!\\d)'); };
const woerter = s => (s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[A-Z]{4,}/g)?.filter(w => !/^(GMBH|FAMILIE|FIRMA|HERR|FRAU|STIFTUNG|VEREIN|GENOSSENSCHAFT|VERWALTUNG|SOHNE)$/.test(w)) || [];

// Sicher ist nur: Referenz oder Rechnungsnummer stimmt und der Betrag auch. Alles andere ist ein Vorschlag.
export function abgleich(docs,s,zahlungen){
  const inv = docs.filter(d => d.typ === 'rechnung' && d.status !== 'Storniert').map(d => ({d, total:totals(d,s).total, ref:scor(d.nr), re:nrMuster(d.nr)}));
  const zeilen = [], rest = [], treffer = new Map(); let schon = 0;
  for (const z of zahlungen) {
    const refs = z.refs.map(glatt), t = `${z.text} ${z.refs.join(' ')}`.toUpperCase(), eng = glatt(z.text);
    const m = inv.find(q => q.ref && (refs.includes(q.ref) || eng.includes(q.ref) && !inv.some(o => o !== q && o.ref.startsWith(q.ref) && eng.includes(o.ref)))) || inv.find(q => q.re?.test(t));
    if (m) { if (m.d.status === 'Bezahlt') schon++; else treffer.set(m,[...(treffer.get(m)||[]),z]); } else rest.push(z);
  }
  for (const [q,l] of treffer) { const summe = r2(l.reduce((a,z) => a + z.betrag,0)), chf = l.every(z => z.whg === 'CHF'), ok = chf && summe === q.total;
    zeilen.push({an:ok, sicher:ok, wahl:[q.d], id:q.d.id, betrag:summe, whg:chf ? 'CHF' : l[0].whg, datum:l.map(z => z.datum).sort().at(-1), von:l[0].von, grund:ok ? 'Rechnungsnummer und Betrag stimmen'+(l.length > 1 ? `, ${l.length} Zahlungen` : '') : !chf ? 'Andere Währung' : summe < q.total ? `Zu wenig bezahlt, es fehlen ${chfText(r2(q.total-summe))}` : 'Mehr bezahlt als verrechnet', soll:q.total}); }
  const frei = inv.filter(q => !treffer.has(q) && q.d.status === 'Offen'), ohne = [];
  for (const z of rest) { const wer = new Set(woerter(z.von+' '+z.text)), k = z.whg !== 'CHF' ? [] : frei.filter(q => q.total === r2(z.betrag) && (!z.datum || z.datum >= q.d.datum)), n = k.filter(q => woerter(q.d.kunde.name).some(w => wer.has(w))), l = n.length ? n : k;
    if (!l.length) { ohne.push(z); continue; }
    zeilen.push({an:false, sicher:false, wahl:l.map(q => q.d), id:l[0].d.id, betrag:z.betrag, whg:z.whg, datum:z.datum, von:z.von || z.text.slice(0,60), grund:n.length ? 'Name und Betrag passen, Rechnungsnummer fehlt' : 'Nur der Betrag passt', soll:l[0].total}); }
  const tage = zahlungen.map(z => z.datum).filter(Boolean).sort(); zeilen.sort((a,b) => b.sicher - a.sicher || a.datum.localeCompare(b.datum));
  return {zeilen, ohne, schon, sammel:ohne.filter(z => z.sammel).length, anzahl:zahlungen.length, von:tage[0] || '', bis:tage.at(-1) || ''};
}
