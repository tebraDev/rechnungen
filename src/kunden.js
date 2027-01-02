// Gespeicherte Kunden. Jeder Kunde hat eine Adresse, Ansprechpersonen und kann zu einem anderen Kunden gehören (Bewohner zu Verwaltung).
// Ein Dokument behält immer seine eigene Kopie der Adresse. d.kid zeigt auf den Empfänger, d.fid auf die Person, für die gearbeitet wurde.
import {uid} from './core.js';
export const FELDER = ['name','zusatz','strasse','nr','postfach','plz','ort','land'];
// Länder zur Auswahl, die häufigsten zuerst
export const NAH = ['CH','LI','DE','AT','FR','IT'], LAENDER = 'AD AE AL AM AR AU AZ BA BE BG BR BY CA CL CN CO CY CZ DK DZ EE EG ES FI GB GE GR HK HR HU ID IE IL IN IS JP KE KR KZ LK LT LU LV MA MC MD ME MK MT MX MY NG NL NO NZ PE PH PK PL PT RO RS RU SA SE SG SI SK SM TH TN TR TW UA US UY VA VN XK ZA'.split(' ');
// «Schweiz», «Switzerland» oder «CH» aus einer Tabelle. Was niemand kennt, bleibt stehen.
export function landCode(s){ const t = (s || '').trim(), u = t.toUpperCase(), alle = [...NAH,...LAENDER]; if (!t) return 'CH'; if (alle.includes(u)) return u;
  for (const l of ['de','en','fr','it']) { const d = new Intl.DisplayNames([l],{type:'region'}), c = alle.find(x => d.of(x).toLowerCase() === t.toLowerCase()); if (c) return c; } return t; }
export const leer = () => ({name:'',zusatz:'',strasse:'',nr:'',postfach:'',plz:'',ort:'',land:'CH'});
export const nur = k => Object.fromEntries(FELDER.map(f => [f,k[f] || (f === 'land' ? 'CH' : '')]));
const n = s => (s || '').trim().toLowerCase().replace(/\s+/g,' ');
const ort = k => n([k.strasse,k.nr,k.postfach,k.plz,k.ort].filter(Boolean).join(' '));
const gleich = (a,b) => FELDER.every(f => n(a[f] || (f === 'land' ? 'CH' : '')) === n(b[f] || (f === 'land' ? 'CH' : '')));
export const hole = (data,id) => id ? data.kunden.find(k => k.id === id) : undefined;
// Gehört diese Adresse schon zu einem Kunden? Zwei Kunden mit gleichem Namen und anderer Adresse bleiben zwei Kunden.
export function finde(data,k,locker){
  const l = data.kunden.filter(x => n(x.name) === n(k.name)); if (!n(k.name)) return;
  return l.find(x => gleich(x,k)) || l.find(x => ort(k) && ort(x) === ort(k)) || l.find(x => n(x.zusatz) === n(k.zusatz) && (locker || !ort(x) || !ort(k))) || (!ort(k) && l.length === 1 ? l[0] : undefined);
}
// Gleiche Kennung auf jedem Gerät, wenn Kunden aus bestehenden Dokumenten entstehen
const kennung = k => { let h = 5381; for (const c of n(k.name)+'|'+n(k.zusatz)) h = (h*33 ^ c.codePointAt(0)) >>> 0; return 'k'+h.toString(36); };
export function lege(data,k,mehr = {},fest){ const o = {id:fest || uid(), ...nur(k), ref:'', zu:'', ...mehr, updated:mehr.updated || Date.now()}; data.kunden.push(o); return o; }
export function setze(o,neu){ if (Object.entries(neu).every(([f,v]) => (o[f] || '') === (v || ''))) return false; Object.assign(o,neu,{updated:Date.now()}); return true; }
// Ansprechpersonen: o.ref ist die übliche, o.personen sammelt alle. Ein Name bleibt, auch wenn er auf einem Dokument geändert oder gelöscht wird.
// Von Hand entfernte bleiben als «weg» vermerkt, sonst kämen sie aus alten Dokumenten zurück. merge() führt Name für Name zusammen.
const lebt = (o,name) => !o.personen?.[n(name)]?.weg;
export function person(o,name,am = Date.now()){ const k = n(name), p = o.personen?.[k]; if (!k || p && (p.weg || p.am >= am)) return false; (o.personen ||= {})[k] = {name:name.trim().replace(/\s+/g,' '), am}; return true; }
const zuletzt = (o,name) => hatPerson(o,name) && Object.values(o.personen).every(p => p.weg || p.am <= o.personen[n(name)].am);
export const hatPerson = (o,name) => !!o.personen?.[n(name)] && lebt(o,name);
export function ohnePerson(o,name){ const p = o.personen?.[n(name)]; if (!p || p.weg) return; o.personen[n(name)] = {name:p.name, am:Math.max(Date.now(),p.am+1), weg:true}; }
// Im Dokument von Hand wieder eingetragen: gilt wieder
export function personZurueck(o,name){ const p = o.personen?.[n(name)]; if (!p?.weg) return false; o.personen[n(name)] = {name:name.trim(), am:Math.max(Date.now(),p.am+1)}; return true; }
export const personen = o => [...new Set([o?.ref?.trim(),...Object.values(o?.personen || {}).filter(p => !p.weg).sort((a,b) => b.am-a.am).map(p => p.name)])].filter(Boolean);
// Ganze Liste von Hand gesetzt, die oberste ist die übliche
export function setzePersonen(o,l){ l = l.map(x => x.trim().replace(/\s+/g,' ')).filter((x,i,a) => x && a.findIndex(y => n(y) === n(x)) === i); if (l.join('\n') === personen(o).join('\n')) return false;
  const alt = o.personen || {}, am = Math.max(Date.now(),...Object.values(alt).map(p => p.am+1)) + l.length; for (const p of Object.values(alt)) if (!l.some(x => n(x) === n(p.name))) ohnePerson(o,p.name);
  if (l.length) o.personen ||= {}; l.forEach((name,i) => { o.personen[n(name)] = {name, am:am-i}; }); setze(o,{ref:l[0] || ''}); return true; }
// «Frau» oder «Herr» allein auf der ersten Zeile ist kein Name, er steht dann auf der nächsten
export function ohneAnrede(k){ const m = (k.name || '').trim().match(/^(herrn?|frau|firma|familie)$/i), [z,...rest] = (k.zusatz || '').split('\n'); if (!m || !z.trim()) return false;
  k.name = (/^familie$/i.test(m[1]) ? 'Familie ' : '') + z.trim(); k.zusatz = rest.join('\n'); return true; }
// Kunden, deren Adresse als Objekt auf Rechnungen an einen anderen Kunden steht: wahrscheinlich Bewohner dieser Verwaltung
const glatt = s => n(s).replace(/str(\.|(?=\s*\d))/g,'strasse').replace(/[^\p{L}\p{N}]/gu,'');
const wohntDort = (k,objekt) => { const t = objekt.split(/[,;\n]/).map(glatt).filter(Boolean), a = glatt(k.strasse+' '+k.nr), i = t.indexOf(a); if (i < 0) return false; const rest = t.filter((x,j) => j !== i); return !rest.length || !k.ort || rest.some(x => x.includes(glatt(k.ort))); };
export function bewohnerVorschlag(data){
  const mit = data.docs.filter(d => d.objekt?.trim() && hole(data,d.kid)), m = new Map();
  for (const k of data.kunden) { if (k.zu || k.allein || !k.strasse?.trim() || !k.nr?.trim() || mitglieder(data,k.id).length) continue;
    const v = new Set(mit.filter(d => d.kid !== k.id && darf(data,k.id,d.kid) && ort(hole(data,d.kid)) !== ort(k) && wohntDort(k,d.objekt)).map(d => d.kid)); if (v.size === 1) { const [id] = v; m.set(id,[...(m.get(id) || []),k]); } }
  return [...m].map(([id,l]) => ({v:hole(data,id), l}));
}
// Dokumente ohne Verknüpfung (ältere Daten, Word-Import) einem Kunden zuordnen
// Fehlt ein Kunde, auf den ein Dokument zeigt, und wurde er nicht gelöscht, entsteht er neu mit derselben Kennung:
// Ältere Fassungen des Tools kennen keine Kunden und lassen sie beim Speichern weg.
const fehlt = (data,id) => !!id && !hole(data,id) && !data.deleted[id];
export function abgleich(data){
  let c = false; for (const o of [...data.kunden,...data.docs]) if (o.kunde ? o.quelle && ohneAnrede(o.kunde) : ohneAnrede(o)) { o.updated = Math.max(Date.now(),(o.updated || 0)+1); c = true; }
  const docs = [...data.docs].sort((a,b) => b.updated - a.updated);
  for (const d of docs) if (d.kunde.name.trim() && (!d.kid || fehlt(data,d.kid))) {
    let o = finde(data,d.kunde,true); if (!o) { const id = d.kid || kennung(d.kunde); if (data.deleted[id] >= d.updated) o = {id}; else o = lege(data,d.kunde,{ref:(d.ref || '').trim(), zu:undefined, updated:d.updated},hole(data,id) ? null : id); }
    if (o.name && !o.ref && d.ref?.trim() && lebt(o,d.ref)) o.ref = d.ref.trim();
    d.kid = o.id; c = true;
  }
  for (const d of docs) { const o = hole(data,d.kid);
    if (d.an && d.fuer?.trim() && d.kid && (!d.fid || fehlt(data,d.fid))) { bewohner(data,d); c = true; }
    if (!d.an && d.zu?.trim() && o && o.zu == null) { verknuepfe(data,o,d.zu); o.zu ??= ''; c = true; } }
  for (const k of data.kunden) if (k.ref?.trim() && !k.personen?.[n(k.ref)]) c = person(k,k.ref,k.updated || 1) || c;
  // Nur Neue: Wer schon in der Liste steht, löst beim blossen Öffnen kein Speichern aus
  for (const d of docs) { const o = d.ref?.trim() && hole(data,d.kid); if (o && !o.personen?.[n(d.ref)]) c = person(o,d.ref,d.updated) || c; }
  return c;
}
function bewohner(data,d){
  const s = d.seite?.kunde, k = s && n(s.name) === n(d.fuer) ? s : {...leer(),name:d.fuer.trim()}, l = data.kunden.filter(x => n(x.name) === n(d.fuer));
  const o = l.find(x => x.zu === d.kid) || finde(data,k) || lege(data,k,{zu:d.kid}); if (!o.zu && o.id !== d.kid && hole(data,d.kid)?.zu !== o.id) setze(o,{zu:d.kid}); d.fid = o.id;
}
// Nach dem Bearbeiten eines Dokuments: Kunde neu anlegen oder nachführen. Nur das neuste Dokument ändert die gespeicherte Adresse.
export function merke(data,d){
  if (!d.kunde.name.trim()) return false; const vor = JSON.stringify([d.kid,d.fid,data.kunden]);
  let o = hole(data,d.kid);
  // Tippfehler im Namen korrigiert: gleiche Adresse und sonst nirgends verwendet, also derselbe Kunde
  if (o && ort(o) && ort(o) === ort(d.kunde) && !finde(data,d.kunde) && !data.docs.some(x => x !== d && (x.kid === o.id || x.fid === o.id))) setze(o,{name:d.kunde.name.trim()});
  if (!o || n(o.name) !== n(d.kunde.name)) o = finde(data,d.kunde) || lege(data,d.kunde,{ref:(d.ref || '').trim()});
  d.kid = o.id; if (d.ref?.trim() && !zuletzt(o,d.ref)) person(o,d.ref);
  if (!data.docs.some(x => x !== d && x.kid === o.id && x.datum > d.datum)) { if (ort(d.kunde)) setze(o,nur(d.kunde)); if (d.ref?.trim() && lebt(o,d.ref)) setze(o,{ref:d.ref.trim()}); }
  if (d.an) { if (d.fuer?.trim()) { if (n(hole(data,d.fid)?.name) !== n(d.fuer)) bewohner(data,d); } else delete d.fid; }
  else { delete d.fid; if (d.zid != null) setze(o,{zu:darf(data,o.id,d.zid) ? d.zid : ''}); else if (d.zu) verknuepfe(data,o,d.zu); }
  return JSON.stringify([d.kid,d.fid,data.kunden]) !== vor;
}
// «Gehört zu» nach Namen setzen. Ein unbekannter Name wird ein neuer Kunde. Gibt eine Meldung zurück, wenn es nicht geht.
export function verknuepfe(data,o,name){
  if (n(name) === n(hole(data,o.zu)?.name)) return ''; if (!n(name)) { setze(o,{zu:''}); return ''; }
  const l = data.kunden.filter(x => n(x.name) === n(name)); if (l.some(x => x.id === o.id)) return 'Ein Kunde kann nicht zu sich selbst gehören.';
  const v = l[0] || lege(data,{...leer(),name:name.trim()}); if (v.zu === o.id) return `«${v.name}» gehört schon zu «${o.name}».`; setze(o,{zu:v.id}); return '';
}
// Auswahl für «Gehört zu»: nie der Kunde selbst und niemand, der schon zu ihm gehört
export const darf = (data,id,zu) => zu !== id && !!hole(data,zu) && (!id || hole(data,zu).zu !== id);
export const mitglieder = (data,id) => data.kunden.filter(k => k.zu === id).sort((a,b) => a.name.localeCompare(b.name,'de'));
// Zu wem gehört dieses Dokument? Der Name der Verwaltung zählt auch bei Rechnungen direkt an den Bewohner.
export const gehoertZu = (data,d) => d.an ? undefined : hole(data,hole(data,d.kid)?.zu);
export const anVerwaltung = (data,d) => !!d.an || data.kunden.some(k => k.zu && k.zu === d.kid);
export const loesche = (data,o) => loescheAlle(data,[o]);
// Auch mehrere auf einmal. Zurückgeholt bekommen sie neue Kennungen, Verknüpfungen untereinander bleiben.
export function loescheAlle(data,l){ const alt = l.map(o => ({...o})), weg = new Set(alt.map(o => o.id)), m = data.kunden.filter(k => weg.has(k.zu) && !weg.has(k.id)).map(k => [k.id,k.zu]);
  for (const [id] of m) setze(hole(data,id),{zu:''}); data.kunden = data.kunden.filter(k => !weg.has(k.id)); for (const id of weg) data.deleted[id] = Date.now();
  return () => { const neu = new Map(alt.map(o => [o.id,uid()])), jetzt = Date.now(); for (const o of alt) { delete data.deleted[o.id]; data.kunden.push({...o, id:neu.get(o.id), zu:neu.get(o.zu) || o.zu, updated:jetzt}); }
    for (const d of data.docs) for (const f of ['kid','fid','zid']) if (neu.has(d[f])) { d[f] = neu.get(d[f]); d.updated = Math.max(Date.now(),d.updated+1); }
    for (const [id,zu] of m) { const x = hole(data,id); if (x && !x.zu) setze(x,{zu:neu.get(zu)}); } }; }
