// Alle Tests laufen am 31. Dezember 2026: Die Demo rechnet ihre Daten und Nummern vom heutigen Tag aus.
// Die Uhr läuft normal weiter, nur der Tag ist versetzt. Eingebunden mit node -r ./test/uhr.cjs
const {chromium} = require('playwright'), start = chromium.launch.bind(chromium), versatz = Date.UTC(2026,11,31,11) - Date.now();
chromium.launch = async (...a) => { const b = await start(...a), neu = b.newContext.bind(b);
  // Die Tests sind deutsch, darum ist auch der Browser deutsch. test/sprache.cjs stellt ihn auf Englisch
  b.newContext = async (o = {}) => { const c = await neu({locale:'de-CH',...o}); await c.addInitScript(v => { const D = Date; globalThis.Date = class extends D { constructor(...x){ x.length ? super(...x) : super(D.now() + v); } static now(){ return D.now() + v; } }; },versatz); return c; }; return b; };
// Auch der Test selbst und die nachgestellten Dienste rechnen mit dieser Uhr
{ const D = Date; globalThis.Date = class extends D { constructor(...x){ x.length ? super(...x) : super(D.now() + versatz); } static now(){ return D.now() + versatz; } }; }
// Die Frage «Ohne Speichern weggehen?» prüft speichern.cjs. In allen anderen Abläufen wird immer gleich gespeichert.
if (!/speichern\.cjs$/.test(process.argv[1] || '')) { const los = chromium.launch;
  const antwort = () => new MutationObserver(() => { const g = document.querySelector('dialog.frage[open]'); if (g && /^(Ohne Speichern weggehen|Leave without saving)\?/.test(g.textContent)) g.querySelector('.pri').click(); }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  chromium.launch = async (...a) => { const b = await los(...a), neu = b.newContext; b.newContext = async o => { const c = await neu(o); await c.addInitScript(antwort); return c; }; const seite = b.newPage.bind(b); b.newPage = async o => { const p = await seite(o); await p.addInitScript(antwort); return p; }; return b; }; }
