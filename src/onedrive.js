// OneDrive über Microsoft Graph, direkt aus dem Browser (OAuth mit PKCE, ohne Server und ohne Geheimnis).
// Der Zugang einer Webseite gilt bei Microsoft höchstens 24 Stunden, danach wird er über die Anmeldeseite erneuert.
import {laden, ablegen, fail, sha256, anfrage} from './anmeldung.js';
export const id = 'onedrive', name = 'OneDrive', art = 'web', ordnerWahl = true;
const LOGIN = 'https://login.microsoftonline.com/common/oauth2/v2.0/', DRIVE = 'https://graph.microsoft.com/v1.0/me/drive/', KEY = 'rechnungstool-onedrive', SCOPE = 'openid profile offline_access Files.ReadWrite';
export const probe = 'https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration'; // nur um zu sehen, ob der Dienst erreichbar ist
export const conf = () => laden(KEY) || {}; // {key, refresh, mail, path, name}
export const save = o => ablegen(KEY,{...conf(),...o});
let access = '', until = 0, running = null;
export const url = async p => LOGIN+'authorize?'+new URLSearchParams({client_id:p.key, response_type:'code', redirect_uri:p.adresse, response_mode:'fragment', scope:SCOPE, state:p.state, code_challenge:await sha256(p.verifier), code_challenge_method:'S256', prompt:p.still ? 'none' : 'select_account', ...(p.still && conf().mail ? {login_hint:conf().mail} : {})});
async function token(body){ const r = await fetch(LOGIN+'token',{method:'POST',body:new URLSearchParams({scope:SCOPE,...body})}), j = await r.json().catch(() => ({}));
  if (!r.ok) throw r.status < 500 && r.status !== 429 ? fail('NotAllowedError','Microsoft hat die Anmeldung nicht angenommen. Versuch es nochmals.',(j.error_description || j.error || '').slice(0,240)) : fail('NetworkError','Microsoft antwortet nicht.');
  access = j.access_token; until = Date.now() + (j.expires_in - 120)*1000; if (j.refresh_token) save({refresh:j.refresh_token}); return j; }
export async function einloesen(h,p){ const j = await token({grant_type:'authorization_code', code:h.get('code'), redirect_uri:p.adresse, client_id:p.key, code_verifier:p.verifier});
  try { const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.id_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')),x => x.charCodeAt(0)))); save({mail:c.preferred_username || ''}); } catch {} }
const zugang = async () => { if (access && Date.now() < until) return access; const c = conf(); if (!c.refresh) throw fail('NotAllowedError','Die Anmeldung bei OneDrive ist abgelaufen.');
  running = running || token({grant_type:'refresh_token', refresh_token:c.refresh, client_id:c.key}).catch(e => { if (e.name === 'NotAllowedError') { save({refresh:''}); e.message = 'Die Anmeldung bei OneDrive ist abgelaufen.'; } throw e; }).finally(() => running = null); await running; return access; };
const call = anfrage({name, zugang, verwerfen:() => { access = ''; }, deute:(s,t) => s === 507 || /quotaLimitReached/i.test(t) ? 'Dein OneDrive ist voll.' : s === 423 ? 'Die Datei ist in OneDrive gerade gesperrt.' : ''});
const json = async (u,init) => (await call(u,init)).json();
const enc = p => p.split('/').map(encodeURIComponent).join('/'), item = p => p ? `${DRIVE}root:${enc(p)}` : DRIVE+'root', in_ = (p,s) => p ? `${item(p)}:/${s}` : `${DRIVE}root/${s}`;
async function* list(path){ let u = in_(path,'children?$top=200'); while (u) { const r = await json(u); yield* r.value; u = r['@odata.nextLink']; } }
const stand = m => m.cTag || m.eTag, cache = new Map(), da = new Set();
const file = (path,n,m) => ({ kind:'file', name:n, time:m ? Date.parse(m.lastModifiedDateTime) : 0,
  // Die Adresse zum Herunterladen ist nur kurz gültig, darum jedes Mal frisch holen. Sie braucht keinen Zugang im Kopf.
  async getFile(){ let c = cache.get(path); if (c && m && c.stand === stand(m)) return c.blob; m = await json(item(path));
    const r = await fetch(m['@microsoft.graph.downloadUrl']); if (!r.ok) throw new Error(`OneDrive antwortet gerade nicht richtig (Fehler ${r.status}). Versuch es in ein paar Minuten nochmals.`); const f = new File([await r.blob()],n,{lastModified:Date.parse(m.lastModifiedDateTime)}); if (/\.json$/.test(n)) cache.set(path,{stand:stand(m),blob:f}); return f; },
  // Hat ein anderes Gerät inzwischen gespeichert, zuerst dessen Stand einlesen statt überschreiben
  async createWritable(){ let data; return { write:async d => { data = d; }, close:async () => {
    if (/-daten.*\.json$/i.test(n)) { let jetzt = null; try { jetzt = await json(item(path)); } catch (e) { if (e.name !== 'NotFoundError') throw e; } if (jetzt && (!m || stand(jetzt) !== stand(m))) throw fail('ConflictError','Datei wurde inzwischen geändert'); }
    cache.delete(path); m = await json(in_(path,'content'),{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:data}); } }; } });
export const folder = (path,n) => ({ kind:'directory', cloud:name, langsam:true, name:n, path,
  async *entries(){ for await (const e of list(path)) { if (e.folder) yield [e.name,folder(`${path}/${e.name}`,e.name)]; else if (e.file) yield [e.name,file(`${path}/${e.name}`,e.name,e)]; } },
  async *keys(){ for await (const [x] of this.entries()) yield x; },
  async getFileHandle(x,{create} = {}){ const p = `${path}/${x}`; try { return file(p,x,await json(item(p))); } catch (e) { if (create && e.name === 'NotFoundError') return file(p,x); throw e; } },
  async getDirectoryHandle(x,{create} = {}){ const p = `${path}/${x}`;
    if (create && !da.has(p)) { try { await call(in_(path,'children'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:x,folder:{},'@microsoft.graph.conflictBehavior':'fail'})}); } catch (e) { if (e.name !== 'ConflictError') throw e; } da.add(p); } return folder(p,x); },
  async removeEntry(x){ await call(item(`${path}/${x}`),{method:'DELETE'}); } });
// Ordner suchen, in denen schon eine Datendatei liegt. Die Suche nennt den Ordner nicht immer, darum jeden Treffer einzeln nachschlagen.
export async function find(){ const r = await json(DRIVE+"root/search(q='rechnungstool-daten')"), out = new Map();
  for (const t of r.value.filter(e => e.file && /^rechnungstool-daten.*\.json$/i.test(e.name)).slice(0,10)) try { const e = await json(DRIVE+'items/'+encodeURIComponent(t.id)); let p = e.parentReference.path.replace(/^.*?root:/,''); try { p = decodeURIComponent(p); } catch {} if (!out.has(p)) out.set(p,{path:p, name:p.split('/').pop() || name}); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  return [...out.values()]; }
// Noch keine Datendatei: eigenen Ordner verwenden oder anlegen
export async function neuerOrdner(){ await folder('','').getDirectoryHandle('Rechnungen',{create:true}); return {path:'/Rechnungen', name:'Rechnungen'}; }
export async function folders(path){ const out = []; for await (const e of list(path)) if (e.folder) out.push({path:`${path}/${e.name}`, name:e.name}); return out.sort((a,b) => a.name.localeCompare(b.name,'de')); }
export async function logout(){ access = ''; cache.clear(); da.clear(); save({refresh:'', mail:'', path:null, absage:false}); }
