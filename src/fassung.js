// Welche Fassung des Tools läuft hier, und gibt es unter derselben Adresse eine neuere?
import {LOC} from './sprache.js';
import {web, adresse} from './anmeldung.js';
const lies = t => (t.match(/<meta name="fassung" content="([^"]*)"/)?.[1] || '').split(' ');
const [version,zeit,kennung] = (document.querySelector('meta[name=fassung]')?.content || '').split(' ');
export const text = () => `Version ${version}, erstellt am ${new Date(zeit).toLocaleString(LOC,{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}, Build ${kennung}`;
const neuer = (a,b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let zuletzt = 0;
// Höchstens alle 10 Minuten, ausser «sofort». Gibt die neuere Version zurück, '' wenn es keine gibt, null ohne Antwort.
export async function pruefe(sofort){
  if (DEMO || !web || !sofort && Date.now() - zuletzt < 6e5) return ''; zuletzt = Date.now();
  try { const r = await fetch(location.pathname,{cache:'no-cache',signal:AbortSignal.timeout?.(2e4)}); if (!r.ok) throw r; const t = await r.text(), v = lies(t)[0]; if (!/^\d+\.\d+\.\d+$/.test(v) || !neuer(v,version)) return '';
    // Die installierte App (webseite/sw.js) öffnet beim Neuladen sicher diese Fassung, auch bei langsamem Internet
    if (navigator.serviceWorker?.controller) try { await (await caches.open('rechnungstool')).put(adresse(),new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}})); } catch {}
    return v; } catch { zuletzt = 0; return null; }
}
