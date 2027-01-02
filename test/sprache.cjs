// Englisch: kein Text ohne Übersetzung, kein deutsches Wort in den Ansichten, Sprache von Tool und Dokument sind unabhängig
const {chromium} = require('playwright'), assert = require('assert'), path = require('path');
const R = 'file://'+path.join(__dirname,'..')+'/', DEMO = R+'demo/rechnungstool-demo.html', TOOL = R+'dist/rechnungstool.html';
const DE = /[«»]|\b(der|die|das|ist|nicht|und|für|mit|von|ohne|Rechnung(en)?|Offerten?|Kunden?|Zahlung(en)?|Datum|Betrag|Menge|Stück|Std|Offen|Bezahlt|Überfällig|Angefangen|Entwurf|Seite|Speichern|Zurück|Abbrechen|Einheit|Treuhand|Nummer|Bezeichnung|Löschen|Ändern|Schliessen|Firma|Strasse|Ort|Grüsse)\b/;
(async () => {
  const {fehlt,texte} = await import('../uebersetze.mjs'); assert.deepEqual(fehlt(),[],'Texte ohne Übersetzung, siehe node uebersetze.mjs');
  const platz = s => [...new Set(s.match(/\{\d+k?\}/g))].map(x => x.replace('k','')).sort().join(); for (const [d,e] of Object.entries(texte().texte)) { assert.equal(platz(d),platz(e),`Platzhalter: ${d}`); assert(!/[«»]|(^|\s)—/.test(e),e); }
  const b = await chromium.launch(), fehler = []; try {
    const c = await b.newContext({locale:'en-GB', viewport:{width:1300,height:900}}), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror',e => fehler.push(e.message));
    const englisch = async was => { await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); const l = await p.evaluate(() => { const a = [], w = document.createTreeWalker(document.body,4); for (let n; n = w.nextNode();) if (!/SCRIPT|STYLE/.test(n.parentElement.tagName) && n.parentElement.getClientRects().length && !n.parentElement.closest('[lang=de]')) a.push(n.data.trim()); document.querySelectorAll('[placeholder],[aria-label]').forEach(e => a.push(e.placeholder || '',e.ariaLabel || '')); document.querySelectorAll('main *').forEach(e => { for (const z of ['::before','::after']) a.push(getComputedStyle(e,z).content); }); return a; });
      // Namen von Menüs im E-Banking und die Sprachwahl bleiben deutsch
      assert.deepEqual(l.filter(t => DE.test(t) && !/^(PostFinance|Raiffeisen|Sprache \/)/.test(t)),[],was); };
    await p.goto(DEMO); await p.waitForSelector('.row.dok'); assert.equal(await p.getAttribute('html','lang'),'en'); await englisch('docs');
    for (const v of ['kunden','positionen','zahlungen','treuhand','daten','set','hilfe']) { await p.click(`[data-nav=${v}]`); await p.waitForSelector('main h2'); await englisch(v); }
    await p.click('#bar [data-nav=kunden]'); await p.click('main [data-nav=import]'); await p.waitForSelector('.bsp'); await englisch('import');
    await p.click('[data-nav=docs]'); await p.click('.row.dok:has(b:text-is("26-0012")) b >> nth=0'); await p.waitForSelector('.view .page'); await englisch('Rechnung');
    assert.match(await p.locator('.view .pages').innerText(),/Invoice 26-0012[\s\S]*Please pay the amount[\s\S]*Kind regards[\s\S]*Payment part/);
    // E-Mail auf Englisch: alle Angaben sind eingesetzt
    await p.click('[data-actions]'); await p.click('dialog >> text=Edit the email first'); await p.waitForSelector('dialog [data-m=betreff]'); assert.equal(await p.inputValue('[data-m=betreff]'),'Invoice 26-0012 from Musterwerk GmbH'); assert.match(await p.inputValue('dialog textarea >> nth=-1'),/invoice 26-0012 dated \d\d\.\d\d\.\d{4}\.\nThe amount of CHF 267\.00 is payable by[\s\S]*Alex Muster\nMusterwerk GmbH/); await englisch('E-Mail'); await p.keyboard.press('Escape');
    // Nur das Dokument auf Deutsch: Papier und Vorgabetexte wechseln, das Tool bleibt englisch. Eigener Text bleibt stehen.
    await p.fill('[data-f=bemerkung]','My own note'); await p.selectOption('[data-f=sprache]','de'); await p.waitForFunction(() => /Rechnung 26-0012/.test(document.querySelector('.view .pages').innerText));
    assert.equal(await p.inputValue('[data-f=schluss]'),'Vielen Dank für Ihren Auftrag.'); assert.equal(await p.inputValue('[data-f=bemerkung]'),'My own note'); assert.match(await p.locator('.head').innerText(),/Invoice 26-0012/);
    // Neues Dokument für denselben Kunden: gleiche Sprache wie sein letztes
    await p.selectOption('[data-f=sprache]','en'); await p.waitForFunction(() => /Invoice 26-0012/.test(document.querySelector('.view .pages').innerText)); assert.equal(await p.inputValue('[data-f=schluss]'),'Thank you for your order.');
    await c.close();
    // Echtes Tool: englischer Browser, einrichten, E-Mail-Text, dann auf Deutsch umstellen. Daten bleiben.
    const c2 = await b.newContext({locale:'en-US', viewport:{width:390,height:800}}), q = await c2.newPage(); q.setDefaultTimeout(6000); q.on('pageerror',e => fehler.push(e.message));
    await q.goto(TOOL); await q.click('text=Use without an account'); assert.equal(await q.inputValue('[data-n=sprache]'),'en');
    for (const [k,v] of Object.entries({firma:'Sample Ltd',strasse:'Main Street',plz:'6000',ort:'Musterlingen'})) await q.fill(`[data-n=${k}]`,v); await q.click('text=Next'); await q.waitForSelector('text=Write your first invoice');
    const daten = () => q.evaluate(() => JSON.parse(localStorage.getItem('rechnungstool')).settings); assert.equal((await daten()).sprache,'en'); await q.goto(TOOL+'?lang=de'); await q.waitForSelector('text=Dokumente'); assert(!q.url().includes('lang='));
    assert.equal((await daten()).firma,'Sample Ltd'); assert.equal(await q.getAttribute('html','lang'),'de-CH'); await q.reload(); await q.waitForSelector('text=Dokumente');
    await q.click('[data-mehr]'); await q.click('dialog >> text=Einstellungen'); await q.selectOption('[data-tool]','en'); await q.waitForSelector('h2:text-is("Settings")'); assert.equal((await daten()).firma,'Sample Ltd');
    await q.click('[data-tl=de]'); assert.match(await q.inputValue('[data-f=mailTextRechnung]'),/Guten Tag/); await q.click('[data-tl=en]'); assert.match(await q.inputValue('[data-f=mailTextRechnungEn]'),/\{ContactPerson\}/); await c2.close();
    // Wer das Tool vor der Sprachwahl benutzt hat, behält Deutsch, auch mit englischem Browser
    const c3 = await b.newContext({locale:'en-US'}), r = await c3.newPage(); r.setDefaultTimeout(6000); await r.goto(TOOL); await r.evaluate(() => { localStorage.removeItem('rechnungstool-sprache'); localStorage.setItem('rechnungstool','{"docs":[],"settings":{"firma":"Alt GmbH"}}'); }); await r.reload(); await r.waitForSelector('main h2, .setup'); assert.equal(await r.getAttribute('html','lang'),'de-CH'); await c3.close();
    assert.deepEqual(fehler,[]); console.log('sprache ok');
  } catch (e) { console.error(e,fehler); process.exitCode = 1; } finally { await b.close(); }
})();
