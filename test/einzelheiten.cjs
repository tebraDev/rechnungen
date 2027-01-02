// Leistungen ohne Angaben zu einem Auftrag: erkennen, Zeilenfeld, Druck, Aufräumen, Rückgängig
const APP=require('url').pathToFileURL(require('path').resolve('dist/rechnungstool.html')).href,fs=require('fs');fs.mkdirSync('test/out/shots',{recursive:true});
const {seed,fixture}=require('./musterfirma.cjs'),{chromium}=require('playwright');
const ok=(n,v,z='')=>{console.log((v?'ok  ':'FEHLER ')+n,v?'':z);if(!v)process.exitCode=1};
require('esbuild').buildSync({stdin:{contents:"export * from './src/einzelheiten.js'",resolveDir:__dirname+'/..'},bundle:true,format:'cjs',outfile:'/tmp/rechnungstool-einzelheiten.cjs',logLevel:'error'});
const E=require('/tmp/rechnungstool-einzelheiten.cjs');
ok('Produktangaben bleiben',E.katalogText('Zylinder Kaba 8 Rund\nInkl. 3 Schlüssel')==='Zylinder Kaba 8 Rund\nInkl. 3 Schlüssel'&&E.katalogText('Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel')==='Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel'&&E.katalogText('Neue Spezialposition\nMit Detail')==='Neue Spezialposition\nMit Detail');
ok('Name und Adresse fallen weg',E.katalogText('Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel',['Lea Beispiel'])==='Schilder 3-er Set 1-zeilig graviert');
ok('Türangabe fällt weg, Mass der Leistung bleibt',E.katalogText('Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel\nHaupttüre 3F - 55mm')==='Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel');
const klar=E.teilen('Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel',['Lea Beispiel']);
ok('Klare Trennung',klar.klar&&klar.text==='Schilder 3-er Set 1-zeilig graviert'&&klar.zusatz==='Seeweg 10\nLea Beispiel',JSON.stringify(klar));
const gemischt=E.teilen('Zylinder Kaba 8 Rund\nHaupttüre 3F - 55mm\nInkl. 3 Schlüssel');
ok('Unklare Trennung lässt den Text',!gemischt.klar&&gemischt.text.includes('Haupttüre')&&!gemischt.zusatz,JSON.stringify(gemischt));
ok('Drucktext setzt beides zusammen',E.zeilenText({text:'Zylinder',zusatz:'Haupttüre 3F - 55mm'})==='Zylinder\nHaupttüre 3F - 55mm');
(async()=>{
  const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage();
  p.setDefaultTimeout(8000);p.on('pageerror',e=>ok('Seitenfehler '+e.message,false));
  const F=fixture(),key=t=>t.trim().toLowerCase().replace(/\s+/g,' ');
  F.items=Object.fromEntries([
    ['Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel','54.00','1'],
    ['Zylinder Kaba 8 Rund\nInkl. 3 Schlüssel','80.00','2'],
    ['Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel\nHaupttüre 3F - 55mm','240.00','3']
  ].map(([text,preis,nr])=>[key(text),{text,preis,nr,updated:1}]));
  F.kunden=[{id:'k1',name:'Lea Beispiel',zusatz:'',strasse:'Seeweg',nr:'10',postfach:'',plz:'6005',ort:'Musterlingen',land:'CH',updated:1}];
  F.docs[0].pos=[{text:'Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel',menge:'1',preis:'54.00'}];
  const alt=JSON.stringify(F.docs[0].pos);
  await p.goto(APP);await p.evaluate(x=>{localStorage.rechnungstool=JSON.stringify(x);localStorage['rechnungstool-skip']='1'},F);await p.reload();await p.waitForSelector('#bar:not([hidden])');
  if (await p.locator('#bar [data-nav=positionen]').isVisible()) await p.click('#bar [data-nav=positionen]'); else { await p.click('#bar [data-mehr]'); await p.click('dialog button:has-text("Leistungen")'); }
  await p.waitForSelector('[data-aufraeumen]');
  ok('Knopf steht unter Leistungen',await p.locator('[data-aufraeumen]').isVisible());
  await p.screenshot({path:'test/out/shots/ea1.png'});
  await p.click('[data-aufraeumen]');await p.waitForSelector('dialog[open]');
  const vorschau=await p.innerText('dialog');
  ok('Vorschlag zeigt den bereinigten Text',/Schilder 3-er Set 1-zeilig graviert/.test(await p.inputValue('[data-auf="0"]'))&&/Zylinder Kaba 8 Rund/.test(vorschau)&&!/Inkl. 3 Schlüssel/.test(await p.$$eval('[data-auf]',l=>l.map(t=>t.value).join('\n')).then(t=>t.includes('Seeweg')?'Seeweg':'')));
  ok('Produktleistung ohne Auftrag fehlt in der Vorschau',(await p.locator('[data-auf]').count())===2,await p.locator('[data-auf]').count());
  await p.screenshot({path:'test/out/shots/ea2.png'});
  await p.click('dialog [data-close]');ok('Ohne Bestätigung bleibt die Liste',Object.values((await p.evaluate(()=>JSON.parse(localStorage.rechnungstool))).items).some(i=>!i.weg&&/Seeweg 10/.test(i.text)));
  await p.click('[data-aufraeumen]');await p.click('dialog [data-ja]');await p.waitForTimeout(200);
  const D=()=>p.evaluate(()=>JSON.parse(localStorage.rechnungstool));
  let d=await D(),texte=Object.values(d.items).filter(i=>!i.weg).map(i=>i.text).sort();
  ok('Nach Bestätigung sind die Leistungen bereinigt',texte.includes('Schilder 3-er Set 1-zeilig graviert')&&texte.includes('Zylinder Kaba 8 Rund\n42.5/72.5/115 mm\nInkl. 10 Schlüssel')&&texte.includes('Zylinder Kaba 8 Rund\nInkl. 3 Schlüssel')&&!texte.some(t=>/Seeweg|Haupttüre|Lea Beispiel/.test(t)),texte.join(' | '));
  ok('Rechnung bleibt unverändert',JSON.stringify(d.docs[0].pos)===alt,JSON.stringify(d.docs[0].pos));
  await p.click('#toast button:has-text("Rückgängig")');d=await D();
  ok('Rückgängig bringt die alten Texte',Object.values(d.items).some(i=>!i.weg&&i.text==='Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel'));
  await p.click('#bar [data-nav=positionen]').catch(()=>{});
  if (await p.locator('#bar nav [data-nav=docs]').isVisible()) await p.click('#bar nav [data-nav=docs]'); else { await p.click('#bar [data-mehr]'); await p.click('dialog button:has-text("Dokumente")'); }
  await p.click('[data-new=rechnung]');
  await p.fill('[data-f="kunde.name"]','Lea Beispiel');await p.fill('[data-f="kunde.plz"]','6005');await p.fill('[data-f="kunde.ort"]','Musterlingen');
  await p.fill('[data-p="0.text"]','Schilder 3-er Set 1-zeilig graviert\nSeeweg 10\nLea Beispiel');
  await p.fill('[data-p="0.preis"]','54');
  ok('Hinweis an der Zeile, Text bleibt stehen',/gehören ins Feld darunter/.test(await p.innerText('.p'))&&(await p.inputValue('[data-p="0.text"]')).includes('Seeweg 10'));
  await p.fill('[data-p="0.text"]','Schilder 3-er Set 1-zeilig graviert');
  await p.fill('[data-p="0.zusatz"]','Seeweg 10\nLea Beispiel');
  await p.click('.foot [data-sichern]');await p.waitForTimeout(300);
  if(await p.locator('dialog [data-trotz]').count()) await p.click('dialog [data-trotz]');
  await p.waitForTimeout(300);d=await D();
  const neu=d.docs.find(x=>x.kunde.name==='Lea Beispiel'&&x.id!==F.docs[0].id);
  ok('Neue Rechnung speichert die Angaben an der Zeile',neu&&neu.pos[0].text==='Schilder 3-er Set 1-zeilig graviert'&&neu.pos[0].zusatz==='Seeweg 10\nLea Beispiel',JSON.stringify(neu&&neu.pos));
  ok('Speichern legt keine neue Leistung mit Auftragsangaben an',Object.values(d.items).filter(i=>!i.weg&&/Seeweg 10/.test(i.text)).length===1,Object.values(d.items).filter(i=>!i.weg).map(i=>i.text).join(' | '));
  if (await p.locator('.head .zur').count()) await p.click('.head .zur');
  if (await p.locator('dialog[open]').count()) await p.keyboard.press('Escape');
  if (await p.locator('#bar [data-nav=positionen]').isVisible()) await p.click('#bar [data-nav=positionen]'); else { await p.click('#bar [data-mehr]'); await p.click('dialog button:has-text("Leistungen")'); }
  await p.click('[data-aufraeumen]'); if (await p.locator('dialog [data-ja]').count()) await p.click('dialog [data-ja]');
  await p.waitForTimeout(200);await p.reload();await p.waitForTimeout(400);
  d=await D();
  ok('Alte Rechnungstexte kommen nicht als neue Leistungen zurück',!Object.values(d.items).some(i=>!i.weg&&/Seeweg 10|Haupttüre/.test(i.text)),Object.values(d.items).filter(i=>!i.weg).map(i=>i.text).join(' | '));
  ok('Rechnungstext der alten Rechnung bleibt',JSON.stringify(d.docs.find(x=>x.nr==='26-0142').pos)===alt);
  await b.close();
})().catch(e=>{console.log('FEHLER',e.message);process.exit(1)});
