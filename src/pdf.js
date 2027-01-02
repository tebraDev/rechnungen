// Schreibt die fertig gelayouteten A4-Seiten als echtes PDF, ohne Zusatzbibliothek: Schrift eingebettet, Text bleibt Text,
// mit Struktur (Titel, Tabelle, Absätze) für Vorleseprogramme und zum Kopieren
import {schriften, schriftBereit} from './beleg.js';
const FAMILIE = ['Beleg,Arial,sans-serif','"Dokument Sans",Arial,sans-serif'];
const f = n => (Math.round(n*1000)/1000).toString();
const rgb = c => { const m = c.match(/[\d.]+/g) || [0,0,0]; return m.length > 3 && +m[3] === 0 ? null : m.slice(0,3).map(v => f(v/255)).join(' '); };
const ctx = document.createElement('canvas').getContext('2d');
const hex4 = n => n.toString(16).padStart(4,'0');
const str = s => '<FEFF' + Array.from({length:s.length},(_,i) => hex4(s.charCodeAt(i))).join('') + '>';
const enc = new TextEncoder();
async function deflate(bytes){ return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); }
const jpeg = cv => Uint8Array.from(atob(cv.toDataURL('image/jpeg',.95).split(',')[1]), c => c.charCodeAt(0));
// Logos verlustfrei, damit Kanten sauber bleiben; grosse Fotos als JPEG
async function bild(cv){
  const d = cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data, b = new Uint8Array(cv.width*cv.height*3);
  for (let i = 0, j = 0; i < d.length; i += 4) { b[j++] = d[i]; b[j++] = d[i+1]; b[j++] = d[i+2]; }
  const z = await deflate(b), roh = z.length < 150000, data = roh ? z : jpeg(cv);
  return {head:`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/${roh ? 'FlateDecode' : 'DCTDecode'}/Length ${data.length}>>`,data};
}
const leinwand = (w,h) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,cv.width,cv.height); return [cv,g]; };

export async function toPdf(box,title,author = '',sprache = 'de-CH'){
  await schriftBereit; const F = schriften(), benutzt = F.map(() => new Map()), images = [], cache = new Map(), pages = [];
  const image = (key,cv) => { if (!cache.has(key)) { cache.set(key,images.length); images.push(cv); } return cache.get(key); };
  // Strukturbaum
  const wurzel = {typ:'Document',kinder:[]}, baum = new Map();
  const TAGS = {H1:'H1',H2:'H2',TABLE:'Table',TR:'TR',TH:'TH',TD:'TD',IMG:'Figure'};
  const knoten = (el,typ,eltern = wurzel,alt) => { let k = baum.get(el); if (!k) { k = {typ,kinder:[],alt}; baum.set(el,k); eltern.kinder.push(k); } return k; };
  const tabelle = t => { if (!baum.has(t)) { const k = knoten(t,'Table'); for (const r of t.rows) { const z = knoten(r,'TR',k); for (const c of r.cells) knoten(c,TAGS[c.tagName],z); } } };
  const zuKnoten = el => {
    if (el.closest('footer,.fort')) return null;
    const zelle = el.closest('td,th'); if (zelle) { tabelle(zelle.closest('table')); return baum.get(zelle); }
    const b = el.closest('h1,h2,p,svg text,.meta>div') || el.closest('div') || el; return knoten(b,TAGS[b.tagName] || 'P');
  };

  for (const [pi,page] of [...box.querySelectorAll('.page')].entries()) {
    const o = page.getBoundingClientRect(), k = 595.276/o.width, H = 841.89, out = [], mc = [], links = []; const px = x => f((x-o.left)*k), py = y => f(H-(y-o.top)*k);
    let offen; // laufender Abschnitt: Knoten oder null für Beiwerk (Linien, Fusszeile)
    const abschnitt = n => { if (n === offen) return; if (offen !== undefined) out.push('EMC'); offen = n; if (n === undefined) return;
      if (n) { out.push(`/${n.typ} <</MCID ${mc.length}>> BDC`); n.kinder.push({mcid:mc.length,page:pi}); mc.push(n); } else out.push('/Artifact BMC'); };
    const pic = (i,x,y,w,h) => out.push(`q ${f(w*k)} 0 0 ${f(h*k)} ${px(x)} ${py(y+h)} cm /I${i} Do Q`);
    // Eine Zeile: jedes Zeichen kommt dorthin, wo der Browser es gemessen hat (Unterschneidung und Laufweite inbegriffen)
    const zeile = (l,base,size,bold,c,qr = 0) => { // qr = 1: Schrift des Zahlteils
      const nr = qr*2 + +bold, font = F[nr], used = benutzt[nr], gl = z => font.glyphe(z.codePointAt(0)); let tj = [], run = '', start = 0, pen = 0;
      const satz = () => { if (run) tj.push(`<${run}>`); run = ''; }, flush = () => { satz(); if (tj.length) out.push(`BT ${c} rg /F${nr} ${f(size*k)} Tf ${px(start)} ${py(base)} Td [${tj.join('')}] TJ ET`); tj = []; };
      for (let i = 0; i < l.length; i++) {
        const {c:z,x} = l[i], g = gl(z);
        if (!g) { // Zeichen, die der Schrift fehlen (z. B. Emoji oder kyrillisch), zusammen als Bild mit Text dahinter
          flush(); let s = z, x2 = l[i].x2, x1 = x; while (i+1 < l.length && !gl(l[i+1].c)) { i++; s += l[i].c; x1 = Math.min(x1,l[i].x); x2 = Math.max(x2,l[i].x2); }
          const q = 6, [cv,cg] = leinwand((x2-x1)*q+2,size*q*1.3); cg.font = `${bold ? 'bold ' : ''}${size*q}px ${FAMILIE[qr]}`; cg.fillStyle = `rgb(${c.split(' ').map(v => Math.round(v*255)).join()})`; cg.fillText(s,0,size*q);
          out.push(`/Span <</ActualText ${str(s)}>> BDC`); pic(image(['t',qr,s,size,bold,c].join('|'),cv),x1,base-size,cv.width/q,cv.height/q); out.push('EMC'); continue;
        }
        if (!run && !tj.length) start = pen = x; else if (Math.abs(x-pen) > .03) { satz(); tj.push(f((pen-x)/size*1000)); pen = x; }
        run += hex4(g); if (!used.has(g)) used.set(g,z); pen += font.breite(g)*size/1000;
      }
      if (run) { run += hex4(gl(' ')); used.set(gl(' '),' '); } // Leerschlag am Zeilenende, damit beim Kopieren und Vorlesen keine Wörter zusammenkleben
      flush();
    };
    abschnitt(null);
    for (const el of page.querySelectorAll('*')) {
      if (el.closest('svg')) continue; const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      for (const [side,y] of [['Top',r.top],['Bottom',r.bottom]]) { const w = parseFloat(cs[`border${side}Width`]), st = cs[`border${side}Style`]; if (!w || st === 'none' || st === 'hidden') continue; const c = rgb(cs[`border${side}Color`]), yy = y + (side === 'Top' ? w/2 : -w/2);
        if (c) out.push(`q ${c} RG ${f(w*k)} w ${st === 'dashed' ? '[3 3] 0 d ' : ''}${px(r.left)} ${py(yy)} m ${px(r.right)} ${py(yy)} l S Q`); }
    }
    const tw = document.createTreeWalker(page,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT), range = document.createRange();
    for (let n; n = tw.nextNode();) {
      if (n.nodeType === 1) {
        if (n.tagName === 'IMG' && n.naturalWidth) {
          const r = n.getBoundingClientRect(), z = Math.min(1,1500/n.naturalWidth), [cv,g] = leinwand(n.naturalWidth*z,n.naturalHeight*z); g.drawImage(n,0,0,cv.width,cv.height);
          abschnitt(knoten(n,'Figure',wurzel,n.alt || 'Logo')); pic(image('img'+n.src,cv),r.left,r.top,r.width,r.height);
        } else if (n.tagName.toLowerCase() === 'svg' && !n.parentElement.closest('svg')) einzahlungsschein(n);
        continue;
      }
      const el = n.parentElement; if (el.closest('svg') || !n.data.trim()) continue;
      const cs = getComputedStyle(el), size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 600, c = rgb(cs.color), href = el.closest('[data-link]')?.dataset.link;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const m = ctx.measureText('x'), a = m.fontBoundingBoxAscent/(m.fontBoundingBoxAscent+m.fontBoundingBoxDescent);
      abschnitt(zuKnoten(el)); let l = [], top = null, hoch = 0;
      const flush = () => { while (l.length && l.at(-1).c === ' ') l.pop(); if (l.length) { zeile(l,top+hoch*a,size,bold,c); if (href) links.push([href,l[0].x,top,l.at(-1).x2,top+hoch]); } l = []; };
      for (let i = 0; i < n.data.length;) {
        const z = String.fromCodePoint(n.data.codePointAt(i)); range.setStart(n,i); range.setEnd(n,i += z.length); const r = range.getClientRects()[0], leer = /\s/.test(z) && z !== '\u00a0'; if (!r || !r.width) continue;
        if (leer && !l.length) continue; if (!leer && (top === null || Math.abs(r.top-top) > size*.5)) { flush(); top = r.top; hoch = r.height; } l.push({c:leer ? ' ' : z,x:r.left,x2:r.right});
      }
      flush();
    }
    function einzahlungsschein(svg){ // Vorgabe der Banken: nur Rechtecke, Linien und Text
      const lage = el => { const M = el.getScreenCTM(); return [M,(x,y) => [M.a*x+M.e, M.d*y+M.f]]; };
      abschnitt(knoten(svg,'Figure',wurzel,'Swiss QR Code für die Zahlung'));
      for (const el of svg.querySelectorAll('rect')) { const [M,P] = lage(el), [x,y] = P(el.x.baseVal.value,el.y.baseVal.value), w = el.width.baseVal.value*M.a+.02, h = el.height.baseVal.value*M.d+.02, c = rgb(getComputedStyle(el).fill); if (c) out.push(`${c} rg ${px(x)} ${py(y+h)} ${f(w*k)} ${f(h*k)} re f`); }
      abschnitt(null);
      for (const el of svg.querySelectorAll('line')) { const [M,P] = lage(el), [x1,y1] = P(el.x1.baseVal.value,el.y1.baseVal.value), [x2,y2] = P(el.x2.baseVal.value,el.y2.baseVal.value), cs = getComputedStyle(el); out.push(`q 0 0 0 RG ${f(parseFloat(cs.strokeWidth)*M.a*k)} w ${cs.strokeDasharray !== 'none' ? '[2.2 2.2] 0 d ' : ''}${px(x1)} ${py(y1)} m ${px(x2)} ${py(y2)} l S Q`); }
      for (const t of svg.querySelectorAll('text')) for (const s of t.querySelector('tspan') ? t.querySelectorAll('tspan') : [t]) {
        const [M,P] = lage(s), cs = getComputedStyle(s), l = []; let base = 0, i = 0; abschnitt(knoten(s,'P'));
        for (const z of s.textContent) { if (i >= s.getNumberOfChars()) break; const p = s.getStartPositionOfChar(i), q = s.getEndPositionOfChar(i), [x,y] = P(p.x,p.y); if (!l.length) base = y; l.push({c:z,x,x2:P(q.x,q.y)[0]}); i += z.length; }
        if (l.length) zeile(l,base,parseFloat(cs.fontSize)*M.a,+cs.fontWeight >= 600,'0 0 0',1);
      }
    }
    abschnitt(undefined);
    pages.push({s:await deflate(enc.encode(out.join('\n'))), mc, links:links.map(([u,x1,y1,x2,y2]) => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${px(x1)} ${py(y2)} ${px(x2)} ${py(y1)}]/A<</S/URI/URI(${encodeURI(u).replace(/[()\\]/g,'\\$&')})>>>>`)});
  }

  // Datei zusammensetzen. Nummern werden zuerst vergeben, weil Seiten und Struktur gegenseitig aufeinander verweisen
  const parts = [], off = []; let len = 0, letzte = 0; const neu = () => ++letzte;
  const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); len += b.length; };
  const obj = (n,head,stream) => { off[n] = len; put(`${n} 0 obj\n${head}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); return n; };
  const datenObj = async (extra,text) => { const z = await deflate(enc.encode(text)); return obj(neu(),`<<${extra}/Filter/FlateDecode/Length ${z.length}>>`,z); };
  const katalog = neu(), liste = neu(), info = neu(), struktur = neu(), eltern = neu(); for (const p of pages) p.n = neu();
  put('%PDF-1.7\n'); put(new Uint8Array([37,226,227,207,211,10]));
  const fonts = [];
  for (const [i,x] of F.entries()) {
    if (!benutzt[i].size) continue;
    const g = [...benutzt[i]].sort((a,b) => a[0]-b[0]), z = x.z ||= await deflate(x.bytes), datei = obj(neu(),`<</Filter/FlateDecode/Length ${z.length}/Length1 ${x.bytes.length}>>`,z);
    const zeichen = []; for (let j = 0; j < g.length; j += 100) { const t = g.slice(j,j+100); zeichen.push(`${t.length} beginbfchar\n${t.map(([n,z]) => `<${hex4(n)}> <${[...Array(z.length)].map((_,q) => hex4(z.charCodeAt(q))).join('')}>`).join('\n')}\nendbfchar`); }
    const uni = await datenObj('',`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo <</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${zeichen.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`);
    const desc = obj(neu(),`<</Type/FontDescriptor/FontName/${x.name}/Flags 32/FontBBox[${x.masse.kasten.join(' ')}]/ItalicAngle 0/Ascent ${x.masse.auf}/Descent ${x.masse.ab}/CapHeight 728/StemV ${i % 2 ? 130 : 80}/FontFile2 ${datei} 0 R>>`);
    const cid = obj(neu(),`<</Type/Font/Subtype/CIDFontType2/BaseFont/${x.name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${desc} 0 R/CIDToGIDMap/Identity/DW 0/W[${g.map(([n]) => `${n}[${f(x.breite(n))}]`).join('')}]>>`);
    fonts.push(`/F${i} ${obj(neu(),`<</Type/Font/Subtype/Type0/BaseFont/${x.name}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${uni} 0 R>>`)} 0 R`);
  }
  const bilder = []; for (const cv of images) { const b = await bild(cv); bilder.push(obj(neu(),b.head,b.data)); }
  const mittel = `<</Font<<${fonts.join('')}>>/XObject<<${bilder.map((n,i) => `/I${i} ${n} 0 R`).join('')}>>>>`;
  const nummeriere = k => { k.n = neu(); k.kinder.forEach(x => x.typ && nummeriere(x)); }; nummeriere(wurzel);
  const schreibe = (k,p) => { obj(k.n,`<</Type/StructElem/S/${k.typ}/P ${p} 0 R${k.alt ? `/Alt ${str(k.alt)}` : ''}${k.typ === 'TH' ? '/A<</O/Table/Scope/Column>>' : ''}/K[${k.kinder.map(x => x.typ ? `${x.n} 0 R` : `<</Type/MCR/Pg ${pages[x.page].n} 0 R/MCID ${x.mcid}>>`).join(' ')}]>>`); k.kinder.forEach(x => x.typ && schreibe(x,k.n)); }; schreibe(wurzel,struktur);
  obj(struktur,`<</Type/StructTreeRoot/K ${wurzel.n} 0 R/ParentTree ${eltern} 0 R/ParentTreeNextKey ${pages.length}>>`);
  obj(eltern,`<</Nums[${pages.map((p,i) => `${i}[${p.mc.map(k => `${k.n} 0 R`).join(' ')}]`).join(' ')}]>>`);
  for (const [i,p] of pages.entries()) { const inhalt = obj(neu(),`<</Filter/FlateDecode/Length ${p.s.length}>>`,p.s); obj(p.n,`<</Type/Page/Parent ${liste} 0 R/MediaBox[0 0 595.276 841.89]/Contents ${inhalt} 0 R/Resources${mittel}/StructParents ${i}/Tabs/S${p.links.length ? `/Annots[${p.links.join('')}]` : ''}>>`); }
  obj(katalog,`<</Type/Catalog/Pages ${liste} 0 R/Lang(${sprache})/MarkInfo<</Marked true>>/StructTreeRoot ${struktur} 0 R/ViewerPreferences<</DisplayDocTitle true/PrintScaling/None>>>>`);
  obj(liste,`<</Type/Pages/Count ${pages.length}/Kids[${pages.map(p => `${p.n} 0 R`).join(' ')}]>>`);
  obj(info,`<</Title ${str(title)}${author ? `/Author ${str(author)}` : ''}/Producer(Rechnungstool)/CreationDate(D:${new Date().toISOString().slice(0,19).replace(/\D/g,'')}Z)>>`);
  const x = len; put(`xref\n0 ${letzte+1}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${letzte+1}/Root ${katalog} 0 R/Info ${info} 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
