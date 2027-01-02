// Google Drive direkt aus dem Browser. Google gibt reinen Webseiten nur einen Zugang für rund eine Stunde, danach wird er über die Anmeldeseite erneuert.
// Mit dem Recht «drive.file» sieht das Tool nur Ordner und Dateien, die es selbst angelegt hat. Darum gibt es keine Ordnerwahl.
import {laden, ablegen, fail, anfrage} from './anmeldung.js';
export const id = 'google', name = 'Google Drive', art = 'web', ordnerWahl = false;
export const GESPERRT = 'Google Drive ist für dieses Tool noch nicht bereit. Melde dich bei der Person, die das Tool betreibt.';
const API = 'https://www.googleapis.com/drive/v3/', UP = 'https://www.googleapis.com/upload/drive/v3/files', KEY = 'rechnungstool-google', SCOPE = 'https://www.googleapis.com/auth/drive.file', ORDNER = 'application/vnd.google-apps.folder', F = 'id,name,mimeType,modifiedTime,md5Checksum,parents,trashed';
export const probe = 'https://accounts.google.com/.well-known/openid-configuration'; // nur um zu sehen, ob der Dienst erreichbar ist
export const conf = () => laden(KEY) || {}; // {key, access, until, mail, path, name}
export const save = o => ablegen(KEY,{...conf(),...o});
export const url = async p => 'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:p.key, redirect_uri:p.adresse, response_type:'token', scope:SCOPE, state:p.state, prompt:p.still ? 'none' : 'select_account', ...(p.still && conf().mail ? {login_hint:conf().mail} : {})});
export async function einloesen(h){ if (h.has('scope') && !h.get('scope').split(' ').includes(SCOPE)) throw fail('Absage','Google hat den Zugriff auf Drive nicht freigegeben. Bitte nochmals anmelden und das Kästchen für Google Drive ankreuzen.');
  save({access:h.get('access_token'), until:Date.now() + ((+h.get('expires_in') || 3600) - 120)*1000}); try { save({mail:(await json(API+'about?fields=user(emailAddress)')).user.emailAddress}); } catch {} }
const zugang = async () => { const c = conf(); if (c.access && Date.now() < c.until) return c.access; throw fail('NotAllowedError','Die Anmeldung bei Google ist abgelaufen.'); };
const call = anfrage({name, zugang, verwerfen:() => save({access:''}), deute:(s,t) => s !== 403 ? '' : /storageQuotaExceeded/.test(t) ? 'Dein Google Drive ist voll.' : /ateLimitExceeded/.test(t) ? 'warten' : /accessNotConfigured|SERVICE_DISABLED/.test(t) ? GESPERRT : ''});
const json = async (u,init) => (await call(u,init)).json(), J = {'Content-Type':'application/json; charset=UTF-8'}, q = s => s.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
async function* list(frage){ let s = ''; do { const r = await json(API+'files?'+new URLSearchParams({q:frage+' and trashed=false', fields:`nextPageToken,files(${F})`, orderBy:'createdTime', pageSize:'1000', ...(s ? {pageToken:s} : {})})); yield* r.files; s = r.nextPageToken; } while (s); }
const erste = async frage => { for await (const e of list(frage)) return e; return null; };
const anlegen = (n,eltern) => json(API+'files?fields='+F,{method:'POST',headers:J,body:JSON.stringify({name:n, mimeType:ORDNER, ...(eltern ? {parents:[eltern]} : {})})});
const cache = new Map();
const file = (eltern,n,m) => ({ kind:'file', name:n, time:m ? Date.parse(m.modifiedTime) : 0,
  async getFile(){ const c = cache.get(m.id); if (c && c.md5 === m.md5Checksum) return c.blob; const f = new File([await (await call(`${API}files/${m.id}?alt=media`)).blob()],n,{lastModified:this.time}); if (/\.json$/.test(n)) cache.set(m.id,{md5:m.md5Checksum,blob:f}); return f; },
  // Hat ein anderes Gerät inzwischen gespeichert, zuerst dessen Stand einlesen statt überschreiben
  async createWritable(){ let data; return { write:async d => { data = d; }, close:async () => {
    if (/-daten.*\.json$/i.test(n)) { const jetzt = m ? await json(`${API}files/${m.id}?fields=${F}`) : await erste(`'${eltern}' in parents and name='${q(n)}'`); if (jetzt?.trashed || jetzt && jetzt.md5Checksum !== m?.md5Checksum) throw fail('ConflictError','Datei wurde inzwischen geändert'); }
    const blob = new Blob([data]), typ = /\.json$/.test(n) ? 'application/json' : /\.pdf$/i.test(n) ? 'application/pdf' : 'application/octet-stream', kopf = m ? {} : {name:n, parents:[eltern]};
    const r = await call(`${UP}${m ? '/'+m.id : ''}?uploadType=resumable&fields=${F}`,{method:m ? 'PATCH' : 'POST',headers:{...J,'X-Upload-Content-Type':typ},body:JSON.stringify(kopf)});
    const neu = await json(r.headers.get('Location'),{method:'PUT',headers:{'Content-Type':typ},body:blob}); if (m) cache.delete(m.id); m = neu; } }; } });
export const folder = (path,n,wurzel = true) => ({ kind:'directory', cloud:name, langsam:true, name:n, path,
  // Liegt der Ordner im Papierkorb, würden neue Rechnungen dort verschwinden
  async *entries(){ if (wurzel) { const o = await json(`${API}files/${path}?fields=name,trashed`); if (o.trashed) throw fail('NotFoundError'); if (o.name !== this.name) { this.name = o.name; save({name:o.name}); } } // in Google Drive umbenannt
   
    for await (const e of list(`'${path}' in parents`)) { if (e.mimeType === ORDNER) yield [e.name,folder(e.id,e.name,false)]; else if (!/^application\/vnd\.google-apps/.test(e.mimeType)) yield [e.name,file(path,e.name,e)]; } },
  async *keys(){ for await (const [x] of this.entries()) yield x; },
  async getFileHandle(x,{create} = {}){ const e = await erste(`'${path}' in parents and name='${q(x)}' and mimeType!='${ORDNER}'`); if (!e && !create) throw fail('NotFoundError','Nicht gefunden'); return file(path,x,e); },
  async getDirectoryHandle(x,{create} = {}){ let e = await erste(`'${path}' in parents and name='${q(x)}' and mimeType='${ORDNER}'`); if (!e && !create) throw fail('NotFoundError','Nicht gefunden'); e = e || await anlegen(x,path); return folder(e.id,x,false); },
  async removeEntry(x){ const e = await erste(`'${path}' in parents and name='${q(x)}'`); if (e) await call(`${API}files/${e.id}`,{method:'PATCH',headers:J,body:'{"trashed":true}'}); } });
export async function find(){ const out = new Map(); for await (const e of list(`name contains 'rechnungstool-daten' and mimeType!='${ORDNER}'`)) { const p = e.parents?.[0]; if (p && /^rechnungstool-daten.*\.json$/i.test(e.name) && !out.has(p)) { const o = await json(`${API}files/${p}?fields=${F}`); if (!o.trashed) out.set(p,{path:p, name:o.name}); } } return [...out.values()]; }
// Noch keine Datendatei: eigenen Ordner verwenden oder anlegen
export async function neuerOrdner(){ const e = await erste(`name='Rechnungen' and mimeType='${ORDNER}' and 'root' in parents`) || await anlegen('Rechnungen'); return {path:e.id, name:e.name}; }
// Speicherort ändern: Der Ordner wird als Ganzes verschoben oder umbenannt und behält seine Kennung.
// So bleibt alles darin, und andere Geräte finden ihn weiterhin. «drive.file» sieht nur selbst angelegte Ordner, fremde Ordner darüber bleiben unbekannt.
const ordner = n => `mimeType='${ORDNER}' and name='${q(n)}'`;
export async function pfad(){ let e = await json(`${API}files/${conf().path}?fields=${F}`); const teile = [e.name];
  for (let i = 0; i < 20; i++) { for await (const x of list(`'root' in parents and ${ordner(e.name)}`)) if (x.id === e.id) return {teile, fremd:false};
    if (!e.parents?.[0]) break; try { e = await json(`${API}files/${e.parents[0]}?fields=${F}`); } catch (x) { if (x.name === 'NotAllowedError' || x instanceof TypeError) throw x; break; } teile.unshift(e.name); }
  return {teile, fremd:true}; }
export async function setzePfad(text){ const teile = text.split(/[\/\\]/).map(t => t.trim()).filter(Boolean), id = conf().path;
  if (!teile.length) throw new Error('Bitte einen Ordner eingeben.'); if (teile.length > 8 || teile.some(t => t.length > 100)) throw new Error('Dieser Name ist zu lang.');
  let selbst = false; const suche = async (n,eltern) => { for await (const x of list(`'${eltern}' in parents and ${ordner(n)}`)) { if (x.id !== id) return x; selbst = true; } return null; }, ziel = teile.pop(), nenne = name => json(`${API}files/${id}?fields=${F}`,{method:'PATCH',headers:J,body:JSON.stringify({name})});
  // Aus «Rechnungen» soll «Rechnungen/2027» werden: Der Ordner kann nicht in sich selbst liegen. Er bekommt zuerst den neuen Namen, dann entsteht darüber ein neuer Ordner.
  let eltern = 'root', neu = false; for (const t of teile) { const x = neu ? null : await suche(t,eltern); neu = neu || !x; if (selbst) { await nenne(ziel); selbst = false; } eltern = (x || await anlegen(t,eltern)).id; }
  if (!neu && await suche(ziel,eltern)) throw new Error(`Dort gibt es schon einen Ordner «${ziel}». Bitte einen anderen Namen wählen.`);
  const alt = await json(`${API}files/${id}?fields=${F}`), jetzt = await pfad(), da = eltern === 'root' ? jetzt.teile.length === 1 && !jetzt.fremd : alt.parents?.[0] === eltern;
  const e = await json(`${API}files/${id}?`+new URLSearchParams({fields:F, ...(da ? {} : {addParents:eltern, ...(alt.parents?.[0] ? {removeParents:alt.parents[0]} : {})})}),{method:'PATCH',headers:J,body:JSON.stringify({name:ziel})});
  return {path:e.id, name:e.name}; }
// hier: nur dieses Gerät. Ein Widerruf bei Google würde auch die anderen Geräte abmelden.
export async function logout(hier){ const {access} = conf(); if (access && !hier) try { await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',mode:'no-cors',body:new URLSearchParams({token:access})}); } catch {} cache.clear(); save({access:'', until:0, mail:'', path:null, absage:false}); }
