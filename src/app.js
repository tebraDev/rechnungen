import {EN, LOC, mz, sag, seite, merken} from './sprache.js';
import {worte, sprache, endung} from './dokumentsprache.js';
import * as K from './kunden.js';
import * as fassung from './fassung.js';
import * as app from './installieren.js';
import {nachNummer, DEFAULTS, check, T, STATUS, chf, dt, num, today, addDays, totals, lineTotal, usedPos, nextNumber, overdue, uid, ibanOk, qrIban, pruefe, satzVon, satzAm, rate, festeMwst, remember, forget, key, allein, zusammen as nimmZusammen, zurueck, itemList, finde, mitNummer, setzeNummer, r2, angepasst, teileMenge, parse, neuerPreis, setzePreise} from './core.js';
import {gruppen} from './aehnlich.js';
import {hatAuftrag, namenVon, teilen, katalogText, aufraeumenListe, zeilenText} from './einzelheiten.js';
import * as store from './store.js';
import * as dropbox from './dropbox.js';
import {dienst, dienste, verfuegbar, schluessel} from './cloud.js';
import {web, empfangen, abgebrochen} from './anmeldung.js';
import {render, esc} from './paper.js';
import {toPdf} from './pdf.js';
import {schriftBereit} from './beleg.js';
import {readWord, collect} from './word.js';
import {leseDatei, zusammen, abgleich} from './bank.js';
import {beispielAuszug} from './demo.js';
import {TABELLE, BLATT, leseTabelle, beispiel, beispielCsv, beispielExcel, zelle} from './tabelle.js';
import * as mail from './mail.js';
import {report, proKunde, proMonat, proLeistung, zahlTage, excel, zip} from './treuhand.js';
import {sende, testBon} from './bondrucker.js';
import {kasse} from './kassenansicht.js';
import {kasseAn} from './kasse.js';
import {lauf, los, luft, wieWeit, ring, balken} from './lauf.js';
const S = store.S, $ = (q,e=document) => e.querySelector(q), main = $('main');
const handy = matchMedia('(max-width:900px)');
const ANSICHT = DEMO ? 'rechnungstool-demo-ansicht' : 'rechnungstool-ansicht';
let view = {name:DEMO && {'#zahlungen':'zahlungen','#kasse':'kasse'}[location.hash] || 'docs'}, filter = {q:'', typ:'', st:'', an:''};
const doc = () => S.data.docs.find(d => d.id === view.id);
// Beim Speichern bleibt die MWST fest, damit eine spätere Änderung alte Rechnungen nicht umrechnet. Ohne Steuer gilt der Satz 0.
const fest = d => { if (T[d.typ].prices) d.satz = rate(d,S.data.settings); };
// Geht die Uhr dieses Geräts nach, gilt die Änderung trotzdem als neuer
const touch = d => { d.updated = Math.max(Date.now(),(d.updated || 0)+1); const hier = view.name === 'edit' && view.id === d.id; if (hier && (view.edited || view.frisch)) return vormerken(); if (hier) halte(); store.changed(); };
const show = d => overdue(d) ? 'Überfällig' : d.status === 'Entwurf' ? 'Angefangen' : d.status;
const tag = d => `<span class="tag ${overdue(d) ? 'late' : d.status}">${sag(show(d))}</span>`;
const opts = (list,v) => list.map(o => { const [a,b] = Array.isArray(o) ? o : [o,o]; return `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`; }).join('');

/* ---- Erst «Speichern» übernimmt Änderungen an einem Dokument und an den Einstellungen ---- */
// view.edited: seit dem letzten Speichern geändert. view.frisch: neues Dokument, das noch nie gespeichert wurde.
const ungespeichert = () => view.name === 'set' ? !!view.edited : view.name === 'edit' && !!doc() && !!(view.edited || view.frisch && !doc().neu);
const offenesDing = () => view.name === 'set' ? S.data.settings : doc();
function halte(){ const o = offenesDing(); S.halt = o ? {id:view.name === 'set' ? 'set' : o.id, basis:view.frisch ? null : structuredClone(o), orig:structuredClone(o)} : null; }
function vormerken(){ const o = offenesDing(); if (S.halt) S.halt.offen = true; if (view.name === 'set') { const wert = {}; for (const [k,v] of Object.entries(o)) if (JSON.stringify(v) !== JSON.stringify(S.halt?.orig[k])) wert[k] = v; store.merkeOffen({id:'set',wert}); } else store.merkeOffen({id:o.id,frisch:!!view.frisch,wert:o}); status(); }
// Hat ein anderes Gerät inzwischen etwas geändert, das hier gleich geblieben ist, gilt dessen Stand
function festhalten(o){ const h = S.halt, j = JSON.stringify; if (h?.basis) for (const k of new Set([...Object.keys(h.basis),...Object.keys(h.orig)])) if (k !== 'updated' && j(h.basis[k]) !== j(h.orig[k]) && j(o[k]) === j(h.orig[k])) k in h.basis ? o[k] = structuredClone(h.basis[k]) : delete o[k];
  view.edited = false; view.frisch = false; o.updated = Math.max(Date.now(),(o.updated || 0)+1,(h?.basis?.updated || 0)+1); S.halt = null; store.merkeOffen(null); }
function keep(d){ let c = false; const hier = d && view.name === 'edit' && d === doc();
  if (hier && (view.edited || view.frisch)) { const war = S.halt?.orig.ref; if (view.edited) { K.merke(S.data,d); const o = K.hole(S.data,d.kid); if (o && d.ref !== war && K.personZurueck(o,d.ref || '')) K.merke(S.data,d); } delete d.neu; festhalten(d); c = true; }
  if (d && T[d.typ].prices) for (const p of d.pos) if (!hatAuftrag(p.text,namenVon(S.data)) && !angepasst(S.data,p)) c = remember(S.data,p,Date.now(),true) || c;
  if (c) store.changed(); if (hier) halte(); return c; }
// Gibt false zurück, wenn eine Angabe nicht stimmt
function speichere(still){
  if (view.name === 'set') { const x = $('[aria-invalid=true]',main); if (x) { aufklappen(x); x.focus(); toast('Bitte zuerst die markierte Angabe korrigieren.'); return false; } if (S.halt?.basis) festeMwst(S.data,S.halt.basis); festhalten(S.data.settings); brand(); store.changed(); halte(); status(); if (!still) toast('Einstellungen gespeichert'); return true; }
  const d = doc(); keep(d); status(); if (still) return true; if (d.pdf && S.mode === 'linked' && d.status !== 'Entwurf') savePdf(d,true); toast(`${T[d.typ].name} ${d.nr} gespeichert`); return true; }
// Alles seit dem letzten Speichern verwerfen
function verwirf(){ const o = offenesDing(), b = S.halt?.basis; if (view.frisch) S.data.docs = S.data.docs.filter(x => x !== o); else if (o && b) { for (const k of Object.keys(o)) delete o[k]; Object.assign(o,b); }
  view.edited = false; view.frisch = false; S.halt = null; store.merkeOffen(null); if (view.name === 'set') brand(); }
function wegFrage(weiter){ const d = view.name === 'edit' && doc(), neu = d && d.status === 'Entwurf', was = d ? `${T[d.typ].name} ${d.nr}` : '';
  frage('Ohne Speichern weggehen?',[[neu ? 'Behalten und später weiterschreiben' : 'Speichern',() => { if (speichere(neu)) weiter(); },'pri'],['Nicht speichern',() => { verwirf(); weiter(); },'del'],['Weiter bearbeiten']],d ? (neu ? `${was} ist noch nicht gespeichert.` : `Deine Änderungen an ${was} sind noch nicht gespeichert.`) : 'Deine Änderungen an den Einstellungen sind noch nicht gespeichert.'); }
// Vor PDF, E-Mail und Ähnlichem muss gespeichert sein, sonst passt das Verschickte nicht zum Gespeicherten
function erst(fn){ const d = view.name === 'edit' && doc(); if (!d || !ungespeichert()) return fn(); if (d.status === 'Entwurf') { keep(d); status(); return fn(); }
  frage('Zuerst speichern?',[['Speichern und weiter',() => { speichere(true); fn(); },'pri'],['Abbrechen']],`Deine Änderungen an ${T[d.typ].name} ${d.nr} sind noch nicht gespeichert.`); }
const menuDok = (titel,items) => menu(titel,items.map(o => o && [o[0],() => erst(o[1]),...o.slice(2)]));
const ERST = ['pdf','fertig','email','print','zusage','mahnen','paid','clone'];
// Die App wurde mitten im Bearbeiten geschlossen: dort weitermachen
function weiterMachen({id,frisch,wert}){ if (id === 'set') { view = {name:'set'}; halte(); Object.assign(S.data.settings,wert); } else { let d = S.data.docs.find(x => x.id === id); view = {name:'edit',id,frisch:!d}; if (d) { halte(); for (const k of Object.keys(d)) delete d[k]; Object.assign(d,wert); } else { d = wert; S.data.docs.push(d); halte(); } d.updated = Date.now(); }
  view.edited = true; S.halt.offen = true; }
function offenFragen(o){ frage('Weiter bearbeiten?',[['Weiter bearbeiten',() => { weiterMachen(o); draw(); },'pri'],['Verwerfen',() => store.merkeOffen(null),'del']],o.id === 'set' ? 'Beim letzten Mal hast du Einstellungen geändert und nicht gespeichert.' : `Beim letzten Mal hast du ${T[o.wert.typ].name} ${o.wert.nr} bearbeitet und nicht gespeichert.`); }
function go(v,zurueck){
  if (ungespeichert()) { if (zurueck) try { history.pushState({name:view.name,id:view.id},''); } catch {} return wegFrage(() => go(v)); }
  const old = view.name === 'edit' && doc(); if (old && view.frisch) S.data.docs = S.data.docs.filter(d => d !== old); else if (old && old.neu && !old.kunde.name && !usedPos(old).length) { S.data.docs = S.data.docs.filter(d => d !== old); S.data.deleted[old.id] = Date.now(); store.changed(); }
  S.halt = null; view = v; if (!zurueck) try { history.pushState({name:v.name,id:v.id},''); } catch {} draw(); scrollTo(0,0);
  if (old?.status === 'Entwurf' && S.data.docs.includes(old) && v.name !== 'edit') toast(`${T[old.typ].name} ${old.nr} ist angefangen und steht in der Liste.`,'Weiterschreiben',() => go({name:'edit',id:old.id})); }
// Meldung mit Ring, solange etwas läuft. Die nächste Meldung ersetzt sie, sonst räumt fertig() sie weg.
function wartet(msg){ toast(msg); clearTimeout(toast.t); const t = $('#toast'); t.classList.add('wartet'); t.insertAdjacentHTML('afterbegin',ring); }
const fertig = () => { const t = $('#toast'); if (t.classList.contains('wartet')) { t.classList.remove('wartet'); t.hidden = true; } };
function toast(msg,...akt){ const t = $('#toast'); t.classList.remove('wartet'); t.innerHTML = `<span>${esc(msg)}</span>`; for (let i = 0; i < akt.length; i += 2) if (akt[i+1]) { const b = document.createElement('button'); b.textContent = akt[i]; b.onclick = () => { t.hidden = true; akt[i+1](); }; t.append(b); } if (akt.length) { const z = document.createElement('button'); z.className = 'zu'; z.ariaLabel = 'Meldung schliessen'; z.innerHTML = symbol(ZU); z.onclick = () => t.hidden = true; t.append(z); } t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, akt.length ? 20000 : 8000); }

// Eigene Fehler sind schon verständlich. Was vom Browser kommt, ist oft Englisch und steht darum nur unter «Technische Angaben».
const verstaendlich = e => e.constructor === Error ? e.message : '';
const technik = t => t ? `<details class="mehr technik"><summary>Technische Angaben</summary><p>${esc(t)}</p></details>` : '';
const melde = (text,e) => { const v = verstaendlich(e); v ? toast(`${text} ${v}`) : toast(`${text} Versuch es nochmals.`,'Technische Angaben',() => frage('Technische Angaben',[['Schliessen']],`${text} ${e.name}: ${e.message}`)); };

const dueDays = (typ,s) => ({rechnung:s.tageRechnung, offerte:s.tageOfferte, mahnung:s.tageMahnung}[typ]);
const gross = t => t[0].toUpperCase()+t.slice(1), bemerkung = (typ,s,l = 'de') => s['bemerkung'+gross(typ)+endung(l)] || '';
const closing = (typ,s,l = 'de') => s['text'+gross(typ)+endung(l)] || '';
// Ein Kunde bekommt seine Dokumente weiter in der Sprache des letzten, sonst gilt die Einstellung
const spracheFuer = kid => { const l = kid && S.data.docs.filter(d => d.kid === kid && d.id !== view.id).sort((a,b) => b.datum.localeCompare(a.datum) || b.updated - a.updated)[0]; return l ? sprache(l) : sprache(S.data.settings); };
// Andere Sprache: unveränderte Texte aus den Einstellungen wechseln mit, eigene bleiben
function setzeSprache(d,l){ const s = S.data.settings, alt = sprache(d); if (l === alt) return; if (d.bemerkung === bemerkung(d.typ,s,alt)) d.bemerkung = bemerkung(d.typ,s,l); if (d.schluss === closing(d.typ,s,alt)) d.schluss = closing(d.typ,s,l); if (l === 'en') d.sprache = 'en'; else delete d.sprache; }
function create(typ,from,kunde){
  if (ungespeichert()) return wegFrage(() => create(typ,from,kunde));
  const s = S.data.settings, t = today(), days = dueDays(typ,s), l = from ? sprache(from) : spracheFuer(kunde?.id);
  const d = {id:uid(), typ, nr:nextNumber(S.data.docs,typ,t), status:'Entwurf', datum:t, leistung:['offerte','auftrag'].includes(typ) ? '' : t, leistungBis:'', faellig:days ? addDays(t,days) : '', ref:'', objekt:'',
    kunde:{name:'',zusatz:'',strasse:'',nr:'',postfach:'',plz:'',ort:'',land:'CH'}, pos:[{text:'',menge:'1',preis:''}], rabatt:'', bemerkung:bemerkung(typ,s,l), schluss:closing(typ,s,l), bezug:'', updated:Date.now(), ...(l === 'en' && {sprache:'en'})};
  if (from) { const c = structuredClone(from); Object.assign(d,{kunde:c.kunde, pos:c.pos, rabatt:c.rabatt, ref:c.ref, objekt:c.objekt, kid:c.kid}, c.an && {an:c.an, fuer:c.fuer, fid:c.fid, seite:c.seite});
    // Kopie: MWST nach den heutigen Einstellungen. Ein anderes Dokument daraus behält «ohne MWST», eine Erinnerung auch den Satz.
    if (from.typ === typ) { delete d.satz; delete d.ohneMwst; } else d.ohneMwst = c.ohneMwst;
    if (from.typ !== typ) { d.bezug = from.nr; if (typ !== 'rechnung' || from.typ !== 'offerte') { d.leistung = c.leistung || d.leistung; d.leistungBis = c.leistungBis; } } }
  else { d.neu = true; if (kunde) { d.kunde = structuredClone(kunde.kunde); d.ref = kunde.ref; d.kid = kunde.id; merkeZu(d,kunde.zu); if (kunde.an) { d.an = kunde.an; d.fuer = ''; } } }
  if (typ === 'mahnung' && from) d.satz = satzVon(from,s);
  const neu = {name:'edit', id:d.id, frisch:true}; if (view.name === 'edit') go({name:'docs'}); S.data.docs.push(d); go(neu);
}
function klonen(o){ create(o.typ,o); toast(`Kopie von ${o.nr} erstellt. Nummer und Datum sind neu.`); }
// Verschickte Rechnungen gehören zur Buchhaltung (10 Jahre aufbewahren). Darum zuerst Stornieren anbieten.
function docWeg(d){ const was = `${T[d.typ].name} ${d.nr}`, weg = l => [l,() => remove(d),'del'];
  if (d.typ === 'rechnung' && !['Entwurf','Storniert'].includes(d.status)) return frage(`${was} ungültig machen (stornieren)?`,[['Ungültig machen',() => { d.status = 'Storniert'; touch(d); draw(); toast(`${d.nr} ist storniert, also ungültig.`); },'pri'],weg('Trotzdem löschen'),['Abbrechen']],'Eine verschickte Rechnung musst du 10 Jahre aufbewahren. Stornieren heisst: Sie bleibt in der Liste, zählt aber nicht mehr, und der Kunde muss sie nicht bezahlen. Schreib danach eine neue mit «Kopieren». Beim Löschen fehlt später ihre Nummer.');
  frage(`${was} löschen?`,[weg('Löschen'),['Abbrechen']]); }
function remove(d){ const c = structuredClone(d); S.data.docs = S.data.docs.filter(x => x.id !== d.id); S.data.deleted[d.id] = Date.now(); view.edited = false; view.frisch = false; S.halt = null; store.merkeOffen(null); store.changed(); go({name:'docs'});
  toast(`${T[c.typ].name} ${c.nr} gelöscht`,'Rückgängig',() => { delete S.data.deleted[c.id]; c.id = uid(); c.updated = Date.now(); S.data.docs.push(c); store.changed(); draw(); }); }
// Bezahlt: auch offene Erinnerungen zu dieser Rechnung sind erledigt. Gibt zurück, wie man es rückgängig macht.
const mahnungen = d => S.data.docs.filter(m => m.typ === 'mahnung' && m.bezug === d.nr).sort((a,b) => b.datum.localeCompare(a.datum));
function bezahlen(d,am){ const alt = [d,...mahnungen(d).filter(m => m.status === 'Offen')].map(x => [x,x.status,x.bezahltAm]); for (const [x] of alt) { fest(x); x.status = x === d ? 'Bezahlt' : 'Erledigt'; if (x === d) x.bezahltAm = am || d.bezahltAm || today(); touch(x); } return () => { for (const [x,st,b] of alt) { x.status = st; x.bezahltAm = b; touch(x); } }; }
// Welche Rechnung ist mit «Zahlung erhalten» gemeint? Auf einer Zahlungserinnerung die erste Rechnung.
const zuZahlen = d => d.status !== 'Offen' ? null : d.typ === 'rechnung' ? d : d.typ === 'mahnung' ? S.data.docs.find(x => x.typ === 'rechnung' && x.nr === d.bezug && x.status === 'Offen') : null;
function setStatus(m){ const d = zuZahlen(m) || m, zurueck = bezahlen(d); draw(); gezahlt(d,() => { zurueck(); draw(); }); }
const gezahlt = (d,zurueck) => toast(`${d.nr} bezahlt am ${dt(d.bezahltAm)}`,'Datum ändern',() => zahlDatum(d),'Rückgängig',zurueck);
function zahlDatum(d){ const g = $('dialog'); g.innerHTML = `<h3>Wann hat der Kunde bezahlt?</h3><p class="err" role="alert"></p><div class="g"><label class="s6">${esc(d.nr)} bezahlt am<input type="date" data-am value="${esc(d.bezahltAm)}"></label></div><button class="btn pri" data-ok>Speichern</button><button class="btn" data-close>Abbrechen</button>`;
  $('[data-ok]',g).onclick = () => { const v = $('[data-am]',g).value; if (!v) { $('.err',g).textContent = 'Bitte ein Datum eingeben.'; return; } d.bezahltAm = v; touch(d); g.close(); draw(); toast(`${d.nr} bezahlt am ${dt(v)}`); }; zeig(g); }
// Ein angefangener Entwurf wird geöffnet statt nochmals erstellt
function mahnen(d,trotz){
  if (d.liegt && !trotz) return frage('Hast du die Rechnung schon verschickt?',[['Ja, Zahlungserinnerung schreiben',() => mahnen(d,true),'pri'],['Nein, Rechnung öffnen und senden',() => go({name:'edit',id:d.id})],['Abbrechen']],`Das Tool hat von ${d.nr} noch kein PDF und keine E-Mail erstellt.`);
   const m = mahnungen(d).find(x => x.status === 'Entwurf'); if (m) return go({name:'edit',id:m.id}); create('mahnung',d); toast(`Zahlungserinnerung zu ${d.nr} erstellt. Prüfe und speichere sie.`); }
const mahnKnopf = (d,cls='sm',text='Zahlungserinnerung') => `<button class="btn ${cls}" data-mahnen="${d.id}" aria-label="Zahlungserinnerung zu ${esc(d.nr)} erstellen">${text}</button>`;

/* ---- Listen ---- */
const monat = new Intl.DateTimeFormat(LOC,{month:'long', timeZone:'UTC'}), betragWort = n => `${chf(n)} ${n.toFixed(2)}`;
const word = d => [T[d.typ].name,sag(show(d)),dt(d.datum),d.datum && `${monat.format(new Date(d.datum))} ${d.datum.slice(0,4)}`,T[d.typ].prices && betragWort(totals(d,S.data.settings).total),d.nr,d.kunde.name,d.an && d.fuer,K.gehoertZu(S.data,d)?.name,K.hole(S.data,d.kid)?.name,d.kunde.zusatz,d.kunde.strasse,d.kunde.nr,d.kunde.ort,d.objekt,d.ref,...d.pos.map(p => zeilenText(p))].join(' ').toLowerCase();
// Mehrere auswählen: solange es läuft, hakt ein Tipp auf die Zeile sie an, statt sie zu öffnen
let wahl = null; // {art:Name der Ansicht, ids:Set}
const zeile = (art,id,cls,attr) => wahl?.art === art ? `<div class="row ${cls} w" data-w="${esc(id)}" tabindex="0" role="checkbox" aria-checked="${wahl.ids.has(id)}">` : `<div class="row ${cls}" ${attr}="${esc(id)}" tabindex="0" role="button">`;
const fileList = () => { const own = new Set(S.data.docs.map(d => d.pdf).filter(Boolean)), src = new Set(S.data.docs.map(d => d.quelle).filter(Boolean)); return S.files.filter(f => !own.has(f.path) && !src.has(f.name)); };
function fileRows(){
  if (wahl || filter.typ && filter.typ !== 'datei' || filter.st || filter.an) return ''; const l = fileList().filter(f => filter.q.toLowerCase().split(/\s+/).every(w => f.path.toLowerCase().includes(w))).sort((a,b) => b.time - a.time);
  return l.length ? `<div class="sub">Weitere Dateien in deinem Ordner (${l.length})</div>` + l.slice(0,300).map(f => `<div class="row f" data-file="${esc(f.path)}" tabindex="0" role="button"><div><b>${esc(f.name)}</b><small>${esc(f.path.slice(0,-f.name.length-1))}</small></div><div class="d">${dt(new Date(f.time).toISOString().slice(0,10))}</div><div><span class="tag">${esc(f.name.split('.').pop().toUpperCase())}</span></div></div>`).join('') : '';
}
const openFile = (path,b) => lauf(() => dateiOeffnen(path),b).catch(e => melde('Die Datei konnte nicht geöffnet werden.',e));
async function dateiOeffnen(path){ const f = S.files.find(x => x.path === path); if (!f) return toast('Diese Datei ist nicht mehr im Ordner.'); const file = await f.h.getFile(); if (/\.pdf$/i.test(path)) { const u = URL.createObjectURL(new Blob([file],{type:'application/pdf'})); if (!window.open(u)) store.saveAs(file,f.name); setTimeout(() => URL.revokeObjectURL(u),300000); } else store.saveAs(file,f.name); }
const docRow = d => `${zeile('docs',d.id,zuZahlen(d) ? 'dok zahlbar' : 'dok','data-open')}<div><b>${esc(d.nr)}</b><small${d.typ === 'rechnung' ? ' class="nurgross"' : ''}>${T[d.typ].name}</small></div><div><b>${esc(d.kunde.name || 'Ohne Kunde')}</b><small>${esc([d.an && d.fuer ? 'für '+d.fuer : K.gehoertZu(S.data,d) && 'gehört zu '+K.gehoertZu(S.data,d).name,d.objekt].filter(Boolean).join(', ') || usedPos(d).map(p => p.text.split('\n')[0]).join(', '))}</small>${d.liegt && d.status === 'Offen' ? '<small class="liegt">Noch nicht verschickt</small>' : ''}</div><div class="d">${dt(d.datum)}${d.typ === 'rechnung' && d.status === 'Offen' && d.faellig ? ` <small>${frist(d)}</small>` : ''}</div><div class="st">${tag(d)}</div><div class="amt">${T[d.typ].prices ? chf(totals(d,S.data.settings).total) : ''}</div><div class="act">${zuZahlen(d) ? `<button class="btn sm" data-paid="${d.id}" aria-label="${esc(d.nr)} Zahlung erhalten">Zahlung erhalten</button>` : ''}${overdue(d) ? mahnKnopf(d) : `<button class="btn sm" data-clone="${d.id}">Kopieren</button>`}</div></div>`;
function rows(){
  const list = nachNummer(S.data.docs.filter(d => (!filter.typ || d.typ === filter.typ) && (!filter.an || (K.anVerwaltung(S.data,d) ? 'verwaltung' : K.gehoertZu(S.data,d) ? 'bewohner' : '') === filter.an) && (!filter.st || [d.status,show(d)].includes(filter.st)) && filter.q.toLowerCase().split(/\s+/).every(w => word(d).includes(w))));
  return list.map(docRow).join('') + fileRows()
    || `<div class="none">${S.data.docs.length ? 'Nichts gefunden. Suche oder Filter anpassen.' : 'Noch keine Dokumente.<button class="btn pri" data-new="rechnung">Erste Rechnung schreiben</button>'}</div>`;
}
// Tage bis zur Frist, steht bei offenen Rechnungen unter dem Datum
const tage = d => Math.round((Date.parse(d.faellig) - Date.parse(today())) / 864e5);
const frist = d => { if (!d.faellig) return 'ohne Frist'; const n = tage(d), t = Math.abs(n) === 1 ? 'Tag' : 'Tage'; return n < 0 ? `seit ${-n} ${n === -1 ? 'Tag' : 'Tagen'}` : n ? `noch ${n} ${t}` : 'heute fällig'; };
const arten = () => [['','Alle'],...Object.entries(T).map(([k,v]) => [k,v.plural]),...(S.files.length ? [['datei','Dateien im Ordner']] : [])];
// Was gerade ausgeblendet ist, steht immer da, auch wenn die Filter am Handy zugeklappt sind
const AN = {bewohner:'Bewohner', verwaltung:'Verwaltungen'};
const gefiltert = () => { const l = [arten().find(([k]) => k && k === filter.typ)?.[1],filter.st && sag(filter.st),AN[filter.an]].filter(Boolean); return l.length ? `<span>Gefiltert: ${l.join(', ')}</span> <button class="link" data-alle>Alle zeigen</button>` : ''; };
function drawDocs(){
  const s = S.data.settings, inv = S.data.docs.filter(d => d.typ === 'rechnung'), y = today().slice(0,4), add = l => chf(l.reduce((a,d) => a + totals(d,s).total, 0));
  const zahl = (l,li,f) => `<${f ? `button data-zahl="${f}"` : 'div'}><span>${l}</span><b class="${f === 'Überfällig' && li.length ? 'late' : ''}">${add(li)}</b><small>${li.length}<i class="nurgross"> ${mz(li.length,'Rechnung')}</i></small></${f ? 'button' : 'div'}>`;
  const late = inv.filter(d => overdue(d)), sts = [...new Set(Object.values(STATUS).flat())].map(x => x === 'Entwurf' ? 'Angefangen' : x); sts.splice(2,0,'Überfällig');
  main.innerHTML = notice() + appKarte() + `<div class="head"><h2>Dokumente</h2><button class="btn nurgross" data-new="offerte">Neue Offerte</button><button class="btn" data-more>Anderes Dokument</button><button class="btn pri" data-new="rechnung">Neue Rechnung</button></div>
  <div class="zahlen">${zahl('Noch nicht bezahlt',inv.filter(d => d.status === 'Offen'),'Offen')}${zahl('Davon überfällig',late,'Überfällig')}${zahl('Bezahlt im '+new Date().toLocaleDateString(LOC,{month:'long'}),inv.filter(d => d.status === 'Bezahlt' && (d.bezahltAm || '').startsWith(today().slice(0,7))))}${zahl('In Rechnung gestellt '+y,inv.filter(d => d.datum.startsWith(y) && !['Entwurf','Storniert'].includes(d.status)))}</div>
  <div class="karte"><div class="tools ${filter.auf ? 'auf' : ''}"><div class="arten" role="group" aria-label="Dokumentart">${arten().map(([k,l]) => `<button data-art="${k}" aria-pressed="${k === filter.typ}">${l}</button>`).join('')}</div><select data-ft aria-label="Dokumentart">${opts(arten(),filter.typ)}</select><select data-fs aria-label="Status">${opts([['','Jeder Status'],...sts.map(x => [x,sag(x)])],filter.st)}</select>${S.data.kunden.some(k => k.zu) || filter.an ? `<select data-fa aria-label="Rechnung an">${opts([['','Alle Empfänger'],['bewohner','Bewohner'],['verwaltung','Verwaltungen']],filter.an)}</select>` : ''}<input type="search" data-q placeholder="${handy.matches ? 'Suchen' : 'Name, Nummer, Betrag oder Monat'}" aria-label="Suchen" value="${esc(filter.q)}"><button class="btn nurklein" data-filter aria-expanded="${!!filter.auf}">Filter</button>${mehrereKnopf(S.data.docs)}</div><p class="gefiltert" id="gefiltert" role="status">${gefiltert()}</p>
  <div class="kopf${wahl ? ' w' : ''}" aria-hidden="true"><span>Nummer</span><span>Kunde</span><span>Datum</span><span>Status</span><span>Betrag</span></div><div class="list" id="rows">${rows()}</div></div>${leiste()}`; zaehle();
}
// Ansprechpersonen für ein Dokument: zuerst die des Kunden, dann die von Kunden mit gleichem Namen (andere Abteilung)
const personen = d => { const k = K.hole(S.data,d.kid), gl = x => x.trim().toLowerCase(), name = gl(d.kunde.name); return [...new Set([...(k && gl(k.name) === name ? K.personen(k) : []),...S.data.kunden.filter(x => x !== k && name && gl(x.name) === name).flatMap(K.personen)])]; };
const customers = () => { const m = new Map(S.data.kunden.map(k => [k.id,{id:k.id, kunde:K.nur(k), ref:k.ref, personen:K.personen(k), mail:k.mail || '', zu:k.zu, an:'', n:0, open:0}]));
  for (const k of S.data.kunden) if (m.has(k.zu)) m.get(k.zu).an = 'dritte';
  for (const d of S.data.docs) { const o = m.get(d.kid); if (o) { o.n++; if (d.typ === 'rechnung' && d.status === 'Offen') o.open += totals(d,S.data.settings).total; } if (d.fid !== d.kid && m.has(d.fid)) m.get(d.fid).n++; }
  return [...m.values()].sort((a,b) => a.kunde.name.localeCompare(b.kunde.name,'de')); };
const articles = () => itemList(S.data);
// Verknüpfung im Dokument: die Kennung gilt, der Name dient nur zum Wiederherstellen
const merkeZu = (d,id) => { const v = K.hole(S.data,id); d.zid = v ? v.id : ''; d.zu = v ? v.name : ''; };
const zuWahl = (id,zu) => opts([['','Keine'],...S.data.kunden.filter(k => K.darf(S.data,id,k.id)).sort((a,b) => a.name.localeCompare(b.name,'de')).map(k => [k.id,[k.name,k.ort].filter(Boolean).join(', ')])],zu || '');
// Länder mit Namen, die häufigsten zuerst. Ein alter Eintrag, den es nicht gibt, bleibt wählbar.
const {NAH, LAENDER} = K;
const landName = c => { try { return new Intl.DisplayNames([LOC],{type:'region'}).of(c) || c; } catch { return c; } };
const landWahl = v => { const c = (v || 'CH').toUpperCase(); return opts([...NAH,...LAENDER.map(x => [x,landName(x)]).sort((a,b) => a[1].localeCompare(b[1],'de')).map(x => x[0]),...(NAH.includes(c) || LAENDER.includes(c) ? [] : [c])].map(x => [x,landName(x)]),c); };
const zuName = id => K.hole(S.data,K.hole(S.data,id)?.zu)?.name || '';
function kundenRows(l){ return l.map(x => `${zeile('kunden',x.id,'k','data-kunde')}<div><b>${esc(x.kunde.name)}</b><small>${esc([x.kunde.zusatz.replace(/\n/g,', '),x.kunde.ort].filter(Boolean).join(', '))}</small>${x.zu ? `<small>Gehört zu ${esc(zuName(x.id))}</small>` : ''}${x.personen.length ? `<small>Ansprechperson: ${esc(x.personen.slice(0,3).join(', '))}${x.personen.length > 3 ? ' …' : ''}</small>` : ''}</div><div>${x.n} ${mz(x.n,'Dokument')}</div><div class="amt">${x.open ? `${chf(x.open)} offen` : ''}</div><div><button class="btn sm" data-kneu="${x.id}">Neue Rechnung</button></div></div>`).join(''); }
function kundenListe(){ const w = (view.q || '').toLowerCase().split(/\s+/), c = customers().filter(x => { const t = [...Object.values(x.kunde),...x.personen,x.mail,zuName(x.id)].join(' ').toLowerCase(); return w.every(q => t.includes(q)); });
  return kundenRows(c) || `<div class="none">${S.data.kunden.length ? 'Nichts gefunden.' : 'Noch keine Kunden. Sie erscheinen hier auch von selbst, sobald du ein Dokument schreibst.'}</div>`; }
function drawKunden(){ main.innerHTML = `<div class="head"><h2>Kunden</h2><button class="btn nurgross" data-nav="import">Aus Excel oder Word übernehmen</button><button class="btn pri" data-kedit="">Neuer Kunde</button></div><div class="tools"><input type="search" data-kq placeholder="Name, Ort oder Verwaltung" aria-label="Kunde suchen" value="${esc(view.q || '')}">${mehrereKnopf(S.data.kunden)}</div>${wahl ? '' : bewohnerHinweis()}<div class="list" id="rows">${kundenListe()}</div>${leiste()}`; zaehle(); }
function drawKunde(){
  const k = K.hole(S.data,view.id); if (!k) return go({name:'kunden'},true); const m = K.mitglieder(S.data,k.id), ids = new Set([k.id,...m.map(x => x.id)]), v = K.hole(S.data,k.zu), alle = customers();
  const docs = nachNummer(S.data.docs.filter(d => ids.has(d.kid) || ids.has(d.fid)));
  main.innerHTML = `<div class="head"><button class="btn zur" data-nav="kunden" aria-label="Zurück zu den Kunden"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Zurück</span></button><h2>${esc(k.name)}</h2><button class="btn del" data-kweg="${k.id}">Löschen</button><button class="btn" data-kedit="${k.id}">Ändern</button><button class="btn pri" data-kneu="${k.id}">Neue Rechnung</button></div>
  <section class="sec kd"><div><h3>Adresse</h3><p>${[k.name,...k.zusatz.split('\n'),[k.strasse,k.nr].filter(Boolean).join(' '),k.postfach,[k.plz,k.ort].filter(Boolean).join(' ')].filter(x => x.trim()).map(esc).join('<br>')}</p></div>${K.personen(k).length ? `<div><h3>${K.personen(k).length > 1 ? 'Ansprechpersonen' : 'Ansprechperson'}</h3><p>${K.personen(k).map(esc).join('<br>')}</p></div>` : ''}${k.mail ? `<div><h3>E-Mail</h3><p class="lang">${esc(k.mail)}</p></div>` : ''}${v ? `<div><h3>Zuständige Verwaltung</h3><p><button class="btn sm" data-kunde="${v.id}">${esc(v.name)}</button></p></div>` : ''}</section>
  ${m.length ? `<h3 class="ut">Gehören zu diesem Kunden (${m.length})</h3><div class="list">${kundenRows(alle.filter(x => x.zu === k.id))}</div>` : ''}
  <h3 class="ut">Dokumente${m.length ? ' von allen' : ''} (${docs.length})</h3><div class="list">${docs.map(docRow).join('') || '<div class="none">Noch keine Dokumente.</div>'}</div>`;
}
// Rechnungen gehen mal an die Verwaltung, mal direkt an den Bewohner. Passt die Adresse, schlägt das Tool die Verknüpfung vor.
const bewohnerHinweis = () => { const g = K.bewohnerVorschlag(S.data), l = g.flatMap(q => q.l); return l.length ? `<div class="note" id="bewohner"><p><b>Zu einer Verwaltung zuordnen?</b> An diesen Adressen hast du schon für eine Verwaltung gearbeitet: ${esc(l.slice(0,3).map(k => k.name).join(', '))}${l.length > 3 ? ' …' : ''}</p><button class="btn" data-bewohner>Anschauen</button></div>` : ''; };
function zeigBewohner(){
  const g = $('dialog'), alle = K.bewohnerVorschlag(S.data), ids = new Set(alle.flatMap(q => q.l.map(k => k.id))), st = merkeStand(() => S.data.kunden,['zu']), dst = merkeStand(() => S.data.docs,['zid','zu']); let i = 0, ja = 0, nein = false; if (!alle.length) return draw();
  g.addEventListener('close',() => { const di = new Set(dst.anders().map(d => d.id)); if (ja) erledigt(`${ja} ${mz(ja,'Kunde')} zugeordnet`,() => { st.zurueck(ids); dst.zurueck(di); }); else if (nein) { store.changed(); draw(); } },{once:true});
  const weiter = () => { if (++i < alle.length) zeige(); else g.close(); };
  function zeige(){ const {v,l} = alle[i]; g.className = 'aehnlich';
    g.innerHTML = `${alle.length > 1 ? `<small>Vorschlag ${i+1} von ${alle.length}</small>` : ''}<h3 tabindex="-1">Gehören diese zu «${esc(v.name)}»?</h3><p>Ihre Adresse steht schon auf Rechnungen an «${esc(v.name)}». Nach dem Zuordnen findest du dort auch die Rechnungen, die direkt an sie gingen. Die Rechnungen selbst ändern sich nicht.</p><div class="varianten">${l.map((k,n) => `<label><input type="checkbox" value="${n}" checked><span><b>${esc(k.name)}</b><small>${esc(adresse(k))}</small></span></label>`).join('')}</div><p class="err" role="alert"></p><button class="btn pri" data-ja>Zuordnen</button><button class="btn" data-nein>Nein, gehören nicht dazu</button><button class="btn" data-ende>Später entscheiden</button>`;
    $('[data-ende]',g).onclick = () => g.close(); $('[data-nein]',g).onclick = () => { for (const k of l) K.setze(k,{allein:true}); nein = true; weiter(); };
    $('[data-ja]',g).onclick = () => { const w = [...g.querySelectorAll('.varianten input:checked')].map(x => l[x.value]); if (!w.length) return $('.err',g).textContent = 'Wähle mindestens einen Kunden aus.'; for (const k of l) w.includes(k) ? setzeVerwaltung(k,v.id) : K.setze(k,{allein:true}); ja += w.length; weiter(); };
    zeig(g); g.scrollTop = 0; $('h3',g).focus(); }
  zeige();
}
// Dokumente merken sich die Verwaltung auch. Sonst käme beim nächsten Bearbeiten die alte zurück.
function setzeVerwaltung(k,zu){ K.setze(k,{zu}); for (const d of S.data.docs) if (d.kid === k.id && !d.an && (d.zid || '') !== zu && (d.zid != null || d.zu)) { merkeZu(d,zu); touch(d); } }
function editKunde(id,danach){
  const o = K.hole(S.data,id), k = o || {...K.leer(),ref:''}, g = $('dialog'), f = (n,l,c = '',a = '') => `<label class="${c}">${l}<input data-k="${n}" value="${esc(k[n] || '')}" autocomplete="off" ${a}></label>`;
  g.innerHTML = `<h3>${o ? 'Kunde ändern' : 'Neuer Kunde'}</h3><p class="err" role="alert"></p><div class="g">${f('name','Name oder Firma','s6')}<label class="s6">Ansprechpersonen beim Kunden<textarea data-k="ref" rows="2" autocomplete="off" placeholder="zum Beispiel Frau Keller">${esc(K.personen(k).join('\n'))}</textarea><small>Eine Person pro Zeile. Die oberste steht auf neuen Dokumenten.</small></label>${f('mail','E-Mail','s6','type="email" multiple inputmode="email" autocapitalize="off"')}<label class="s6">Zusatz (Abteilung, z. Hd.)<textarea data-k="zusatz" rows="2">${esc(k.zusatz)}</textarea></label>${f('strasse','Strasse','s4')}${f('nr','Nr.','kl')}${f('plz','PLZ','kl','inputmode="numeric"')}${f('ort','Ort','s4')}${f('postfach','Postfach','s4')}<label class="s6">Land<select data-k="land">${landWahl(k.land)}</select></label><label class="s6">Zuständige Verwaltung, falls es eine gibt<select data-kzu>${zuWahl(id,k.zu)}<option value="+">Neue Verwaltung …</option></select></label><label class="s6" hidden>Name der neuen Verwaltung<input data-kzn autocomplete="off"></label></div>${o ? '<p>Bestehende Dokumente behalten ihre Adresse. Nur angefangene Dokumente werden angepasst.</p>' : ''}<button class="btn pri" data-ok>Speichern</button><button class="btn" data-close>Abbrechen</button>`;
  const zu = $('[data-kzu]',g), zn = $('[data-kzn]',g); zu.onchange = () => { zn.parentNode.hidden = zu.value !== '+'; if (zu.value === '+') zn.focus(); };
  $('[data-ok]',g).onclick = () => { const w = Object.fromEntries([...g.querySelectorAll('[data-k]')].map(e => [e.dataset.k,e.value.trim()])), err = t => { $('.err',g).textContent = t; }; w.land ||= 'CH'; const leute = w.ref.split('\n'); delete w.ref;
    if (!w.name) return err('Bitte einen Namen eingeben.'); if (!mail.gueltig(w.mail)) return err('Diese E-Mail-Adresse stimmt nicht.'); const da = !o && K.finde(S.data,w); if (da) return err(`«${da.name}» gibt es schon.`);
    const nv = zu.value === '+' && zn.value.trim(); if (zu.value === '+' && !nv) return err('Bitte den Namen der Verwaltung eingeben.'); if (nv && key(nv) === key(w.name)) return err('Ein Kunde kann nicht zu sich selbst gehören.');
    const x = o || K.lege(S.data,w,{mail:w.mail}); const v = nv ? K.finde(S.data,{...K.leer(),name:nv},true) || S.data.kunden.find(q => key(q.name) === key(nv)) || K.lege(S.data,{...K.leer(),name:nv}) : null; K.setze(x,{...w,zu:v ? K.darf(S.data,x.id,v.id) ? v.id : '' : zu.value}); K.setzePersonen(x,leute); let n = 0;
    if (o) for (const d of S.data.docs) if (d.status === 'Entwurf' && d.kid === o.id) { d.kunde = K.nur(x); d.updated = Date.now(); n++; }
    store.changed(); g.close(); if (danach) return danach(x); go({name:'kunde',id:x.id},!!o); toast(o ? `Kunde gespeichert${n ? `, ${n} ${mz(n,'angefangenes Dokument')} angepasst` : ''}` : 'Kunde gespeichert'); };
  zeig(g); if (!o) $('[data-k=name]',g).focus();
}
function kundeWeg(id){ const o = K.hole(S.data,id), x = customers().find(q => q.id === id), m = K.mitglieder(S.data,id).length;
  frage(`«${o.name}» löschen?`,[['Löschen',() => { const zurueck = K.loesche(S.data,o); store.changed(); go({name:'kunden'}); toast('Kunde gelöscht','Rückgängig',() => { zurueck(); store.changed(); draw(); }); },'del'],['Abbrechen']],[x.n ? `${x.n === 1 ? 'Das Dokument bleibt' : `Die ${x.n} Dokumente bleiben`} mit der Adresse erhalten.` : '',m ? `${m} verknüpfte Kunden bleiben, gehören aber zu niemandem mehr.` : ''].filter(Boolean).join(' ')); }

function itemRows(){ const l = finde(S.data,view.q||''); return l.map(p => `${zeile('positionen',p.text,'i','data-item')}<div class="nr">${esc(p.nr)}</div><div><b>${esc(p.text.split('\n')[0])}</b><small>${esc(p.text.split('\n').slice(1).join(', '))}</small></div><div class="amt">${p.preis ? chf(num(p.preis)) : ''}</div><div class="act"><button class="btn sm del" data-forget="${esc(p.text)}">Löschen</button></div></div>`).join('') || `<div class="none">${view.q ? 'Nichts gefunden.' : 'Was du in einer Rechnung oder Offerte eingibst, merkt sich das Tool hier mit dem Preis. Beim nächsten Mal wählst du es nur noch aus.'}</div>`; }
function drawPos(){ main.innerHTML = `<div class="head"><h2>Leistungen</h2><button class="btn nurgross" data-nav="import">Aus Excel oder Word übernehmen</button><button class="btn" data-aufraeumen>Leistungen aufräumen</button><button class="btn pri" data-item="">Neue Leistung</button></div><div class="tools"><input type="search" data-iq placeholder="Nummer oder Text" aria-label="Leistung suchen" value="${esc(view.q||'')}">${mehrereKnopf(articles())}</div>${wahl ? '' : vorschlag()}<div class="list" id="rows">${itemRows()}</div>${leiste()}`; zaehle(); }
/* ---- Ähnliche Leistungen zum gleichen Preis zusammennehmen: beim Import und in der Liste ---- */
// Beim Import zählen auch schon gespeicherte Leistungen mit, aber nur in Gruppen mit mindestens einer neuen
const beimImport = () => view.name === 'import' && imp;
function aehnliche(){ const imp = beimImport(); if (!imp) return gruppen(articles()); const neu = imp.items.filter(i => i.an && i.text.trim()), da = new Set(neu.map(i => key(i.text))); return gruppen([...articles().filter(p => !da.has(key(p.text))).map(p => ({...p, alt:true, allein:p.allein || imp.getrennt.has(key(p.text))})),...neu]).filter(g => g.l.some(p => !p.alt && !p.allein)); }
const vorschlag = () => { const g = aehnliche(); return g.length ? `<div class="note" id="aehnlich"><p><b>Ähnliche Leistungen zusammennehmen?</b> Diese kosten gleich viel und heissen fast gleich: ${g.slice(0,3).map(q => `${esc(q.titel)} (${q.l.length})`).join(', ')}${g.length > 3 ? ' …' : ''}</p><button class="btn" data-aehnlich>Anschauen</button></div>` : ''; };
function zeigAehnliche(){
  const im = beimImport(), vorher = im ? {items:im.items.map(i => ({...i})), getrennt:new Set(im.getrennt)} : structuredClone(S.data.items), alle = aehnliche(), g = $('dialog'); let i = 0, weg = 0, neu = 0;
  const ende = () => g.close(); g.addEventListener('close',() => { if (neu || i) { if (!im) store.changed(); draw(); } if (neu) toast(`${weg} ähnliche Leistungen zusammengenommen.`,'Rückgängig',() => { if (im) { if (im !== beimImport()) return; Object.assign(im,vorher); } else { zurueck(S.data,vorher); store.changed(); } draw(); }); },{once:true});
  const weiter = () => { if (++i < alle.length) zeige(); else ende(); };
  const belegt = (t,l) => { const k = key(t), frei = l.some(p => key(p.text) === k); return !frei && (articles().some(p => key(p.text) === k) || !!im && im.items.some(p => p.an && key(p.text) === k)); };
  const trenne = l => { for (const p of l) if (!im) allein(S.data,p.text); else if (p.alt) im.getrennt.add(key(p.text)); else p.allein = true; };
  function zeige(){ const q = alle[i], alt = q.l.find(p => p.alt), name = alt ? alt.text : belegt(q.titel,q.l) ? q.l[0].text : q.titel; g.className = 'aehnlich';
    g.innerHTML = `${alle.length > 1 ? `<small>Vorschlag ${i+1} von ${alle.length}</small>` : ''}<h3 tabindex="-1">Zusammennehmen?</h3><p>Diese Leistungen kosten alle ${chf(q.preis)}. In der Liste bleibt dann nur eine davon. Deine Rechnungen und Offerten ändern sich nicht.</p><div class="varianten">${q.l.map((p,n) => `<label><input type="checkbox" value="${n}" checked><span><b>${esc(p.text.split('\n')[0])}</b><small>${esc(p.text.split('\n').slice(1).join(', '))}</small>${p.alt ? '<small>Schon gespeichert</small>' : ''}</span></label>`).join('')}</div><label>So heisst die Leistung danach<textarea rows="${Math.max(2,name.split('\n').length)}">${esc(name)}</textarea><small>Einzelheiten wie das Modell ergänzt du direkt in der Rechnung.</small></label><p class="err" role="alert"></p><button class="btn pri" data-ja>Zusammennehmen</button><button class="btn" data-nein>Getrennt lassen</button><button class="btn" data-ende>Später entscheiden</button>`;
    $('[data-ende]',g).onclick = ende; $('[data-nein]',g).onclick = () => { trenne(q.l); weiter(); };
    $('[data-ja]',g).onclick = () => { const l = [...g.querySelectorAll('.varianten input:checked')].map(x => q.l[x.value]), t = $('textarea',g).value.trim(), f = l.length < 2 ? 'Wähle mindestens zwei Leistungen aus oder lass sie getrennt.' : !t ? 'Bitte eine Bezeichnung eingeben.' : belegt(t,l) ? 'Diese Bezeichnung gibt es schon. Bitte schreibe sie etwas anders.' : ''; $('.err',g).textContent = f; if (f) return;
      trenne(q.l.filter(p => !l.includes(p))); if (!im) nimmZusammen(S.data,l,t); else { const n = l.filter(p => !p.alt), eins = {text:t, preis:l[0].preis, n:n.reduce((a,p) => a+p.n,0), spanne:'', an:true, allein:true, nr:n.find(p => p.nr)?.nr, nrFrei:n.some(p => p.nrFrei), ersetzt:l.flatMap(p => p.alt ? [p.text] : p.ersetzt || [])}, platz = im.items.indexOf(n[0]); if (platz < 0) im.items.push(eins); else im.items[platz] = eins; im.items = im.items.filter(p => !n.includes(p)); }
      weg += l.length; neu++; weiter(); };
    zeig(g); g.scrollTop = 0; $('h3',g).focus(); }
  zeige();
}
function editItem(text){ const p = articles().find(x => x.text === text) || {text:'',preis:''}, g = $('dialog');
  g.innerHTML = `<h3>${text ? 'Leistung ändern' : 'Neue Leistung'}</h3><p class="err" role="alert"></p><div class="g"><label class="s6">Nummer, damit du sie schnell findest<input data-nr value="${esc(p.nr || '')}" ${text ? '' : 'placeholder="Automatisch"'} autocomplete="off"></label><label class="s6">Was machst oder lieferst du?<textarea rows="4">${esc(p.text)}</textarea><small>Nur schreiben, was bei jedem Auftrag gleich ist. Name, Adresse oder Angaben zu einer bestimmten Tür gehören in die Rechnung.</small></label><label class="s6">${preisName(S.data.settings.mwstAb && num(S.data.settings.mwstSatz))}<input data-preis inputmode="decimal" value="${esc(p.preis)}"></label></div><button class="btn pri" data-ok>Speichern</button>${text ? `<button class="btn del nurklein" data-forget="${esc(text)}">Löschen</button>` : ''}<button class="btn" data-close>Abbrechen</button>`;
  $('[data-ok]',g).onclick = () => { const n = {text:$('textarea',g).value, preis:$('[data-preis]',g).value}, nr = $('[data-nr]',g).value.trim() || p.nr || '', da = mitNummer(S.data,nr), f = !n.text.trim() ? 'Bitte eine Bezeichnung eingeben.' : da && da.text !== text ? `Nummer ${nr} gehört schon zu «${da.text.split('\n')[0]}».` : ''; $('.err',g).textContent = f; if (f) return;
    const neuer = n.text.trim() !== text; if (text && neuer) forget(S.data,text); remember(S.data,n,Date.now(),true); if (nr !== p.nr || neuer) setzeNummer(S.data,n.text,nr); store.changed(); g.close(); draw(); }; zeig(g); }
function pickItems(){ const g = $('dialog'), d = doc(); let n = 0;
  g.innerHTML = '<h3>Meine Leistungen</h3><input type="search" placeholder="Nummer oder Text" aria-label="Leistung suchen"><div class="pick"></div><button class="btn pri" data-close>Fertig</button>';
  const fill = () => { const box = $('.pick',g); box.replaceChildren(...finde(S.data,$('input',g).value).map(p => { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = `<i class="nr">${esc(p.nr)}</i><b>${esc(p.text.split('\n')[0])}</b><span>${p.preis ? chf(num(p.preis)) : ''}</span><small>${esc(p.text.split('\n').slice(1).join(', '))}</small>`;
    b.onclick = () => { d.pos = d.pos.filter(x => x.text.trim() || (x.zusatz||'').trim() || num(x.preis)); d.pos.push({text:p.text,menge:'1',preis:p.preis,nr:p.nr}); delete d.neu; view.edited = true; touch(d); $('.pick',g).previousElementSibling.previousElementSibling.textContent = `${++n} hinzugefügt`; }; return b; })); if (!box.children.length) box.innerHTML = '<p>Nichts gefunden.</p>'; };
  $('input',g).oninput = fill; fill(); g.addEventListener('close',() => { if (n) { $('#pos').innerHTML = posHtml(d); preview(); } },{once:true}); zeig(g); }
// Nur die Liste «Leistungen». Bestehende Rechnungen und angefangene Dokumente bleiben, wie sie sind.
function zeigAufraeumen(){
  const alle = aufraeumenListe(S.data), g = $('dialog');
  if (!alle.length) return frage('Nichts aufzuräumen',[['Schliessen']],'In den Leistungen stehen keine Namen, Adressen oder anderen Angaben zu einem einzelnen Auftrag.');
  g.innerHTML = `<h3>Leistungen aufräumen?</h3><p>Diese Leistungen enthalten Angaben zu einem Auftrag, zum Beispiel einen Namen oder eine Adresse. Danach bleibt nur, was bei jedem Auftrag gleich ist. Material, Mass und Anzahl Schlüssel bleiben. Deine Rechnungen und Offerten ändern sich nicht.</p><div class="varianten">${alle.map((q,n) => `<div><label><input type="checkbox" value="${n}" checked><span><b>${esc(q.p.text.split('\n')[0])}</b><small>${esc(q.p.text.split('\n').slice(1).join(', '))}</small><small>Weg fällt: ${esc(q.weg.join(', ') || q.p.text)}</small></span></label><label class="auf">So bleibt die Leistung<textarea data-auf="${n}" rows="${Math.max(2,q.text.split('\n').length)}">${esc(q.text)}</textarea></label></div>`).join('')}</div><p class="err" role="alert"></p><button class="btn pri" data-ja>Aufräumen</button><button class="btn" data-close>Abbrechen</button>`;
  $('[data-ja]',g).onclick = () => {
    const wahl = [...g.querySelectorAll('.varianten input:checked')].map(x => ({alt:alle[x.value].p, text:$(`[data-auf="${x.value}"]`,g).value.trim()}));
    const f = !wahl.length ? 'Wähle mindestens eine Leistung aus.' : wahl.some(x => !x.text) ? 'Bitte eine Bezeichnung eingeben.' : '';
    $('.err',g).textContent = f; if (f) return;
    const vor = structuredClone(S.data.items); let n = 0, gleich = 0;
    for (const {alt,text} of wahl) {
      if (key(text) === key(alt.text) && text === alt.text.trim()) continue;
      const da = articles().find(p => key(p.text) === key(text) && p.text !== alt.text);
      if (da) { gleich++; continue; }
      forget(S.data,alt.text); remember(S.data,{text,preis:alt.preis},Date.now(),true); if (alt.nr) setzeNummer(S.data,text,alt.nr); n++;
    }
    g.close(); store.changed(); draw();
    toast(n ? `${n} ${mz(n,'Leistung')} aufgeräumt.` : 'Keine Leistung geändert.', ...(n ? ['Rückgängig',() => { zurueck(S.data,vor); store.changed(); draw(); }] : []));
    if (gleich) toast(gleich === 1 ? 'Eine Leistung behält ihren Text, weil der bereinigte Name schon vergeben ist. Nimm sie zusammen, wenn es dieselbe Leistung ist.' : `${gleich} Leistungen behalten ihren Text, weil der bereinigte Name schon vergeben ist. Nimm sie zusammen, wenn es dieselbe Leistung ist.`);
  };
  zeig(g);
}

/* ---- Mehrere auf einmal ändern oder löschen: Dokumente, Kunden, Leistungen ---- */
const mehrereKnopf = l => !wahl && l.length > 1 ? '<button class="btn mehrere" data-mehrere>Mehrere auswählen</button>' : '';
const leiste = () => wahl ? '<div class="aktion" id="aktion" role="group" aria-label="Auswahl"><p role="status"></p><button class="btn" data-wahl="alle"></button><button class="btn" data-wahl="aendern">Ändern</button><button class="btn del" data-wahl="loeschen">Löschen</button><button class="btn" data-wahl="ende">Fertig</button></div>' : '';
function auswahl(w){ const y = scrollY; wahl = w; draw(); scrollTo(0,y); $(w ? '[data-wahl=alle]' : '[data-mehrere]')?.focus({preventScroll:true}); }
const QUELLE = {docs:() => S.data.docs.map(d => [d.id,d]), kunden:() => S.data.kunden.map(k => [k.id,k]), positionen:() => articles().map(p => [p.text,p])};
// Nur was es noch gibt: Ein anderes Gerät kann inzwischen etwas gelöscht haben
const gewaehlt = () => QUELLE[wahl.art]().filter(([id]) => wahl.ids.has(id)).map(([,o]) => o);
const sichtbare = () => [...document.querySelectorAll('#rows [data-w]')];
function zaehle(){ const a = $('#aktion'); if (!a) return; const l = sichtbare(), da = l.filter(e => wahl.ids.has(e.dataset.w)).length, n = gewaehlt().length, weg = n - da;
  $('p',a).innerHTML = n ? `<b>${n} ausgewählt</b>${weg ? `<small>${weg} davon gerade nicht in der Liste</small>` : ''}` : 'Tippe an, was du ändern oder löschen willst.';
  const alle = $('[data-wahl=alle]',a); alle.textContent = l.length && da === l.length ? 'Keine auswählen' : 'Alle auswählen'; alle.disabled = !l.length; for (const k of ['aendern','loeschen']) $(`[data-wahl=${k}]`,a).disabled = !n; }
function hake(e,an = !wahl.ids.has(e.dataset.w)){ wahl.ids[an ? 'add' : 'delete'](e.dataset.w); e.setAttribute('aria-checked',an); zaehle(); }
function hakeAlle(){ const l = sichtbare(), an = !l.every(e => wahl.ids.has(e.dataset.w)); for (const e of l) hake(e,an); }
// Nach dem Speichern ist die Auswahl fertig, jede Sammeländerung lässt sich zurücknehmen
function erledigt(text,zurueck){ store.changed(); auswahl(null); toast(text,'Rückgängig',() => { zurueck(); store.changed(); draw(); }); }
const namen = l => l.length > 6 ? `${l.slice(0,5).join(', ')} und ${l.length-5} weitere` : l.join(', ');
// Merkt sich Felder und stellt sie wieder her. Sucht neu, weil ein Abgleich inzwischen etwas ersetzt haben kann.
function merkeStand(quelle,felder){ const vor = new Map(quelle().map(o => [o.id,felder.map(f => o[f])])), anders = o => vor.has(o.id) && felder.some((f,i) => o[f] !== vor.get(o.id)[i]);
  return {anders:() => quelle().filter(anders), zurueck(ids){ for (const o of quelle()) if (ids.has(o.id) && anders(o)) { felder.forEach((f,i) => { const w = vor.get(o.id)[i]; w === undefined ? delete o[f] : o[f] = w; }); o.updated = Math.max(Date.now(),(o.updated || 0)+1); } }}; }
function fenster(titel,felder,pruefen,fertig){ const g = $('dialog'); g.className = ''; g.innerHTML = `<h3>${titel}</h3>${felder}<p class="wirkt" role="status"></p><p class="err" role="alert"></p><button class="btn pri" data-ok>Ändern</button><button class="btn" data-close>Abbrechen</button>`;
  const zeige = () => { $('.err',g).textContent = ''; $('.wirkt',g).innerHTML = pruefen(g).text || ''; }; g.querySelectorAll('input,select').forEach(e => e.oninput = zeige);
  $('[data-ok]',g).onclick = () => { const r = pruefen(g); $('.err',g).textContent = r.fehler || ''; if (r.fehler) return; g.close(); fertig(r); }; zeige(); zeig(g); }
const mehrereAendern = () => ({docs:aendereDocs, kunden:aendereKunden, positionen:aenderePreise})[wahl.art](gewaehlt());
const mehrereLoeschen = () => ({docs:loescheDocs, kunden:loescheKunden, positionen:loescheItems})[wahl.art](gewaehlt());

// Angefangene bleiben aussen vor: Sie werden erst nach der Prüfung beim Speichern offen
function aendereDocs(alle){ const l = alle.filter(d => d.status !== 'Entwurf'), n = alle.length, neu = alle.length - l.length;
  if (!l.length) return frage('Zuerst speichern',[['Schliessen']],'Diese Dokumente sind erst angefangen. Öffne und speichere sie, dann kannst du ihren Status ändern.');
  const st = [...new Set(l.flatMap(d => STATUS[d.typ].slice(1)))], mitFrist = l.filter(d => T[d.typ].due && d.status === 'Offen');
  const plan = g => { const s = $('[data-ms]',g).value, am = $('[data-mam]',g).value, f = $('[data-mf]',g)?.value || ''; $('[data-mam]',g).closest('label').hidden = s !== 'Bezahlt';
    const a = s ? l.filter(d => STATUS[d.typ].includes(s) && d.status !== s) : [], b = f ? mitFrist.filter(d => f >= d.datum) : [], k = new Set([...a,...b]).size;
    return {s,am,f,a,b,text:s || f ? `Das ändert ${k} von ${n} ausgewählten.${k < n ? ' Beim Rest passt es nicht oder es ist schon so.' : ''}` : '', fehler:!s && !f ? 'Wähle aus, was du ändern willst.' : s === 'Bezahlt' && !am ? 'Bitte ein Datum eingeben.' : !k ? 'Das passt bei keinem ausgewählten Dokument.' : ''}; };
  fenster(`${n} ${mz(n,'Dokument')} ändern`,`<div class="g"><label class="s6">Status<select data-ms>${opts([['','Nicht ändern'],...st.map(x => [x,sag(x)])],'')}</select></label><label class="s6">Bezahlt am<input type="date" data-mam value="${today()}"></label>${mitFrist.length ? '<label class="s6">Neue Frist, zahlbar oder gültig bis<input type="date" data-mf><small>Leer lassen, wenn die Frist gleich bleibt.</small></label>' : ''}</div>${neu ? `<p>Angefangene Dokumente (${neu}) ändern sich nicht. Öffne und speichere sie zuerst.</p>` : ''}`,plan,({s,am,f,a,b}) => {
    const stand = merkeStand(() => S.data.docs,['status','bezahltAm','faellig','satz']);
    for (const d of b) d.faellig = f;
    for (const d of a) if (s === 'Bezahlt') bezahlen(d,am); else { fest(d); d.status = s; if (d.typ === 'rechnung' && s === 'Offen') d.bezahltAm = ''; }
    const w = stand.anders(), ids = new Set(w.map(d => d.id)), k = new Set([...a,...b]).size; for (const d of w) touch(d);
    // Die Frist steht auf dem Dokument, darum gespeicherte PDF wie beim Bearbeiten nachführen
    const pdfs = async () => { if (S.mode === 'linked') for (const d of b) if (d.pdf && S.data.docs.includes(d)) await savePdf(d,true); };
    erledigt(`${k} ${mz(k,'Dokument')} geändert`,() => { stand.zurueck(ids); pdfs(); }); pdfs(); }); }
function loescheDocs(l){ const n = l.length, re = l.filter(d => d.typ === 'rechnung' && !['Entwurf','Storniert'].includes(d.status)), rest = l.filter(d => !re.includes(d)), wer = namen(l.map(d => d.nr));
  const weg = (raus,storno) => { const stand = merkeStand(() => S.data.docs,['status']), kopie = structuredClone(raus), ids = new Set(raus.map(d => d.id)), st = new Set(storno.map(d => d.id));
    for (const d of storno) { fest(d); d.status = 'Storniert'; touch(d); } S.data.docs = S.data.docs.filter(d => !ids.has(d.id)); for (const id of ids) S.data.deleted[id] = Date.now();
    erledigt([storno.length ? `${storno.length} ${mz(storno.length,'Rechnung')} storniert` : '',raus.length ? `${raus.length} ${mz(raus.length,'Dokument')} gelöscht` : ''].filter(Boolean).join(', '),() => { stand.zurueck(st); for (const c of kopie) { delete S.data.deleted[c.id]; S.data.docs.push({...c, id:uid(), updated:Date.now()}); } }); };
  if (!re.length) return frage(`${n} ${mz(n,'Dokument')} löschen?`,[['Löschen',() => weg(l,[]),'del'],['Abbrechen']],wer);
  frage(`${n} ${mz(n,'Dokument')} löschen?`,[[rest.length ? 'Rechnungen ungültig machen, Rest löschen' : 'Ungültig machen',() => weg(rest,re),'pri'],['Trotzdem alle löschen',() => weg(l,[]),'del'],['Abbrechen']],`${wer}. ${re.length === 1 ? 'Darunter ist 1 verschickte Rechnung.' : `Darunter sind ${re.length} verschickte Rechnungen.`} Verschickte Rechnungen musst du 10 Jahre aufbewahren. Ungültig machen (stornieren) heisst: Sie bleiben in der Liste, zählen aber nicht mehr, und der Kunde muss sie nicht bezahlen.`); }

function aendereKunden(l){ const n = l.length, ids = new Set(l.map(k => k.id)), v = S.data.kunden.filter(k => !ids.has(k.id) && !ids.has(k.zu)).sort((a,b) => a.name.localeCompare(b.name,'de'));
  fenster(`${n} ${mz(n,'Kunde')} ändern`,`<div class="g"><label class="s6">Zuständige Verwaltung<select data-mz>${opts([['-','Nicht ändern'],['','Keine'],...v.map(k => [k.id,[k.name,k.ort].filter(Boolean).join(', ')])],'-')}</select></label><label class="s6">Ansprechperson beim Kunden<input data-mr autocomplete="off"><small>Leer lassen, wenn sie gleich bleibt.</small></label></div>`,
    g => { const zu = $('[data-mz]',g).value, ref = $('[data-mr]',g).value.trim(); return {zu,ref,fehler:zu === '-' && !ref ? 'Wähle aus, was du ändern willst.' : ''}; },({zu,ref}) => {
      const a = merkeStand(() => S.data.kunden,['zu','ref']), b = merkeStand(() => S.data.docs,['zid','zu']);
      const dazu = ref ? l.filter(k => !K.hatPerson(k,ref)) : [];
      for (const k of l) { if (ref) { K.personZurueck(k,ref); K.person(k,ref); K.setze(k,{ref}); } if (zu !== '-') setzeVerwaltung(k,zu); }
      const di = new Set(b.anders().map(d => d.id)); erledigt(`${n} ${mz(n,'Kunde')} geändert`,() => { a.zurueck(ids); for (const k of dazu) K.ohnePerson(k,ref); b.zurueck(di); }); }); }
function loescheKunden(l){ const n = l.length, ids = new Set(l.map(k => k.id)), docs = S.data.docs.filter(d => ids.has(d.kid) || ids.has(d.fid)).length;
  frage(`${n} ${mz(n,'Kunde')} löschen?`,[['Löschen',() => { const zurueck = K.loescheAlle(S.data,l); erledigt(`${n} ${mz(n,'Kunde')} gelöscht`,zurueck); },'del'],['Abbrechen']],`${namen(l.map(k => k.name))}.${docs ? ` ${docs === 1 ? 'Das Dokument bleibt' : `Die ${docs} Dokumente bleiben`} mit der Adresse erhalten.` : ''}`); }

function aenderePreise(l){ const n = l.length, kurzName = p => p.text.split('\n')[0];
  fenster(`${n} ${mz(n,'Leistung')} ändern`,`<div class="g"><label class="s6">Was soll mit den Preisen passieren?<select data-mw>${opts([['rauf','Um Prozent erhöhen'],['runter','Um Prozent senken'],['fest','Neuer Preis für alle']],'rauf')}</select></label><label class="s6"><span data-ml></span><input data-mp inputmode="decimal" autocomplete="off"></label></div>`,g => {
    const art = $('[data-mw]',g).value, roh = $('[data-mp]',g).value, z = roh.trim() ? parse(roh) : null, ok = z !== null && (art === 'fest' ? z >= 0 : z > 0 && z <= (art === 'rauf' ? 500 : 99)); $('[data-ml]',g).textContent = art === 'fest' ? 'Neuer Preis' : 'Prozent, zum Beispiel 5';
    const neu = ok ? l.map(p => [p,neuerPreis(p.preis,art,z)]).filter(([p,w]) => w && w !== p.preis) : [], ohne = art === 'fest' ? 0 : l.filter(p => !p.preis).length;
    return {neu,fehler:!ok ? art === 'fest' ? 'Bitte einen Betrag eingeben, zum Beispiel 1’200.50.' : `Bitte eine Zahl bis ${art === 'rauf' ? 500 : 99} eingeben.` : !neu.length ? 'Damit ändert sich kein Preis.' : '',
      text:neu.slice(0,4).map(([p,w]) => p.preis ? `${esc(kurzName(p))}: bisher ${chf(num(p.preis))}, neu <b>${chf(num(w))}</b>` : `${esc(kurzName(p))}: neu <b>${chf(num(w))}</b>`).join('<br>') + (neu.length > 4 ? `<br>Und ${neu.length-4} weitere` : '') + (ok && ohne ? `<br>Leistungen ohne Preis (${ohne}) ändern sich nicht.` : '') + '<br>Prozente werden auf 5 Rappen gerundet. Bestehende Dokumente bleiben unverändert.'}; },
    ({neu}) => { const vor = structuredClone(S.data.items); setzePreise(S.data,neu.map(([p,w]) => [p.text,w])); erledigt(`${neu.length} ${mz(neu.length,'Leistung')} geändert`,() => zurueck(S.data,vor)); }); }
function loescheItems(l){ const n = l.length;
  frage(`${n} ${mz(n,'Leistung')} löschen?`,[['Löschen',() => { const vor = structuredClone(S.data.items); for (const p of l) forget(S.data,p.text); erledigt(`${n} ${mz(n,'Leistung')} gelöscht`,() => zurueck(S.data,vor)); },'del'],['Abbrechen']],`${namen(l.map(p => p.text.split('\n')[0]))}. Bestehende Dokumente bleiben unverändert.`); }

/* ---- Zahlungen: Datei aus dem E-Banking mit den Rechnungen abgleichen ---- */
let bank = null;
async function leseBank(files){
  const listen = [], konten = [], fehler = []; for (const f of files) try { const r = await leseDatei(f); listen.push(r.zahlungen); konten.push(...r.konten); } catch (e) { fehler.push(`${f.name}: ${verstaendlich(e) || 'Diese Datei kann das Tool nicht lesen. Lade sie im E-Banking nochmals herunter.'}`); }
  const eigen = (S.data.settings.iban || '').replace(/\s/g,''), fremd = eigen && konten.length && !konten.some(k => k.replace(/\s/g,'') === eigen);
  bank = {...abgleich(S.data.docs,S.data.settings,zusammen(listen)), fehler, fremd, gelesen:listen.length}; draw(); scrollTo(0,0);
}
function drawZahlungen(){
  const offen = S.data.docs.filter(d => d.typ === 'rechnung' && d.status === 'Offen').sort((a,b) => (a.faellig || '9').localeCompare(b.faellig || '9')), wahl = `<input type="file" id="bank" multiple hidden>`;
  const nochOffen = l => l.length ? `<h3>Noch offen</h3><div class="list">${l.map(d => { const m = mahnungen(d).find(x => x.status !== 'Entwurf'); return `<div class="row z" data-open="${d.id}" tabindex="0" role="button"><div><b>${esc(d.nr)} · ${esc(d.kunde.name || 'Ohne Kunde')}</b><small>${d.faellig ? 'Zahlbar bis '+dt(d.faellig)+', '+frist(d) : 'Ohne Frist'}${m ? `, erinnert am ${dt(m.datum)}` : ''}</small></div><div class="amt">${chf(totals(d,S.data.settings).total)}</div><div class="st">${tag(d)}</div><div class="act">${overdue(d) ? mahnKnopf(d,'sm','Zahlungserinnerung') : ''}</div></div>`; }).join('')}</div>` : '<p class="lead">Keine offenen Rechnungen.</p>';
  if (!bank) { main.innerHTML = `<div class="head"><h2>Zahlungen</h2><button class="btn pri" data-bank="datei">Kontoauszug auswählen</button></div>
    <p class="lead">Das Tool sieht nach, welche Rechnungen bezahlt sind. Du brauchst dazu eine Datei aus deinem E-Banking. Sie bleibt auf diesem Gerät, und du bestätigst jede Zahlung selbst.</p><p class="lead">Ohne Datei geht es auch: Tippe unter «Dokumente» bei der Rechnung auf «Zahlung erhalten».</p>
    <details class="note"><summary>Wo finde ich die Datei?</summary><p>Du findest sie im E-Banking bei den Kontoauszügen. Sie heisst dort «camt.053», «XML» oder «CSV». Ein PDF geht nicht. Kommst du nicht weiter, frag deine Bank nach dem «Kontoauszug als camt.053».</p><p>PostFinance, camt.053: Einmal beim Kundendienst «Elektronische Kontodokumente, camt.053 mit Details» bestellen. Danach in E-Finance unter «Dokumente», «Kontoauszüge» herunterladen.</p><p>PostFinance, CSV ohne Bestellung: «Bewegungsübersicht», «Alle Bewegungen», Konto und Zeitraum wählen, ganz unten «Exportieren». Unter «Anzeige einstellen» muss «Buchungsdetails» angehakt sein, sonst fehlt die Rechnungsnummer.</p><p>Raiffeisen: «Zahlungen», «Datentransfer», «Download Kontodaten», Format «XML (ISO)».</p><p>Andere Banken: Suche nach «Kontoauszug», «camt.053» oder «Export».</p></details>${store.demo ? '<p><button class="btn" data-bank="beispiel">Mit Beispieldatei ausprobieren</button></p>' : ''}${nochOffen(offen)}${wahl}`; return; }
  const n = bank.zeilen.filter(z => z.an).length, drin = new Set(bank.zeilen.filter(z => z.sicher).map(z => z.id)), zeit = bank.von ? ` vom ${dt(bank.von)} bis ${dt(bank.bis)}` : '';
  main.innerHTML = `<div class="head zwei"><h2>Zahlungen</h2>${bank.zeilen.length ? `<button class="btn" data-bank="abbruch">Abbrechen</button><button class="btn pri" data-bank="speichern" ${n ? '' : 'disabled'}>${n ? `${n} als bezahlt übernehmen` : 'Nichts ausgewählt'}</button>` : '<button class="btn pri" data-bank="datei">Kontoauszug auswählen</button>'}</div>
  ${bank.fehler.length ? `<div class="note bad" role="alert"><p>${bank.fehler.map(esc).join('<br>')}</p></div>` : ''}${bank.fremd ? '<div class="note"><p>Die IBAN in der Datei ist eine andere als in deinen Einstellungen. Prüfe, ob es das richtige Konto ist.</p></div>' : ''}
  ${bank.sammel ? `<div class="note"><p>${bank.sammel} ${bank.sammel === 1 ? 'Sammelbuchung enthält' : 'Sammelbuchungen enthalten'} keine einzelnen Zahlungen. Das Tool sieht darum nicht, wer bezahlt hat. Frag deine Bank nach dem Kontoauszug mit Details.</p><p class="tip">Für die Bank: camt.053 mit Details oder zusätzlich camt.054.</p></div>` : ''}
  ${bank.gelesen ? `<p class="lead">${bank.anzahl} ${mz(bank.anzahl,'Zahlungseingang')}${zeit}.${bank.schon ? ` ${bank.schon} davon ${bank.schon === 1 ? 'gehört' : 'gehören'} zu Rechnungen, die schon als bezahlt markiert sind.` : ''}${bank.zeilen.length ? '' : ' Keine passt zu einer offenen Rechnung.'}</p>` : ''}
  ${bank.zeilen.length ? `<h3>Gefunden</h3><div class="list">${bank.zeilen.map((z,i) => { const d = z.wahl.find(x => x.id === z.id); return `<div class="imp z"><input type="checkbox" data-bz="${i}" ${z.an ? 'checked' : ''} aria-label="${esc(d.nr)} als bezahlt übernehmen"><div>${z.wahl.length > 1 ? `<select data-bw="${i}" aria-label="Rechnung">${opts(z.wahl.map(x => [x.id,`${x.nr} · ${x.kunde.name}`]),z.id)}</select>` : `<b>${esc(d.nr)} · ${esc(d.kunde.name || 'Ohne Kunde')}</b>`}<small>${esc([dt(z.datum),z.von].filter(Boolean).join(', '))}</small><span class="tag ${z.sicher ? 'Bezahlt' : ''}">${z.grund}</span></div><div class="amt">${z.whg === 'CHF' ? '' : esc(z.whg)+' '}${chf(z.betrag)}${z.betrag !== z.soll ? `<small>von ${chf(z.soll)}</small>` : ''}</div></div>`; }).join('')}</div>` : ''}
  ${nochOffen(offen.filter(d => !drin.has(d.id)))}
  ${bank.ohne.length ? `<details class="note"><summary>${bank.ohne.length} ${mz(bank.ohne.length,'Zahlung')} ohne passende Rechnung</summary><p>${bank.ohne.slice(0,200).map(z => `${dt(z.datum)}, ${esc(z.whg)} ${chf(z.betrag)}, ${esc((z.von || z.text).slice(0,80))}`).join('<br>')}</p></details>` : ''}${wahl}`;
}
function bankWahl(el){ const z = bank.zeilen[el.dataset.bz], zaehle = () => { const n = bank.zeilen.filter(z => z.an).length, b = $('[data-bank=speichern]'); b.disabled = !n; b.textContent = n ? `${n} als bezahlt übernehmen` : 'Nichts ausgewählt'; };
  z.an = el.checked; if (z.an && z.betrag < z.soll) { z.an = el.checked = false; frage(`Es fehlen noch CHF ${chf(z.soll-z.betrag)}`,[['Nein, offen lassen',null,'pri'],['Ja, der Rest ist erledigt',() => { z.an = el.checked = true; zaehle(); }]],`Bezahlt sind ${z.whg} ${chf(z.betrag)} von CHF ${chf(z.soll)}. Trotzdem die ganze Rechnung als bezahlt markieren?`); } zaehle(); }
// Die ganze Zeile hakt das Kästchen an
main.addEventListener('click',e => { const z = e.target.closest('.imp.z,.imp.d'); if (z && !e.target.closest('input,select,button')) $('input[type=checkbox]:enabled',z)?.click(); });
function bankSpeichern(){ const zurueck = []; for (const z of bank.zeilen) { const d = z.an && S.data.docs.find(x => x.id === z.id); if (d && d.status !== 'Bezahlt') zurueck.push(bezahlen(d,z.datum)); }
  const alt = bank; bank = null; draw(); scrollTo(0,0); toast(`${zurueck.length} ${mz(zurueck.length,'Rechnung')} als bezahlt übernommen`,'Rückgängig',() => { zurueck.forEach(f => f()); bank = alt; draw(); }); }

/* ---- Kasse ---- */
// Papierformat für den nächsten Druck. Ein Bondrucker bekommt genau die Länge des Bons, sonst schneidet er falsch ab.
function seitenformat(css){ let e = $('#format'); if (!e) { e = document.createElement('style'); e.id = 'format'; document.head.append(e); } e.textContent = css; }
// Mit eingetragener Druckeradresse geht der Bon direkt dorthin, sonst über das Druckfenster des Geräts
let druckt = false;
async function druckeBon(html,name){
  const s = S.data.settings; if (!s.bonDrucker || store.demo) return druckfenster(html,name); if (druckt) return; druckt = true;
  const e = document.createElement('div'); e.innerHTML = html; wartet('Bon wird gedruckt'); let f; try { f = await lauf(() => sende(s.bonDrucker,e,s.bonBreite)); } finally { druckt = false; fertig(); }
  if (!f) return toast(`${name} ist gedruckt.`);
  frage(`${name} wurde nicht gedruckt`,[['Nochmals versuchen',() => druckeBon(html,name),'pri'],['Über das Druckfenster drucken',() => druckfenster(html,name)],['Schliessen']],f);
}
async function druckfenster(html,name){
  const breite = S.data.settings.bonBreite, a4 = breite === 'A4', mm = a4 ? 80 : +breite || 80, e = document.createElement('div'); e.className = 'bon'; e.style.width = (a4 ? 90 : mm-8)+'mm'; e.innerHTML = html;
  const m = $('#measure'); m.replaceChildren(e); await document.fonts.ready; const hoch = Math.ceil(e.getBoundingClientRect().height*25.4/96)+10;
  seitenformat(a4 ? '@page{size:A4 portrait;margin:15mm}' : `@page{size:${mm}mm ${Math.max(hoch,mm+1)}mm;margin:3mm 4mm}`); $('#print').replaceChildren(e);
  const title = document.title; document.title = name; addEventListener('afterprint',() => { document.title = title; },{once:true}); window.print();
}
const {drawKasse, drawAbschluss} = kasse({S, store, main, $, opts, toast, frage, zeig, go, notice:() => notice(), drucke:druckeBon});

/* ---- Treuhand ---- */
let tr = {jahr:'', teil:'', art:'rechnung'};
const TEILE = [['','Ganzes Jahr'],['1','1. Quartal'],['2','2. Quartal'],['3','3. Quartal'],['4','4. Quartal'],['h1','1. Halbjahr'],['h2','2. Halbjahr']];
function zeitraum(){ const [a,b] = {'':['01-01','12-31'],1:['01-01','03-31'],2:['04-01','06-30'],3:['07-01','09-30'],4:['10-01','12-31'],h1:['01-01','06-30'],h2:['07-01','12-31']}[tr.teil]; return [`${tr.jahr}-${a}`,`${tr.jahr}-${b}`]; }
const trName = () => `Treuhand ${tr.jahr}${tr.teil ? ' '+TEILE.find(t => t[0] === tr.teil)[1].replace('. ','-') : ''}`;
// Wem gehört der Umsatz? Rechnungen direkt an Bewohner zählen bei ihrer Verwaltung, wie in der Kundenansicht.
const umsatzVon = d => { const k = K.gehoertZu(S.data,d) || K.hole(S.data,d.kid); return k ? {id:k.id, name:k.name} : {id:'', name:d.kunde.name || ''}; };
function umsatz(r){ const l = proKunde(r,umsatzVon), max = l[0]?.netto || 1; if (!l.length) return '';
  const z = (k,i) => `<${k.id ? `button data-kunde="${k.id}"` : 'div'} class="um"><b>${i+1}. ${esc(k.name || 'Ohne Kunde')}</b><b class="amt">${chf(k.netto)}</b><i class="anteil" aria-hidden="true"><i style="width:${Math.max(0,k.netto/max*100).toFixed(1)}%"></i></i><small>${k.n} ${mz(k.n,'Rechnung')}, im Schnitt ${chf(k.schnitt)}</small><small class="amt">${k.anteil.toFixed(k.anteil < 10 ? 1 : 0)}%</small><small class="ganz">Letzte Rechnung ${dt(k.letzte)}${k.offen ? ` · <span class="late">${chf(k.offen)} offen</span>` : ''}</small></${k.id ? 'button' : 'div'}>`;
  return `<h3>Umsatz pro Kunde</h3><p class="lead">Ohne MWST, der höchste zuoberst. Rechnungen direkt an Bewohner zählen bei ihrer Verwaltung.</p><div class="list ums">${l.slice(0,10).map(z).join('')}${l.length > 10 ? `<details class="mehr"><summary>Alle ${l.length} Kunden zeigen</summary>${l.slice(10).map((k,i) => z(k,i+10)).join('')}</details>` : ''}</div>`; }
const balkenZeile = (name,wert,max,klein) => `<div class="um"><b>${name}</b><b class="amt">${chf(wert)}</b><i class="anteil" aria-hidden="true"><i style="width:${max > 0 ? Math.max(0,wert/max*100).toFixed(1) : 0}%"></i></i>${klein ? `<small class="ganz">${klein}</small>` : ''}</div>`;
// Was sonst noch hilft: Zahlen im Überblick, Umsatz pro Monat und pro Leistung
function einblicke(r,von,bis){
  const zaehlt = r.rows.filter(q => q.d.status !== 'Storniert'), n = zaehlt.length, mit = [...r.rows,...r.kasse.rows]; if (!n && !r.kasse.n) return ''; const j = +tr.jahr-1, vj = s => j+s.slice(4), ende = bis < today() ? bis : today();
  const vor = report(S.data.docs,S.data.settings,vj(von),vj(ende),tr.art,S.data.bons).gesamt.netto, z = zahlTage(r), off = S.data.docs.filter(d => d.typ === 'offerte' && d.datum >= von && d.datum <= bis && d.status !== 'Entwurf'), ja = off.filter(d => d.status === 'Angenommen').length;
  const zahlen = [...(n ? [['Im Schnitt pro Rechnung',chf(r2(r.summe.netto/n))]] : []),...(z ? [['Bezahlt im Schnitt nach',`${z.tage} ${mz(z.tage,'Tag')}`]] : []),...(vor ? [[`Umsatz ${j}, gleicher Zeitraum`,chf(vor)]] : []),...(off.length ? [['Offerten angenommen',`${ja} von ${off.length}`]] : [])];
  const m = proMonat({rows:mit},tr.art), mm = Math.max(...m.map(x => x.netto)), l = proLeistung({rows:mit});
  return `${zahlen.length ? `<h3>Auf einen Blick</h3><div class="stats blick">${zahlen.map(([a,b]) => `<div><span>${a}</span>${b}</div>`).join('')}</div>` : ''}
  ${m.length > 1 ? `<h3>Umsatz pro Monat</h3><div class="list ums">${m.map(x => balkenZeile(`${monat.format(new Date(x.monat+'-01'))} ${x.monat.slice(0,4)}`,x.netto,mm)).join('')}</div>` : ''}
  ${l.length ? `<h3>Umsatz pro Leistung</h3><p class="lead">Ohne MWST. Zusammengezählt wird nach der ersten Zeile, zum Beispiel alle «Zimmerschlüssel».</p><div class="list ums">${l.slice(0,10).map((x,i) => balkenZeile(`${i+1}. ${esc(x.name)}`,x.netto,l[0].netto,`Auf ${x.n} ${mz(x.n,'Beleg')}`)).join('')}</div>` : ''}`;
}
function drawTreuhand(){
  const jahre = [...new Set([today().slice(0,4),...S.data.docs.filter(d => d.typ === 'rechnung').flatMap(d => [d.datum,d.bezahltAm]).filter(Boolean).map(d => d.slice(0,4)),...S.data.bons.map(b => b.datum.slice(0,4))])].sort().reverse(); tr.jahr = tr.jahr || jahre[0];
  const [von,bis] = zeitraum(), r = report(S.data.docs,S.data.settings,von,bis,tr.art,S.data.bons), zahl = tr.art === 'zahlung';
  main.innerHTML = `<div class="head zwei"><h2>Treuhand</h2><button class="btn pri" data-tr="zip" ${r.rows.length || r.kasse.n ? '' : 'disabled'}>Unterlagen speichern (Liste und PDF)</button><button class="btn" data-tr="xlsx">Nur Excel-Liste</button></div>
  <div class="tools"><select data-trf="jahr" aria-label="Jahr">${opts(jahre,tr.jahr)}</select><select data-trf="teil" aria-label="Zeitraum">${opts(TEILE,tr.teil)}</select><select data-trf="art" aria-label="Abrechnungsart">${opts([['rechnung','Nach Rechnungsdatum'],['zahlung','Nach Zahlungsdatum']],tr.art)}</select></div>
  <p class="lead">Nach Rechnungsdatum heisst bei der MWST «vereinbart», nach Zahlungsdatum «vereinnahmt». Welches für dich gilt, sagt dir deine Treuhand. «Unterlagen» sind die Excel-Liste und jede Rechnung als PDF, zusammen in einer Datei.</p>
  <div class="stats"><div><span>Netto exkl. MWST</span>${chf(r.gesamt.netto)}</div><div><span>MWST</span>${chf(r.gesamt.mwst)}</div><div><span>Total</span>${chf(r.gesamt.total)}</div><div><span>Offen am ${dt(bis)}</span>${chf(r.offenSumme.total)}</div></div>
  ${zahl && r.ohneDatum.length ? `<div class="note"><p>${r.ohneDatum.length} bezahlte ${r.ohneDatum.length === 1 ? 'Rechnung hat' : 'Rechnungen haben'} kein Zahlungsdatum und ${r.ohneDatum.length === 1 ? 'fehlt' : 'fehlen'} deshalb hier: ${esc(r.ohneDatum.slice(0,8).map(d => d.nr).join(', '))}${r.ohneDatum.length > 8 ? ' …' : ''}. Trage in der Rechnung «Bezahlt am» ein.</p></div>` : ''}
  ${r.kasse.n ? `<h3>Davon Kasse</h3><div class="list" style="margin-bottom:24px"><div class="row t"><div><b>${chf(r.kasse.total)}</b><small>${r.kasse.n} ${mz(r.kasse.n,'Bon')}</small></div>${r.kasse.arten.map(a => `<div class="amt"><small>${sag(a.art)}</small>${chf(a.total)}</div>`).join('')}<div class="amt"><small>MWST</small>${chf(r.kasse.mwst)}</div></div></div>` : ''}
  ${umsatz(r)}${einblicke(r,von,bis)}
  <h3>MWST nach Satz</h3><div class="list" style="margin-bottom:24px">${r.saetze.map(q => `<div class="row t"><div><b>${q.satz ? q.satz.toFixed(1)+'%' : 'Ohne MWST'}</b><small>${[q.n && `${q.n} ${mz(q.n,'Rechnung')}`,q.bons && `${q.bons} ${mz(q.bons,'Bon')}`].filter(Boolean).join(', ')}</small></div><div class="amt"><small>Netto</small>${chf(q.netto)}</div><div class="amt"><small>MWST</small>${chf(q.mwst)}</div><div class="amt"><small>Total</small>${chf(q.total)}</div></div>`).join('') || '<div class="none">Keine Rechnungen in diesem Zeitraum.</div>'}</div>
  ${r.rows.length ? `<h3>Diese Rechnungen sind dabei</h3><div class="list">${r.rows.map(({d,total}) => `<div class="row f" data-open="${d.id}" tabindex="0" role="button"><div><b>${esc(d.nr)} · ${esc(d.kunde.name || 'Ohne Kunde')}</b><small>${dt(d.datum)}${d.bezahltAm ? ', bezahlt '+dt(d.bezahltAm) : ''}</small></div><div class="amt">${chf(total)}</div><div>${tag(d)}</div></div>`).join('')}</div>` : ''}
  <p class="lead" style="margin-top:16px">Angefangene Rechnungen sind nicht enthalten, stornierte stehen mit 0.00 in der Liste.</p>`;
}
async function exportTreuhand(mitPdf){
  const [von,bis] = zeitraum(), s = S.data.settings, r = report(S.data.docs,s,von,bis,tr.art,S.data.bons), xl = excel(r,s,von,bis,tr.art,proKunde(r,umsatzVon)), name = trName();
  await luft(); if (!mitPdf) return toast(await store.saveExport(xl,name+'.xlsx'));
  const bytes = async b => new Uint8Array(await b.arrayBuffer()), files = [{name:name+'.xlsx',data:await bytes(xl)}], used = new Set();
  for (const [i,{d}] of r.rows.entries()) { wartet(`PDF ${i+1} von ${r.rows.length} wird erstellt`); wieWeit(i,r.rows.length); await luft(); let n = fileName(d); while (used.has(n)) n += ' (2)'; used.add(n); files.push({name:`Rechnungen/${n}.pdf`,data:await bytes(await makePdf(d))}); }
  wieWeit(); if (S.mode === 'linked') wartet('ZIP wird gespeichert'); toast(await store.saveExport(zip(files),name+'.zip'));
}

/* ---- Bestehende Word-Rechnungen einlesen ---- */
let imp = null, impFehler = [];
const WORD = /\.(docx?|docm)$/i;
// Android lässt nur Dateien antippen, deren Typ hier steht. WhatsApp speichert manche ohne Typ (octet-stream).
const WORDTYP = '.docx,.doc,.docm,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.ms-word,application/vnd.ms-word.document.macroenabled.12,application/octet-stream';
const fehlerListe = l => l.length ? `<details class="note"${l.length < 6 ? ' open' : ''}><summary>${l.length} ${mz(l.length,'Datei')} nicht erkannt</summary><p>${l.map(f => esc(f.name)+': '+esc(f.grund)).join('<br>')}</p></details>` : '';
// Erste Ansicht nach der Einrichtung: zuerst das, wofür man gekommen ist
function drawLos(){ if (S.data.docs.length) return go({name:'docs'},true); main.innerHTML = `<div class="setup"><h2>Geschafft. Was möchtest du tun?</h2><button class="btn pri" data-new="rechnung">Erste Rechnung schreiben</button><button class="btn" data-new="offerte">Erste Offerte schreiben</button><button class="btn" data-nav="import">Kunden und Rechnungen übernehmen, zum Beispiel aus Excel</button><button class="btn" data-nav="docs">Zuerst umschauen</button></div>`; }
// Android braucht auch hier die Typen, und viele Programme speichern CSV als gewöhnlichen Text
const TABTYP = '.xlsx,.xlsm,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/comma-separated-values,text/tab-separated-values,text/plain,application/octet-stream';
const NOETIG = {kunden:'Nötig ist nur der Name.', leistungen:'Nötig ist nur die Bezeichnung.', rechnungen:'Nötig sind Nummer, Datum, Kunde und ein Preis oder Total. Hat eine Rechnung mehrere Leistungen, steht jede auf einer eigenen Zeile mit derselben Nummer.'};
const beispielHtml = (a,i) => { const [k,...r] = beispiel(a); return `<details class="bsp"${i ? '' : ' open'}><summary>${BLATT[a]}</summary><p>${NOETIG[a]}</p><div class="tab" tabindex="0" role="region" aria-label="${BLATT[a]}"><table><thead><tr>${k.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.map(z => `<tr>${z.map(c => `<td${typeof c === 'number' ? ' class="z"' : ''}>${esc(zelle(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><button class="btn" data-beispiel="${a}">Dieses Beispiel als CSV herunterladen</button></details>`; };
// Sind die Preise in der Tabelle ohne MWST, rechnet das Tool sie um: Auf Rechnungen verstehen sie sich mit MWST
const mitOhne = l => { const o = l.filter(q => q.ohne).length; return `<div class="mwst"><p class="lead">Sind die Preise in deiner Datei mit oder ohne MWST?</p><div class="wahl" role="group" aria-label="Preise in der Datei"><button data-ohne="" aria-pressed="${!o}">Mit MWST</button><button data-ohne="1" aria-pressed="${o === l.length}">Ohne MWST</button></div></div>`; };
const mwstFrage = () => { const s = S.data.settings; if (!imp.tabelle || !s.mwstAb || !num(s.mwstSatz)) return ''; const l = imp.tab === 'pos' ? imp.items.filter(i => i.roh) : imp.tab === 'docs' ? imp.docs.filter(d => !d.da && satzImport(d)) : []; return l.length ? mitOhne(l) : ''; };
const fremdHinweis = () => imp.fremd?.length ? `<p class="note">Für diese Spalten hat das Tool kein Feld, sie werden nicht übernommen: ${esc(imp.fremd.join(', '))}</p>` : '';
function drawImport(){
  const n = S.files.filter(f => WORD.test(f.name) && !f.name.startsWith('~')).length;
  if (!imp) { main.innerHTML = `<div class="setup breit daten"><h2>Daten übernehmen</h2><p>Hole deine Kunden, Leistungen und Rechnungen aus einer anderen Liste oder einem anderen Programm. Du prüfst alles, bevor etwas gespeichert wird. Deine Dateien bleiben unverändert.</p>${fehlerListe(impFehler)}
    <section><h3>Aus Excel oder CSV</h3><p>In der ersten Zeile stehen die Titel der Spalten, zum Beispiel Name und Ort. Die Reihenfolge ist egal, und was du nicht hast, lässt du weg. CSV ist eine einfache Tabelle, die fast jedes Programm speichern kann.</p>
    <button class="btn pri" data-imp="tabelle">Excel- oder CSV-Datei auswählen</button><input type="file" id="tabellen" multiple hidden accept="${TABTYP}">
    <h4>So sieht die Datei aus</h4><p>Alle Beispiele sind erfunden. Lade eine Beispieldatei herunter und ersetze den Inhalt durch deine Angaben.</p>${Object.keys(BLATT).map(beispielHtml).join('')}<button class="btn" data-beispiel="excel">Beispieldatei für Excel herunterladen (alle drei)</button></section>
    <section><h3>Aus Word-Rechnungen</h3><p>Das Tool liest deine Word-Dateien und übernimmt daraus deine Rechnungen und Offerten, deine Kunden und deine Leistungen mit Preisen.</p>
    ${n ? `<button class="btn" data-imp="ordner">${n} Word-${mz(n,'Datei')} aus «${esc(S.dir.name)}» übernehmen</button>` : ''}<button class="btn" data-imp="dateien">Word-Dateien auswählen</button>${store.canPick() ? '<button class="btn" data-imp="anderer">Anderen Ordner auswählen</button>' : ''}<input type="file" id="words" multiple hidden accept="${WORDTYP}"></section><button class="btn" data-nav="docs">Abbrechen</button></div>`; return; }
  if (imp.lauf) { main.innerHTML = `<div class="setup">${ring}<h2>${imp.tabelle ? 'Deine Tabelle wird gelesen' : 'Word-Dateien werden gelesen'}</h2><p role="status" id="prog">${imp.lauf}</p><div id="progb">${balken(0,1)}</div></div>`; return; }
  const SCHRITT = [['docs','Rechnungen und Offerten prüfen','Rechnungen und Offerten'],['kunden','Kunden prüfen','Kunden'],['pos','Leistungen prüfen','Leistungen']].filter(q => imp.tabs.includes(q[0])), ende = SCHRITT.length-1, nr = SCHRITT.findIndex(s => s[0] === imp.tab), z = impZahl();
  main.innerHTML = `<div class="head zwei"><h2>${SCHRITT[nr][1]}</h2><button class="btn" data-imp="abbruch">Abbrechen</button>${nr < ende ? '<button class="btn pri" data-imp="weiter">Weiter</button>' : '<button class="btn pri" data-imp="speichern">Alles übernehmen</button>'}</div>
  <p class="lead">${ende ? `Schritt ${nr+1} von ${ende+1}. Gespeichert wird erst am Schluss.` : 'Gespeichert wird erst, wenn du auf «Alles übernehmen» tippst.'}</p>
  ${fehlerListe(imp.fehler)}${fremdHinweis()}
  <div class="tabs always"${ende ? '' : ' hidden'}>${SCHRITT.map(([k,,n]) => `<button data-itab="${k}" class="${imp.tab === k ? 'on' : ''}">${n} (<span id="c-${k}">${z[k]}</span>)</button>`).join('')}</div>
  <div class="tools">${imp.tab === 'pos' ? '<p class="lead">Diese Leistungen kannst du in neuen Rechnungen auswählen. Bei mehreren Preisen ist der neueste eingetragen.</p><input type="search" data-impq placeholder="In der Vorschau suchen" aria-label="In der Vorschau suchen">' : imp.tab === 'kunden' ? '<p class="lead">Stimmen Name und Adresse? Hier kannst du sie korrigieren.</p>' : imp.tabelle && imp.docs.every(d => d.da || d.stand) ? '' : imp.tabelle ? '<p class="lead">Bei einigen Rechnungen steht nicht, ob sie bezahlt sind. Wähle es bei jeder Rechnung, oder für alle diese auf einmal:</p><button class="btn" data-imp="bezahlt">Alle diese sind bezahlt</button><button class="btn" data-imp="offen">Keine davon ist bezahlt</button>' : '<p class="lead">Ob eine Rechnung bezahlt ist, steht nicht in der Word-Datei. Wähle es bei jeder Rechnung, oder für alle auf einmal:</p><button class="btn" data-imp="bezahlt">Alle sind bezahlt</button><button class="btn" data-imp="offen">Keine ist bezahlt</button>'}${imp.tab === 'kunden' ? '' : '<button class="btn" data-imp="alle">Alle auswählen</button><button class="btn" data-imp="keine">Auswahl aufheben</button>'}</div>${mwstFrage()}${imp.tab === 'pos' ? vorschlag() : ''}
  <div class="list">${imp.tab === 'pos' ? imp.items.map((p,i) => `<div class="imp"><input type="checkbox" data-i="${i}.an" ${p.an ? 'checked' : ''} aria-label="Übernehmen"><textarea data-i="${i}.text" rows="${p.text.split('\n').length}" aria-label="Bezeichnung">${esc(p.text)}</textarea><div><input data-i="${i}.preis" inputmode="decimal" value="${esc(p.preis)}" aria-label="Preis"><small>${p.n ? `${p.n}× verwendet` : p.nr ? `Nummer ${esc(p.nr)}` : ''}${p.spanne ? `<br>${p.spanne}` : ''}</small></div>${p.hinweis ? `<small class="warn">${esc(p.hinweis)}</small>` : ''}</div>`).join('') || '<div class="none">Keine Leistungen erkannt.</div>'
    : imp.tab === 'kunden' ? impKunden() : imp.docs.map((d,i) => `<div class="imp d"><input type="checkbox" data-d="${i}.an" ${d.an ? 'checked' : ''} ${d.da || !d.nr || !d.datum ? 'disabled' : ''} aria-label="Übernehmen"><div><b>${T[d.typ].name} ${esc(d.nr || 'ohne Nummer')}</b><small>${esc([dt(d.datum),d.kunde.name || 'Kunde nicht erkannt',d.name].filter(Boolean).join(' · '))}</small><small class="warn"${d.hinweis ? '' : ' hidden'}>${esc(d.hinweis)}</small>${d.frei ? `<div class="nach"><label>Nummer<input data-d="${i}.nr" value="${esc(d.nr)}"></label><label>Datum<input type="date" data-d="${i}.datum" value="${esc(d.datum)}"></label></div>` : ''}</div><div class="amt">${chf(d.summe)}</div><select data-d="${i}.status" aria-label="Status">${opts([...(d.status ? [] : [['','Bitte wählen']]),...STATUS[d.typ].slice(1).map(x => [x,sag(x)])],d.status)}</select></div>`).join('')}</div>${nr < ende ? '<button class="btn pri unten" data-imp="weiter">Weiter</button>' : '<button class="btn pri unten" data-imp="speichern">Alles übernehmen</button>'}`;
}
const nimmt = d => d.an && d.nr && d.datum;
// Ein Kunde, zu dem eine ausgewählte Rechnung gehört, kommt immer mit
const gebraucht = k => imp.docs.filter(d => d.k === k && nimmt(d));
const impZahl = () => ({docs:imp.docs.filter(nimmt).length, kunden:imp.kunden.filter(k => !k.da && k.o.name.trim() && (k.an || gebraucht(k).length)).length, pos:imp.items.filter(i => i.an).length});
function impKunden(){ return imp.kunden.map((k,i) => { const l = imp.docs.filter(d => d.k === k), fest = gebraucht(k).length > 0, f = (n,label,cls) => `<label class="${cls}">${label}<input data-k2="${i}.${n}" value="${esc(k.o[n])}"></label>`, zu = l.slice(0,3).map(d => `${T[d.typ].name} ${d.nr || 'ohne Nummer'}`).join(', ')+(l.length > 3 ? ' …' : '');
  return k.da ? `<div class="imp k"><input type="checkbox" disabled aria-label="Übernehmen"><div><b>${esc(k.o.name)}</b><small>${esc([[k.o.strasse,k.o.nr].filter(Boolean).join(' '),[k.o.plz,k.o.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small><small>${k.neu ? `Schon im Tool vorhanden. Wird ergänzt: ${esc(k.neu.was.join(', '))}` : 'Schon im Tool vorhanden'}</small></div></div>`
    : `<div class="imp k"><input type="checkbox" data-k2="${i}.an" ${fest || k.an ? 'checked' : ''} ${fest ? 'disabled' : ''} aria-label="Übernehmen"><div><div class="g">${f('name','Name oder Firma','s6')}${f('strasse','Strasse','s4')}${f('nr','Nr.','s2')}${f('plz','PLZ','s2 plz')}${f('ort','Ort','s4')}</div>${k.o.name ? '' : '<small class="warn">Kunde nicht erkannt. Bitte den Namen eintragen.</small>'}${k.hinweis ? `<small class="warn">${esc(k.hinweis)}</small>` : ''}<small>${esc([k.o.zusatz.replace(/\n/g,', '),k.o.postfach,k.leute?.length && `Ansprechperson: ${k.leute.join(', ')}`,k.mail,k.v && `Gehört zu ${k.v.name}`,zu].filter(Boolean).join(' · '))}</small></div></div>`; }).join('') || '<div class="none">Keine Kunden erkannt.</div>'; }
// Was bei früher übernommenen Dokumenten ergänzt werden kann: Feld im Tool, Feld aus der Word-Datei
const NACH = [['ref','ref'],['bemerkung','vermerk']];
const fehltText = d => { const x = S.data.docs.find(q => q.id === d.fehlt) || {}; return [d.ref && !x.ref?.trim() ? `Ansprechperson: ${d.ref}` : '',d.vermerk && !x.bemerkung?.trim() ? `Bemerkung: ${d.vermerk.split('\n')[0]}` : ''].filter(Boolean).join(', '); };
// Hinweise neu bestimmen, auch nachdem eine Nummer oder ein Datum ergänzt wurde
function pruefeImport(docs){ const seen = new Set();
  for (const d of docs) { const k = d.typ+d.nr, ok = d.stated === null || Math.abs(d.stated-d.summe) < .06, dup = !!d.nr && seen.has(k); seen.add(k); d.da = !!d.nr && S.data.docs.some(x => x.typ === d.typ && x.nr === d.nr); d.fehlt = d.da ? S.data.docs.find(x => x.typ === d.typ && x.nr === d.nr && x.quelle && NACH.some(([f,von]) => d[von] && !x[f]?.trim()))?.id : ''; d.gut = !d.da && !!d.nr && !!d.datum && ok && !dup && !d.unklar && !d.drei;
    d.hinweis = d.fehlt ? `Schon im Tool vorhanden. Wird ergänzt: ${fehltText(d)}` : d.da ? 'Schon im Tool vorhanden' : !d.nr ? 'Keine Nummer erkannt. Bitte eintragen.' : !d.datum ? 'Kein Datum erkannt. Bitte eintragen.' : dup ? 'Nummer kommt mehrfach vor' : !ok ? `Im Dokument steht Total ${chf(d.stated)}, bitte prüfen` : d.unklar ? 'Auf jeder Zeile steht derselbe Betrag. Bitte prüfe das Total.' : d.drei ? 'Ein Betrag hat drei Stellen nach dem Punkt oder Komma. Bitte prüfe das Total.' : d.mehrere ? 'Mehrere Kunden heissen so. Bitte prüfe nachher die Adresse.' : d.nurTotal ? 'Leistungen nicht erkannt. Nur das Total wird übernommen.' : ''; } }
// Gleiche Kunden zusammenfassen, schon gespeicherte wiedererkennen. Das neuste Dokument gibt die Adresse vor.
function sammleKunden(docs){ const tmp = {kunden:[...S.data.kunden]}, aus = new Map();
  for (const d of docs) { let o = K.finde(tmp,d.kunde,true); const da = !!o && S.data.kunden.includes(o); if (!o) { o = K.lege(tmp,d.kunde,{ref:(d.ref || '').trim()}); if (!o.name) tmp.kunden.pop(); } else if (!da && !o.ref && d.ref) o.ref = d.ref.trim();
    if (!aus.has(o)) aus.set(o,{o, da, an:true, vor:K.nur(o)}); d.k = aus.get(o); }
  return [...aus.values()].sort((a,b) => !!a.o.name - !!b.o.name || a.da - b.da || a.o.name.localeCompare(b.o.name,'de')); }
// Ansprechperson und Bemerkung aus der Word-Datei bei früher übernommenen Dokumenten ergänzen, nur wo noch nichts steht
function trageNach(l){ const st = merkeStand(() => S.data.docs,NACH.map(([f]) => f)); for (const d of l) { const x = S.data.docs.find(q => q.id === d.fehlt); if (!x) continue; for (const [f,von] of NACH) if (d[von] && !x[f]?.trim()) x[f] = d[von]; touch(x); } const ids = new Set(st.anders().map(d => d.id)); return () => st.zurueck(ids); }
// Auftragsangaben nur dann ins eigene Feld, wenn die Trennung eindeutig ist. Sonst bleibt der ganze Text auf der Zeile.
function teileAuftrag(d){ const namen = [d.kunde?.name, d.fuer, d.ref].filter(Boolean); for (const p of d.pos || []) { const t = teilen(p.text, namen); if (t.klar) { p.text = t.text; p.zusatz = t.zusatz; } } }
async function runImport(files){
  const s = S.data.settings, own = [(s.strasse+' '+s.nr).trim(), s.firma, s.inhaber, s.mail]; impFehler = []; imp = {lauf:`0 von ${files.length}`}; view = {name:'import'}; draw(); const docs = [], fehler = [];
  for (let i = 0; i < files.length; i++) { const f = files[i]; if (i % 5 === 0) { $('#prog').textContent = `${i} von ${files.length}`; $('#progb').innerHTML = balken(i,files.length); await new Promise(r => setTimeout(r)); }
    if (/^~\$/.test(f.name)) continue;
    try { const d = await readWord(f.h ? await f.h.getFile() : f, own); if (!d.pos.length && d.nr && d.stated > 0) { d.nurTotal = true; d.pos = [{text:`Gemäss ${T[d.typ].name} ${d.nr}`,menge:'1',preis:d.stated.toFixed(2)}]; d.summe = d.stated; } teileAuftrag(d); if (d.pos.length) docs.push(d); else fehler.push({name:f.name,grund:'keine Leistungen und kein Total gefunden'}); } catch (e) { fehler.push({name:f.name,grund:e.message}); } }
  if (!docs.length) { imp = null; impFehler = fehler; draw(); return toast(fehler.length ? `In ${fehler.length} ${mz(fehler.length,'Datei')} wurde keine Rechnung erkannt.` : 'Keine Word-Dateien gefunden.'); }
  docs.sort((a,b) => (b.datum||'').localeCompare(a.datum||'')); pruefeImport(docs);
  if (docs.every(d => d.da) && docs.some(d => d.fehlt)) { imp = null; const l = docs.filter(d => d.fehlt); draw();
    return frage('Angaben ergänzen?',[['Ergänzen',() => { const zurueck = trageNach(l); store.changed(); go({name:'docs'}); toast(`${l.length} ${mz(l.length,'Dokument')} ergänzt`,'Rückgängig',() => { zurueck(); store.changed(); draw(); }); },'pri'],['Abbrechen']],`Diese Rechnungen hast du schon übernommen. In der Word-Datei steht noch etwas, das im Tool fehlt, zum Beispiel bei ${l[0].nr}: ${fehltText(l[0])}`); }
  for (const d of docs) { d.an = d.gut; d.frei = !d.nr || !d.datum; d.status = d.typ === 'rechnung' ? '' : 'Offen'; }
  imp = {docs, fehler, kunden:sammleKunden(docs), items:collect(docs.filter(d => !d.nurTotal && !d.da)), getrennt:new Set(), tab:'docs', tabs:['docs','kunden','pos']}; draw(); scrollTo(0,0);
}
/* ---- Kunden, Leistungen und Rechnungen aus Excel oder CSV ---- */
const satzImport = d => rate({typ:d.typ, status:'Offen', datum:d.datum, leistung:d.leistung, satz:satzAm(d.leistung || d.datum,num(S.data.settings.mwstSatz))},S.data.settings);
// Preise ohne MWST auf Preise mit MWST umrechnen, immer vom Wert aus der Datei aus
const drauf = (v,satz) => r2(num(v)*(1+satz/100)).toFixed(2);
function rechneDoc(d){ const q = d.ohne ? satzImport(d) : 0; for (const p of d.pos) p.preis = q ? drauf(p.roh,q) : p.roh; d.stated = d.rohTotal === null ? null : q && d.gleichArt ? r2(d.rohTotal*(1+q/100)) : d.rohTotal; d.summe = r2(d.pos.reduce((a,p) => a + lineTotal(p),0));
  // Beim Umrechnen pro Stück entstehen Rappen Unterschied, das ist kein Fehler in der Datei
  if (q && d.stated !== null && Math.abs(d.stated-d.summe) <= .006*d.pos.reduce((a,p) => a + Math.abs(num(p.menge)) + 1,0)) d.stated = null; }
const rechneItem = i => { const vor = i.gerechnet; i.gerechnet = i.ohne && i.roh ? drauf(i.roh,num(S.data.settings.mwstSatz)) : i.roh; if (vor === undefined || i.preis === vor) i.preis = i.gerechnet; };
// Was nur auf den Rechnungen steht, wird auch als Leistung angeboten. Der alte Preis ersetzt aber nie einen gespeicherten.
// Steht dort nur die erste Zeile einer Leistung aus der Liste, ist es dieselbe.
function ausRechnungen(){ const da = new Set([...articles(),...imp.liste].flatMap(p => [key(p.text),key(p.text.split('\n')[0])])); imp.items = [...imp.liste,...collect(imp.docs.filter(d => !d.nurTotal && !d.da)).filter(p => !da.has(key(p.text)))]; }
function setzeOhne(an){ if (imp.tab === 'pos') for (const i of imp.items) { if (i.roh) { i.ohne = an; rechneItem(i); } } else { for (const d of imp.docs) { d.ohne = an; rechneDoc(d); } pruefeImport(imp.docs); ausRechnungen(); } pruefeItems(); draw(); }
// Steht eine Leistung schon im Tool, ändert sich ihr Preis nur, wenn man sie ankreuzt
function pruefeItems(erst){ const seen = new Set(), nrn = new Set(); for (const i of imp.liste) { const k = key(i.text), da = articles().find(p => key(p.text) === k), dup = seen.has(k); seen.add(k); const nk = key(i.nr || ''), besetzt = nk && !da && (nrn.has(nk) || mitNummer(S.data,i.nr)); if (nk) nrn.add(nk); i.nrFrei = !!nk && !besetzt && !da;
    const gleich = da && (!i.preis || num(da.preis) === num(i.preis)); i.hinweis = dup ? 'Kommt in der Datei mehrfach vor' : gleich ? 'Schon im Tool vorhanden' : da ? `Schon im Tool mit Preis ${chf(num(da.preis))}. Ankreuzen, um den Preis zu ändern.` : i.falsch ? `Preis «${i.falsch}» nicht erkannt. Bitte eintragen.` : i.drei ? `Preis ${chf(num(i.preis))} richtig? In der Datei hat er drei Stellen nach dem Punkt.` : besetzt ? `Nummer ${i.nr} gibt es schon. Das Tool gibt eine neue.` : ''; if (erst) i.an = !dup && !da; } }
// Kunden aus der Kundenliste und aus den Rechnungen zusammenführen und schon gespeicherte wiedererkennen
function kundenAusTabelle(l,docs){
  const tmp = {kunden:[...S.data.kunden]}, aus = new Map(), nrn = new Map();
  const nimm = z => { let o = z.kdnr && nrn.get(z.kdnr); if (!o) o = z.name ? K.finde(tmp,z) : null; const da = !!o && S.data.kunden.includes(o); if (!o) { o = K.lege(tmp,z); if (!o.name) tmp.kunden.pop(); } if (z.kdnr) nrn.set(z.kdnr,o);
    let e = aus.get(o); if (!e) aus.set(o,e = {o, da, an:true, leute:[], mail:'', zuName:'', adr:null}); const hatAdr = z.strasse || z.plz || z.ort || z.postfach;
    if (hatAdr && !(o.strasse || o.plz || o.ort || o.postfach)) { if (da) e.adr ||= K.nur(z); else Object.assign(o,K.nur(z),{name:o.name, zusatz:o.zusatz || z.zusatz}); }
    for (const x of z.ref) if (!e.leute.some(y => key(y) === key(x)) && !(da && K.personen(o).some(y => key(y) === key(x)))) e.leute.push(x);
    if (z.mail && !o.mail && !e.mail) { if (mail.gueltig(z.mail)) e.mail = z.mail; else e.hinweis = `E-Mail «${z.mail}» stimmt nicht und wird nicht übernommen.`; } if (z.zu && !o.zu) e.zuName ||= z.zu; return e; };
  for (const z of l) nimm(z);
  for (const d of docs) { const z = d.kunde, nurName = z.name && !z.kdnr && !(z.strasse || z.plz || z.ort || z.postfach || z.zusatz); d.mehrere = !!nurName && tmp.kunden.filter(k => key(k.name) === key(z.name)).length > 1; d.k = nimm({...z, ref:d.ref ? [d.ref] : z.ref}); }
  // «Gehört zu»: Eine Verwaltung, die nirgends steht, kommt als Kunde dazu
  for (const e of [...aus.values()]) if (e.zuName && key(e.zuName) !== key(e.o.name)) { const v = tmp.kunden.find(k => k !== e.o && key(k.name) === key(e.zuName)); e.v = v || nimm({...K.leer(),name:e.zuName,ref:[]}).o; }
  for (const d of docs) { const o = d.k.o, leer = !(d.kunde.strasse || d.kunde.plz || d.kunde.ort || d.kunde.postfach); d.kunde = leer && o.name ? K.nur(d.k.adr || o) : K.nur(d.kunde); }
  for (const e of aus.values()) { e.vor = K.nur(e.o); if (e.da) { const was = [e.adr && 'Adresse',e.mail && 'E-Mail',e.leute.length && 'Ansprechperson',e.v && 'Verwaltung'].filter(Boolean); if (was.length) e.neu = {was}; } }
  return [...aus.values()].sort((a,b) => !!a.o.name - !!b.o.name || a.da - b.da || a.o.name.localeCompare(b.o.name,'de'));
}
async function runTabelle(files){
  impFehler = []; imp = {lauf:`0 von ${files.length}`, tabelle:true}; view = {name:'import'}; draw(); const teile = [], fehler = [];
  for (const [i,f] of files.entries()) { $('#prog').textContent = `${i} von ${files.length}`; $('#progb').innerHTML = balken(i,files.length); await new Promise(r => setTimeout(r)); try { teile.push(...await leseTabelle(f)); } catch (e) { fehler.push({name:f.name,grund:e.message}); } }
  const art = a => teile.filter(t => t.art === a).flatMap(t => t.l), docs = art('rechnungen').filter(d => d.nr || d.datum || d.pos.length), liste = art('leistungen');
  const nichts = () => { imp = null; impFehler = fehler; draw(); toast('In der Datei stehen keine Kunden, Leistungen oder Rechnungen.'); }; if (!teile.some(t => t.l.length)) return nichts();
  imp = {tabelle:true, docs, liste, fehler, items:[], getrennt:new Set(), fremd:[...new Set(teile.flatMap(t => t.fremd))]};
  for (const d of docs) { d.rohTotal = d.stated; d.pos = d.pos.map(({einheit,...p}) => ({...p, menge:[p.menge,einheitName(einheit)].filter(Boolean).join(' '), roh:p.preis})); teileAuftrag(d); rechneDoc(d); d.stand = !!d.status || d.typ !== 'rechnung'; d.status ||= d.typ === 'rechnung' ? '' : 'Offen'; d.frei = !d.nr || !d.datum; }
  docs.sort((a,b) => (b.datum||'').localeCompare(a.datum||'') || (b.nr||'').localeCompare(a.nr||'','de',{numeric:true})); imp.kunden = kundenAusTabelle(art('kunden'),docs); pruefeImport(docs); for (const d of docs) d.an = d.gut;
  for (const i of liste) { i.text = katalogText(i.text) || i.text; i.roh = i.preis; rechneItem(i); } pruefeItems(true); ausRechnungen();
  imp.tabs = [docs.length && 'docs',imp.kunden.length && 'kunden',imp.items.length && 'pos'].filter(Boolean); if (!imp.tabs.length) return nichts(); imp.tab = imp.tabs[0]; draw(); scrollTo(0,0);
}
// Bei jeder Rechnung muss gewählt sein, ob sie bezahlt ist
function statusOffen(){ const l = imp.docs.filter(d => nimmt(d) && !d.status); if (!l.length) return false; if (imp.tab !== 'docs') { imp.tab = 'docs'; drawImport(); } const n = l.length, el = $(`[data-d="${imp.docs.indexOf(l[0])}.status"]`); el.setAttribute('aria-invalid','true'); el.scrollIntoView({block:'center'}); el.focus({preventScroll:true});
  toast(n === 1 ? 'Bitte bei 1 Rechnung noch wählen, ob sie bezahlt ist.' : `Bitte bei ${n} Rechnungen noch wählen, ob sie bezahlt sind.`); return true; }
function saveImport(){
  if (statusOffen()) return; const now = Date.now(), s = S.data.settings, tabelle = imp.tabelle, vorItems = structuredClone(S.data.items), st = merkeStand(() => S.data.kunden,['name','zusatz','strasse','nr','postfach','plz','ort','land','mail','ref','personen','zu']), dazu = [], items = imp.items.filter(i => i.an && i.text.trim()), docs = imp.docs.filter(nimmt), nach = imp.docs.filter(d => d.fehlt), kunden = imp.kunden.filter(k => !k.da && k.o.name.trim() && (k.an || gebraucht(k).length));
  // Von Hand eingetragener Name, den es schon gibt: gespeicherten Kunden verwenden
  for (const k of kunden) { k.o.name = k.o.name.trim(); const da = !k.vor.name && K.finde(S.data,k.o,true); if (da) { k.vor = K.nur({}); k.o = da; } else { k.o.updated = now; S.data.kunden.push(k.o); dazu.push(k.o); } }
  for (const k of imp.kunden) if (tabelle && (k.neu || kunden.includes(k))) { if (k.adr) K.setze(k.o,{...k.adr, name:k.o.name, zusatz:k.o.zusatz || k.adr.zusatz}); if (k.mail && !k.o.mail) K.setze(k.o,{mail:k.mail}); if (k.leute.length) { if (k.o.personen) k.o.personen = {...k.o.personen}; K.setzePersonen(k.o,[...K.personen(k.o),...k.leute]); } }
  for (const k of imp.kunden) if (k.v && !k.o.zu && (k.neu || kunden.includes(k)) && K.darf(S.data,k.o.id,k.v.id)) K.setze(k.o,{zu:k.v.id});
  // Korrigierte Angaben gelten auch auf den übernommenen Dokumenten, sonst behält jedes seine eigene Adresse
  for (const d of docs) if (!d.k.da) for (const f of K.FELDER) if (d.k.o[f] !== d.k.vor[f]) d.kunde[f] = d.k.o[f];
  const ids = new Set(); for (const d of docs) { const id = uid(); ids.add(id); S.data.docs.push({id, typ:d.typ, nr:d.nr, status:d.status, satz:satzAm(d.leistung || d.datum,num(s.mwstSatz)), datum:d.datum || today(), leistung:d.leistung || d.datum || '', leistungBis:'', faellig:d.faellig ? d.faellig : dueDays(d.typ,s) ? addDays(d.datum || today(),dueDays(d.typ,s)) : '', ref:d.ref, objekt:d.objekt, kunde:d.kunde, ...(d.k.o.name && {kid:d.k.o.id}), ...(d.bezahltAm && d.status === 'Bezahlt' && {bezahltAm:d.bezahltAm}), pos:d.pos.map(({text,menge,preis,zusatz}) => ({text,menge,preis,...(zusatz ? {zusatz} : {})})), rabatt:'', bemerkung:d.vermerk, schluss:closing(d.typ,s), bezug:'', quelle:d.name, updated:now}); }
  // Nur die bestätigten Positionen speichern; abgewählte und geänderte Fassungen nicht wieder automatisch aufnehmen
  for (const d of docs) for (const p of d.pos) { const t = katalogText(p.text) || p.text; if (!articles().some(x => key(x.text) === key(t) || key(x.text) === key(p.text))) forget(S.data,t.trim()); }
  for (const t of imp.getrennt) for (const p of articles()) if (key(p.text) === t) allein(S.data,p.text);
  for (const p of items) { const alt = (p.ersetzt || []).map(t => articles().find(x => x.text === t)).filter(Boolean); if (alt.length) nimmZusammen(S.data,alt,p.text.trim()); remember(S.data,p,Date.now()+1,true); if (p.nrFrei && !mitNummer(S.data,p.nr)) setzeNummer(S.data,p.text,p.nr); if (p.allein) allein(S.data,p.text); }
  const nachZurueck = trageNach(nach), ergaenzt = imp.kunden.filter(k => k.neu).length; imp = null; store.changed(); go({name:docs.length || nach.length ? 'docs' : kunden.length || ergaenzt ? 'kunden' : 'positionen'});
  toast(`Übernommen: ${docs.length} ${mz(docs.length,'Dokument')}, ${kunden.length} ${mz(kunden.length,'Kunde')}, ${items.length} ${mz(items.length,'Leistung')}`,...(tabelle ? ['Rückgängig',() => { nachZurueck(); S.data.docs = S.data.docs.filter(d => !ids.has(d.id)); for (const id of ids) S.data.deleted[id] = Date.now(); K.loescheAlle(S.data,S.data.kunden.filter(k => dazu.includes(k))); st.zurueck(new Set(st.anders().map(k => k.id))); zurueck(S.data,vorItems); store.changed(); draw(); }] : []));
}

/* ---- Editor ---- */
const inp = (k,label,v,cls='',attr='') => `<label class="${cls}">${label}<input data-f="${k}" value="${esc(v)}" ${attr}></label>`;
const area = (k,label,v,rows=2) => `<label class="s6">${label}<textarea data-f="${k}" rows="${rows}">${esc(v)}</textarea></label>`;
// Am Handy sind erfasste Positionen und Blöcke zugeklappt und zeigen nur das Ergebnis; am Computer ist alles offen
const FRAGE = {offerte:'Was bietest du an?', auftrag:'Was machst oder lieferst du?', lieferschein:'Was lieferst du?'};
const preisName = mitMwst => mitMwst ? 'Einzelpreis inkl. MWST' : 'Einzelpreis';
// Die Einheit steht mit der Menge zusammen im Dokument («8 Std.»), im Formular sind es zwei Felder
const EINHEITEN = ['Stück','Std.','m','m²','Pauschal'];
const einheiten = v => opts([['','Keine'],...EINHEITEN.map(x => [x,sag(x)]),...(v && !EINHEITEN.includes(v) ? [v] : [])],v);
const einheitName = e => /^(std|h|stunden?|hrs?|hours?)\.?$/i.test(e) ? 'Std.' : /^(stk|st|stück|stueck|pcs?|pieces?)\.?$/i.test(e) ? 'Stück' : /^(pauschale?|flat rate)$/i.test(e) ? 'Pauschal' : /^m2$/i.test(e) ? 'm²' : e;
const mengeText = m => { const [z,e] = teileMenge(m); return [z,sag(e)].filter(Boolean).join(' '); };
const posKurz = (p,pr) => pr ? `${esc(mengeText(p.menge) || '0')} × ${chf(num(p.preis))}` : `Menge ${esc(mengeText(p.menge))}`;
// Nummer zur Position: über den Text gefunden, sonst die beim Einsetzen gemerkte
const posNr = p => { const t = (p.text||'').trim(); if (!t) return p.nr || ''; const a = articles(), k = katalogText(t,namenVon(S.data)); return (a.find(x => x.text === t) || a.find(x => x.text === k) || p).nr || ''; };
function posHtml(d){ const pr = T[d.typ].prices, a = articles(), ziffern = a.every(x => /^\d+$/.test(x.nr)), namen = namenVon(S.data); return d.pos.map((p,i) => `<details class="p" ${!handy.matches || !p.text.trim() || view.po === i ? 'open' : ''}><summary><span><b>${esc(p.text.split('\n')[0]) || 'Neue Zeile'}</b><small>${posKurz(p,pr)}</small></span>${pr ? `<b class="zb">${chf(lineTotal(p))}</b>` : ''}</summary>
  <div class="pe ${pr ? '' : 'op'}"><label class="bez">${FRAGE[d.typ] || 'Was hast du gemacht oder geliefert?'}<textarea data-p="${i}.text" rows="${Math.max(2,p.text.split('\n').length)}" data-sug="art" placeholder="Text eingeben oder suchen">${esc(p.text)}</textarea></label>${hatAuftrag(p.text,namen) ? '<p class="hin">Name, Adresse oder Angaben zu diesem Auftrag gehören ins Feld darunter, nicht in die Leistung.</p>' : ''}<label class="zus">Angaben zu dieser Zeile (freiwillig)<textarea data-p="${i}.zusatz" rows="${Math.max(2,(p.zusatz||'').split('\n').length)}" placeholder="zum Beispiel Familienname, für wen, was graviert wird">${esc(p.zusatz||'')}</textarea></label><label>Menge<input data-p="${i}.menge" inputmode="decimal" value="${esc(teileMenge(p.menge)[0])}"></label><label>Einheit<select data-p="${i}.einheit">${einheiten(teileMenge(p.menge)[1])}</select></label>${pr ? `<label>${preisName(rate(d,S.data.settings))}<input data-p="${i}.preis" inputmode="decimal" value="${esc(p.preis)}"></label><label>Betrag<output>${chf(lineTotal(p))}</output></label>` : ''}${a.length ? `<label class="pnr"><span>Nummer aus «Leistungen» (freiwillig)</span><input data-pn="${i}" data-sug="nr" ${ziffern ? 'inputmode="numeric"' : ''} autocomplete="off" enterkeyhint="done" value="${esc(posNr(p))}"></label>` : ''}
  <div class="o"><button class="btn sm" data-up="${i}" ${i ? '' : 'disabled'}>Nach oben</button><button class="btn sm" data-dup="${i}">Zeile kopieren</button><button class="btn sm del" data-rm="${i}">Zeile löschen</button></div></div></details>`).join(''); }
const statusText = (typ,x) => x !== 'Offen' ? sag(x) : {rechnung:'Offen (nicht bezahlt)', offerte:'Offen (noch keine Antwort)', mahnung:'Offen (nicht bezahlt)'}[typ] || 'Offen (noch nicht erledigt)';
// Was als Nächstes kommt: aus der Offerte wird eine Rechnung, zur Erinnerung gehört die Zahlung
function weiter(d){
  const zeile = (text,knopf) => `<div class="note" id="weiter"><p>${text}</p>${knopf}</div>`;
  if (d.typ === 'offerte' && ['Offen','Angenommen'].includes(d.status)) { const r = S.data.docs.find(x => x.typ === 'rechnung' && x.bezug === d.nr && x.status !== 'Storniert');
    return r ? zeile(`Dazu gibt es die Rechnung ${esc(r.nr)}.`,`<button class="btn" data-open="${r.id}">Rechnung öffnen</button>`) : zeile(d.status === 'Offen' ? 'Hat der Kunde zugesagt?' : 'Der Kunde hat zugesagt.','<button class="btn pri" data-zusage>Rechnung schreiben</button>'); }
  if (d.typ === 'mahnung' && zuZahlen(d)) return zeile('Hat der Kunde bezahlt?',`<button class="btn pri" data-paid="${d.id}">Zahlung erhalten</button>`);
  return '';
}
function zusage(d){ keep(d); if (d.status === 'Offen') { d.status = 'Angenommen'; fest(d); touch(d); } create('rechnung',d); toast(`Rechnung aus der Offerte ${d.nr} erstellt. Prüfe und speichere sie.`); }
const block = (k,titel,offen,html) => `<details class="sec" data-sec="${k}" ${offen || !handy.matches ? 'open' : ''}><summary ${handy.matches ? '' : 'tabindex="-1"'}><h3>${titel}</h3><p data-kurz="${k}"></p><span class="aend"></span></summary>${html}</details>`;
// Ein neues Dokument (Status «Entwurf», in der Liste «Angefangen») gilt erst nach diesem Knopf und ist dann offen
const sichern = d => `<button class="btn pri" data-sichern>${T[d.typ].name} speichern</button>`;
function drawEdit(){
  const d = doc(); if (!d) { view.edited = false; return go({name:'docs'},true); } if (!view.edited) halte(); const t = T[d.typ], k = d.kunde, teilen = handy.matches && canShare(), neu = d.status === 'Entwurf', plan = ['offerte','auftrag'].includes(d.typ);
  main.innerHTML = `<div class="head"><button class="btn zur" data-nav="docs" aria-label="Zurück zu den Dokumenten"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Zurück</span></button><h2>${t.name} <span>${esc(d.nr)}</span></h2>${neu ? '' : `<button class="btn breit" data-email>E-Mail</button><button class="btn breit" data-clone="${d.id}">Kopieren</button><button class="btn breit" data-print>Drucken</button><button class="btn" data-actions>Mehr</button><button class="btn pri" data-pdf>PDF speichern</button><button class="btn pri" data-speichern>Speichern</button>`}${neu ? `<button class="btn del" data-verwerfen>Löschen</button>${sichern(d)}` : ''}</div>
  <div class="edit ${view.pv ? 'pv' : ''}"><div class="form"><div class="standz">${neu ? '' : `<label>Status<select data-f="status" class="stat">${opts(STATUS[d.typ].slice(1).map(x => [x,statusText(d.typ,x)]),d.status)}</select></label>`}<p id="zustand" role="status"></p></div><p class="err" id="warn" role="status"></p>${weiter(d)}${overdue(d) ? `<div class="note bad"><p>Seit ${-tage(d)} ${tage(d) === -1 ? 'Tag' : 'Tagen'} überfällig.${mahnungen(d).filter(m => m.status !== 'Entwurf').slice(0,1).map(m => ` Letzte Zahlungserinnerung: ${esc(m.nr)} vom ${dt(m.datum)}.`).join('')}</p>${mahnKnopf(d,'','Zahlungserinnerung schreiben')}</div>` : ''}<p class="note" id="alt" role="status" hidden>Seit dem letzten PDF oder Druck geändert. Speichere ein neues PDF, damit alle dieselbe Fassung haben.</p>
  ${block('kunde','Kunde',!k.name,`<div class="g"><label class="s6">${d.an ? `${t.name} geht an (Verwaltung, Firma oder Person)` : 'Name oder Firma'}<input data-f="kunde.name" data-sug="kunde" autocomplete="off" value="${esc(k.name)}"></label><button class="link s6" type="button" data-an="${d.an ? '' : 'dritte'}">${d.an ? 'Doch direkt an den Kunden schicken' : `${t.name} geht an jemand anderen, zum Beispiel eine Hausverwaltung`}</button><label class="s6">Ansprechperson beim Kunden<input data-f="ref" placeholder="zum Beispiel Frau Keller" data-sug="ref" autocomplete="off" value="${esc(d.ref || '')}"></label>${inp('kunde.strasse','Strasse',k.strasse,'s4')}${inp('kunde.nr','Nr.',k.nr,'kl')}${inp('kunde.plz','PLZ',k.plz,'kl','inputmode="numeric"')}${inp('kunde.ort','Ort',k.ort,'s4')}</div>
    <details class="mehr" ${k.zusatz || k.postfach || k.land && k.land !== 'CH' ? 'open' : ''}><summary>Zusatz, Postfach und Land</summary><div class="g">${area('kunde.zusatz','Zusatz (Abteilung, z. Hd.)',k.zusatz)}${inp('kunde.postfach','Postfach',k.postfach,'s4')}<label class="s6">Land<select data-f="kunde.land">${landWahl(k.land)}</select></label></div></details>${d.an ? `<div class="g fuer"><label class="s6">${plan ? 'Für wen ist die Arbeit? (Bewohner, Mieter)' : 'Für wen war die Arbeit? (Bewohner, Mieter)'}<input data-f="fuer" autocomplete="off" value="${esc(d.fuer || '')}"></label>${inp('objekt',plan ? 'Wo ist die Arbeit? (Adresse, Wohnung)' : 'Wo war die Arbeit? (Adresse, Wohnung)',d.objekt,'s6')}</div>` : `<div class="g fuer"><label class="s6">Zuständige Verwaltung, falls es eine gibt<select data-f="zid">${zuWahl(d.kid,d.zid ?? K.hole(S.data,d.kid)?.zu)}<option value="+">Neuen Kunden erfassen …</option></select></label></div>`}`)}
  <section class="sec"><h3>Arbeit und Material${t.prices ? ' <span id="inkl"></span>' : ''}</h3><div id="pos">${posHtml(d)}</div><div class="add"><button class="btn" data-addpos>Weitere Zeile</button><button class="btn" data-pick>Aus meinen Leistungen wählen</button></div></section>
  ${block('angaben','Nummer und Datum',false,`<div class="g">${inp('nr','Nummer',d.nr)}${inp('datum',t.date,d.datum,'','type="date"')}${t.due ? inp('faellig',t.due,d.faellig,'','type="date"') : ''}${d.typ === 'lieferschein' ? '' : inp('leistung',plan ? 'Geplante Ausführung am (freiwillig)' : 'Arbeit ausgeführt am',d.leistung,'','type="date"')+inp('leistungBis','bis (falls mehrere Tage)',d.leistungBis,'','type="date"')}${d.typ === 'rechnung' ? inp('bezahltAm','Bezahlt am',d.bezahltAm||'','','type="date"') : ''}${['mahnung','lieferschein'].includes(d.typ) ? inp('bezug',d.typ === 'mahnung' ? 'Zu Rechnung Nr.' : 'Auftrag Nr.',d.bezug) : ''}${d.an ? '' : inp('objekt','Wo oder wofür? (Objekt, Kommission)',d.objekt,'s6')}</div>`)}
  ${block('texte',t.prices ? 'Sprache, Texte und Rabatt' : 'Sprache und Texte',false,`<div class="g"><label class="s3 voll">Sprache für den Kunden<select data-f="sprache">${opts([['de','Deutsch'],['en','English']],sprache(d))}</select></label>${t.prices ? inp('rabatt','Rabatt in %',d.rabatt,'','inputmode="decimal"') : ''}${sprache(d) === 'en' || EN ? '<p class="s6 tip">Was du selber schreibst, übersetzt das Tool nicht.</p>' : ''}${area('bemerkung',t.prices ? 'Bemerkung (steht direkt unter dem Total)' : 'Bemerkung (steht unter der Liste)',d.bemerkung)}${area('schluss','Schlusstext (steht vor dem Gruss)',d.schluss,3)}${t.prices ? `<label class="chk"><input type="checkbox" data-f="ohneMwst" ${d.ohneMwst ? 'checked' : ''}>Dieses Dokument ohne MWST. Frag zuerst deine Treuhand.</label>` : ''}</div>`)}${neu ? `<div class="unten">${sichern(d)}</div>` : ''}</div>
  <div class="view"><div class="sheet"><div class="pages"></div></div><button class="btn lupe" data-lupe>Seite vergrössern</button></div></div>
  <div class="foot ${neu ? 'neu' : ''}">${t.prices ? '<div>Total CHF<b id="summe"></b></div>' : ''}<button class="btn" data-wechsel>${view.pv ? 'Bearbeiten' : 'Vorschau'}</button>${neu ? sichern(d) : `<button class="btn pri" data-speichern>Speichern</button><button class="btn pri" ${teilen ? 'data-email>E-Mail senden' : 'data-fertig>PDF speichern'}</button>`}</div>`;
  preview();
}
// Kurzfassung der zugeklappten Blöcke, Zahlungsdatum erst wenn es etwas zu bezahlen gibt, Hinweis auf eine veraltete Fassung
function kurz(d){
  const k = d.kunde, t = T[d.typ], set = (n,l) => { const e = $(`[data-kurz=${n}]`); if (e) e.innerHTML = l.filter(Boolean).map(esc).join('<br>'); };
  set('kunde',[k.name || 'Noch kein Kunde',d.ref && `Ansprechperson: ${d.ref}`,[[k.strasse || k.postfach,k.strasse && k.nr].filter(Boolean).join(' '),[k.plz,k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '),d.an && d.fuer && `Für: ${d.fuer}`]);
  set('angaben',[`${t.date} ${dt(d.datum)}`,t.due && d.faellig && `${t.due} ${dt(d.faellig)}`,d.objekt,d.status === 'Offen' && (d.liegt ? 'Noch nicht verschickt' : d.raus && `PDF erstellt am ${dt(d.raus)}`)]);
  set('texte',[num(d.rabatt) && `Rabatt ${d.rabatt} %`,d.bemerkung || d.schluss.split('\n')[0]]);
  const b = $('[data-f=bezahltAm]'); if (b) b.closest('label').hidden = !d.bezahltAm && !['Offen','Bezahlt'].includes(d.status);
  $('#alt').hidden = !d.stand || d.stand === stand(d);
}
// Fingerabdruck dessen, was auf dem Papier steht
const stand = d => { let h = 5381; for (const c of JSON.stringify([d.nr,d.datum,d.leistung,d.leistungBis,d.faellig,d.ref,d.objekt,d.kunde,d.pos,d.rabatt,d.bemerkung,d.schluss,d.bezug,!!d.ohneMwst,...(d.an ? [d.fuer] : []),...(d.sprache ? [d.sprache] : [])])) h = (h*33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
// Gilt für den Inhalt, der wirklich im PDF steht: Wer währenddessen weiterschreibt, bekommt den Hinweis auf die alte Fassung
const ausgegeben = (d,pdf) => { const n = pdf?.stand || stand(d); if (d.stand !== n || d.liegt || d.raus !== today()) { d.stand = n; d.raus = today(); delete d.liegt; touch(d); } if (view.name === 'edit' && doc() === d) $('#alt').hidden = n === stand(d); };
function preview(){
  const d = doc(), box = $('.view .pages'); if (!d || !box) return; const s = S.data.settings;
  const err = render(d,s,$('#measure')); box.replaceChildren(...$('#measure').children); fit();
  const ohne = err && ibanFehlt(d); $('#warn').innerHTML = ohne || !err ? '' : err.text ? esc(err.text)+technik(err.technik) : esc(err); if (ohne) $('#warn').innerHTML = `${ohne} <button class="btn sm" type="button" data-iban-neu>IBAN eintragen</button>`; kurz(d); marks();
  if ($('#summe')) $('#summe').textContent = chf(totals(d,s).total);
  if ($('#inkl')) $('#inkl').textContent = rate(d,s) ? '(Preise inkl. MWST)' : '(ohne MWST)';
}
const erstes = i => field(i+'.text');
const field = f => $(`[data-f="${f}"],[data-p="${f}"]`,main);
// Hinweise direkt am Feld. Wer noch tippt, wird nicht unterbrochen: neue Hinweise erst nach dem Verlassen des Felds (Adresse: des Blocks).
const aufklappen = el => { for (let p = el.closest('details'); p; p = p.parentElement.closest('details')) p.open = true; };
function marks(){
  const d = view.name === 'edit' && doc(); if (!d) return; const w = new Map(check(d,S.data.docs).map(x => [x.f,x.text])), a = document.activeElement;
  main.querySelectorAll('.form [data-f],.form [data-p]').forEach(el => {
    const f = el.dataset.f || el.dataset.p, alt = el.parentNode.querySelector('.fe'), text = w.get(f);
    if (!text) { if (alt) { alt.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); } return; }
    if (alt) { if (alt.textContent !== text) alt.textContent = text; return; }
    if (el === a || (f.startsWith('kunde.') && el.closest('.sec').contains(a))) return;
    aufklappen(el); const e = document.createElement('span'); e.className = 'fe'; e.id = 'fe-'+f; e.textContent = text; el.parentNode.append(e); el.setAttribute('aria-invalid','true'); el.setAttribute('aria-describedby',e.id);
  });
}
function tab(pv){ view.pv = pv; $('.edit').classList.toggle('pv',pv); $('[data-wechsel]').textContent = pv ? 'Bearbeiten' : 'Vorschau'; fit(); }
// Ohne brauchbare IBAN fehlt der Einzahlungsschein. Gilt, solange noch jemand zahlen soll.
function ibanFehlt(d){ const i = S.data.settings.iban; return !T[d.typ].qr || !['Entwurf','Offen'].includes(d.status) ? '' : !i ? 'Dein Bankkonto fehlt. Der Kunde sieht nicht, wohin er zahlen soll.' : !ibanOk(i) ? 'Die IBAN in den Einstellungen stimmt nicht.' : qrIban(i) ? 'In den Einstellungen steht eine QR-IBAN. Damit fehlt der Einzahlungsschein.' : ''; }
// Vor PDF, Druck und Teilen: Fehlendes auflisten, jeder Punkt führt zum Feld
function ready(d,verb,fn){
  const w = check(d,S.data.docs,true); const ohne = ibanFehlt(d); if (ohne) w.unshift({f:'iban', wo:'Dein Bankkonto', text:ohne+' Hier antippen und IBAN eintragen.', folge:''}); if (d.status === 'Storniert') w.unshift({f:'status', wo:'Status', text:`Diese ${T[d.typ].name} ist storniert, also ungültig. Der Kunde muss sie nicht bezahlen.`, folge:''}); if (!w.length) return fn();
  const g = $('dialog'); g.innerHTML = `<h3>Bitte noch prüfen</h3>${w.map((x,i) => `<button class="btn hin" data-i="${i}"><b>${esc(x.wo)}</b><span>${esc(x.text+x.folge)}</span></button>`).join('')}<div class="ende"><button class="btn" data-close>Zurück</button><button class="btn" data-trotz>${verb}</button></div>`;
  g.querySelectorAll('.hin').forEach(b => b.onclick = () => { g.close(); if (w[b.dataset.i].f === 'iban') return editIban(); tab(false); marks(); const el = field(w[b.dataset.i].f); if (el) { aufklappen(el); el.focus({preventScroll:true}); el.scrollIntoView({block:'center'}); } });
  $('[data-trotz]',g).onclick = () => { g.close(); fn(); }; zeig(g);
}
function editIban(){ const s = S.data.settings, g = $('dialog');
  g.innerHTML = `<h3>Dein Bankkonto</h3><p>Es steht danach auf jeder Rechnung, mit QR-Einzahlungsschein. Ändern kannst du es in den Einstellungen.</p><p class="err" role="alert"></p><div class="g"><label class="s6">IBAN<input data-iban placeholder="CH.." autocomplete="off" value="${esc(s.iban)}"></label><label class="s6">Bank<input data-ibank autocomplete="off" value="${esc(s.bank)}"></label></div><button class="btn pri" data-ok>Speichern</button><button class="btn" data-close>Abbrechen</button>`;
  $('[data-ok]',g).onclick = () => { const i = $('[data-iban]',g).value.trim(); const f = i ? pruefe('iban',i) : 'Bitte die IBAN eingeben.'; if (f) { $('.err',g).textContent = f; return $('[data-iban]',g).focus(); } Object.assign(s,{iban:i, bank:$('[data-ibank]',g).value.trim(), updated:Date.now()}); store.changed(); g.close(); preview(); toast('Bankkonto gespeichert'); };
  zeig(g); $('[data-iban]',g).focus(); }
function fit(){ const v = $('.sheet'), p = v && $('.pages',v); if (!p || !v.clientWidth) return; const z = v.classList.contains('gross') ? 1 : v.clientWidth / p.offsetWidth; p.style.transform = `scale(${z})`; v.style.height = p.offsetHeight * z + 'px'; }
let pt; const later = () => { clearTimeout(pt); pt = setTimeout(preview,150); };
const fileName = d => [worte(d).name[d.typ],d.nr,d.kunde.name].join(' ').replace(/[\\/:*?"<>|\n]/g,'-').replace(/\s+/g,' ').trim().slice(0,120);
// Speichern macht ein neues Dokument offen, PDF, Druck und E-Mail ebenso; die Meldung sagt es und lässt es zurücknehmen
function issue(d,msg,...akt){
  const set = st => { if (d.status === 'Entwurf') fest(d); d.status = st; if (st === 'Entwurf') delete d.liegt; else if (msg === true) d.liegt = true; touch(d); if (view.name === 'edit' && doc() === d) { const y = scrollY; drawEdit(); scrollTo(0,y); } else if (view.name === 'docs') draw(); };
  if (d.status !== 'Entwurf') return msg && msg !== true && toast(msg,...akt);
  delete d.neu; set('Offen'); if (msg === true) return toast(`${T[d.typ].name} ${d.nr} gespeichert, aber noch nicht verschickt.`,'E-Mail senden',() => ready(d,'Trotzdem senden',() => mailSofort(d)),'Rückgängig',() => set('Entwurf')); toast(msg ? `${msg.replace(/\.$/,'')}. ${T[d.typ].name} ist jetzt offen.` : `${T[d.typ].name} ${d.nr} ist gespeichert.`,...akt,'Rückgängig',() => set('Entwurf'));
}
async function makePdf(d){ const box = document.createElement('div'); box.className = 'measure'; document.body.append(box); // eigener Bereich, damit die Vorschau nicht dazwischenkommt
  try { await schriftBereit; render(d,S.data.settings,box); const st = stand(d); await Promise.all([...box.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); return Object.assign(await toPdf(box,fileName(d),S.data.settings.firma,sprache(d) === 'en' ? 'en' : 'de-CH'),{stand:st}); } finally { box.remove(); } }
const knopfPdf = () => [...document.querySelectorAll('[data-fertig],[data-pdf]')].find(b => b.offsetParent);
async function savePdf(d,quiet,da){
  const ende = los(), k = quiet ? null : knopfPdf(); if (!quiet) wartet('PDF wird erstellt'); k?.classList.add('laeuft');
  try { if (!quiet) await luft();
    const blob = da || await makePdf(d);
    if (!quiet) ausgegeben(d,blob); if (S.mode === 'linked') { if (!quiet) wartet(`PDF wird in ${S.dir.cloud || 'den Ordner'} gespeichert`); const n = await store.savePdf(d,fileName(d),blob); if (d.pdf !== n) { d.pdf = n; touch(d); } if (!quiet) issue(d,`Im Ordner gespeichert: ${n}`,'Öffnen',() => { const u = URL.createObjectURL(blob); window.open(u); }); store.sync(false); }
    else { await store.saveAs(blob,fileName(d)+'.pdf'); issue(d,'PDF gespeichert. Du findest es im Ordner «Downloads».'); }
  } catch (e) { melde('Das PDF konnte nicht gespeichert werden.',e); } finally { ende(); k?.classList.remove('laeuft'); fertig(); }
}
async function sharePdf(d){ wartet('PDF wird erstellt'); const pdf = await lauf(async () => { await luft(); return makePdf(d); }).finally(fertig), file = new File([pdf],fileName(d)+'.pdf',{type:'application/pdf'}); try { await navigator.share({files:[file],title:fileName(d)}); ausgegeben(d,pdf); issue(d); } catch (e) { if (e.name !== 'AbortError') toast('Teilen hat nicht geklappt. Bitte «PDF speichern» verwenden.'); } }
const canShare = () => { try { return navigator.canShare?.({files:[new File([''],'a.pdf',{type:'application/pdf'})]}); } catch { return false; } };
// Dokument als E-Mail. Ein Tipp öffnet direkt das E-Mail-Programm, am Handy über «Teilen» mit dem PDF im Anhang.
const mailTeilen = () => handy.matches && canShare();
async function mailWeg(d,weg,{an,betreff,text},blob){
  const o = K.hole(S.data,d.kid), name = fileName(d)+'.pdf'; if (an && o && K.setze(o,{mail:an})) store.changed();
  // Erst teilen, dann alles andere: Der Browser erlaubt es nur kurz nach dem Tippen
  if (weg === 'teilen') { const kopie = an ? navigator.clipboard?.writeText(an).then(() => true,() => false) : false; await navigator.share({files:[new File([blob],name,{type:'application/pdf'})], title:betreff, text}); an = await kopie ? an : ''; }
  else { await store.saveAs(blob,name); await new Promise(r => setTimeout(r,300)); S.weg = Date.now(); const a = document.createElement('a'); a.href = mail.mailto(an,betreff,text); document.body.append(a); a.click(); a.remove(); }
  ausgegeben(d,blob); issue(d,weg !== 'teilen' ? 'PDF gespeichert. Hänge es im E-Mail-Programm an.' : an ? `Adresse zum Einfügen kopiert: ${an}` : ''); if (S.mode === 'linked') savePdf(d,true,blob); if (weg !== 'teilen') anhaengen(name,an,betreff,text);
}
// Der Browser darf das PDF nicht selber anhängen. Darum bleibt die Anleitung stehen, bis man sie schliesst.
function anhaengen(name,an,betreff,text){ const g = $('dialog'); g.className = ''; g.innerHTML = `<h3 tabindex="-1" autofocus>Noch ein Schritt: PDF anhängen</h3><ol class="steps"><li>Wechsle zu deinem E-Mail-Programm. Die E-Mail ist dort vorbereitet.</li><li>Wähle dort die Büroklammer.</li><li>Nimm im Ordner «Downloads» diese Datei: <b>${esc(name)}</b></li><li>Sende die E-Mail.</li></ol><p class="tip">Kein E-Mail-Programm offen? Schreib die E-Mail wie gewohnt und kopiere Adresse und Text hier.</p><button class="btn" data-kopie="0">Adresse kopieren</button><button class="btn" data-kopie="1">Betreff kopieren</button><button class="btn" data-kopie="2">Text kopieren</button><button class="btn pri" data-close>Fertig</button>`;
  g.querySelectorAll('[data-kopie]').forEach(b => b.onclick = () => (navigator.clipboard?.writeText([an,betreff,text][b.dataset.kopie]) || Promise.reject()).then(() => b.textContent = 'Kopiert',() => b.textContent = 'Kopieren geht hier nicht')); zeig(g); }
const mailBereit = d => { keep(d); if (!K.hole(S.data,d.kid) && K.abgleich(S.data)) store.changed(); return {an:K.hole(S.data,d.kid)?.mail || '', ...mail.entwurf(d,S.data.settings)}; };
async function mailSofort(d,b){
  const e = mailBereit(d), teilen = mailTeilen(); if (!teilen && !e.an) return mailen(d);
  wartet('E-Mail wird vorbereitet'); let blob;
  try { blob = await lauf(async () => { await luft(); return makePdf(d); },b); fertig(); await mailWeg(d,teilen ? 'teilen' : 'mailto',e,blob); }
  catch (x) { fertig(); if (x.name === 'AbortError') return; if (blob) mailen(d,blob); else melde('Das PDF konnte nicht erstellt werden.',x); }
}
// Vorher ansehen und ändern
function mailen(d,da){
  const e = mailBereit(d), g = $('dialog'), o = K.hole(S.data,d.kid), handyWeg = mailTeilen(), pdf = da ? Promise.resolve(da) : lauf(async () => { await luft(); return makePdf(d); }); pdf.catch(() => {});
  g.innerHTML = `<h3 ${o?.mail ? 'tabindex="-1" autofocus' : ''}>Als E-Mail senden</h3><p class="err" role="alert"></p><div class="g"><label class="s6">An<input data-m="an" type="email" multiple inputmode="email" autocomplete="off" autocapitalize="off" placeholder="name@beispiel.ch" value="${esc(o?.mail || '')}"></label><label class="s6">Betreff<textarea data-m="betreff" rows="1">${esc(e.betreff)}</textarea></label><label class="s6">Text<textarea data-m="text" rows="9">${esc(e.text)}</textarea></label></div>
    ${o ? `<p class="tip">Eine neue Adresse wird bei «${esc(o.name)}» gespeichert.</p>` : ''}
    ${handyWeg ? '<button class="btn pri" data-weg="teilen">Mit PDF im Anhang öffnen</button><p class="tip">Wähle dein E-Mail-Programm. PDF, Betreff und Text sind drin. Die Adresse ist kopiert, füge sie bei «An» ein.</p><button class="btn" data-weg="mailto">Mit Adresse öffnen, PDF selber anhängen</button>'
      : '<button class="btn pri" data-weg="mailto">E-Mail öffnen</button><p class="tip">Adresse, Betreff und Text sind drin. Das PDF musst du dort selber anhängen. Das Tool zeigt dir danach wie.</p>'}<button class="btn" data-close>Abbrechen</button>`;
  g.querySelectorAll('[data-weg]').forEach(b => b.onclick = async () => {
    const w = k => $(`[data-m=${k}]`,g).value.trim(), an = mail.adressen(w('an')).join(', '), err = t => { $('.err',g).textContent = t; $('.err',g).scrollIntoView({block:'nearest'}); };
    if (!mail.gueltig(an) || !an && b.dataset.weg === 'mailto') { err(an ? 'Diese E-Mail-Adresse stimmt nicht.' : 'Bitte eine E-Mail-Adresse eingeben.'); return $('[data-m=an]',g).focus(); }
    err(''); const betreff = w('betreff').replace(/\s*\n\s*/g,' '), text = w('text');
    try {
      const blob = await lauf(() => pdf,b); if (!g.open) return;
      await mailWeg(d,b.dataset.weg,{an,betreff,text},blob); if (b.dataset.weg === 'teilen') g.close();
    } catch (e) { if (e.name !== 'AbortError') err(b.dataset.weg === 'teilen' ? 'Das hat nicht geklappt. Nimm bitte den unteren Knopf.' : 'Das hat nicht geklappt. '+(verstaendlich(e) || 'Versuch es nochmals.')); }
  });
  zeig(g); if (!o?.mail) $('[data-m=an]',g).focus();
}
function printDoc(){
  if (store.demo && self !== top) return savePdf(doc()); // eingebettete Vorschau kann nicht drucken
  seitenformat(''); const d = doc(); keep(d); render(d,S.data.settings,$('#measure')); $('#print').replaceChildren(...$('#measure').children);
  const title = document.title; document.title = fileName(d); addEventListener('afterprint',() => { document.title = title; },{once:true}); window.print(); ausgegeben(d); issue(d);
}
// Rechnung an: der Kunde selbst oder jemand anderes, zum Beispiel seine Verwaltung. d.kunde ist immer der Empfänger, d.fuer die Person, für die gearbeitet wurde.
const adresse = k => [[k.strasse,k.nr].filter(Boolean).join(' '),[k.plz,k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
function empfaenger(d,an){
  if (!!d.an === !!an) return; const k = d.kunde, da = d.seite, rec = K.hole(S.data,d.kid) || K.finde(S.data,k), gleicher = rec && rec.name.trim().toLowerCase() === k.name.trim().toLowerCase();
  if (an && (/verwaltung|immobilien/i.test(k.name) || gleicher && K.mitglieder(S.data,rec.id).length)) { d.an = an; d.fuer = d.fuer || ''; } // schon der richtige Empfänger
  else { d.seite = {kunde:k, ref:d.ref, kid:gleicher ? rec.id : ''};
    if (an) { const v = K.hole(S.data,rec?.zu); d.an = an; d.fuer = k.name; d.fid = d.seite.kid; d.objekt = d.objekt || adresse(k); d.kunde = v ? K.nur(v) : da?.kunde || K.leer(); d.ref = v ? v.ref : da?.ref || ''; d.kid = v ? v.id : da?.kid || ''; delete d.zu; delete d.zid; }
    else { const b = K.hole(S.data,d.fid), r = da?.kunde?.name === d.fuer && da.kunde.name ? da.kunde : b && b.name === d.fuer ? K.nur(b) : {...K.leer(),name:d.fuer || ''};
      if (d.objekt && d.objekt === adresse(r)) d.objekt = ''; merkeZu(d,d.kid); d.ref = r === da?.kunde ? da.ref || '' : b?.ref || ''; d.kunde = r; d.kid = d.fid || ''; delete d.an; delete d.fid; d.fuer = ''; } }
  delete d.neu; view.edited = true; touch(d); const y = scrollY; drawEdit(); $('[data-sec=kunde]').open = true; scrollTo(0,y); const z = field(d.an && d.kunde.name ? 'fuer' : 'kunde.name'); (z.value ? $('[data-sec=kunde] [data-an]') : z).focus({preventScroll:true});
}
// Alle Personen des Kunden, keine oder eine andere. Was man eintippt, merkt sich der Kunde von selbst.
// danach: nach der Kundenwahl offen, danach geht es bei der Arbeit weiter
function suggestRef(el,danach){
  $('.sug')?.remove(); const v = el.value.trim(), q = v.toLowerCase(), alle = personen(doc()), tippt = !!q && !alle.includes(v), list = tippt ? alle.filter(r => r.toLowerCase().includes(q)) : alle; if (!list.length) return;
  const b = document.createElement('div'); b.className = 'sug leute'; b.setAttribute('role','listbox'); b.setAttribute('aria-label','Ansprechpersonen dieses Kunden');
  const dazu = (text,f,c = '') => { const e = document.createElement('button'); e.type = 'button'; e.tabIndex = -1; e.className = c; e.setAttribute('role','option'); e.textContent = text; e.onpointerdown = ev => ev.preventDefault(); e.onclick = f; b.append(e); return e; };
  const setze = r => { el.value = r; el.dispatchEvent(new Event('input',{bubbles:true})); $('.sug')?.remove(); };
  for (const r of list) { const e = dazu(r,() => { setze(r); danach?.(); }); if (r === v) { e.className = 'an'; e.setAttribute('aria-current','true'); if (danach) e.setAttribute('aria-selected','true'); } }
  if (!tippt) { dazu('Keine Person',() => { setze(''); danach?.(); },'sonst'); dazu('Andere Person eintippen',() => { setze(''); el.focus({preventScroll:handy.matches}); $('.sug')?.remove(); },'sonst'); }
  el.parentNode.append(b); if (handy.matches) b.scrollIntoView({block:'nearest'}); return b;
}
// Kunde gewählt: gleich fragen, an wen es geht. Am Handy ohne Tastatur, sie würde die Liste verdecken.
function fragePerson(){
  const el = field('ref'); if (!el || !personen(doc()).length) return false; $('[data-sec=kunde]').open = true; if (!handy.matches) el.focus();
  const b = suggestRef(el,() => { const z = erstes(0); if (z && !z.value) { z.focus({preventScroll:true}); z.scrollIntoView({block:'nearest'}); } }); if (handy.matches) { b.tabIndex = -1; b.focus({preventScroll:true}); el.closest('label').scrollIntoView({block:'start'}); b.scrollIntoView({block:'nearest'}); } return true;
}
function suggest(el){
  if (el.dataset.sug === 'ref') return suggestRef(el);
  $('.sug')?.remove(); const q = el.value.trim().toLowerCase(), art = el.dataset.sug !== 'kunde'; if (art && (el.value.includes('\n') || !q)) return;
  const list = (art ? finde(S.data,q).filter(p => p.text.trim() !== el.value.trim() && (el.dataset.sug === 'art' || !/^\d+$/.test(q) || p.nr.toLowerCase().startsWith(q))) : customers().filter(c => (c.kunde.name+' '+c.kunde.zusatz).toLowerCase().includes(q) && c.id !== doc().kid && c.id !== doc().fid).sort((a,b) => doc().an ? !!b.an - !!a.an : 0)).slice(0,6); if (!list.length) return;
  const b = document.createElement('div'); b.className = 'sug'; b.setAttribute('role','listbox'); b.setAttribute('aria-label','Vorschläge');
  list.forEach(x => { const e = document.createElement('button'); e.type = 'button'; e.tabIndex = -1; e.setAttribute('role','option'); if (art) e.innerHTML = `<i class="nr">${esc(x.nr)}</i><span>${esc(x.text.split('\n').join(', '))}</span><b>${x.preis ? chf(num(x.preis)) : ''}</b>`; else e.textContent = [x.kunde.name,x.kunde.zusatz.split('\n')[0],x.kunde.ort].filter(Boolean).join(', ');
    e.onpointerdown = ev => ev.preventDefault();
    e.onclick = () => { const d = doc(); if (art) { const i = parseInt(el.dataset.pn || el.dataset.p); d.pos[i] = {...d.pos[i], text:x.text, preis:x.preis, nr:x.nr}; } else { if (!d.ref || personen(d).includes(d.ref.trim())) d.ref = x.ref; d.kunde = structuredClone(x.kunde); d.kid = x.id; merkeZu(d,x.zu); if (x.an) d.an = x.an; if (d.status === 'Entwurf' && x.n) setzeSprache(d,spracheFuer(x.id)); } delete d.neu; view.edited = true; touch(d); const i = art ? parseInt(el.dataset.pn || el.dataset.p) : 0; view.po = i; const y = scrollY; drawEdit(); scrollTo(0,y); if (!art && fragePerson()) return; const z = art ? field(i+'.menge') : erstes(i); if (z && (art || !z.value)) { z.focus({preventScroll:true}); z.select?.(); z.scrollIntoView({block:'nearest'}); } }; b.append(e); });
  if (art && list[0].nr.toLowerCase() === q) b.firstChild.setAttribute('aria-selected','true');
  el.parentNode.append(b);
  if (handy.matches) b.scrollIntoView({block:'nearest'}); // nicht hinter der festen Leiste
}
// Nummer eingetippt und weitergegangen: Text und Preis der Position einsetzen. Leere Nummer heisst freier Text.
document.addEventListener('change', e => {
  const el = e.target; if (!('pn' in (el.dataset || {})) || view.name !== 'edit' || !el.isConnected) return; const i = +el.dataset.pn, p = doc()?.pos[i], nr = el.value.trim(), box = el.closest('.pe'), x = mitNummer(S.data,nr); if (!p) return;
  box.querySelector('.nrf')?.remove(); el.removeAttribute('aria-invalid');
  if (nr && !x) { if (nr !== p.nr) { el.setAttribute('aria-invalid','true'); box.insertAdjacentHTML('beforeend',`<small class="fe nrf" role="alert">Nummer ${esc(nr)} gibt es nicht.</small>`); } return; }
  const nrNeu = x ? x.nr : ''; if (p.nr !== nrNeu) { p.nr = nrNeu; view.edited = true; delete doc().neu; } if (!x || p.text === x.text) { if (view.edited) touch(doc()); return; }
  for (const [k,v] of [['text',x.text],['preis',x.preis]]) { const z = field(`${i}.${k}`); if (z) { z.value = v; z.dispatchEvent(new Event('input',{bubbles:true})); } } el.value = x.nr; $('.sug')?.remove();
});

/* ---- Einstellungen und Daten ---- */
// Bitte, das Tool als App zu installieren. Der Platz bleibt leer, bis der Browser so weit ist.
// Safari gibt der App einen leeren Speicher: Wer nur auf diesem Gerät speichert, würde dort seine Rechnungen vermissen.
const appFragen = () => app.fragen() && !S.error && !S.erneuern && (!app.eigenerSpeicher || !S.data.settings.firma || S.mode === 'linked');
const appKarte = () => `<div id="app">${appFragen() ? `<div class="note"><p><b>Bitte installiere das Rechnungstool als App.</b> Du öffnest es dann über ein eigenes Symbol, auch ohne Internet.</p><button class="btn" data-app="los">${app.weg() === 'knopf' ? 'Installieren' : 'So geht es'}</button><button class="btn" data-app="spaeter">Später</button></div>` : ''}</div>`;
const appNeu = () => { const e = $('#app'); if (e) e.outerHTML = appKarte(); if (view.name === 'set' && $('#appfeld')) $('#appfeld').outerHTML = appFeld(); };
const appFeld = () => !app.geht ? '' : `<fieldset id="appfeld"><legend>App</legend><div>${app.alsApp ? '<p>Das Rechnungstool ist auf diesem Gerät als App installiert.</p>' : `<p>Als App hat das Rechnungstool ein eigenes Symbol und öffnet auch ohne Internet.</p><button class="btn" data-app="los">${app.weg() === 'knopf' ? 'Installieren' : 'So installierst du die App'}</button>`}</div></fieldset>`;
const TEILEN = '<svg class="teilen" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3"/></svg>';
function appWeg(){
  const w = app.weg(), g = $('dialog'), li = { ios:[`Tippe im Browser auf «Teilen»: ${TEILEN}<br>Siehst du es nicht, tippe zuerst auf die drei Punkte.`,'Rolle nach unten und wähle «Zum Home-Bildschirm».','Tippe auf «Hinzufügen».'], mac:['Klicke oben am Bildschirm auf «Ablage».','Wähle «Zum Dock hinzufügen».','Klicke auf «Hinzufügen».'],
    android:['Tippe im Browser auf das Menü, meist drei Punkte.','Wähle «App installieren» oder «Zum Startbildschirm hinzufügen».','Bestätige mit «Installieren».'], pc:['Öffne diese Seite in Chrome oder Edge.','Klicke rechts in der Adresszeile auf das Symbol zum Installieren. Siehst du keines, ist die App vielleicht schon installiert.','Bestätige mit «Installieren».'] }[w];
  const neuAn = !app.eigenerSpeicher ? '' : S.mode === 'linked' && S.dir.cloud ? `<p>Die App ist am Anfang leer. Melde dich dort nochmals bei ${S.dir.cloud} an, dann sind deine Rechnungen da.</p>` : S.data.settings.firma ? '<p><b>Die App ist am Anfang leer.</b> Deine Rechnungen sind nur in diesem Browser. Verbinde zuerst unter «Daten sichern» ein Konto. Mit demselben Konto meldest du dich danach in der App an.</p>' : '<p>Öffne danach die App und richte dort alles ein.</p>';
  g.className = 'blatt'; g.innerHTML = `<h3 tabindex="-1" autofocus>Als App installieren</h3><ol class="schritte">${li.map(t => `<li>${t}</li>`).join('')}</ol>${neuAn}<button class="btn pri" data-close>Verstanden</button>`; zeig(g); }
function notice(){
  if (store.demo) return `<div class="note"><p>Demo mit erfundener Firma, Kunden, Rechnungen und Kasse. Du kannst alles ausprobieren.</p><button class="btn" data-demo>Demo zurücksetzen</button></div>`;
  if (S.erneuern) return `<div class="note bad"><p>${esc(S.error)}</p><button class="btn pri" data-dbx="neu">Verbindung erneuern</button></div>`;
  if (S.error) return `<div class="note bad"><p>${esc(S.error)}</p><button class="btn" data-nav="daten">Daten ansehen</button></div>`;
  if (!S.local && S.mode !== 'linked') return `<div class="note bad"><p>Dieser Browser behält nichts. Hole zuerst deine Sicherungskopie und speichere nach jeder Änderung eine neue.</p><button class="btn" data-nav="daten">Zur Sicherungskopie</button></div>`;
  if (S.mode === 'none') return `<div class="note"><p>Deine Rechnungen sind nur in diesem Browser. Sie sind weg, wenn das Gerät kaputtgeht oder jemand die Browserdaten löscht.</p><button class="btn pri" data-nav="daten">Jetzt sichern</button></div>`;
  return '';
}
// Anmeldung bei einem Cloud-Dienst: ein Klick, dann zurück ins Tool. Nur als Datei auf dem Gerät braucht Dropbox einen Code zum Kopieren.
let dbx = null, W = dropbox;
const MARKE = {google:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
  onedrive:'<svg viewBox="0 0 21 21" aria-hidden="true"><path fill="#f25022" d="M0 0h10v10H0z"/><path fill="#7fba00" d="M11 0h10v10H11z"/><path fill="#00a4ef" d="M0 11h10v10H0z"/><path fill="#ffb900" d="M11 11h10v10H11z"/></svg>',
  dropbox:'<svg viewBox="0 0 24 20" aria-hidden="true"><path fill="#0061ff" d="M6 0 0 3.8l6 3.8 6-3.8zM18 0l-6 3.8 6 3.8 6-3.8zM0 11.5l6 3.8 6-3.8-6-3.9zM18 7.6l-6 3.9 6 3.8 6-3.8zM6 16.6l6 3.8 6-3.8-6-3.8z"/></svg>'};
const KONTO = {google:'Google', onedrive:'Microsoft', dropbox:'Dropbox'}, anmelden = d => `<button class="btn konto" data-dbx="start" data-w="${d.id}">${MARKE[d.id]}<span>Mit ${KONTO[d.id]} anmelden</span></button>`;
const verbinden = () => verfuegbar().map(anmelden).join('');
// Das Handy lädt die Seite beim Wechsel zu Dropbox manchmal neu: Der Link bleibt gleich, damit der Code noch passt
const resumeDbx = () => { dbx.url = dropbox.pending().url; draw(); };
const direkt = () => web && (W.art === 'web' || !!schluessel(W));
function startDbx(){ const k = schluessel(W) || W.conf().key; if (direkt()) { dbx = {step:'weg'}; draw(); return store.weg(W,{}); }
  dbx = {step:'code', url:'', err:''}; return dropbox.begin(k).then(u => { dbx.url = u; draw(); }); }
const dbxFehler = e => ({err:e instanceof TypeError ? `Keine Verbindung zu ${W.name}. Bist du online?` : verstaendlich(e) || 'Das hat nicht geklappt. Versuch es in ein paar Minuten nochmals.', technik:e.technik || (verstaendlich(e) ? '' : `${e.name}: ${e.message}`)});
async function dbxFolder(path){ dbx = {step:'load'}; draw(); try { dbx = {step:'folder', path, list:await W.folders(path)}; } catch (e) { dbx = {step:'err', ...dbxFehler(e)}; } draw(); }
async function dbxUse(o){ const first = !S.data.settings.firma; dbx = {step:'load'}; draw(); await store.useCloud(W,o); dbx = null; neu = null; if (S.mode !== 'linked') return draw(); view = {name:first && !S.data.docs.length ? 'los' : 'docs'}; draw(); if (!S.error) toast(S.data.docs.length ? `Verbunden mit «${o.name}»: ${S.data.docs.length} ${mz(S.data.docs.length,'Dokument')} geladen` : `Verbunden mit «${o.name}»`); }
async function dbxFind(){ dbx = {step:'load'}; draw();
  try { const c = W.conf(); if (c.path != null) return await dbxUse({path:c.path,name:c.name}); const l = await W.find(); if (l.length === 1) return await dbxUse(l[0]); if (!l.length) return await dbxUse(await W.neuerOrdner()); dbx = {step:'found', list:l}; }
  catch (e) { dbx = {step:'err', ...dbxFehler(e)}; } draw(); }
async function dbxClick(v,b){
  if (b.dataset.w) W = dienst(b.dataset.w); else if (!dbx && S.dienst) W = S.dienst;
  if (v === 'neu') return store.erneuern(false);
  if (v === 'start') return startDbx(); if (v === 'zu') { dropbox.cancel(); dbx = null; return draw(); }
  if (v === 'codeok') { const c = $('#dbxcode').value.trim(); if (!c) { $('#warn').textContent = 'Bitte zuerst den Code aus Dropbox einfügen.'; return; } b.disabled = true; try { await dropbox.finish(c); } catch (e) { b.disabled = false; $('#warn').textContent = e.name === 'TypeError' ? 'Keine Verbindung zu Dropbox.' : e.message; return; } return dbxFind(); }
  if (v === 'konto') { W.save({path:null, mail:''}); return startDbx(); } if (v === 'suchen') return dbxFind(); if (v === 'neusuchen') { W.save({path:null}); return dbxFind(); } if (v === 'browse') return dbxFolder(''); if (v === 'hier') return dbxUse({path:dbx.path, name:dbx.path.split('/').pop() || W.name});
  if (v === 'pfad' || v === 'pfadok') { try {
    if (v === 'pfad') { dbx = {step:'load'}; draw(); dbx = {step:'pfad', ...await W.pfad()}; return draw(); }
    b.disabled = true; const o = await W.setzePfad($('#pfad').value); await dbxUse(o); if (S.mode === 'linked' && !S.error) { view = {name:'daten'}; draw(); toast(`Neuer Speicherort: ${o.name}`); } return;
  } catch (e) { if (dbx.step === 'pfad' && e.name !== 'NotAllowedError') { b.disabled = false; $('#warn').textContent = e instanceof TypeError ? `Keine Verbindung zu ${W.name}.` : e.message; return; } dbx = null; draw(); await store.sync(false); if (!S.erneuern) toast(e.message); return draw(); } }
  if (v === 'abmelden') return abmelden();
  if (v === 'raus') { const n = S.dienst.name; await store.leaveCloud(); toast(`Von ${n} abgemeldet. Wähle jetzt den neuen Speicher.`); }
}
// Hilfe zu Meldungen, die auf der Seite des Dienstes erscheinen. Darum schon vor dem Klick zu finden. Ausführlich in webseite/hilfe.html.
const HILFE = {
  google:[['«Google hat diese App nicht überprüft»','Tippe auf «Weiter», falls nötig zuerst auf «Erweitert». Mach das nur, wenn du der Person vertraust, die dieses Tool betreibt.'],
    ['«Zugriff blockiert» oder «Fehler 403: access_denied»','Dein Konto ist für dieses Tool noch nicht freigegeben. Melde dich bei der Person, die es betreibt.'],
    ['Kästchen für Google Drive','Fragt Google nach dem Zugriff auf Drive, kreuze das Kästchen an. Das Tool sieht nur Dateien, die es selbst angelegt hat.']],
  onedrive:[['«Administratorgenehmigung erforderlich»','Dein Geschäftskonto lässt neue Apps nicht zu. Nimm ein privates Microsoft-Konto oder frag eure Informatik.']],
  dropbox:[['Dropbox lässt keine weiteren Personen zu','Das Tool ist bei Dropbox noch nicht für andere freigegeben. Melde dich bei der Person, die es betreibt.']]};
const hilfe = (ids,offen) => { const l = ids.flatMap(i => HILFE[i]); return l.length ? `<details class="mehr hilfe"${offen ? ' open' : ''}><summary>Probleme beim Anmelden?</summary><dl>${l.map(([t,x]) => `<dt>${t}</dt><dd>${x}</dd>`).join('')}</dl>${web ? `<p><a href="${EN ? 'help' : 'hilfe'}.html" target="_blank" rel="noopener">Ganze Hilfe</a></p>` : ''}</details>` : ''; };
// Die Projektnummer steht vorne in der Client-ID, damit führt der Link direkt an die richtige Stelle
const apiLink = () => W.id === 'google' && dbx.err === W.GESPERRT ? `<a class="btn" href="https://console.cloud.google.com/apis/library/drive.googleapis.com?project=${encodeURIComponent((W.conf().key || '').split('-')[0])}" target="_blank" rel="noopener">Für Betreiber: Drive API einschalten</a>` : '';
function drawDbx(){
  const s = dbx.step, n = W.name, zu = '<button class="btn" data-dbx="zu">Abbrechen</button>', warn = `<p class="err" id="warn" role="alert">${esc(dbx.err || '')}</p>`, l = (dbx.list || []).map((o,i) => `<button class="btn" data-dbxf="${i}">${esc(o.name)}${s === 'found' && W.ordnerWahl ? `<small>${esc(o.path || '/')}</small>` : ''}</button>`).join('');
  main.innerHTML = `<div class="setup">${s === 'code' ? `<h2>Bei Dropbox anmelden</h2><ol class="steps"><li>Dropbox öffnen, anmelden und den Zugriff erlauben.</li><li>Den angezeigten Code kopieren und hier einfügen.</li></ol><a class="btn pri" id="dbxlink" href="${esc(dbx.url)}" target="_blank" rel="noopener">Dropbox öffnen</a><label>Code aus Dropbox<input id="dbxcode" autocomplete="off" autocapitalize="off" spellcheck="false"></label>${warn}<button class="btn" data-dbx="codeok">Verbinden</button>${zu}`
  : s === 'found' ? `<h2>Welche Daten möchtest du öffnen?</h2><p>In ${n} liegen mehrere Sammlungen von Rechnungen.</p><div class="pick">${l}</div>${W.ordnerWahl ? '<button class="btn" data-dbx="browse">Anderen Ordner wählen</button>' : ''}${zu}`
  : s === 'folder' ? `<h2>${dbx.path ? esc(dbx.path.split('/').pop()) : 'Ordner für Rechnungen wählen'}</h2><p>${dbx.path ? esc(dbx.path) : 'Wähle den Ordner, in dem deine Rechnungen liegen.'}</p>${dbx.path ? '<button class="btn pri" data-dbx="hier">Diesen Ordner verwenden</button><button class="btn" data-dbx="auf">Zurück</button>' : ''}<div class="pick">${l || '<p>Keine Unterordner.</p>'}</div>${dbx.path ? '' : '<button class="btn" data-dbx="hier">Einfach hier speichern</button>'}${zu}`
  : s === 'err' ? `<h2>${dbx.login ? `Anmeldung bei ${n} nicht abgeschlossen` : `${n} antwortet nicht wie erwartet`}</h2><p class="err" role="alert">${esc(dbx.err)}</p>${technik(dbx.technik)}${dbx.login ? '' : '<button class="btn pri" data-dbx="suchen">Nochmals versuchen</button>'}<button class="btn${dbx.login ? ' pri' : ''}" data-dbx="start">Neu anmelden</button>${apiLink()}${zu}${hilfe([W.id],dbx.login)}`
  : s === 'pfad' ? `<h2>Speicherort ändern</h2><p>Das Tool verschiebt den ganzen Ordner mit Rechnungen, Daten und Backup. Andere Geräte finden ihn von selbst wieder.</p>
    <label>Name des Ordners in ${n}<input id="pfad" value="${esc(dbx.teile.join('/'))}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="pfadtip"></label><p id="pfadtip">Zum Beispiel <b>Rechnungen</b>. Gibt es den Ordner noch nicht, legt ihn das Tool an. Ein Ordner in einem anderen geht auch: <b>Büro/Rechnungen</b>.${dbx.fremd ? ' Der Ordner liegt jetzt in einem deiner eigenen Ordner, den das Tool nicht sieht. Wenn du hier etwas änderst, kommt er zurück in «Meine Ablage».' : ''}</p>${warn}<button class="btn pri" data-dbx="pfadok">Ordner verschieben</button>${zu}
    <p class="tip"><b>Er soll in einen Ordner, den du schon hast?</b> Den sieht das Tool nicht. <a href="https://drive.google.com/drive/folders/${encodeURIComponent(W.conf().path)}" target="_blank" rel="noopener">Öffne den Ordner in Google Drive</a> und verschiebe ihn dort. Das Tool speichert danach am neuen Ort weiter.</p>`
  : s === 'weg' ? `${ring}<h2>${n} wird geöffnet</h2><p role="status">Nach der Anmeldung kommst du hierher zurück.</p>${zu}`
  : `${ring}<h2>Deine Daten werden geladen</h2><p role="status">Das Tool sucht deine Rechnungen in ${n}.</p>`}</div>`;
}
function drawSetup(){
  const ask = S.mode === 'ask';
  main.innerHTML = `<div class="setup">${ask && S.dir.cloud ? `<h2>Bitte neu bei ${S.dir.cloud} anmelden</h2><p>Die Verbindung zum Ordner «${esc(S.dir.name)}» ist abgelaufen. Deine Daten sind noch da.</p><button class="btn pri" data-dbx="start">Bei ${S.dir.cloud} anmelden</button><button class="btn" data-dbx="abmelden">Abmelden und Daten von diesem Gerät entfernen</button>` : ask ? `<h2>Ordner «${esc(S.dir.name)}» öffnen</h2><p>Der Browser braucht nach dem Neustart kurz deine Erlaubnis. Wähle «Bei jedem Besuch zulassen», wenn der Browser das anbietet.</p><button class="btn pri" data-relink>Ordner öffnen</button><button class="btn" data-pickdir>Anderen Ordner wählen</button>${verbinden()}`
   : `${appKarte()}<h2>Wo sollen deine Rechnungen gespeichert werden?</h2><p>Nimm ein Konto, das du schon hast.${verfuegbar().some(d => d.id === 'google') ? ' Mit einer Gmail-Adresse ist das Google.' : ''} So bleiben die Rechnungen erhalten, auch wenn dein Gerät kaputtgeht. Hast du das Tool schon benutzt, nimm wieder dasselbe Konto.</p>${verbinden()}${store.canPick() ? '<button class="btn" data-pickdir>Ordner auf diesem Computer wählen</button>' : ''}${hilfe(verfuegbar().map(d => d.id))}<button class="link" data-skip>Ohne Konto nutzen, nur auf diesem Gerät</button>${web ? `<p class="recht"><a href="${EN ? 'welcome' : 'willkommen'}.html">Was ist das?</a> <a href="${EN ? 'privacy' : 'datenschutz'}.html">Datenschutz</a> <a href="${EN ? 'terms' : 'nutzung'}.html">Nutzungsbedingungen</a> <a href="demo.html">Demo ansehen</a> <a href="${GITHUB}" target="_blank" rel="noopener">GitHub</a></p>` : ''}${sprachWahl()}<p class="fassung">${esc(fassung.text())}</p>`}</div>`;
}
// Die Sprache des Tools gilt für dieses Gerät. Nach dem Wechsel lädt es neu, damit wirklich jeder Text stimmt.
function toolSprache(l){ if (ungespeichert()) return wegFrage(() => toolSprache(l)); if (!merken(l)) return toast('Dieser Browser kann sich die Sprache nicht merken.'); if (store.demo) store.resetDemo(); S.weg = Date.now(); try { sessionStorage.setItem(ANSICHT,JSON.stringify(view.name === 'set' ? 'set' : '')); } catch {} location.reload(); }
const sprachWahl = () => `<p class="sprachen">${EN ? '<button class="link" data-toolsprache="de" lang="de">Auf Deutsch benutzen</button>' : '<button class="link" data-toolsprache="en" lang="en">Use in English</button>'}</p>`;
// Logo auf vernünftige Grösse bringen und als PNG in den Einstellungen ablegen
async function readLogo(file){
  const u = URL.createObjectURL(file), i = new Image(); i.src = u; try { await i.decode(); } catch { throw new Error('Dieses Bild kann nicht gelesen werden. Bitte PNG, JPG oder SVG wählen.'); }
  const w = i.naturalWidth || 600, h = i.naturalHeight || 300, z = Math.min(/svg/.test(file.type) ? 9 : 1, 900/w, 500/h), c = document.createElement('canvas'); c.width = Math.round(w*z); c.height = Math.round(h*z); c.getContext('2d').drawImage(i,0,0,c.width,c.height); URL.revokeObjectURL(u); return c.toDataURL('image/png');
}
const logoField = v => `<div class="s6 logo">${v ? `<img src="${esc(v)}" alt="Aktuelles Logo">` : ''}<button class="btn" type="button" data-logo>${v ? 'Logo ersetzen' : 'Logo auswählen'}</button>${v ? '<button class="btn del" type="button" data-nologo>Entfernen</button>' : ''}<input type="file" id="logo" accept="image/*" hidden></div>`;
// Die Farbe der Firma gilt nur auf den Dokumenten, das Tool behält seine eigenen Farben
function brand(){
  const s = S.data.settings; document.documentElement.style.setProperty('--firma',/^#[0-9a-f]{6}$/i.test(s.farbe) ? s.farbe : '#2f5d50');
  $('#brand').textContent = s.firma || 'Rechnungstool'; document.title = s.firma ? `Rechnungen ${s.firma}` : 'Rechnungstool';
}
const seitHilfe = '<details class="mehr s6"><summary>Du weisst das Datum nicht mehr?</summary><p>Es steht im Brief der Eidgenössischen Steuerverwaltung, mit dem du deine MWST-Nummer bekommen hast. Auch deine Treuhand weiss es. Arbeiten vor diesem Datum rechnet das Tool ohne MWST ab.</p></details>';
let neu = null;
function drawFirma(){
  neu = neu || {...S.data.settings, pflicht:false, sprache:EN ? 'en' : 'de'}; const n = neu, i = (k,l,cls='',attr='') => `<label class="${cls}">${l}<input data-n="${k}" value="${esc(n[k])}" ${attr}></label>`;
  // Wer schon Daten hat, soll hier nie von vorne beginnen müssen: Die Anmeldung steht darum zuoberst
  const m = S.dienst?.conf().mail, konto = S.dir?.cloud ? `<div class="note"><p><b>Angemeldet bei ${esc(S.dir.cloud)}${m ? ` als ${esc(m)}` : ''}.</b> In diesem Konto sind noch keine Rechnungen dieses Tools. Du hast schon welche? Dann melde dich mit dem anderen Konto an.</p><button class="btn" data-dbx="konto">Mit anderem Konto anmelden</button></div>`
    : S.mode === 'none' && verfuegbar().length ? `<div class="note"><p><b>Du hast das Tool schon benutzt?</b> Melde dich an, dann sind alle Angaben und Rechnungen wieder da.</p>${verbinden()}</div>` : '';
  main.innerHTML = `<div class="setup breit">${konto}<h2>Deine Firma</h2><p>Diese Angaben erscheinen auf deinen Dokumenten. Du kannst sie später in den Einstellungen ändern. Nötig sind nur Firma und Adresse.</p><div class="g">${i('firma','Firma','s3')}${i('inhaber','Dein Name','s3')}${i('strasse','Strasse','s4')}${i('nr','Nr.','kl')}${i('plz','PLZ','s1','inputmode="numeric"')}${i('ort','Ort','s3')}${i('tel','Telefon','','type="tel"')}${i('mail','E-Mail','s3','type="email"')}${i('web','Website','s3')}${logoField(n.logo)}${i('farbe','Farbe auf deinen Rechnungen','','type="color"')}${i('iban','IBAN deines Bankkontos (für den QR-Einzahlungsschein)','s6','placeholder="CH.."')}${i('bank','Name der Bank','s3')}<label class="s3">Sprache deiner Rechnungen<select data-n="sprache">${opts([['de','Deutsch'],['en','English']],n.sprache)}</select></label>
    <label class="chk"><input type="checkbox" data-n="pflicht" ${n.pflicht ? 'checked' : ''}>Ich bin MWST-pflichtig</label>${n.pflicht ? i('uid','MWST-Nummer','s3','placeholder="CHE-123.456.789"')+i('mwstAb','MWST-pflichtig seit','s3','type="date"')+i('mwstSatz','MWST-Satz in % (normal 8.1)','s3','inputmode="decimal"')+seitHilfe : ''}<label class="chk"><input type="checkbox" data-n="kasse" ${n.kasse && n.kasse !== 'aus' ? 'checked' : ''}>Ich verkaufe auch im Laden und brauche eine Kasse</label></div>
    <p class="err" id="warn" role="alert"></p><button class="btn pri" data-firma>Weiter</button>${S.dienst?.ordnerWahl ? `<button class="btn" data-dbx="browse">Meine Rechnungen liegen in einem anderen Ordner</button>` : ''}<button class="btn" data-upload>Ich habe eine Sicherungskopie</button><input type="file" id="file" accept=".json,application/json" hidden>${sprachWahl()}</div>`;
}
function saveFirma(){
  const n = neu, w = !n.firma.trim() ? 'Bitte die Firma eingeben.' : !n.plz.trim() || !n.ort.trim() || !n.strasse.trim() ? 'Bitte Strasse, PLZ und Ort eingeben.' : n.iban && pruefe('iban',n.iban) ? pruefe('iban',n.iban) : n.mail && pruefe('mail',n.mail) ? pruefe('mail',n.mail) : n.pflicht && (!n.uid || !n.mwstAb) ? 'Bitte die MWST-Nummer und das Datum bei «MWST-pflichtig seit» eingeben.' : n.pflicht && pruefe('uid',n.uid) ? pruefe('uid',n.uid) : n.pflicht ? pruefe('mwstSatz',n.mwstSatz) : ''; if (w) { $('#warn').textContent = w; return; }
  const {pflicht,...s} = n; if (!pflicht) s.mwstAb = ''; s.kasse = s.kasse && s.kasse !== 'aus' ? 'an' : ''; s.uid = s.uid.replace(/\s*MWST\s*$/i,'').trim(); Object.assign(S.data.settings,s,{updated:Date.now()}); neu = null; store.changed(); go({name:'los'});
}
const FRAGEN = () => [
  ['Wie drucke ich Bons im Laden?','Schalte unter «Einstellungen» die Kasse ein. Öffne dann «Kasse» und lege mit «Neue Taste» an, was du im Laden verkaufst. Tippe auf die Tasten und dann auf «Kassieren». Danach kannst du den Bon drucken. Das geht mit jedem Drucker, den dein Gerät zum Drucken anbietet. Die Breite des Papiers wählst du unter «Einstellungen» bei «Kasse».'],
  ['Wie hole ich meine Kunden und Preise aus Excel?','Öffne «Kunden», am Handy «Mehr», und wähle «Aus Excel oder Word übernehmen». Dort findest du Beispieldateien, die zeigen, wie die Liste aussehen muss. Speichert dein altes Programm nur CSV, geht das auch. Du prüfst alles, bevor etwas gespeichert wird.'],
  ['Was gehört in eine Leistung, und was in die Rechnung?','In «Leistungen» steht nur, was bei jedem Auftrag gleich ist, zum Beispiel Material, Mass oder Anzahl Schlüssel. Name, Adresse, für wen etwas ist oder was graviert wird, schreibst du in der Rechnung ins Feld «Angaben zu dieser Zeile». Stehen solche Angaben noch in der Liste, tippe unter «Leistungen» auf «Leistungen aufräumen». Du siehst zuerst den Vorschlag. Rechnungen bleiben unverändert.'],
  ['Wo ist mein PDF?',S.mode === 'linked' ? `Im Ordner «${esc(S.dir.name)}»${S.dir.cloud ? ` in ${S.dir.cloud}` : ''}. Du kannst jede Rechnung auch hier öffnen und mit «PDF speichern» nochmals erstellen.` : 'Im Ordner «Downloads» auf deinem Gerät. Am iPhone findest du ihn in der App «Dateien», am Android-Handy in «Dateien» oder «Eigene Dateien». Du kannst das PDF jederzeit nochmals speichern.'],
  ['Die Rechnung ist falsch. Was nun?','Noch nicht verschickt? Dann öffne sie und ändere sie. Schon verschickt? Öffne sie, wähle «Mehr», dann «Kopieren», und korrigiere die Kopie. Die falsche machst du danach unter «Mehr» mit «Ungültig machen oder löschen» ungültig.'],
  ['Der Kunde hat bezahlt. Was muss ich tun?','Tippe unter «Dokumente» bei der Rechnung auf «Zahlung erhalten». Mit «Datum ändern» trägst du den richtigen Tag ein.'],
  ['Der Kunde zahlt nicht. Was kann ich tun?','Ist die Frist vorbei, steht bei der Rechnung «Überfällig» und ein Knopf «Zahlungserinnerung». Damit schreibst du eine Erinnerung mit neuer Frist und neuem Einzahlungsschein.'],
  ['Wie wird aus der Offerte eine Rechnung?','Öffne die Offerte und tippe auf «Rechnung schreiben». Kunde, Text und Preise sind schon drin.'],
  ['Wo sind meine Rechnungen gespeichert?',S.mode === 'linked' ? `Auf diesem Gerät und in «${esc(S.dir.name)}»${S.dir.cloud ? ` in ${S.dir.cloud}` : ''}. Die Person, die das Tool betreibt, sieht sie nicht.` : 'Nur in diesem Browser. Unter «Daten sichern» wählst du, wo sie zusätzlich gespeichert werden.'],
  ['Kann ich das Tool am Handy und am Computer benutzen?','Ja. Öffne auf beiden Geräten dieselbe Adresse und melde dich mit demselben Konto an. Dann siehst du überall die gleichen Rechnungen.'],
  ['Wie ändere ich Logo, Adresse oder Texte?','Unter «Einstellungen». Es gilt für neue Dokumente. Logo und Adresse ändern sich auch auf alten, wenn du sie nochmals als PDF speicherst.'],
  ['Wie lösche ich meine Testdaten?','Unter «Daten sichern» bei «Neu anfangen». Firma, Logo und alle anderen Einstellungen bleiben.'],
  ['Auf der Rechnung fehlt der Einzahlungsschein.','Dann fehlt deine IBAN oder sie stimmt nicht. Trage sie unter «Einstellungen» bei «Zahlung und QR-Einzahlungsschein» ein. Auf Offerten und Lieferscheinen gibt es keinen.'],
  ['Ich kann mich nicht anmelden.',verfuegbar().length ? 'Die häufigsten Meldungen und was du tun kannst:'+verfuegbar().map(d => `<dl>${HILFE[d.id].map(([t,x]) => `<dt>${t}</dt><dd>${x}</dd>`).join('')}</dl>`).join('') : 'Öffne das Tool über seine Webadresse. Als Datei auf dem Gerät geht die Anmeldung nicht.']];
function drawHilfe(){ main.innerHTML = `<div class="head"><h2>Hilfe</h2></div><div class="list fragen">${FRAGEN().map(([q,a]) => `<details><summary>${q}</summary><div>${a}</div></details>`).join('')}</div><p class="lead">Nichts Passendes dabei? Melde dich bei der Person, die dir das Tool gezeigt hat.</p>`; }
function drawDaten(){
  main.innerHTML = `<div class="head"><h2>Daten sichern</h2></div>${S.error ? `<div class="note bad"><p>${esc(S.error)}</p></div>` : ''}
  <fieldset><legend>Speicherort</legend><div>${store.demo ? '<p>In der Demo bleiben Änderungen, bis du sie schliesst. Im richtigen Tool verbindest du hier Dropbox, OneDrive, Google Drive oder einen Ordner auf dem Computer.</p>' : `${S.dir ? `<p>${S.dir.cloud ? `Verbunden mit ${S.dir.cloud}, Ordner` : 'Gewählter Ordner:'} <b>${esc(S.dir.name)}</b>. Das Tool speichert dort jede Änderung von selbst und legt jeden Tag eine Kopie an. Die Rechnungen liegen als PDF daneben. Bitte die Datei <b>rechnungstool-daten.json</b> nicht löschen.</p>` : '<p>Deine Rechnungen sind nur in diesem Browser. Sie sind weg, wenn das Gerät kaputtgeht oder jemand die Browserdaten löscht. Wähle hier, wo sie zusätzlich gespeichert werden.</p>'}${S.dir?.cloud ? `${S.erneuern ? '<button class="btn pri" data-dbx="neu">Verbindung erneuern</button> ' : ''}${S.dienst.ordnerWahl ? '<button class="btn" data-dbx="browse">Anderen Ordner wählen</button>' : `<button class="btn" data-dbx="pfad">Speicherort ändern</button>${S.error && S.ordnerFehlt ? ' <button class="btn" data-dbx="neusuchen">Ordner neu suchen</button>' : ''}`} <button class="btn" data-dbx="abmelden">Abmelden</button><p>Abmelden entfernt alle Rechnungen von diesem Gerät. In ${S.dir.cloud} bleiben sie gespeichert.</p><button class="btn" data-dbx="raus">Anderes Konto verwenden</button><p>Deine Rechnungen bleiben auf diesem Gerät und kommen in das neue Konto.</p>` : `${verbinden()}${store.canPick() ? ` <button class="btn" data-pickdir>${S.dir ? 'Anderen Ordner wählen' : 'Ordner auf diesem Computer wählen'}</button>` : ''}`}`}</div></fieldset>
  <fieldset><legend>Sicherungskopie</legend><div><p>Eine Datei mit allen Kunden, Rechnungen und Einstellungen. Bewahre sie an einem anderen Ort auf, zum Beispiel auf einem USB-Stick.</p><button class="btn" data-download>Sicherungskopie speichern</button> <button class="btn" data-upload>Sicherungskopie zurückholen</button><p>Neuere Änderungen bleiben beim Zurückholen erhalten. Hast du Dokumente gelöscht, fragt das Tool, ob sie auch zurückkommen sollen.</p><input type="file" id="file" accept=".json,application/json" hidden></div></fieldset>
  <fieldset><legend>Nur Einstellungen</legend><div><p>Eine Datei mit Firma, Logo, Bankkonto, MWST und deinen Texten, ohne Kunden, Rechnungen und Verkäufe. Mit «Sicherungskopie zurückholen» setzt du sie wieder ein.</p><button class="btn" data-einstellungen>Nur Einstellungen speichern</button></div></fieldset>
  <fieldset><legend>Neu anfangen</legend><div><p>Löscht alle Dokumente, Kunden, Leistungen und alles aus der Kasse, zum Beispiel nach dem Ausprobieren. Deine Einstellungen bleiben, die Nummern beginnen von vorn.</p><button class="btn del" data-leeren>Alles löschen ausser Einstellungen</button></div></fieldset><p class="fassung">${esc(fassung.text())}</p>`;
}
// SPENDEN setzt build.mjs: Adresse aus «spenden» in package.json, QR-Code aus webseite/bilder/spende.svg.
// Nur Verweise: Spende, Stern oder eine Meldung entsteht erst auf GitHub, das Tool schickt nichts mit
const GITHUB = 'https://github.com/tebraDev/rechnungen', nachGithub = (weg,text) => `<a class="btn" href="${GITHUB}${weg}" target="_blank" rel="noopener">${text}</a>`;
const projekt = () => `<fieldset id="projekt"><legend>Gefällt dir das Tool?</legend><p>Es ist gratis, und sein Programmcode ist offen. Hilft es deinem Betrieb, kannst du es freiwillig unterstützen, einmal oder immer wieder. Alle Funktionen hast du auch ohne.</p><div class="spende">${SPENDEN.qr}<div><p>Mit Ethereum (ETH) an diese Adresse:</p><code>${SPENDEN.adresse}</code><button class="btn pri" type="button" data-spende>Adresse kopieren</button><small>Nur im Ethereum-Netz senden. Eine Zahlung lässt sich nicht zurückholen.</small></div></div><p class="unter">Auf GitHub kannst du ihm einen Stern geben, Ideen vorschlagen oder Fehler melden. Dafür brauchst du dort ein Konto.</p><div class="reihe">${nachGithub('','Stern geben')}${nachGithub('/issues/new/choose','Idee oder Fehler melden')}</div><p class="unter">Meldungen sind öffentlich. Schreib keine Namen oder Rechnungsdaten hinein, auch nicht auf Bildern.</p></fieldset>`;
let tl = null; // Sprache der Texte, die man in den Einstellungen gerade sieht
function drawSet(){
  if (!view.edited) halte(); const s = S.data.settings, n = 'inputmode="decimal"', l = tl || sprache(s), e = endung(l);
  main.innerHTML = `<div class="head"><h2>Einstellungen</h2></div><fieldset><legend>Sprache / Language</legend><div class="g"><label class="s3 voll">Sprache des Tools<select data-tool>${opts([['de','Deutsch'],['en','English']],EN ? 'en' : 'de')}</select></label><label class="s3 voll">Sprache neuer Rechnungen und Offerten<select data-f="sprache">${opts([['de','Deutsch'],['en','English']],sprache(s))}</select></label></div></fieldset>${appFeld()}<fieldset><legend>Firma</legend><div class="g">${inp('firma','Firma',s.firma,'s3 voll')}${inp('inhaber','Name',s.inhaber,'s3 voll')}${inp('strasse','Strasse',s.strasse,'s4')}${inp('nr','Nr.',s.nr,'kl')}${inp('plz','PLZ',s.plz,'kl')}${inp('ort','Ort',s.ort,'s4')}${inp('tel','Telefon',s.tel,'voll','type="tel"')}${inp('mail','E-Mail',s.mail,'voll','type="email"')}${inp('web','Website',s.web,'voll','inputmode="url"')}${logoField(s.logo)}${inp('farbe','Farbe auf deinen Rechnungen',s.farbe,'s3 voll','type="color"')}</div></fieldset>
  <fieldset><legend>Zahlung und QR-Einzahlungsschein</legend><div class="g">${inp('iban','IBAN',s.iban,'s3 voll')}${inp('bank','Bank',s.bank,'s3 voll')}<label class="s3 voll">Rechnungsnummer im QR-Code mitgeben<select data-f="referenz">${opts([['scor','Ja, automatisch (empfohlen)'],['ohne','Nein, nur als Mitteilung']],s.referenz)}</select><small>Damit erkennt das Tool später, wer bezahlt hat.</small></label><label class="s3 voll">Platz des Einzahlungsscheins<select data-f="qrSeite">${opts([['eigene','Immer auf eigener Seite'],['gleiche','Auf der Rechnung, wenn genug Platz ist']],s.qrSeite)}</select></label></div></fieldset>
  <fieldset><legend>MWST</legend><p>Nicht MWST-pflichtig? Dann lass das Datum leer. Ein neuer Satz gilt für neue Dokumente. Gespeicherte Rechnungen bleiben gleich.</p><div class="g">${inp('uid','MWST-Nummer',s.uid,'voll','placeholder="CHE-123.456.789"')}${inp('mwstSatz','MWST-Satz in % (normal 8.1)',s.mwstSatz,'',n)}${inp('mwstAb','MWST-pflichtig seit',s.mwstAb,'','type="date"')}${seitHilfe}</div></fieldset>
  <fieldset><legend>Kasse</legend><div class="g"><label class="s3 voll">Kasse für den Laden<select data-f="kasse">${opts([['aus','Ausgeblendet'],['an','Eingeschaltet']],kasseAn(S.data) ? 'an' : 'aus')}</select><small>Für Verkäufe im Laden, mit Bon für die Kundschaft.</small></label></div>${kasseAn(S.data) ? `<button class="btn" type="button" data-nav="kasse">Kasse öffnen</button><p class="unter">Hast du keinen Bondrucker, wähle «Normales Papier». Die Breite steht auf der Papierrolle.</p><div class="g"><label class="s3 voll">Papier für Bons<select data-f="bonBreite">${opts([['80','Papierrolle 80 mm'],['58','Papierrolle 58 mm'],['A4','Normales Papier (A4)']],s.bonBreite)}</select></label>${inp('bonText','Text unten auf dem Bon',s.bonText,'s3 voll')}${inp('bonDrucker','Adresse des Bondruckers im Netz',s.bonDrucker,'s3 voll','placeholder="192.168.1.50" autocapitalize="off" autocomplete="off" spellcheck="false" inputmode="url"')}</div><p class="unter">Für Bondrucker von Epson mit Netzwerkkabel oder WLAN. Die Adresse steht auf dem Zettel, den der Drucker beim Einrichten druckt. Ohne Adresse öffnet sich das Druckfenster.</p><button class="btn" type="button" data-testbon>Testbon drucken</button>` : ''}</fieldset>
  <fieldset><legend>Frist in Tagen</legend><p>So viele Tage hat der Kunde Zeit zum Zahlen. Bei Offerten: so lange gilt das Angebot.</p><div class="g">${inp('tageRechnung','Rechnung',s.tageRechnung,'dritt',n)}${inp('tageOfferte','Offerte',s.tageOfferte,'dritt',n)}${inp('tageMahnung','Zahlungserinnerung',s.tageMahnung,'voll',n)}</div></fieldset>
  <fieldset id="texte"><legend>Texte auf deinen Dokumenten</legend><p>Die Texte gibt es auf Deutsch und auf Englisch. Welche möchtest du ansehen und ändern?</p><div class="wahl" role="group" aria-label="Sprache der Texte">${[['de','Deutsch'],['en','English']].map(([k,n]) => `<button type="button" data-tl="${k}" aria-pressed="${k === l}">${n}</button>`).join('')}</div></fieldset>
  <fieldset><legend>Bemerkungen</legend><p>Steht auf jedem neuen Dokument unter dem Total, beim Lieferschein unter der Liste. Leer lassen, wenn du nichts willst.</p><div class="g">${Object.keys(T).map(k => area('bemerkung'+gross(k)+e,T[k].name,bemerkung(k,s,l),1)).join('')}</div>${std('bemerkung')}</fieldset>
  <fieldset><legend>Schlusstexte</legend><p>Steht auf jedem neuen Dokument vor dem Gruss.</p><div class="g">${Object.keys(T).map(k => area('text'+gross(k)+e,T[k].name,closing(k,s,l),1)).join('')}</div>${std('text')}</fieldset>
  <fieldset id="mails"><legend>E-Mail-Texte</legend><p>Lass Wörter in Klammern wie ${l === 'en' ? '{Number}' : '{Nummer}'} stehen. Das Tool setzt dort die richtige Angabe ein, zum Beispiel die Rechnungsnummer. Fehlt eine Angabe, lässt es die Zeile weg.</p>${Object.keys(T).map(k => `<details class="mehr"><summary>${T[k].name}</summary><div class="g">${area(mail.feld.betreff(k,l),'Betreff',s[mail.feld.betreff(k,l)],1)}${area(mail.feld.text(k,l),'Text',s[mail.feld.text(k,l)],8)}</div><div class="ph"><span>Angabe einfügen</span>${Object.entries(mail.PLATZ[l]).map(([p,t]) => `<button class="btn sm" type="button" data-ph="{${p}}" >${t}</button>`).join('')}</div>${std('mail',k)}</details>`).join('')}</fieldset>${projekt()}<p class="fassung">${esc(fassung.text())}</p><div class="aktion" id="leiste"><p>Noch nicht gespeichert</p><button class="btn" data-verwirf>Verwerfen</button><button class="btn pri" data-speichern>Speichern</button></div>`;
}
// In den Einstellungen gilt es erst nach «Speichern», sonst sofort (zum Beispiel «Rückgängig» nach dem Weggehen)
function einstGeaendert(){ S.data.settings.updated = Date.now(); if (view.name !== 'set') return store.changed(); view.edited = true; vormerken(); }
// Eigene Texte durch die Vorgabe ersetzen, mit Rückgängig
const std = (was,typ = '') => `<button class="btn sm" type="button" data-std="${was}" data-typ="${typ}">Zurück ${typ ? 'zum Originaltext' : 'zu den Originaltexten'}</button>`;
function standard(was,typ){
  const s = S.data.settings, l = tl || sprache(s), keys = was === 'mail' ? [mail.feld.betreff(typ,l),mail.feld.text(typ,l)] : Object.keys(T).map(k => was+gross(k)+endung(l)), alt = Object.fromEntries(keys.map(k => [k,s[k]]));
  const setze = w => { for (const k of keys) { s[k] = w[k]; const e = $(`[data-f=${k}]`,main); if (e) { e.value = w[k]; e.dispatchEvent(new Event('input',{bubbles:true})); } } einstGeaendert(); };
  if (keys.every(k => s[k] === DEFAULTS[k])) return toast('Das ist schon der Originaltext.'); setze(DEFAULTS); toast('Originaltext eingesetzt','Rückgängig',() => setze(alt));
}
// Platzhalter dort einfügen, wo zuletzt der Cursor stand, sonst am Ende des Texts
let phFeld = null; document.addEventListener('focusin',e => { if (e.target.closest?.('#mails [data-f]')) phFeld = e.target; });
function platzhalter(b){ const box = b.closest('details'), el = box.contains(phFeld) ? phFeld : $('label:last-child textarea',box), da = el === phFeld, i = da ? el.selectionStart : el.value.length, j = da ? el.selectionEnd : i; el.focus(); el.setRangeText(b.dataset.ph,i,j,'end'); el.dispatchEvent(new Event('input',{bubbles:true})); }
function status(){ const offen = ungespeichert(); document.body.classList.toggle('offen',offen); $('#raus').hidden = !S.dir?.cloud; const b = $('#sync'); b.className = S.error || (!S.local && S.mode !== 'linked') ? 'bad' : S.mode === 'linked' && !S.dirty && !S.schreibt ? 'ok' : ''; b.textContent = S.erneuern ? 'Verbindung erneuern' : S.error ? 'Problem beim Speichern' : S.mode === 'linked' ? (S.dirty || S.schreibt ? 'Speichert …' : 'Gespeichert in '+S.dir.name) : S.local ? 'Gespeichert, nur auf diesem Gerät' : 'Nicht gespeichert'; if (S.mode === 'linked' && !S.error && !S.erneuern) b.innerHTML = S.dirty || S.schreibt ? ring+'Speichert …' : `Gespeichert<span class="nurgross"> in ${esc(S.dir.name)}</span>`;
  if (offen && b.className !== 'bad') { b.className = ''; b.textContent = 'Noch nicht gespeichert'; }
  // Beim Schreiben steht dasselbe unter dem Titel, am Handy sieht man die Ecke oben nicht
  const z = $('#zustand'); if (!z) return; const schlecht = S.erneuern || S.error || !S.local && S.mode !== 'linked', text = offen && !schlecht ? 'Noch nicht gespeichert.' : S.erneuern ? 'Nur auf diesem Gerät gespeichert.' : S.error ? 'Problem beim Speichern.' : schlecht ? 'Dieser Browser speichert nichts.' : doc()?.status === 'Entwurf' ? '' : 'Gespeichert.';
  z.className = schlecht ? 'bad' : ''; if (z.dataset.t === text) return; z.dataset.t = text; z.innerHTML = text + (S.erneuern ? ' <button class="link" data-dbx="neu">Verbindung erneuern</button>' : schlecht ? ' <button class="link" data-nav="daten">Was tun?</button>' : ''); }
function draw(){
  if (wahl && wahl.art !== view.name) wahl = null;
  document.body.dataset.view = dbx || S.mode === 'setup' || S.mode === 'ask' || (!S.data.settings.firma && view.name !== 'set') ? 'start' : view.name;
  if (dbx) { $('#bar').hidden = true; brand(); main.className = ''; return drawDbx(); }
  // «an» merken, damit die Kasse auch nach dem Löschen aller Verkäufe bleibt
  const laden = kasseAn(S.data); if (laden) S.data.settings.kasse = 'an'; $('#bar [data-nav=kasse]').hidden = !laden; document.body.classList.toggle('laden',laden); // am Handy steht die Kasse unten an der Stelle der Leistungen
  const setup = S.mode === 'setup' || S.mode === 'ask'; $('#bar').hidden = setup; brand(); if (setup) { main.className = ''; return drawSetup(); }
  // Neues Gerät: erst laden, sonst sieht es aus, als wären die Daten weg
  if (!S.data.settings.firma && S.laedt) { document.body.dataset.view = 'start'; $('#bar').hidden = true; main.className = ''; main.innerHTML = `<div class="setup">${S.error && !S.erneuern ? `<h2>Deine Daten konnten nicht geladen werden</h2><p class="err" role="alert">${esc(S.error)}</p><button class="btn pri" data-nochmal>Nochmals versuchen</button><button class="btn" data-dbx="start">Neu anmelden</button>` : S.erneuern ? `<h2>Bitte neu bei ${S.dir.cloud} anmelden</h2><button class="btn pri" data-dbx="neu">Bei ${S.dir.cloud} anmelden</button>` : `${ring}<h2>Deine Daten werden geladen</h2><p role="status">${S.dir.cloud || 'Dein Ordner'} wird gelesen.</p>`}</div>`; return; }
  if (!S.data.settings.firma && view.name !== 'set') { $('#bar').hidden = true; main.className = ''; return drawFirma(); }
  if (view.name !== 'edit' && K.abgleich(S.data)) store.changed();
  main.className = view.name === 'edit' ? 'wide' : ''; ({docs:drawDocs, los:drawLos, kunden:drawKunden, kunde:drawKunde, positionen:drawPos, import:drawImport, treuhand:drawTreuhand, zahlungen:drawZahlungen, kasse:drawKasse, abschluss:drawAbschluss, set:drawSet, daten:drawDaten, hilfe:drawHilfe, edit:drawEdit}[view.name])();
  document.querySelectorAll('#bar nav button').forEach(b => { const on = b.dataset.nav === view.name || (view.name === 'edit' && b.dataset.nav === 'docs') || (view.name === 'kunde' && b.dataset.nav === 'kunden') || (view.name === 'abschluss' && b.dataset.nav === 'kasse') || ('mehr' in b.dataset && [...(kasseAn(S.data) ? ['positionen'] : []),'treuhand','daten','set','import','hilfe'].includes(view.name)); b.classList.toggle('on',on); on ? b.setAttribute('aria-current','page') : b.removeAttribute('aria-current'); }); status();
}
// Rückfrage: Knöpfe, der wichtigste zuerst
const geloeschtFragen = n => new Promise(r => { fertig(); frage(n ? 'Gelöschte Dokumente auch zurückholen?' : 'Gelöschte Daten auch zurückholen?',[['Ja, zurückholen',() => r(true),'pri'],['Nein, gelöscht lassen',() => r(false)]],!n ? 'In der Sicherungskopie sind Daten aus der Zeit, bevor du alles gelöscht hast.' : n === 1 ? 'In der Sicherungskopie ist 1 Dokument, das du seither gelöscht hast.' : `In der Sicherungskopie sind ${n} Dokumente, die du seither gelöscht hast.`); $('dialog').addEventListener('close',() => setTimeout(() => r(false)),{once:true}); });
// Der Titel ist auch der Name des Fensters für Vorleseprogramme
function zeig(g){ const h = $('h3',g); if (h) { h.id = 'fenster'+(g.id || ''); g.setAttribute('aria-labelledby',h.id); } if (!g.open) g.showModal(); g.vorher = werte(g); }
const werte = g => JSON.stringify([...g.querySelectorAll('input,textarea,select')].map(e => e.type === 'checkbox' ? e.checked : e.value));
// Fenster mit «Speichern»: Wer etwas geändert hat und schliesst, wird gefragt. An der Kasse nicht, dort zählt das Tempo.
function schliesse(g = $('dialog')){ const ok = $('[data-ok]',g); if (!ok || $('[data-kb],[data-kg]',g) || werte(g) === g.vorher) return g.close();
  const z = document.createElement('dialog'); z.id = 'zwei'; z.addEventListener('close',() => z.remove()); g.after(z); frage('Ohne Speichern schliessen?',[[ok.textContent,() => ok.click(),'pri'],['Nicht speichern',() => g.close(),'del'],['Weiter bearbeiten']],'Deine Änderungen sind noch nicht gespeichert.',z); }
$('dialog').addEventListener('cancel',e => { if (e.target !== e.currentTarget) return; e.preventDefault(); schliesse(); });
function frage(title,items,text,g = $('dialog')){ g.className = 'blatt frage'; g.innerHTML = `<h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}`; items.forEach(([l,fn,c]) => { const b = document.createElement('button'); b.className = 'btn '+(c||''); b.textContent = l; b.onclick = () => { g.close(); fn?.(); }; g.append(b); }); zeig(g); }
// Auswahl: Liste mit [Text, Aktion, Klasse, Symbol, Zusatz]; null beginnt eine neue Gruppe
const ZU = 'M6 6l12 12M18 6L6 18', symbol = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
function menu(title,items){ const g = $('dialog'); g.className = 'blatt liste'; g.innerHTML = `<div class="kopfz"><h3 tabindex="-1">${esc(title)}</h3><button class="zu" data-close aria-label="Schliessen">${symbol(ZU)}</button></div><ul></ul>`;
  items.forEach(o => { const u = g.lastElementChild; if (!o) { if (u.children.length) g.append(document.createElement('ul')); return; } const [l,fn,c,bild,mehr] = o, li = document.createElement('li'), b = document.createElement('button'); b.className = c||''; b.innerHTML = `${bild ? symbol(bild) : ''}<span>${esc(l)}${mehr ? `<small>${esc(mehr)}</small>` : ''}</span>`; b.onclick = () => { g.close(); fn(); }; li.append(b); u.append(li); });
  zeig(g); $('h3',g).focus(); }
// Tipp neben das Blatt schliesst Liste und Rückfrage
$('dialog').addEventListener('click',e => { const g = e.currentTarget, r = g.getBoundingClientRect(); if (e.target === g && g.classList.contains('blatt') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) schliesse(g); });
// Testdaten löschen und neu anfangen. Das gilt auf allen Geräten, darum erst nach einem Haken.
function leerenFragen(){ const g = $('dialog'); g.className = 'blatt frage';
  g.innerHTML = `<h3>Alles löschen ausser Einstellungen?</h3><p>Dokumente, Kunden, Leistungen, Tasten und Bons verschwinden auf allen deinen Geräten. Vorher speichert das Tool eine Sicherungskopie. PDF-Dateien in deinem Ordner bleiben liegen.</p><p>Echte Rechnungen und Bons musst du 10 Jahre aufbewahren. Lösche hier nur, was zum Ausprobieren war.</p><label class="chk"><input type="checkbox" data-sicher><span>Ja, das waren nur Testdaten</span></label><button class="btn del" data-ok disabled>Alles löschen</button><button class="btn" data-close>Abbrechen</button>`;
  const ok = $('[data-ok]',g); $('[data-sicher]',g).onchange = e => { ok.disabled = !e.target.checked; };
  ok.onclick = () => { g.close(); attempt(async () => { wartet('Daten werden gelöscht'); let wo; try { wo = await store.leeren(); } finally { fertig(); } draw(); toast(wo ? 'Alles gelöscht. Die Sicherungskopie liegt im Ordner «Backup».' : 'Alles gelöscht. Die Sicherungskopie liegt im Ordner «Downloads».'); }); }; zeig(g); }
// Abmelden wie auf jeder Webseite: danach ist auf diesem Gerät nichts mehr zu sehen. Vorher muss alles in der Cloud liegen.
async function abmelden(trotzdem){
  if (ungespeichert()) return wegFrage(() => abmelden(trotzdem)); const g = $('dialog'), n = S.dienst.name;
  g.innerHTML = `${ring}<h3>Du wirst abgemeldet</h3><p role="status">Das Tool speichert zuerst alles in ${n}.</p>`; zeig(g);
  if (!trotzdem && !await store.allesSicher()) { g.close(); status();
    frage('Noch nicht alles gespeichert',[['Nochmals versuchen',() => abmelden(),'pri'],['Sicherungskopie herunterladen',() => store.saveAs(new Blob([JSON.stringify(S.data,null,1)],{type:'application/json'}),'rechnungstool-daten.json')],['Trotzdem abmelden, Änderungen verlieren',() => abmelden(true),'del'],['Abbrechen']]);
    return $('h3',g).insertAdjacentHTML('afterend',`<p>Die letzten Änderungen sind erst auf diesem Gerät, nicht in ${n}. Beim Abmelden gehen sie verloren.</p>`); }
  view = {name:'docs'}; await store.abmelden();
}
const attempt = async (fn,b) => { try { await lauf(async () => { await luft(); await fn(); },b); draw(); } catch (e) { if (e.name !== 'AbortError') e instanceof SyntaxError || e.name === 'KeineDaten' ? toast('Diese Datei ist keine Sicherungskopie dieses Tools.') : melde('Das hat nicht geklappt.',e); } };

document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-w],[data-open],[data-kunde],[data-file],[data-item],img[data-nav]'); if (!e.target.closest('.sug,[data-sug]') && !$('.sug')?.parentNode.contains(document.activeElement)) $('.sug')?.remove(); if (!b) return; const x = b.dataset, d = view.name === 'edit' && doc(), find = id => S.data.docs.find(q => q.id === id);
  if (d && main.contains(b) && ERST.some(k => k in x) && ungespeichert() && d.status !== 'Entwurf') return erst(() => b.click());
  if ('speichern' in x) return speichere(); if ('verwirf' in x) { verwirf(); draw(); return toast('Änderungen verworfen'); }
  if (x.dbx === 'auf') lauf(() => dbxFolder(dbx.path.slice(0,dbx.path.lastIndexOf('/'))),b); else if (x.dbx) lauf(() => dbxClick(x.dbx,b),b).catch(e => melde('Das hat nicht geklappt.',e)); else if (x.dbxf) { const o = dbx.list[x.dbxf]; lauf(() => dbx.step === 'found' ? dbxUse(o) : dbxFolder(o.path),b); }
  else if (x.w) hake(b); else if ('mehrere' in x) auswahl({art:view.name, ids:new Set()}); else if (x.wahl) ({alle:hakeAlle, aendern:mehrereAendern, loeschen:mehrereLoeschen, ende:() => auswahl(null)})[x.wahl]();
  else if ('demo' in x) { store.resetDemo(); go({name:'docs'}); toast('Demo ist wieder im Ausgangszustand'); }
  else if (x.app === 'spaeter') { app.spaeter(); appNeu(); toast('In Ordnung. Du findest es jederzeit unter «Einstellungen».'); }
  else if ('aehnlich' in x) zeigAehnliche(); else if ('aufraeumen' in x) zeigAufraeumen(); else if ('bewohner' in x) zeigBewohner();
  else if (x.app) app.weg() === 'knopf' ? app.installieren().catch(() => {}).finally(appNeu) : appWeg();
  else if (x.paid) { if (d) keep(d); setStatus(find(x.paid)); }
  else if (x.clone) erst(() => klonen(find(x.clone)));
  else if (x.file) openFile(x.file,b); else if (x.forget) { const o = articles().find(p => p.text === x.forget); $('dialog').close(); frage(`«${x.forget.split('\n')[0]}» löschen?`,[['Löschen',() => { forget(S.data,x.forget); store.changed(); draw(); toast('Leistung gelöscht','Rückgängig',() => { remember(S.data,o,Date.now(),true); store.changed(); draw(); }); },'del'],['Abbrechen']],'Bestehende Dokumente bleiben unverändert.'); }
  else if ('firma' in x) saveFirma(); else if ('logo' in x) $('#logo').click(); else if ('nologo' in x) { if (neu) neu.logo = ''; else { S.data.settings.logo = ''; einstGeaendert(); } draw(); }
  else if (x.imp === 'tabelle') $('#tabellen').click(); else if (x.beispiel) lauf(async () => { await (x.beispiel === 'excel' ? store.saveAs(beispielExcel(),'Beispiel.xlsx') : store.saveAs(beispielCsv(x.beispiel),`Beispiel ${BLATT[x.beispiel]}.csv`)); toast('Beispieldatei gespeichert. Du findest sie im Ordner «Downloads».'); },b).catch(e => melde('Das hat nicht geklappt.',e)); else if ('ohne' in x) setzeOhne(!!x.ohne); else if (x.imp === 'dateien') $('#words').click(); else if (x.imp === 'ordner') attempt(async () => runImport(await store.wordFiles()),b); else if (x.imp === 'anderer') attempt(async () => runImport(await store.wordFiles(await store.pickRead())),b);
  else if (x.imp === 'abbruch') { imp = null; draw(); } else if (x.imp === 'weiter') { if (imp.tab === 'docs' && statusOffen()) return; imp.tab = imp.tabs[imp.tabs.indexOf(imp.tab)+1]; draw(); scrollTo(0,0); } else if (x.imp === 'bezahlt' || x.imp === 'offen') { for (const q of imp.docs) if (q.typ === 'rechnung' && !q.stand) q.status = x.imp === 'offen' ? 'Offen' : 'Bezahlt'; draw(); } else if (x.imp === 'speichern') saveImport(); else if (x.imp === 'alle' || x.imp === 'keine') { const l = imp.tab === 'pos' ? imp.items : imp.docs.filter(q => !q.da && q.nr && q.datum); l.forEach(q => q.an = x.imp === 'alle'); draw(); } else if (x.itab) { imp.tab = x.itab; draw(); }
  else if (x.mahnen) mahnen(find(x.mahnen));
  else if (x.bank === 'datei') $('#bank').click(); else if (x.bank === 'abbruch') { bank = null; draw(); } else if (x.bank === 'speichern') bankSpeichern(); else if (x.bank === 'beispiel') leseBank([new File([beispielAuszug(S.data)],'beispiel.xml')]);
  else if (x.tr) { wartet('Datei wird erstellt'); lauf(() => exportTreuhand(x.tr === 'zip'),b).catch(e => melde('Die Unterlagen konnten nicht gespeichert werden.',e)).finally(fertig); }
  else if ('item' in x) editItem(x.item); else if ('close' in x) schliesse(); else if ('pick' in x) pickItems();
  else if ('pickdir' in x) { const first = S.mode === 'setup'; attempt(async () => { await store.pick(); if (first && S.mode === 'linked') view = {name:S.data.docs.length ? 'docs' : 'los'}; },b); } else if ('skip' in x) { store.skip(); view = {name:S.data.docs.length ? 'docs' : 'los'}; draw(); }
  else if ('ibanNeu' in x) editIban();
  else if ('pdf' in x || 'fertig' in x) ready(d,'Trotzdem speichern',() => { keep(d); savePdf(d); });
  else if ('wechsel' in x) { const pv = !view.pv; if (pv) view.y = scrollY; tab(pv); scrollTo(0,pv ? 0 : view.y || 0); }
  else if (x.open) go({name:'edit', id:x.open});
  else if (x.kneu) { create('rechnung',null,customers().find(c => c.id === x.kneu)); fragePerson(); }
  else if ('kedit' in x) editKunde(x.kedit); else if (x.kweg) kundeWeg(x.kweg);
  else if (x.kunde) go({name:'kunde', id:x.kunde});
  else if ('nochmal' in x) { S.error = ''; draw(); lauf(() => store.start(),b).then(draw); }
  else if ('filter' in x) { const t = b.closest('.tools'), auf = !t.classList.contains('auf'); filter.auf = auf; t.classList.toggle('auf',auf); b.setAttribute('aria-expanded',auf); }
  else if ('alle' in x) { filter = {q:filter.q, typ:'', st:'', an:''}; draw(); $('[data-q]').focus({preventScroll:true}); }
  else if ('an' in x) empfaenger(d,x.an);
  else if ('mehr' in x) menu('Mehr',[...(kasseAn(S.data) ? [['Leistungen',() => go({name:'positionen'}),'','M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01','Was du auf Rechnungen schreibst, mit Preis']] : []),['Treuhand',() => go({name:'treuhand'}),'','M4 7h16v13H4zM9 7V4h6v3M4 12h16M12 11v2','Unterlagen für die Buchhaltung'],['Daten sichern',() => go({name:'daten'}),'','M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3','Speicherort und Sicherung'],['Aus Excel oder Word übernehmen',() => go({name:'import'}),'','M13 3H6v18h12V8zM13 3v5h5M12 11v6M9.500 14.500L12 17l2.500-2.500','Kunden, Leistungen und Rechnungen'],['Einstellungen',() => go({name:'set'}),'','M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4','Firma, MWST, Zahlung und Texte'],...(app.geht && !app.alsApp ? [['Als App installieren',() => app.weg() === 'knopf' ? app.installieren().catch(() => {}).finally(appNeu) : appWeg(),'','M7 3h10v18H7zM12 7v7M9 11.500l3 3 3-3','Eigenes Symbol, auch ohne Internet']] : []),['Hilfe',() => go({name:'hilfe'}),'','M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z','Antworten auf häufige Fragen'],['Tool unterstützen',() => { go({name:'set'}); $('#projekt')?.scrollIntoView({block:'center'}); },'','M12 20s-7.500-4.600-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z','Freiwillig, mit Ethereum']]);
  else if ('art' in x) { filter.typ = x.art; draw(); $(`[data-art="${x.art}"]`).focus(); }
  else if (x.zahl) { filter = {q:'', typ:'rechnung', st:x.zahl, an:''}; draw(); $('.karte').scrollIntoView({block:'nearest'}); $(`[data-zahl="${x.zahl}"]`).focus({preventScroll:true}); }
  else if ('lupe' in x) { const g = $('.sheet').classList.toggle('gross'); b.textContent = g ? 'Ganze Seite zeigen' : 'Seite vergrössern'; fit(); }
  else if ('zusage' in x) zusage(d);
  else if ('verwerfen' in x) docWeg(d);
  else if ('sichern' in x) ready(d,'Trotzdem speichern',() => { keep(d); issue(d,true); });
  else if ('email' in x) ready(d,'Trotzdem senden',() => mailSofort(d,b));
  else if ('ph' in x) platzhalter(b);
  else if (x.std) standard(x.std,x.typ);
  else if (x.tl) { tl = x.tl; draw(); $(`[data-tl=${tl}]`).focus({preventScroll:true}); }
  else if ('spende' in x) (navigator.clipboard?.writeText(SPENDEN.adresse) || Promise.reject()).then(() => toast('Adresse kopiert'),() => { getSelection().selectAllChildren($('#projekt code')); toast('Kopieren geht hier nicht. Die Adresse ist markiert.'); });
  else if (x.toolsprache) toolSprache(x.toolsprache);
  else if (x.nav) go({name:x.nav});
  else if (x.new) create(x.new);
  else if ('more' in x) menu('Anderes Dokument',[...(handy.matches ? [['Offerte',() => create('offerte'),'','','Dein Angebot mit Preis, bevor du arbeitest']] : []),['Auftragsbestätigung',() => create('auftrag'),'','','Du bestätigst, was abgemacht ist'],['Lieferschein',() => create('lieferschein'),'','','Liste der Ware, ohne Preise, zum Unterschreiben']]);
  else if ('actions' in x) menuDok(`${T[d.typ].name} ${d.nr}`,[...(zuZahlen(d) ? [['Zahlung erhalten',() => { keep(d); setStatus(d); }],null] : []),...(handy.matches ? [...(canShare() ? [['PDF speichern',() => ready(d,'Trotzdem speichern',() => { keep(d); savePdf(d); })],['PDF teilen (WhatsApp …)',() => ready(d,'Trotzdem teilen',() => { keep(d); sharePdf(d); })]] : [['Als E-Mail senden',() => ready(d,'Trotzdem senden',() => mailSofort(d))]]),['E-Mail zuerst bearbeiten',() => ready(d,'Trotzdem senden',() => mailen(d))],['Drucken',() => ready(d,'Trotzdem drucken',printDoc)],null,['Kopieren',() => klonen(d)]] : [['E-Mail zuerst bearbeiten',() => ready(d,'Trotzdem senden',() => mailen(d))],...(canShare() ? [['PDF teilen (E-Mail, WhatsApp …)',() => ready(d,'Trotzdem teilen',() => sharePdf(d))]] : [])]),...(handy.matches ? [] : [null]),...T[d.typ].next.map(n => [`${T[n].name} daraus erstellen`,() => d.typ === 'offerte' && n === 'rechnung' ? zusage(d) : create(n,d)]),null,[d.typ === 'rechnung' && d.status !== 'Storniert' ? 'Ungültig machen oder löschen' : 'Löschen',() => docWeg(d),'del']]);
  else if ('testbon' in x) { if (!S.data.settings.bonDrucker) { toast('Trage zuerst die Adresse des Druckers ein.'); field('bonDrucker')?.focus(); } else druckeBon(testBon(),'Testbon'); }
  else if ('print' in x) ready(d,'Trotzdem drucken',printDoc);
  else if ('addpos' in x || x.up || x.dup || x.rm) {
    let i = +(x.up || x.dup || x.rm || 0);
    if ('addpos' in x) i = d.pos.push({text:'',menge:'1',preis:''}) - 1; else if (x.up) { [d.pos[i-1],d.pos[i]] = [d.pos[i],d.pos[i-1]]; i--; } else if (x.dup) d.pos.splice(++i,0,{...d.pos[i-1]});
    else { const [weg] = d.pos.splice(i,1), wo = i; if (!d.pos.length) d.pos.push({text:'',menge:'1',preis:''});
      if (weg.text.trim() || num(weg.preis)) toast('Zeile gelöscht','Rückgängig',() => { if (d.pos.length === 1 && !usedPos(d).length) d.pos = []; d.pos.splice(wo,0,weg); if (view.name === 'edit' && doc() === d) view.edited = true; touch(d); if (view.name === 'edit' && doc() === d) { $('#pos').innerHTML = posHtml(d); preview(); } }); }
    view.edited = true; view.po = x.rm ? -1 : i; touch(d); $('#pos').innerHTML = posHtml(d); preview();
    const z = 'addpos' in x ? erstes(i) : x.rm ? $('[data-addpos]') : x.up ? $(`[data-up="${i}"]:enabled`) || field(i+'.text') : field(i+'.text'); z.focus({preventScroll:!('addpos' in x)});
  }
  else if ('relink' in x) attempt(store.relink,b); 
  else if ('download' in x) { store.download(); toast('Sicherungskopie gespeichert. Du findest sie im Ordner «Downloads».'); } else if ('upload' in x) $('#file').click();
  else if ('einstellungen' in x) attempt(async () => { await store.downloadSettings(); toast('Einstellungen gespeichert. Du findest die Datei im Ordner «Downloads».'); },b); else if ('leeren' in x) leerenFragen();
  else if (b.id === 'sync') { if (S.erneuern) lauf(() => store.erneuern(false),b); else go({name:'daten'}); }
});
document.addEventListener('keydown', e => {
  const l = $('.sug'), el = e.target; if (l && el.dataset?.sug && ['ArrowDown','ArrowUp','Enter','Tab'].includes(e.key)) {
    const o = [...l.children], i = o.findIndex(b => b.ariaSelected === 'true'); if (e.key === 'Enter' || e.key === 'Tab') { if (i >= 0 && !e.shiftKey) { e.preventDefault(); o[i].click(); } return; }
    e.preventDefault(); o[i]?.removeAttribute('aria-selected'); const n = o[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + o.length) % o.length]; n.setAttribute('aria-selected','true'); n.id = 'sug-an'; if (o[i] && o[i] !== n) o[i].id = ''; el.setAttribute('aria-activedescendant','sug-an'); return; }
  if (e.key === 'Escape') { if (wahl && !$('dialog').open) auswahl(null); $('.sug')?.remove(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.row')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('input', e => {
  const el = e.target, x = el.dataset;
  if ('tool' in x) { const l = el.value; if (ungespeichert()) el.value = EN ? 'en' : 'de'; return toolSprache(l); }
  if ('kq' in x) { view.q = el.value; $('#rows').innerHTML = kundenListe(); zaehle(); return; }
  if ('q' in x || 'ft' in x || 'fs' in x || 'fa' in x) { filter['q' in x ? 'q' : 'ft' in x ? 'typ' : 'fa' in x ? 'an' : 'st'] = el.value; $('#rows').innerHTML = rows(); $('#gefiltert').innerHTML = gefiltert(); zaehle(); return; }
  if (x.i || x.d || x.k2) { const [i,k] = (x.i || x.d || x.k2).split('.'), o = (x.i ? imp.items : x.d ? imp.docs : imp.kunden)[i], w = el.type === 'checkbox' ? el.checked : el.value; if (x.k2 && k !== 'an') o.o[k] = w; else o[k] = w;
    if (x.d && (k === 'nr' || k === 'datum')) { o.nr = o.nr.trim(); pruefeImport(imp.docs); o.an = o.gut; const z = el.closest('.imp'), c = $('input[type=checkbox]',z); c.checked = o.an; c.disabled = o.da || !o.nr || !o.datum; $('b',z).textContent = `${T[o.typ].name} ${o.nr || 'ohne Nummer'}`; const h = $('.warn',z); h.textContent = o.hinweis; h.hidden = !o.hinweis; }
    for (const [k,n] of Object.entries(impZahl())) $('#c-'+k).textContent = n; return; }
  if ('impq' in x) { const q = el.value.toLowerCase(); document.querySelectorAll('.imp').forEach((r,i) => r.hidden = !imp.items[i].text.toLowerCase().includes(q)); return; }
  if (x.trf) { tr[x.trf] = el.value; draw(); $(`[data-trf=${x.trf}]`).focus(); return; }
  if ('iq' in x) { view.q = el.value; $('#rows').innerHTML = itemRows(); zaehle(); return; }
  if (x.n) { neu[x.n] = el.type === 'checkbox' ? el.checked : el.value; if (x.n === 'pflicht') { drawFirma(); $('[data-n=pflicht]').focus(); } return; }
  if ('pn' in x) { el.removeAttribute('aria-invalid'); el.closest('.pe').querySelector('.nrf')?.remove(); suggest(el); return; }
  if (!x.f && !x.p) return; const val = el.type === 'checkbox' ? el.checked : el.value;
  // Was das Tool nicht brauchen kann, speichert es nicht. Der letzte gute Wert bleibt.
  if (view.name === 'set') { const s = S.data.settings; view.edited = true; if (pruefe(x.f,val)) return status(); hinweis(el,'');
    if (x.f === 'mwstSatz' && num(val) !== num(s.mwstSatz) && s.mwstVorher === undefined && S.data.docs.some(d => T[d.typ].prices && d.status !== 'Entwurf' && d.satz == null)) s.mwstVorher = pruefe('mwstSatz',s.mwstSatz) ? 8.1 : num(s.mwstSatz);
    s[x.f] = val; if (['farbe','firma'].includes(x.f)) brand(); einstGeaendert(); if (x.f === 'kasse') { const y = scrollY; draw(); scrollTo(0,y); field('kasse').focus({preventScroll:true}); } return; }
  const d = doc(); if (!d) return; delete d.neu; view.edited = true;
  if (x.p) { const [i,k] = x.p.split('.'); if (k === 'text' && !d.pos[i].nr) d.pos[i].nr = el.vonNr || ''; if (k === 'menge' || k === 'einheit') { const [z,e] = teileMenge(field(i+'.menge').value), w = field(i+'.einheit'); if (k === 'menge' && e) w.innerHTML = einheiten(einheitName(e)); d.pos[i].menge = [z,w.value].filter(Boolean).join(' '); } else d.pos[i][k] = val; const P = el.closest('.p'), q = d.pos[i], pr = T[d.typ].prices; if (pr) { $('output',P).textContent = chf(lineTotal(q)); $('.zb',P).textContent = chf(lineTotal(q)); } $('summary b',P).textContent = q.text.split('\n')[0] || 'Neue Zeile'; $('summary small',P).innerHTML = posKurz(q,pr); if (k === 'text' || k === 'zusatz') el.rows = Math.max(2,val.split('\n').length); if (k === 'text') { const hin = P.querySelector('.hin'), zeigen = hatAuftrag(q.text,namenVon(S.data)); if (zeigen && !hin) el.closest('label').insertAdjacentHTML('afterend','<p class="hin">Name, Adresse oder Angaben zu diesem Auftrag gehören ins Feld darunter, nicht in die Leistung.</p>'); else if (!zeigen && hin) hin.remove(); } }
  else if (x.f === 'zid') {
    if (val !== '+') merkeZu(d,val);
    else { el.value = d.zid || ''; return editKunde('',neu => { merkeZu(d,neu.id); view.edited = true; touch(d); const y = scrollY; drawEdit(); $('[data-sec=kunde]').open = true; scrollTo(0,y); }); } }
  else if (x.f === 'sprache') { setzeSprache(d,val); touch(d); const y = scrollY; drawEdit(); status(); $('[data-sec=texte]').open = true; scrollTo(0,y); field('sprache').focus({preventScroll:true}); return; }
  else if (x.f.startsWith('kunde.')) d.kunde[x.f.slice(6)] = val;
  else { const days = dueDays(d.typ,S.data.settings), auto = days && d.faellig === addDays(d.datum,days), same = d.leistung === d.datum, y = d.datum.slice(0,4); if (x.f === 'status') fest(d); d[x.f] = val;
    if (x.f === 'status' && d.typ === 'rechnung') { d.bezahltAm = val === 'Bezahlt' ? d.bezahltAm || today() : ''; $('[data-f=bezahltAm]').value = d.bezahltAm; }
    if (x.f === 'status' && val === 'Erledigt' && d.typ === 'mahnung') { d.status = 'Offen'; const r = zuZahlen(d); d.status = val; if (r) toast(`Die Rechnung ${r.nr} ist noch offen. Hat der Kunde bezahlt?`,'Zahlung erhalten',() => setStatus(r)); }
    if (x.f === 'bezahltAm' && val && d.status !== 'Bezahlt') { d.status = 'Bezahlt'; $('[data-f=status]').value = 'Bezahlt'; }
    if (x.f === 'datum' && val) { if (auto) { d.faellig = addDays(val,days); $('[data-f=faellig]').value = d.faellig; } if (same && d.typ !== 'offerte') { d.leistung = val; const l = $('[data-f=leistung]'); if (l) l.value = val; }
      if (val.slice(0,4) !== y && val >= '2000' && d.status === 'Entwurf' && d.nr.startsWith(T[d.typ].pre + y.slice(2) + '-')) { d.nr = nextNumber(S.data.docs.filter(o => o !== d),d.typ,val); $('[data-f=nr]').value = d.nr; } } }
  touch(d); later(); if (x.sug) suggest(el);
});
// Was nicht stimmt, steht direkt am Feld
function hinweis(el,fehler){ const l = el.closest('label'); l.querySelectorAll('.fe').forEach(e => e.remove()); fehler ? el.setAttribute('aria-invalid','true') : el.removeAttribute('aria-invalid'); if (!fehler) return; const e = document.createElement('span'); e.className = 'fe'; e.setAttribute('role','alert'); e.textContent = fehler; l.append(e); }
document.addEventListener('change', e => { const el = e.target; if (view.name !== 'set' || !el.dataset?.f || !main.contains(el)) return;
  if (el.dataset.f === 'uid') { const u = el.value.replace(/\s*MWST\s*$/i,'').trim(); if (u !== el.value) { el.value = u; S.data.settings.uid = u; einstGeaendert(); } }
  const f = pruefe(el.dataset.f,el.value); hinweis(el,f); });
// «8 Std» ins Feld Menge getippt: die Einheit ist schon rechts gewählt, im Feld bleibt die Zahl
document.addEventListener('change',e => { if (e.target.dataset?.p?.endsWith('.menge')) e.target.value = teileMenge(e.target.value)[0]; });
S.offen = () => view.name === 'edit' && (view.edited || view.frisch) ? view.id : '';
// Nummer der Position, bevor getippt wird. Sonst bekäme ein neuer Text die Nummer einer Position, mit der er nur anfängt.
document.addEventListener('focusin', e => { const m = view.name === 'edit' && e.target.dataset?.p?.match(/^(\d+)\.text$/), p = m && doc()?.pos[m[1]]; if (p) e.target.vonNr = posNr(p); });
document.addEventListener('focusin', e => { if (e.target.dataset?.sug === 'kunde' && !e.target.value || e.target.dataset?.sug === 'ref') suggest(e.target); else if (!e.target.closest('.sug')) $('.sug')?.remove(); });
document.addEventListener('focusout', () => setTimeout(marks,200)); // erst nach dem Klick, sonst rutscht der Knopf unter dem Finger weg
document.addEventListener('change', e => { if (e.target.id === 'logo' && e.target.files[0]) return attempt(async () => { const l = await readLogo(e.target.files[0]); if (neu) neu.logo = l; else { S.data.settings.logo = l; einstGeaendert(); } }); if (e.target.id === 'bank' && e.target.files.length) return attempt(() => leseBank([...e.target.files])); if (e.target.dataset.bz) return bankWahl(e.target); if (e.target.dataset.bw) { bank.zeilen[e.target.dataset.bw].id = e.target.value; return; } if (/^(words|tabellen)$/.test(e.target.id) && e.target.files.length) { const l = [...e.target.files], t = e.target.id === 'tabellen' ? !l.every(f => WORD.test(f.name)) : l.every(f => TABELLE.test(f.name)); return attempt(() => t ? runTabelle(l) : runImport(l)); } if (e.target.id === 'file' && e.target.files[0]) attempt(async () => { wartet('Sicherungskopie wird geholt'); let n; try { n = await store.upload(e.target.files[0],geloeschtFragen); } finally { fertig(); } neu = null; if (n === null) return toast('Einstellungen übernommen.'); toast(`Sicherungskopie zurückgeholt. ${n > 0 ? `${n} ${n === 1 ? 'Dokument ist' : 'Dokumente sind'} dazugekommen.` : 'Es kamen keine neuen Dokumente dazu.'}`); }); });
// Textfelder wachsen mit dem Text. Neuere Browser machen das selbst (field-sizing), für die anderen misst das Tool.
if (!CSS.supports('field-sizing','content')) {
  const wachse = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; }, alle = () => document.querySelectorAll('textarea').forEach(e => e.offsetParent && wachse(e));
  new MutationObserver(alle).observe(document.body,{childList:true,subtree:true}); document.addEventListener('input',e => { if (e.target.tagName === 'TEXTAREA') wachse(e.target); }); document.addEventListener('toggle',alle,true); addEventListener('resize',alle);
}
addEventListener('resize',fit); $('dialog').addEventListener('close',e => { if (!e.target.open) e.target.className = ''; });
handy.addEventListener('change',() => { if (view.name === 'edit' && doc() && !$('#bar').hidden) drawEdit(); });
addEventListener('popstate', e => { const g = $('dialog'), z = $('#zwei'); if (g.open || $('#bar').hidden) { z ? z.close() : g.open && schliesse(g); try { history.pushState({name:view.name,id:view.id},''); } catch {} return; } const s = e.state || {name:'docs'}; go({name:['import','los'].includes(s.name) ? 'docs' : s.name, id:s.id},true); });
addEventListener('beforeunload', e => { if (ungespeichert() && !(Date.now() - S.weg < 5000)) return e.preventDefault(); if (S.dirty && (!S.local || S.mode === 'linked' && !(Date.now() - S.weg < 5000))) e.preventDefault(); });
// Änderungen von einem anderen Gerät: neu zeichnen, aber offene Blöcke, Feld und Stelle behalten
function auffrischen(){
  if (view.name !== 'edit' || !doc() || !$('.edit')) return draw();
  const offen = [...main.querySelectorAll('details')].map(e => e.open), a = document.activeElement, f = main.contains(a) && (a.dataset.f || a.dataset.p), sel = f && [a.selectionStart,a.selectionEnd], y = scrollY; draw();
  const neuD = main.querySelectorAll('details'); if (neuD.length === offen.length) neuD.forEach((e,i) => e.open = offen[i]); scrollTo(0,y);
  const el = f && field(f); if (el) { el.focus({preventScroll:true}); try { el.setSelectionRange(...sel); } catch {} }
}
// Fehlerseiten von Google und Microsoft führen nicht zurück ins Tool. Wer selber zurückgeht, bekommt hier die Hilfe dazu.
function nichtFertig(){ const d = abgebrochen(dienste); if (!d) return false; W = d; dbx = {step:'err', login:true, err:'Die Anmeldung wurde nicht fertig.'}; return true; }
addEventListener('pageshow', e => { if (e.persisted && nichtFertig()) draw(); });
const LISTEN = ['docs','kunden','positionen','daten'];
// Ein Tab, der lange offen ist, läuft sonst mit einer alten Fassung weiter
const neuLaden = () => { if (ungespeichert()) { vormerken(); try { sessionStorage.setItem(ANSICHT+'-weiter','1'); } catch {} } S.weg = Date.now(); location.reload(); };
function meldeNeu(){ const p = document.createElement('button'); p.id = 'neu'; p.textContent = 'Das Tool wurde verbessert. Jetzt neu laden'; p.onclick = neuLaden; $('#neu')?.remove(); document.body.append(p); }
async function neueFassung(){ if (await fassung.pruefe()) meldeNeu(); }
// Die App startet auch ohne Internet, dann vielleicht mit einer alten Fassung. Die darf nicht über neuere Daten schreiben:
// Vor dem ersten Abgleich fragt sie nach der neusten und lädt sich neu. Wer gerade schreibt, tut das selbst, bis dahin bleibt alles im Browser.
const ruhig = () => !dbx && LISTEN.includes(view.name) && !$('dialog').open && !main.contains(document.activeElement);
let aktuell = false;
async function darfAbgleichen(){
  if (aktuell || !navigator.serviceWorker?.controller) return true;
  const v = await fassung.pruefe(true); if (v == null) return true; // die Webseite antwortet nicht
  let schon; try { schon = sessionStorage.getItem('rechnungstool-neu') === v; if (v) sessionStorage.setItem('rechnungstool-neu',v); } catch { schon = true; }
  if (!v || schon) { aktuell = true; if (v) meldeNeu(); return true; } // schon neu geladen und immer noch alt: nicht im Kreis drehen
  if (ruhig()) neuLaden(); else { aktuell = false; try { sessionStorage.removeItem('rechnungstool-neu'); } catch {} S.error = 'Das Tool wurde verbessert. Deine Änderungen sind auf diesem Gerät gespeichert. Lade das Tool neu, damit sie auch am Speicherort ankommen.'; meldeNeu(); }
  return false;
}
// Kurzbefehl der App. Ohne eingerichtete Firma oder mitten in der Anmeldung geht die vor.
function oeffne(a){ if (!a || dbx || !S.data.settings.firma || !['none','linked'].includes(S.mode)) return; if ($('dialog').open) $('dialog').close(); ['rechnung','offerte'].includes(a) ? create(a) : go({name:a}); }
(async () => {
  const kurz = app.merkeKurzbefehl(); seite(); store.beobachte(() => { const ende = los(); queueMicrotask(status); return ende; });
  app.start(appNeu,() => toast('Das Rechnungstool ist installiert. Öffne es ab jetzt über sein Symbol.'));
  const an = await empfangen(dienste);
  const ab = store.abgemeldet(); if (ab) toast(`Du bist abgemeldet. Auf einem fremden Gerät melde dich auch bei ${ab} selbst ab.`);
  try { if (JSON.parse(sessionStorage.getItem(ANSICHT) || '""') === 'set') view = {name:'set'}; sessionStorage.removeItem(ANSICHT); } catch {}
  await store.init(remote => { status(); if (remote ? !dbx : (S.mode === 'ask' || S.erneuern && view.name !== 'edit') && !dbx) auffrischen(); },{ruhig, vorher:darfAbgleichen, ansicht:() => ({name:view.name, id:view.id})});
  if (an?.view && S.mode === 'linked') { const v = an.view; if (LISTEN.includes(v.name) || v.name === 'edit' && S.data.docs.some(d => d.id === v.id)) view = v; }
  // Nicht Gespeichertes: Nach dem Anmelden oder Neuladen geht es gleich weiter, sonst fragt das Tool
  let offen = store.holeOffen(); { let gleich = an?.view && (offen?.id === 'set' ? an.view.name === 'set' : an.view.id === offen?.id); try { gleich ||= sessionStorage.getItem(ANSICHT+'-weiter'); sessionStorage.removeItem(ANSICHT+'-weiter'); } catch {} if (offen && gleich && ['linked','none'].includes(S.mode)) { weiterMachen(offen); offen = null; } }
  if (an && !an.still) { W = an.d; if (an.fehler) dbx = {step:'err', login:true, err:an.fehler, technik:an.technik}; else if (W.conf().path == null) return dbxFind(); }
  else if (!an) nichtFertig();
  if (!an && !dbx && dropbox.pending()) dbx = {step:'code', url:'', err:''};
  if (dbx?.step === 'code') return resumeDbx();
  await schriftBereit.catch(() => {}); draw(); const leer = !S.data.settings.firma; await store.start(); if (!dbx && (leer || S.error)) auffrischen(); else status();
  if (!(S.weg > Date.now() - 3000)) { const a = app.kurzbefehl(); if (offen && !dbx && S.data.settings.firma && ['linked','none'].includes(S.mode)) offenFragen(offen); else if (view.name === 'docs') oeffne(a); } app.beiStart(oeffne,kurz);
  neueFassung(); addEventListener('focus',neueFassung);
})();
