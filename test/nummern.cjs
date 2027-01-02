// Positionsnummern über mehrere Geräte: gleiche Nummern, keine doppelten, Ruhe nach dem Abgleich
require('esbuild').buildSync({entryPoints:[__dirname+'/../src/core.js'],bundle:true,format:'cjs',outfile:'/tmp/rechnungstool-core.cjs',logLevel:'error'});
const {merge,empty,remember,forget,itemList,setzeNummer,finde}=require('/tmp/rechnungstool-core.cjs');let f=0;const ok=(n,v,z='')=>{console.log((v?'ok ':'FEHLER ')+n,v?'':z);if(!v)f=1};
const mk=()=>Object.assign(empty(),{settings:{firma:'Musterfirma',updated:1}}),c=x=>structuredClone(x),l=d=>itemList(d).map(p=>p.nr+p.text).join(' '),w=()=>new Promise(r=>setTimeout(r,5));
(async()=>{const A=mk(),B=mk();remember(A,{text:'a',preis:'1'},1);remember(A,{text:'b',preis:'1'},1);merge(B,c(A));ok('Übernommen',l(B)==='1a 2b',l(B));
await w();remember(A,{text:'c',preis:'1'},9);await w();remember(B,{text:'d',preis:'1'},9);await w();setzeNummer(B,'a','2x');
for(let i=0;i<3;i++){merge(A,c(B));merge(B,c(A))}ok('Zwei Geräte vergeben dieselbe Nummer',l(A)==='2b 2xa 3c 4d'&&l(A)===l(B),l(A)+' | '+l(B));ok('Danach Ruhe',!merge(A,c(B))&&!merge(B,c(A)));
forget(A,'b');remember(A,{text:'b',preis:'2'},Date.now(),true);ok('Nummer überlebt Löschen und Rückgängig',/2b/.test(l(A)),l(A));
const alt=c(B);for(const p of Object.values(alt.items)){delete p.nr;delete p.nrAm;delete p.nrHand;p.updated+=5}merge(B,alt);ok('Datei aus älterer Fassung',l(B)==='2b 2xa 3c 4d',l(B));
const P=mk(),Q=mk();for(const t of ['x','y'])remember(P,{text:t,preis:'5'},50);await w();for(const t of ['w','x'])remember(Q,{text:t,preis:'6'},60);merge(P,c(Q));merge(Q,c(P));merge(P,c(Q));ok('Jede Nummer nur einmal',l(P)===l(Q)&&new Set(itemList(P).map(p=>p.nr)).size===3,l(P)+' | '+l(Q));
ok('Genaue Nummer zuerst',finde(B,'3')[0].text==='c');process.exit(f)})();
