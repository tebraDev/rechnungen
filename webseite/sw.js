// Damit das Tool als App auch ohne Internet startet. Zwischengespeichert wird nur die leere Seite des Tools, nie Rechnungen oder Kunden.
// Mit Internet gilt immer die neuste Fassung: Eine alte könnte neuere Daten nicht richtig lesen. Die Kopie kommt nur zum Zug,
// wenn die Webseite nicht oder nicht innert 4 Sekunden antwortet. Dann holt der Browser die neue Fassung im Hintergrund fertig.
const ABLAGE = 'rechnungstool', TOOL = new URL('./',self.location).href;
async function holen(){ const r = await fetch(TOOL,{cache:'no-cache'}); if (r.ok) try { await (await caches.open(ABLAGE)).put(TOOL,r.clone()); } catch {} return r; } // Speicher voll: dann eben ohne Kopie
self.addEventListener('install', e => e.waitUntil(holen().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  // Nur das Öffnen des Tools selbst. Demo, Hilfe, Google Drive, Dropbox und alles andere gehen unverändert ins Netz.
  const u = new URL(e.request.url); if (e.request.mode !== 'navigate' || e.request.method !== 'GET' || ![TOOL,TOOL+'index.html'].includes(u.origin+u.pathname)) return;
  const netz = holen(); e.waitUntil(netz.catch(() => {}));
  e.respondWith((async () => { const da = await caches.match(TOOL,{cacheName:ABLAGE}).catch(() => null); if (!da) return netz;
    const r = await Promise.race([netz.catch(() => null), new Promise(f => setTimeout(f,4000,null))]); return r?.ok ? r : da; })());
});
