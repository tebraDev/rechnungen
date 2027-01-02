// Das Tool als App installieren: Manifest und Service Worker anmelden, und wissen, ob und wie dieses Gerät installieren kann.
// Nur unter der eigenen Webadresse. Als Datei, in der Demo und unter fremden Adressen gibt es nichts zu installieren.
import {web, laden, ablegen} from './anmeldung.js';
import {EN} from './sprache.js';
const KEY = 'rechnungstool-app', TAG = 864e5, ua = navigator.userAgent, conf = () => laden(KEY) || {}, merke = o => ablegen(KEY,{...conf(),...o}); // {installiert, spaeter}
export const geht = !DEMO && web && /\/(index\.html)?$/.test(location.pathname) && 'serviceWorker' in navigator;
// Läuft das Tool gerade als App?
export const alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iP(hone|ad|od)/.test(ua) || /Mac/.test(ua) && navigator.maxTouchPoints > 1, mac = !ios && /Mac OS X.*Version\/(1[7-9]|[2-9]\d)\S* Safari/.test(ua), android = /Android/.test(ua);
// Die App von Safari hat einen eigenen, leeren Speicher. Überall sonst teilt sie ihn mit dem Browser.
export const eigenerSpeicher = ios || mac;
let angebot = null, gewartet = false;
// «knopf»: Der Browser installiert auf einen Tipp. Sonst muss man es selbst im Menü des Browsers tun.
export const weg = () => angebot ? 'knopf' : ios ? 'ios' : mac ? 'mac' : android ? 'android' : 'pc';
// Von sich aus fragen? Nicht, wenn die App schon da ist oder man «Später» gewählt hat.
export const fragen = () => geht && !alsApp && !conf().installiert && Date.now() > (conf().spaeter || 0) && (!!angebot || eigenerSpeicher || android && gewartet);
export const spaeter = () => merke({spaeter:Date.now() + 14*TAG});
// Zeigt das Fenster des Browsers. Jedes Angebot gilt nur einmal, der Browser macht bei Bedarf ein neues.
export async function installieren(){ const a = angebot; angebot = null; await a.prompt(); const {outcome} = await a.userChoice; outcome === 'accepted' ? merke({installiert:true}) : spaeter(); }
// Kurzbefehle beim Symbol der App (langer Druck oder rechte Maustaste) öffnen ?auf=rechnung, offerte, zahlungen oder kunden.
// Der Wunsch wartet in der Sitzung, denn vorher kann noch ein Abgleich, ein Neuladen oder ein Besuch der Anmeldeseite nötig sein.
const KURZ = KEY+'-auf', wunsch = u => { const a = new URL(u,location.href).searchParams.get('auf'); return ['rechnung','offerte','zahlungen','kunden'].includes(a) ? a : ''; };
export function kurzbefehl(){ if (!geht) return ''; try { const [a,zeit] = (sessionStorage.getItem(KURZ) || '').split(' '); sessionStorage.removeItem(KURZ); return Date.now() - zeit < 3e5 ? a : ''; } catch { return ''; } }
export function merkeKurzbefehl(){ const a = geht && wunsch(location.href); if (a) try { sessionStorage.setItem(KURZ,a+' '+Date.now()); history.replaceState(history.state,'',location.pathname); } catch {} return a; }
// Ist das Fenster der App schon offen, holt der Browser es nach vorn, statt ein zweites zu öffnen. Den ersten Start meldet er auch, der ist schon erledigt.
export function beiStart(fn,erster){ if (geht && alsApp && 'launchQueue' in window) launchQueue.setConsumer(p => { const a = p.targetURL && wunsch(p.targetURL); if (!a) return; if (a === erster) { erster = ''; return; } fn(a); }); }
export function start(neu,fertig){
  if (!geht) return;
  const link = (rel,href) => document.head.append(Object.assign(document.createElement('link'),{rel,href}));
  link('manifest',EN ? 'app-en.webmanifest' : 'app.webmanifest'); link('apple-touch-icon','bilder/app-apple.png'); link('icon','bilder/app-192.png');
  navigator.serviceWorker.register('sw.js').catch(() => {}); // ohne ihn läuft alles wie bisher, nur nicht ohne Internet
  // Die App soll ihre Daten nicht verlieren, wenn auf dem Gerät der Platz knapp wird
  if (alsApp) { merke({installiert:true}); navigator.storage?.persist?.().catch(() => {}); return; }
  // Kommt ein Angebot, ist die App nicht (mehr) installiert
  addEventListener('beforeinstallprompt',e => { e.preventDefault(); angebot = e; merke({installiert:false}); neu(); });
  addEventListener('appinstalled',() => { angebot = null; merke({installiert:true}); neu(); fertig(); });
  // Manche Browser am Handy machen nie ein Angebot, dann zeigt das Tool den Weg über das Menü
  if (android) setTimeout(() => { gewartet = true; neu(); },45e3);
}
