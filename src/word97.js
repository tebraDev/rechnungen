// Liest alte Word-Dateien (.doc, Word 97 bis 2003) lokal im Browser und gibt denselben Aufbau wie word/document.xml zurück.
// Aufbau nach [MS-CFB] (Behälter) und [MS-DOC] (Inhalt). Gelesen werden Text und Tabellen, keine Gestaltung.
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
function behaelter(buf){
  const v = new DataView(buf), u = new Uint8Array(buf), ss = 1 << v.getUint16(30,true), ms = 1 << v.getUint16(32,true), je = ss / 4, sek = n => (n + 1) * ss;
  const difat = []; for (let i = 0; i < 109; i++) difat.push(v.getUint32(76+i*4,true));
  for (let s = v.getUint32(68,true), z = v.getUint32(72,true); z > 0 && s < 0xfffffffa; z--) { for (let i = 0; i < je-1; i++) difat.push(v.getUint32(sek(s)+i*4,true)); s = v.getUint32(sek(s)+ss-4,true); }
  const fat = []; for (const f of difat) if (f < 0xfffffffa) for (let i = 0; i < je; i++) fat.push(sek(f)+i*4+4 <= buf.byteLength ? v.getUint32(sek(f)+i*4,true) : 0xffffffff);
  const kette = (s,tab,lies,gr) => { const t = []; for (let n = 0; s < 0xfffffffa && n <= tab.length; n++, s = tab[s] ?? 0xfffffffe) t.push(lies(s)); const out = new Uint8Array(t.length*gr); t.forEach((x,i) => out.set(x,i*gr)); return out; };
  const gross = s => kette(s,fat,n => u.subarray(sek(n),sek(n)+ss),ss), dir = gross(v.getUint32(48,true)), dv = new DataView(dir.buffer), grenze = v.getUint32(56,true);
  const mf = new DataView(gross(v.getUint32(60,true)).buffer), mini = Array.from({length:mf.byteLength/4},(_,i) => mf.getUint32(i*4,true)), teile = {}; let wurzel = null;
  for (let p = 0; p + 128 <= dir.length; p += 128) { const nl = dv.getUint16(p+64,true), art = dir[p+66]; if (nl < 2 || nl > 64) continue; const name = new TextDecoder('utf-16le').decode(dir.subarray(p,p+nl-2)), start = dv.getUint32(p+116,true), len = dv.getUint32(p+120,true);
    if (art === 5) wurzel = gross(start); else if (art === 2 && !(name in teile)) teile[name] = () => (len < grenze ? kette(start,mini,n => wurzel.subarray(n*ms,n*ms+ms),ms) : gross(start)).slice(0,len); }
  return teile;
}
// Nur die Angaben zu Tabellen (und «gelöscht») aus den Eigenschaften eines Absatzes oder einer Zeichenfolge
function absatz(g,daten,e = {}){
  const v = new DataView(g.buffer,g.byteOffset,g.byteLength);
  for (let p = 0; p + 2 < g.length;) { const s = v.getUint16(p,true); p += 2; const a = s >> 13; let n = [1,1,2,4,2,2,0,3][a];
    if (a === 6) { if (s === 0xd608) n = v.getUint16(p,true) + 1; else if (s === 0xc615 && g[p] === 255) break; else n = g[p] + 1; } if (p + n > g.length) break;
    if (s === 0x0800) e.weg = (g[p] & 127) === 1; else if (s === 0x2416) e.inTab = !!g[p]; else if (s === 0x2417) e.zeile = !!g[p]; else if (s === 0x244b) e.zelle = !!g[p]; else if (s === 0x244c) e.zeile = !!g[p]; else if (s === 0x6649) e.tief = v.getInt32(p,true);
    else if (s === 0xd608) { const z = g[p+2]; e.rand = []; for (let i = 0; i <= z && p+5+i*2 <= g.length; i++) e.rand.push(v.getInt16(p+3+i*2,true)); }
    else if ((s === 0x6646 || s === 0x6645) && daten) { const o = v.getUint32(p,true); if (o + 2 <= daten.length) { const l = daten[o] | daten[o+1] << 8; absatz(daten.slice(o+2,o+2+l),null,e); } }
    p += n; }
  return e;
}
export function leseDoc(buf){
  const t = behaelter(buf); if (t.EncryptedPackage) throw new Error('mit einem Passwort geschützt'); if (!t.WordDocument) throw new Error('keine Word-Datei');
  const d = t.WordDocument(), v = new DataView(d.buffer), flags = v.getUint16(10,true); if (v.getUint16(0,true) !== 0xa5ec || v.getUint16(2,true) < 193) throw new Error('Word-Format von vor 1997, bitte in Word als .docx speichern');
  if (flags & 0x100) throw new Error('mit einem Passwort geschützt');
  const tab = t[flags & 0x200 ? '1Table' : '0Table'](), tv = new DataView(tab.buffer), daten = t.Data?.(), ccp = i => v.getUint32(76+i*4,true);
  // Textstücke: Zeichenposition -> Stelle in der Datei
  let p = v.getUint32(418,true); const ende = p + v.getUint32(422,true); while (p < ende && tab[p] === 1) p += 3 + tv.getUint16(p+1,true); if (tab[p] !== 2) throw new Error('nicht lesbar');
  const n = (tv.getUint32(p+1,true) - 4) / 12; p += 5; const stuecke = []; for (let i = 0; i < n; i++) { const a = tv.getUint32(p+i*4,true), b = tv.getUint32(p+i*4+4,true), fc = tv.getUint32(p+(n+1)*4+i*8+2,true), eng = !!(fc & 0x40000000); stuecke.push({a,b,eng,fc:eng ? (fc & 0x3fffffff) / 2 : fc}); }
  // Absatzeigenschaften stehen in Seiten zu 512 Bytes
  const bp = v.getUint32(258,true), bn = (v.getUint32(262,true) - 4) / 8, eig = []; for (let i = 0; i < bn; i++) { const s = (tv.getUint32(bp+(bn+1)*4+i*4,true) & 0x3fffff) * 512, z = d[s+511]; for (let k = 0; k < z; k++) { const b = d[s+(z+1)*4+k*13] * 2; if (!b) continue; let q = s + b, l = d[q] * 2 - 1; q++; if (l < 0) { l = d[q] * 2; q++; } eig.push({von:v.getUint32(s+k*4,true),bis:v.getUint32(s+k*4+4,true),g:d.slice(q+2,q+l)}); } }
  eig.sort((a,b) => a.von - b.von); const eigBei = fc => { let a = 0, b = eig.length - 1; while (a <= b) { const m = (a + b) >> 1, e = eig[m]; if (fc < e.von) b = m - 1; else if (fc >= e.bis) a = m + 1; else return absatz(e.g,daten); } return {}; };
  // Bei «Änderungen nachverfolgen» steht Gelöschtes noch in der Datei, es zählt nicht
  const cp = v.getUint32(250,true), cn = (v.getUint32(254,true) - 4) / 8, weg = []; for (let i = 0; i < cn; i++) { const s = (tv.getUint32(cp+(cn+1)*4+i*4,true) & 0x3fffff) * 512, z = d[s+511]; for (let k = 0; k < z; k++) { const b = d[s+(z+1)*4+k] * 2; if (b && absatz(d.slice(s+b+1,s+b+1+d[s+b])).weg) weg.push([v.getUint32(s+k*4,true),v.getUint32(s+k*4+4,true)]); } }
  const text = []; function teil(von,bis){ let s = ''; for (const c of stuecke) { const a = Math.max(c.a,von), b = Math.min(c.b,bis); if (a >= b) continue; const w = c.eng ? 1 : 2, o = c.fc + (a - c.a) * w, z = new TextDecoder(c.eng ? 'windows-1252' : 'utf-16le',{ignoreBOM:true}).decode(d.subarray(o,o+(b-a)*w));
      for (let i = 0; i < z.length; i++) { if (weg.length && z[i] >= ' ' && weg.some(([a,b]) => o+i*w >= a && o+i*w < b)) continue; s += z[i]; if (z[i] === '\r' || z[i] === '\x07' || z[i] === '\f') { text.push({s:s.slice(0,-1),z:z[i],e:eigBei(o+i*w)}); s = ''; } } } if (s) text.push({s,z:'\r',e:{}}); }
  const haupt = ccp(0), vor = [0,1,2,3,4,5].reduce((a,i) => a + ccp(i),0); if (ccp(6)) teil(vor,vor+ccp(6)); teil(0,haupt);
  return alsXml(text);
}
function alsXml(text){
  const x = document.implementation.createDocument(W,'w:document'), neu = (n,...k) => { const e = x.createElementNS(W,'w:'+n); e.append(...k); return e; }, body = neu('body'); x.documentElement.append(body);
  const stapel = []; let feld = []; // feld: in einem Word-Feld zählt nur das Ergebnis, nicht der Befehl
  const fertig = s => { const g = [...new Set(s.zeilen.flatMap(z => z.rand))].sort((a,b) => a - b), spalten = []; for (const r of g) if (!spalten.length || r - spalten.at(-1) > 60) spalten.push(r); const nr = r => spalten.findLastIndex(y => y <= r);
    for (const z of s.zeilen) if (z.rand.length > z.zellen.length) z.zellen.forEach((c,i) => { const w = nr(z.rand[i+1]) - nr(z.rand[i]); if (w > 1) { const gs = neu('gridSpan'); gs.setAttributeNS(W,'w:val',w); c.prepend(neu('tcPr',gs)); } }); };
  const zu = tiefe => { while (stapel.length > tiefe) fertig(stapel.pop()); };
  for (const {s,z,e} of text) { const tiefe = e.tief > 0 ? e.tief : e.inTab || z === '\x07' ? 1 : 0; zu(tiefe);
    while (stapel.length < tiefe) { const tbl = neu('tbl'), o = stapel.at(-1); (o ? zelle(o) : body).append(tbl); stapel.push({tbl,zeilen:[],zellen:[],offen:null}); }
    const o = stapel.at(-1); if (o && e.zeile) { if (o.zellen.length) { o.tbl.append(neu('tr',...o.zellen)); o.zeilen.push({zellen:o.zellen,rand:e.rand || []}); } o.zellen = []; o.offen = null; continue; }
    (o ? zelle(o) : body).append(lauf(s)); if (o && (z === '\x07' || e.zelle)) o.offen = null; }
  zu(0); return x;
  function zelle(o){ if (!o.offen) o.zellen.push(o.offen = neu('tc')); return o.offen; }
  function lauf(s){ const r = neu('r'); let t = ''; const weg = () => { if (t) { const e = neu('t'); e.textContent = t; r.append(e); t = ''; } };
    for (const c of s) { if (c === '\x13') feld.push(true); else if (c === '\x14') feld[feld.length-1] = false; else if (c === '\x15') feld.pop(); else if (feld.some(Boolean)) continue;
      else if (c === '\t') { weg(); r.append(neu('tab')); } else if (c === '\v') { weg(); r.append(neu('br')); } else if (c === '\x1e') t += '-'; else if (c >= ' ') t += c; }
    weg(); return neu('p',r); }
}
