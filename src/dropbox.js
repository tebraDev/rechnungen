// Dropbox direkt aus dem Browser: Anmeldung (OAuth mit PKCE, ohne Server und ohne Geheimnis) und ein Ordner,
// der sich wie ein FileSystemDirectoryHandle verhält. So kennt store.js keinen Unterschied zum lokalen Ordner.
import {laden as get, ablegen as set, fail, b64, wait, sha256} from './anmeldung.js';
export const id = 'dropbox', name = 'Dropbox', art = 'code', ordnerWahl = true;
const API = 'https://api.dropboxapi.com/', CONTENT = 'https://content.dropboxapi.com/2/files/', KEY = 'rechnungstool-dbx';
export const conf = () => get(KEY) || {}; // {key, refresh, path, name}
export const save = o => set(KEY,{...conf(),...o});
export const pending = () => { const p = get(KEY+'-login'); return p && Date.now() - p.zeit < 18e5 ? p : null; };
let access = '', until = 0, running = null;

// Über die Webadresse kommt man direkt zurück ins Tool, als Datei auf dem Gerät bleibt der Code zum Kopieren
export const url = async p => 'https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:p.key, response_type:'code', redirect_uri:p.adresse, token_access_type:'offline', state:p.state, code_challenge:await sha256(p.verifier), code_challenge_method:'S256'});
export async function einloesen(h,p){ const j = await token({grant_type:'authorization_code', code:h.get('code'), redirect_uri:p.adresse, client_id:p.key, code_verifier:p.verifier}); save({key:p.key, refresh:j.refresh_token}); }
export async function begin(key){
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), s256 = !!crypto.subtle;
  const challenge = s256 ? b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))) : verifier;
  const url = 'https://www.dropbox.com/oauth2/authorize?' + new URLSearchParams({client_id:key, response_type:'code', token_access_type:'offline', code_challenge:challenge, code_challenge_method:s256 ? 'S256' : 'plain'});
  save({key}); set(KEY+'-login',{key,verifier,url,zeit:Date.now()}); return url;
}
export const cancel = () => set(KEY+'-login',null);
const token = async body => { const r = await fetch(API+'oauth2/token',{method:'POST',body:new URLSearchParams(body)}); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw r.status < 500 && r.status !== 429 ? fail('NotAllowedError',j.error_description || j.error) : fail('NetworkError','Dropbox antwortet nicht.');
  access = j.access_token; until = Date.now() + (j.expires_in - 120)*1000; return j; };
export async function finish(code){
  const p = pending(); if (!p) throw new Error('Bitte die Anmeldung neu starten.');
  try { const j = await token({grant_type:'authorization_code', code:code.trim(), client_id:p.key, code_verifier:p.verifier}); save({key:p.key, refresh:j.refresh_token}); cancel(); }
  catch (e) { throw e.name === 'NotAllowedError' ? new Error('Dropbox hat diesen Code nicht angenommen. Er gilt nur kurz und nur einmal. Bitte nochmals anmelden.') : e; }
}
const auth = async () => { if (access && Date.now() < until) return access; const c = conf(); if (!c.refresh) throw fail('NotAllowedError');
  running = running || token({grant_type:'refresh_token', refresh_token:c.refresh, client_id:c.key}).finally(() => running = null); await running; return access; };
async function call(url,init,tries = 0){
  const r = await fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer '+await auth()}}); if (r.ok) return r;
  if (r.status === 401 && !tries) { access = ''; const t = await r.text(); if (/missing_scope/.test(t)) throw new Error('Dropbox ist für dieses Tool noch nicht bereit. Melde dich bei der Person, die das Tool betreibt.'); return call(url,init,1); }
  if (r.status === 401) throw fail('NotAllowedError');
  if (r.status === 429 && tries < 4) { await wait((+r.headers.get('Retry-After') || 2)*1000); return call(url,init,tries+2); }
  const t = await r.text(); if (r.status === 409) { if (/not_found/.test(t)) throw fail('NotFoundError','Nicht gefunden'); if (/conflict/.test(t)) throw fail('ConflictError','Datei wurde inzwischen geändert'); }
  throw new Error(/insufficient_space/.test(t) ? 'Deine Dropbox ist voll.' : `Dropbox antwortet gerade nicht richtig (Fehler ${r.status}). Versuch es in ein paar Minuten nochmals.`);
}
const rpc = async (path,arg) => { const r = await call(API+'2/'+path,arg === null ? {method:'POST'} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(arg)}); const t = await r.text(); return t ? JSON.parse(t) : null; };
// Kopfzeilen dürfen nur ASCII enthalten
const head = o => JSON.stringify(o).replace(/[\u007f-\uffff]/g,c => '\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
async function* list(path,recursive = false){ let r = await rpc('files/list_folder',{path,recursive,limit:2000}); for (;;) { yield* r.entries; if (!r.has_more) return; r = await rpc('files/list_folder/continue',{cursor:r.cursor}); } }

const cache = new Map(); // Datendateien nur neu laden, wenn sie sich geändert haben
const file = (path,name,m) => ({ kind:'file', name, time:m ? Date.parse(m.server_modified) : 0,
  async getFile(){ const c = cache.get(path); if (c && m && c.rev === m.rev) return c.blob;
    const blob = await (await call(CONTENT+'download',{method:'POST',headers:{'Dropbox-API-Arg':head({path})}})).blob(), f = new File([blob],name,{lastModified:this.time}); if (m && /\.json$/.test(name)) cache.set(path,{rev:m.rev,blob:f}); return f; },
  // «update» mit bekanntem Stand: hat ein anderes Gerät inzwischen gespeichert, meldet Dropbox einen Konflikt statt zu überschreiben
  async createWritable(){ let data; return { write:async d => { data = d; }, close:async () => { const mode = m ? {'.tag':'update',update:m.rev} : 'add'; cache.delete(path);
    m = await (await call(CONTENT+'upload',{method:'POST',headers:{'Content-Type':'application/octet-stream','Dropbox-API-Arg':head({path,mode,autorename:false,mute:true,strict_conflict:!!m})},body:data})).json(); } }; } });
export const folder = (path,n) => ({ kind:'directory', cloud:name, name:n, path,
  async *entries(){ for await (const e of list(path)) if (e['.tag'] !== 'deleted') yield [e.name, e['.tag'] === 'folder' ? folder(`${path}/${e.name}`,e.name) : file(`${path}/${e.name}`,e.name,e)]; },
  async *keys(){ for await (const [n] of this.entries()) yield n; },
  // alle Dateien samt Unterordnern in einem Zug, Pfade relativ zu diesem Ordner
  async *all(){ let n = 0; for await (const e of list(path,true)) { if (++n > 20000) return; if (e['.tag'] === 'file') yield [e.path_display.slice(path.length+1), file(e.path_display,e.name,e)]; } },
  async getFileHandle(n,{create} = {}){ const p = `${path}/${n}`; try { return file(p,n,await rpc('files/get_metadata',{path:p})); } catch (e) { if (create && e.name === 'NotFoundError') return file(p,n); throw e; } },
  async getDirectoryHandle(n){ return folder(`${path}/${n}`,n); }, // Dropbox legt Ordner beim Hochladen selbst an
  async removeEntry(n){ await rpc('files/delete_v2',{path:`${path}/${n}`}); } });
// Ordner suchen, in denen schon eine Datendatei liegt
export async function find(){ const r = await rpc('files/search_v2',{query:'rechnungstool-daten', options:{filename_only:true, file_extensions:['json'], max_results:100}}), out = new Map();
  for (const m of r.matches) { const e = m.metadata.metadata; if (e?.['.tag'] === 'file' && /^rechnungstool-daten.*\.json$/i.test(e.name)) { const p = e.path_display.slice(0,e.path_display.lastIndexOf('/')); if (!out.has(p)) out.set(p,{path:p, name:p.split('/').pop() || 'Dropbox'}); } }
  return [...out.values()]; }
// Noch keine Datendatei: eigenen Ordner verwenden oder anlegen
export async function neuerOrdner(){ try { await rpc('files/create_folder_v2',{path:'/Rechnungen',autorename:false}); } catch (e) { if (e.name !== 'ConflictError') throw e; } return {path:'/Rechnungen', name:'Rechnungen'}; }
export async function folders(path){ const out = []; for await (const e of list(path)) if (e['.tag'] === 'folder') out.push({path:`${path}/${e.name}`, name:e.name}); return out.sort((a,b) => a.name.localeCompare(b.name,'de')); }
export async function logout(){ try { await rpc('auth/token/revoke',null); } catch {} access = ''; cache.clear(); save({refresh:'',path:null}); }
