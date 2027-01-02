// Gemeinsames für die Cloud-Dienste: Ablage im Browser, PKCE und die Anmeldung über die eigene Webadresse (OneDrive, Google Drive)
// Die Demo liegt unter derselben Adresse wie das Tool und sähe sonst dessen Anmeldung. Sie merkt sich darum nichts im Browser und meldet sich nirgends an.
const mem = {};
export const laden = k => { if (DEMO) return mem[k]; try { return JSON.parse(localStorage.getItem(k)) ?? mem[k]; } catch { return mem[k]; } };
export const ablegen = (k,v) => { mem[k] = v; if (DEMO) return; try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k,JSON.stringify(v)); } catch {} };
export const fail = (name,msg,technik = '') => Object.assign(new Error(msg || name),{name, technik});
export const wait = ms => new Promise(r => setTimeout(r,ms));
export const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const zufall = n => b64(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = async t => b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))));
// Microsoft und Google schicken nach der Anmeldung nur an eine Webadresse zurück, nicht an eine Datei auf dem Gerät
export const web = !DEMO && (location.protocol === 'https:' || location.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
export const adresse = () => location.origin + location.pathname.replace(/index\.html$/,'');
const LOGIN = 'rechnungstool-login', FRISCH = 12e4;
// Zur Anmeldeseite wechseln. «still» erneuert ohne Eingabe, sofern man beim Dienst noch angemeldet ist.
export async function wegschicken(d,{key = d.conf().key, still = false, view = null} = {}){ if (DEMO) return;
  const p = {id:d.id, key, still, view, state:zufall(18), verifier:zufall(48), adresse:adresse(), zeit:Date.now()}, url = await d.url(p);
  d.save(still ? {versucht:Date.now()} : {key}); ablegen(LOGIN,p); location.assign(url);
}
// Kam man von der Anmeldeseite ohne Antwort zurück, etwa nach einer Fehlerseite des Dienstes? Dann einmal melden, bei welchem.
export function abgebrochen(dienste){ const p = laden(LOGIN); if (!p) return null; ablegen(LOGIN,null); return p.still || Date.now() - p.zeit > 18e5 ? null : dienste.find(d => d.id === p.id) || null; }
// Darf ohne Zutun erneuert werden? Nicht nach einer Absage und nicht zweimal kurz nacheinander, sonst dreht sich die Seite im Kreis.
export const stillErlaubt = d => web && !d.conf().absage && Date.now() - (d.conf().versucht || 0) > FRISCH;
// Beim Start: Antwort des Dienstes aus der Adresse lesen und sofort aus dem Verlauf entfernen
export async function empfangen(dienste){ if (DEMO) return null;
  // Google und Microsoft antworten hinter dem #, Dropbox hinter dem ?
  const h = new URLSearchParams(location.hash.slice(1) || location.search.slice(1)); if (!h.get('state') || !['code','access_token','error'].some(k => h.has(k))) return null;
  try { history.replaceState(null,'',location.pathname); } catch {}
  const p = laden(LOGIN), d = p && dienste.find(x => x.id === p.id); if (!d || p.state !== h.get('state') || Date.now() - p.zeit > 18e5) return null;
  ablegen(LOGIN,null); const aus = {d, still:p.still, view:p.view, fehler:''};
  try {
    if (h.has('error')) throw fail('Absage',h.get('error') === 'access_denied' ? 'Die Anmeldung wurde abgebrochen oder der Zugriff nicht erlaubt.' : `${d.name} hat die Anmeldung nicht angenommen. Versuch es nochmals. Klappt es wieder nicht, melde dich bei der Person, die das Tool betreibt.`,(h.get('error_description') || h.get('error')).slice(0,240));
    await d.einloesen(h,p); d.save({key:p.key, absage:false});
  } catch (e) { if (e.name !== 'TypeError' && e.name !== 'NetworkError') d.save({absage:true}); aus.fehler = e.name === 'TypeError' ? `Keine Verbindung zu ${d.name}.` : e.message; aus.technik = e.technik || ''; }
  return aus;
}
// Anfrage mit Zugang, Wiederholung bei abgelaufenem Zugang oder Überlastung und verständlichen Fehlern
export const anfrage = ({name,zugang,verwerfen,deute}) => async function call(url,init = {},tries = 0){
  const h = {...init.headers,Authorization:'Bearer '+await zugang()}, r = await fetch(url,{...init,headers:h,signal:AbortSignal.timeout?.(6e4)}).catch(e => { throw e.name === 'TimeoutError' ? fail('NetworkError',`${name} antwortet nicht.`) : e; }); if (r.ok) return r;
  if (r.status === 401) { verwerfen(); if (!tries) return call(url,init,1); throw fail('NotAllowedError',`Die Anmeldung bei ${name} ist abgelaufen.`); }
  const t = await r.text(), eigen = deute(r.status,t);
  if ((r.status === 429 || r.status === 503 || eigen === 'warten') && tries < 4) { await wait(Math.min(+r.headers.get('Retry-After') || 2,30)*1000); return call(url,init,tries+2); }
  if (r.status === 404) throw fail('NotFoundError','Nicht gefunden'); if (r.status === 409 || r.status === 412) throw fail('ConflictError','Datei wurde inzwischen geändert');
  throw new Error(eigen && eigen !== 'warten' ? eigen : `${name} antwortet gerade nicht richtig (Fehler ${r.status}). Versuch es in ein paar Minuten nochmals.`);
};
