// npm install && npm run build: dist/rechnungstool.html und demo/rechnungstool-demo.html (erfundene Daten)
import {build} from 'esbuild'; import fs from 'fs'; import {createHash} from 'crypto'; import {plugin} from './uebersetze.mjs';
for (const o of ['dist','demo']) fs.mkdirSync(o,{recursive:true}); const css = fs.readFileSync('src/style.css','utf8').replace('/*SCHRIFT*/',() => fs.readFileSync('src/schrift/Inter-latin.woff2').toString('base64')), vorlage = fs.readFileSync('src/index.html','utf8');
// Kennungen des Betreibers, im Repo leer. Die Webseite baut mit ihren eigenen (.github/zugaenge-webseite.json), Tests bauen mit erfundenen: node build.mjs <Datei.json> <Zielordner>
const [, , datei = 'zugaenge.json', ziel = ''] = process.argv, zugaenge = JSON.parse(fs.readFileSync(datei,'utf8'));
// Lizenztexte der eingebauten Bausteine müssen in der fertigen Datei stehen
const lizenzen = '<!--\n'+[['Rechnungstool','LICENSE-HINWEIS.txt'],['swissqrbill','node_modules/swissqrbill/LICENSE'],['svg-engine','node_modules/svg-engine/LICENSE'],['Inter, Beleg','src/schrift/OFL.txt'],['Dokument Sans','src/schrift/OFL-DokumentSans.txt']].map(([n,f]) => n+'\n\n'+fs.readFileSync(f,'utf8').trim().replace(/--+/g,'')).join('\n\n')+'\n-->\n';
for (const demo of ziel ? [false] : [false,true]) {
  const r = await build({entryPoints:['src/app.js'],bundle:true,plugins:[plugin],minify:true,write:false,format:'iife',target:'es2022',charset:'utf8',loader:{'.ttf':'binary'},define:{DEMO:String(demo),SPENDEN:JSON.stringify({adresse:JSON.parse(fs.readFileSync('package.json','utf8')).spenden,qr:fs.readFileSync('webseite/bilder/spende.svg','utf8').trim()}),ZUGAENGE:JSON.stringify(zugaenge)}});
  const js = r.outputFiles[0].text.replace(/<\/script/g,'<\\/script'), name = demo ? 'rechnungstool-demo.html' : 'rechnungstool.html';
  // Version, Zeit und Kennung (Fingerabdruck des Inhalts) stehen im Tool unter «Daten» und «Einstellungen»
  const {version} = JSON.parse(fs.readFileSync('package.json','utf8')), kennung = createHash('sha256').update(js+css+vorlage).digest('hex').slice(0,7);
  let html = vorlage.replace('__FASSUNG__',[version,new Date().toISOString().slice(0,16)+'Z',kennung].join(' ')).replace('/*CSS*/',() => css).replace('/*JS*/',() => js) + lizenzen;
  // Die Demo redet mit niemandem: Der Browser sperrt jede Verbindung nach aussen
  if (demo) html = html.replace('<title>Rechnungstool</title>','<title>Rechnungstool Demo</title><meta http-equiv="Content-Security-Policy" content="connect-src data: blob:"><meta name="claude:search" content="Demo eines Rechnungstools auf Deutsch für Schweizer Kleinbetriebe: Rechnungen, Offerten und Lieferscheine erstellen, mit MWST, QR-Einzahlungsschein und Treuhand-Export. Alle Firmen, Kunden und Beträge sind erfunden.">');
  if (ziel) fs.mkdirSync(ziel,{recursive:true}); fs.writeFileSync((ziel ? ziel+'/' : demo ? 'demo/' : 'dist/')+name,html); console.log(name,(html.length/1024|0)+' KB');
}
