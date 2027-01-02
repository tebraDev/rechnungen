// Bondrucker von Epson mit Netzwerkanschluss: Das Tool schickt den Bon direkt an den Drucker (ePOS-Print XML), ohne App und ohne Druckfenster.
import {today, dt} from './core.js';
const NS = 'http://www.epson-pos.com/schemas/2011/03/epos-print', SPALTEN = {80:48, 58:35};
const x = s => s.replace(/[\x00-\x09\x0b-\x1f]/g,'').replace(/[&<>"]/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/\n/g,'&#10;');
// Zeichen, die ein Bondrucker nicht kennt
const einfach = s => s.replace(/[’‘`]/g,"'").replace(/[«»“”„]/g,'"').replace(/×/g,'x').replace(/[–—−]/g,'-').replace(/…/g,'...').replace(/\s+/g,' ').trim();
export function umbruch(t,n){ const aus = []; let z = ''; for (let w of t.split(' ')) { while (w.length > n) { if (z) { aus.push(z); z = ''; } aus.push(w.slice(0,n)); w = w.slice(n); } if (!w) continue; if (z && z.length+1+w.length > n) { aus.push(z); z = w; } else z = z ? z+' '+w : w; } if (z || !aus.length) aus.push(z); return aus; }
// Den Bon aus der Anzeige in Druckzeilen umsetzen: [Text, mitte, fett, hoch]
export function zeilen(el,n){
  const aus = [], mitte = (t,fett,hoch) => umbruch(einfach(t),n).forEach(z => aus.push([z,true,fett,hoch]));
  for (const e of el.children) {
    if (e.matches('.bk')) [...e.children].forEach((k,i) => mitte(k.textContent,!i,!i)); else if (e.matches('hr')) aus.push(['-'.repeat(n)]); else if (e.matches('h4')) mitte(e.textContent,true); else if (e.matches('p')) mitte(e.textContent);
    else if (e.matches('.bz')) { const [l,r] = e.children, rechts = einfach(r.textContent), links = umbruch(einfach([...l.childNodes].filter(k => k.nodeName !== 'SMALL').map(k => k.textContent).join('')),n-rechts.length-1), gross = e.matches('.bt');
      links.forEach((z,i) => aus.push([i ? z : z.padEnd(n-rechts.length)+rechts,false,gross,gross])); for (const k of l.querySelectorAll('small')) umbruch(einfach(k.textContent),n-2).forEach(z => aus.push(['  '+z])); } }
  return aus;
}
export function auftrag(z){ return `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><epos-print xmlns="${NS}"><text lang="de"/>${z.map(([t,m,f,h]) => `<text align="${m ? 'center' : 'left'}" em="${!!f}" width="1" height="${h ? 2 : 1}">${x(t+'\n')}</text>`).join('')}<feed line="1"/><cut type="feed"/></epos-print></s:Body></s:Envelope>`; }
export const adresse = v => { const s = String(v || '').trim().replace(/\/+$/,''); return !s ? '' : /^https?:\/\//i.test(s) ? s : 'http://'+s; };
const GRUND = {EPTR_REC_EMPTY:'Das Papier ist leer. Lege eine neue Rolle ein.', EPTR_COVER_OPEN:'Der Deckel ist offen. Schliesse ihn.', EPTR_AUTOMATICAL:'Der Drucker ist zu heiss oder blockiert. Warte kurz.', EPTR_CUTTER:'Das Messer klemmt. Schalte den Drucker aus und wieder ein.'};
// Schickt den Bon ab. Gibt einen verständlichen Fehler zurück oder nichts, wenn der Drucker ihn gedruckt hat.
export async function sende(wohin,el,breite){
  const z = zeilen(el,SPALTEN[breite] || SPALTEN[80]), ms = Math.min(300000,20000+z.length*100), url = adresse(wohin), lokal = /^http:\/\/(localhost|127\.)/i.test(url) ? 'loopback' : 'local';
  // Der Browser fragt einmal, ob das Tool Geräte im eigenen Netz erreichen darf
  let t; try { const r = await fetch(`${url}/cgi-bin/epos/service.cgi?devid=local_printer&timeout=${ms}`,{method:'POST', headers:{'Content-Type':'text/xml; charset=utf-8', SOAPAction:'""'}, body:auftrag(z), signal:AbortSignal.timeout(ms+5000), ...(/^http:/i.test(url) && {targetAddressSpace:lokal})}); if (!r.ok) throw new Error('HTTP '+r.status); t = await r.text(); }
  catch (e) { return e.name === 'TimeoutError' ? 'Der Drucker hat nicht bestätigt. Schau zuerst nach, ob der Bon schon gedruckt ist.' : 'Ist er eingeschaltet und im gleichen Netz wie dieses Gerät? Stimmt die Adresse in den Einstellungen? Fragt der Browser nach dem Zugriff auf dein Netz, erlaube ihn.'; }
  const a = new DOMParser().parseFromString(t,'text/xml').querySelector('response'); if (/^(true|1)$/.test(a?.getAttribute('success') || '')) return ''; const code = a?.getAttribute('code') || '';
  return GRUND[code] || `Der Drucker meldet einen Fehler. ${code}`.trim();
}
export const testBon = () => `<h4>Testbon</h4><div class="bz"><span>Datum</span><span>${dt(today())}</span></div><hr><p>Umlaute: ä ö ü é à</p><p>Der Drucker ist bereit.</p>`;
