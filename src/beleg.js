// Schrift der Dokumente: Inter mit gleich breiten Ziffern (src/schrift/beleg.py). Bildschirm und PDF nutzen dieselbe Datei,
// darum stimmen die Zeichenbreiten auf jedem Gerät, auch wenn dort kein Arial installiert ist.
import normal from './schrift/Beleg-Regular.ttf'; import fett from './schrift/Beleg-SemiBold.ttf';
// Nur für den QR-Zahlteil: Liberation Sans (umbenannt und gekürzt), von der Norm erlaubt und gleich breit wie Arial
import qr from './schrift/DokumentSans-Regular.ttf'; import qrFett from './schrift/DokumentSans-Bold.ttf';
const laden = [[normal,'400','Beleg'],[fett,'600','Beleg'],[qr,'400','Dokument Sans'],[qrFett,'700','Dokument Sans']].map(([b,weight,name]) => { const f = new FontFace(name,b,{weight}); document.fonts.add(f); return f.load(); });
export const schriftBereit = Promise.all(laden);
// Liest aus der TrueType-Datei, was das PDF braucht: Zeichen zu Glyphe, Breiten und Masse
function lies(bytes,name){
  const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), t = {}, u = o => v.getUint16(o), i = o => v.getInt16(o);
  for (let n = 0; n < u(4); n++) { const o = 12+n*16; t[String.fromCharCode(...bytes.subarray(o,o+4))] = v.getUint32(o+8); }
  const em = u(t.head+18), z = n => Math.round(n*1000/em), lang = u(t.hhea+34), breite = g => v.getUint16(t.hmtx+Math.min(g,lang-1)*4)*1000/em;
  let c = 0; for (let n = 0; n < u(t.cmap+2); n++) { const o = t.cmap+v.getUint32(t.cmap+8+n*8); if (u(o) === 4) c = o; }
  const m = new Map(), k = u(c+6)/2; for (let s = 0; s < k; s++) { const ende = u(c+14+s*2), start = u(c+16+k*2+s*2), d = u(c+16+k*4+s*2), ro = c+16+k*6+s*2, r = u(ro);
    for (let x = start; x <= ende && x < 0xffff; x++) { const g = r ? u(ro+r+(x-start)*2) : x, y = r && !g ? 0 : (g+d) & 0xffff; if (y) m.set(x,y); } }
  return {name, bytes, breite, glyphe:x => m.get(x) || m.get({0x2011:0x2D,0x202F:0x20,0x2009:0x20}[x]) || 0, masse:{kasten:[0,2,4,6].map(o => z(i(t.head+36+o))), auf:z(i(t.hhea+4)), ab:z(i(t.hhea+6))}};
}
let gelesen; export const schriften = () => gelesen ||= [lies(normal,'Beleg-Regular'),lies(fett,'Beleg-SemiBold'),lies(qr,'DokumentSans-Regular'),lies(qrFett,'DokumentSans-Bold')];
