// Speicherung: gewählter Ordner (z. B. in Dropbox) + Browser-Speicher als Sicherheitskopie
import {empty, merge, harvest, today, geloeschte, hole, leere, vorDemLeeren, hebe, nurEinstellungen, setzeEinstellungen} from './core.js';
import * as cloud from './cloud.js';
import {wegschicken, stillErlaubt} from './anmeldung.js';
import {demoData} from './demo.js';
// DEMO setzt build.mjs. Die Demo hat einen eigenen Speicher und verbindet sich mit nichts.
export const demo = DEMO;
// Der Speicher der Demo endet mit dem Tab: Was jemand dort eintippt, auch eigene Angaben, steht beim nächsten Mal nicht mehr da.
const lager = () => DEMO ? sessionStorage : localStorage;
const KEY = DEMO ? 'rechnungstool-demo' : 'rechnungstool', FILE = 'rechnungstool-daten.json';
export const S = {data:empty(), dir:null, mode:'none', dirty:false, local:true, error:'', files:[], dienst:null, erneuern:false, laedt:false};
let arbeit = () => () => {}; export const beobachte = f => { arbeit = f; }; // meldet jeden Abgleich, damit man ihn sieht
let onChange = () => {}, timer, busy = Promise.resolve();
export const canPick = () => !DEMO && 'showDirectoryPicker' in window;
const idb = fn => new Promise((ok,no) => { const o = indexedDB.open(KEY,1); o.onupgradeneeded = () => o.result.createObjectStore('h'); o.onerror = () => no(o.error);
  o.onsuccess = () => { const t = o.result.transaction('h','readwrite'), r = fn(t.objectStore('h')); t.oncomplete = () => { ok(r?.result); o.result.close(); }; t.onerror = () => no(t.error); }; });
const get = k => { try { return lager().getItem(KEY+k); } catch { return null; } };
const readLocal = () => { try { return JSON.parse(get('')); } catch { return null; } };
// Was gerade bearbeitet und noch nicht gespeichert ist: S.halt = {id, basis, offen}, offen heisst wirklich geändert. S.data enthält schon die Änderungen, geschrieben wird der Stand davor.
// basis null heisst: Dieses Dokument gibt es noch gar nicht. Bei den Einstellungen ist id 'set'.
S.halt = null;
const bestand = () => { const h = S.halt; return !h ? S.data : h.id === 'set' ? {...S.data, settings:h.basis} : {...S.data, docs:S.data.docs.flatMap(d => d.id !== h.id ? [d] : h.basis && !(S.data.deleted[d.id] >= h.basis.updated) ? [h.basis] : [])}; };
const nimm = o => { const h = S.halt, neu = h?.basis && (h.id === 'set' ? o?.settings : o?.docs?.find(d => d.id === h.id)); if (neu?.updated > h?.basis?.updated) { h.basis = structuredClone(neu); const o = h.offen && (h.id === 'set' ? S.data.settings : S.data.docs.find(d => d.id === h.id)); if (o && o.updated <= neu.updated) o.updated = neu.updated + 1; } return merge(S.data,o); };
// Nicht Gespeichertes bleibt auf diesem Gerät, falls die App mittendrin geschlossen wird
export const merkeOffen = o => { try { o ? lager().setItem(KEY+'-offen',JSON.stringify(o)) : lager().removeItem(KEY+'-offen'); } catch {} };
export const holeOffen = () => { try { return JSON.parse(get('-offen')); } catch { return null; } };
function writeLocal(){ if (S.ende) return; try { lager().setItem(KEY, JSON.stringify(bestand())); lager().setItem(KEY+'-dirty', S.dirty ? '1' : ''); S.local = true; } catch { S.local = false; } }
// OneDrive und Google verlangen nach einiger Zeit einen kurzen Besuch der Anmeldeseite. Beim Öffnen des Tools geschieht das von selbst.
let ruhig = () => false, ansicht = () => null, vorher = async () => true; // vorher: darf diese Fassung schon abgleichen?
export const erneuern = still => weg(S.dienst,{still, view:ansicht()});
export const weg = (d,o) => { if (DEMO) return; writeLocal(); S.weg = Date.now(); return wegschicken(d,{key:cloud.schluessel(d) || d.conf().key,...o}); }; // alles liegt im Browser, darum keine Warnung beim Verlassen
async function stillErneuern(){ if (!S.erneuern || !stillErlaubt(S.dienst) || !navigator.onLine) return false; try { await fetch(S.dienst.probe,{mode:'no-cors',cache:'no-store'}); } catch { return false; } await erneuern(true); return true; }
export async function init(cb,app = {}){
  if (DEMO) try { for (const k of ['','-dirty','-skip']) localStorage.removeItem(KEY+k); } catch {} // bis 4.31 blieb die Demo gespeichert
  onChange = cb; ruhig = app.ruhig || ruhig; ansicht = app.ansicht || ansicht; vorher = app.vorher || vorher; const l = readLocal();
  if (l) { try { merge(S.data, l); } catch { S.error = 'Der Browser-Speicher ist beschädigt.'; } }
  if (DEMO) { if (!S.data.settings.firma) S.data = demoData(); S.mode = 'none'; writeLocal(); return; }
  S.dirty = get('-dirty') === '1'; harvest(S.data); writeLocal();
  S.mode = get('-skip') && S.data.settings.firma ? 'none' : 'setup'; const c = cloud.aktiv();
  if (c) { const o = c.conf(); S.dienst = c; S.dir = c.folder(o.path,o.name); S.mode = (c.art === 'web' ? !o.absage : o.refresh) ? 'linked' : 'ask'; }
  else if (canPick()) {
    try { const h = await idb(s => s.get('dir')); if (h) { S.dir = h; S.mode = await h.queryPermission({mode:'readwrite'}) === 'granted' ? 'linked' : 'ask'; } } catch {} }
  S.laedt = S.mode === 'linked';
  addEventListener('focus', async () => { if (S.mode !== 'linked') return; await sync(false); if (ruhig()) stillErneuern(); });
  addEventListener('online', () => { if (S.mode === 'linked') sync(S.dirty); });
  addEventListener('storage', e => { if (e.key === KEY && !e.newValue) { S.ende = true; S.dirty = false; return location.reload(); } if (e.key === KEY) try { if (nimm(JSON.parse(e.newValue))) onChange(true); } catch {} });
}
// Erster Abgleich nach dem Zeichnen: Antwortet der Dienst langsam oder gar nicht, sieht man trotzdem schon die Kopie aus dem Browser.
export async function start(){ if (S.mode !== 'linked') { S.laedt = false; return; } await sync(false); S.laedt = !!S.error; if (!S.data.settings.firma || ruhig()) await stillErneuern(); }
export function changed(){
  S.dirty = true; const l = readLocal(); if (l) try { nimm(l); } catch {}
  writeLocal(); clearTimeout(timer); if (S.mode === 'linked') timer = setTimeout(() => sync(true), 700); onChange(false);
}
const DOCS = /\.(pdf|docx?|docm|xlsx?|odt)$/i;
async function scan(dir,path,depth,out){
  if (dir.all) { for await (const [p,h] of dir.all()) { const t = p.split('/'); if (t.length < 5 && !t.some(x => /^[.~]/.test(x)) && !(t.length > 1 && /^(Backup|Treuhand)$/.test(t[0])) && DOCS.test(h.name) && out.length <= 3000) out.push({name:h.name,path:p,h,time:h.time}); } return; }
  for await (const [name,h] of dir.entries()) { if (/^[.~]/.test(name) || out.length > 3000) continue;
  if (h.kind === 'directory') { if (depth < 3 && !(depth === 0 && /^(Backup|Treuhand)$/.test(name))) await scan(h,path+name+'/',depth+1,out); } else if (DOCS.test(name)) out.push({name,path:path+name,h,time:h.time ?? (await h.getFile()).lastModified}); } }
export async function wordFiles(dir = S.dir){ const out = []; await scan(dir,'',0,out); return out.filter(f => /\.(docx?|docm)$/i.test(f.name)); }
export const pickRead = () => showDirectoryPicker({id:'import', mode:'read'});
const put = async (h,data) => { const w = await h.createWritable(); await w.write(data); await w.close(); };
const write = async (name,data,dir = S.dir) => put(await dir.getFileHandle(name,{create:true}),data);
// Tageskopie unter Backup/, die letzten 30 Tage bleiben erhalten
async function backup(json){ const dir = await S.dir.getDirectoryHandle('Backup',{create:true}); await write(`rechnungstool-backup-${today()}.json`,json,dir);
  const old = []; for await (const n of dir.keys()) if (/^rechnungstool-backup-\d{4}-\d\d-\d\d\.json$/.test(n)) old.push(n); for (const n of old.sort().slice(0,-30)) await dir.removeEntry(n); }
// Erst lesen und zusammenführen, dann schreiben: so geht nichts von einem anderen Gerät verloren.
// Auch Dropbox-Konfliktkopien (rechnungstool-daten (…).json) werden mitgelesen.
export function sync(save){ if (DEMO) return Promise.resolve(); const ende = arbeit(); return busy = busy.then(() => run(save,0)).finally(() => { S.schreibt = false; ende(); onChange(false); }); }
let zuletzt = 0;
async function run(save,n){
  if (!n && !await vorher()) return;
  try {
    let ch = false, found = null; const extra = [];
    for await (const [name,h] of S.dir.entries()) if (h.kind === 'file' && /-daten.*\.json$/i.test(name)) { const text = await (await h.getFile()).text(); if (!text.trim()) continue; if (name === FILE) { found = h; const o = JSON.parse(text); ch = nimm(o) || ch; if (S.dir.cloud && merge(o,bestand())) save = true; } else extra.push(text); }
    for (const t of extra) try { if (nimm(JSON.parse(t))) { ch = true; save = true; } } catch {}
    if (harvest(S.data,S.offen?.())) save = true;
    if (save || S.dirty || !found) { S.dirty = false; S.schreibt = true; const json = JSON.stringify(bestand(),null,1); try { await (found ? put(found,json) : write(FILE,json)); } catch (e) { S.dirty = true; throw e; } try { await backup(json); } catch {} }
    // OneDrive und Google Drive listen jeden Unterordner einzeln, darum höchstens einmal pro Minute
    if (!S.dir.langsam || S.gelesen !== S.dir || Date.now() - zuletzt > 6e4) { const files = []; await scan(S.dir,'',0,files); if (files.length !== S.files.length) ch = true; S.files = files; S.gelesen = S.dir; zuletzt = Date.now(); }
    S.error = ''; S.erneuern = false; S.schreibt = false; writeLocal(); onChange(ch);
  } catch (e) {
    if (e.name === 'ConflictError' && n < 4) return run(true,n+1);
    if (e.name === 'NotAllowedError') { if (S.dienst?.art === 'web' && !S.dienst.conf().absage) { S.erneuern = true; S.error = `Die Anmeldung bei ${S.dir.cloud} ist abgelaufen. Deine Änderungen sind in diesem Browser und werden nach dem Erneuern gespeichert.`; return onChange(false); } S.mode = 'ask'; }
    S.ordnerFehlt = e.name === 'NotFoundError'; S.error = S.ordnerFehlt ? 'Der Ordner wurde nicht gefunden. Bitte neu auswählen.' : e instanceof SyntaxError || e.name === 'KeineDaten' ? 'Die Datei rechnungstool-daten.json im Ordner ist beschädigt. Das Tool hat nichts überschrieben. Hole unter «Daten sichern» eine Sicherungskopie aus dem Ordner «Backup» zurück.' : S.mode === 'ask' ? '' : S.dir.cloud ? (e instanceof TypeError || e.name === 'NetworkError' ? `Keine Verbindung zu ${S.dir.cloud}. Die Daten sind in diesem Browser und werden gespeichert, sobald du wieder online bist.` : `Speichern in ${S.dir.cloud} hat nicht geklappt: `+e.message+' Die Daten sind weiterhin im Browser.') : 'Speichern im Ordner hat nicht geklappt. Die Daten sind weiterhin im Browser.';
    onChange(false);
  } }
async function use(h){ if (DEMO) return; if (await h.requestPermission({mode:'readwrite'}) !== 'granted') return; S.dir = h; S.mode = 'linked'; S.files = []; cloud.setzen(null); S.dienst = null; S.erneuern = false; try { await idb(s => s.put(h,'dir')); } catch {} await sync(true); }
// Mit einem Ordner bei einem Cloud-Dienst verbinden
export async function useCloud(d,o){ if (DEMO) return; cloud.setzen(d,o); S.dienst = d; S.dir = d.folder(o.path,o.name); S.mode = 'linked'; S.files = []; S.error = ''; S.erneuern = false; await sync(true); S.laedt = !!S.error; }
export async function leaveCloud(){ clearTimeout(timer); if (S.dirty) { await sync(true); if (S.dirty) throw new Error('Es ist noch nicht alles gespeichert.'); } await S.dienst.logout(); cloud.setzen(null); S.dienst = null; S.dir = null; S.files = []; S.error = ''; S.erneuern = false; S.mode = 'none'; onChange(true); }
// Ist alles in der Cloud? Zählt auch Änderungen aus einem anderen Tab mit.
export async function allesSicher(){ clearTimeout(timer); if (get('-dirty') === '1') { const l = readLocal(); if (l) try { merge(S.data,l); } catch {} S.dirty = true; } if (S.mode === 'linked') await sync(S.dirty); return !S.dirty && (!S.error || S.erneuern); }
// Zugang und alle Daten von diesem Gerät entfernen, danach mit leerem Speicher neu starten
export async function abmelden(){
  clearTimeout(timer); await busy; S.ende = true; S.dirty = false; await S.dienst.logout(true); cloud.setzen(null); try { await idb(s => s.delete('dir')); } catch {}
  for (const k of ['-dirty','-skip','-offen','']) localStorage.removeItem(KEY+k);
  try { sessionStorage.setItem(KEY+'-ab',S.dienst.name); } catch {} location.reload();
}
export function abgemeldet(){ try { const n = sessionStorage.getItem(KEY+'-ab'); sessionStorage.removeItem(KEY+'-ab'); return n; } catch { return null; } }
export const pick = async () => use(await showDirectoryPicker({id:'rechnungen', mode:'readwrite'}));
export const relink = () => use(S.dir);
export const skip = () => { S.mode = 'none'; try { localStorage.setItem(KEY+'-skip','1'); } catch {} };
// PDF in den Ordner legen. Fremde Dateien mit gleichem Namen werden nie überschrieben.
export async function savePdf(d,name,blob){
  const exists = async n => { try { await S.dir.getFileHandle(n); return true; } catch (e) { if (e.name === 'NotFoundError') return false; throw e; } };
  let n = name + '.pdf', i = 2; while (n !== d.pdf && await exists(n)) n = `${name} (${i++}).pdf`;
  await write(n,blob); if (d.pdf && d.pdf !== n) try { await S.dir.removeEntry(d.pdf); } catch {}
  return n;
}
// Export in den Unterordner «Treuhand» legen, sonst herunterladen
export async function saveExport(blob,name){ if (S.mode !== 'linked') { await saveAs(blob,name); return `${name} gespeichert. Du findest die Datei im Ordner «Downloads».`; } await write(name,blob,await S.dir.getDirectoryHandle('Treuhand',{create:true})); return `Gespeichert im Ordner: Treuhand/${name}`; }
export function resetDemo(){ if (!DEMO) return; S.data = demoData(); S.dirty = false; writeLocal(); }
export async function saveAs(blob,name){
  if (DEMO && self !== top && window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('In dieser Vorschau sind Downloads gesperrt.'); return d.save({filename:name, data:blob}); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export function download(){ saveAs(new Blob([JSON.stringify(S.data,null,1)],{type:'application/json'}),FILE); S.dirty = false; writeLocal(); onChange(false); }
export const downloadSettings = () => saveAs(new Blob([JSON.stringify(nurEinstellungen(S.data),null,1)],{type:'application/json'}),'rechnungstool-einstellungen.json');
// Alles löschen ausser den Einstellungen. Zuerst entsteht eine Sicherungskopie; klappt sie nicht, bleibt alles, wie es ist.
export async function leeren(){
  clearTimeout(timer); if (S.mode === 'linked') await sync(S.dirty); else { const l = readLocal(); if (l) try { merge(S.data,l); } catch {} }
  const json = JSON.stringify(S.data,null,1), d = new Date(), name = `rechnungstool-vor-dem-loeschen-${today()}-${[d.getHours(),d.getMinutes(),d.getSeconds()].map(n => String(n).padStart(2,'0')).join('')}.json`; let wo = 'Backup';
  try { if (S.mode !== 'linked') throw 0; await write(name,json,await S.dir.getDirectoryHandle('Backup',{create:true})); } catch { wo = ''; await saveAs(new Blob([json],{type:'application/json'}),name); }
  leere(S.data); merkeOffen(null); S.dirty = true; writeLocal(); if (S.mode === 'linked') await sync(true); onChange(true); return wo;
}
// waehle fragt nach, ob gelöschte Dokumente auch zurückkommen sollen
export async function upload(file,waehle){ let neu = JSON.parse(await file.text()); const vorher = S.data.docs.length;
  if (neu?.nur === 'einstellungen' && neu.v === 1 && neu.settings) { setzeEinstellungen(S.data,neu); S.dirty = true; writeLocal(); if (S.mode === 'linked') await sync(true); onChange(true); return null; }
  // Wann in der Kopie einmal alles gelöscht wurde, zählt beim Zurückholen nicht. Sonst verschwände, was hier steht.
  if (neu) { const {geleert,...rest} = neu; neu = rest; } if (Array.isArray(neu?.docs) && vorDemLeeren(S.data,neu) && await waehle?.(0)) neu = hebe(S.data,neu);
  merge(S.data,neu); const weg = geloeschte(S.data,neu); if (weg.length && await waehle?.(weg.length)) hole(S.data,weg,neu); const n = S.data.docs.length - vorher; harvest(S.data); S.dirty = true; writeLocal(); if (S.mode === 'linked') await sync(true); onChange(true); return n; }
