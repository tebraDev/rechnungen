// Setzt beim Bauen L("…") um jeden deutschen Text aus src/en.json. So bleibt der Quelltext lesbar und deutsch.
// node uebersetze.mjs listet Texte ohne Übersetzung, test/sprache.cjs prüft dasselbe.
import {parse} from 'acorn'; import fs from 'fs'; import {pathToFileURL} from 'url';
// Diese Dateien haben eigene Texte je Sprache oder gar keine
const OHNE = /\/(sprache|dokumentsprache|vorgaben|paper|beleg|pdf)\.js$/;
const ABLAGE = /(google|onedrive|dropbox|store)\.js$/;
const ATTR = /(placeholder|aria-label|title|alt)="([^"<>]*)"/g, INNEN = /^<\/?(b|br)>$/;
const glatt = t => t.replace(/\s+/g,' ');
// Zerlegt einen Text mit Marken \u0001n\u0002 (Ausdrücke) in übersetzbare Stücke: [Anfang, Ende]
function stuecke(t){
  const aus = []; for (const m of t.matchAll(ATTR)) { const a = m.index + m[0].length - 1 - m[2].length; aus.push([a,a+m[2].length]); }
  if (!/<\/?[a-z]/i.test(t)) { if (!aus.length && !/^\s*[a-z-]+="/.test(t)) aus.push([0,t.length]); return aus; }
  let a = 0; for (const m of t.matchAll(/<[^>]*>/g)) { if (INNEN.test(m[0])) continue; aus.push([a,m.index]); a = m.index + m[0].length; } aus.push([a,t.length]);
  // Beginnt das Stück mitten in einem Tag (Rest eines Attributs), gehört es nicht zum Text
  return aus.filter(([x,y]) => !/^[^<]*"[^<]*$/.test(t.slice(x,y)) || !t.slice(x,y).includes('="'));
}
const lang = t => /[A-Za-zÄÖÜäöü]{2}/.test(t.replace(/\u0001\d+\u0002|<[^>]*>|&\w+;/g,''));
// Namen von Ordnern in der Ablage bleiben in jeder Sprache gleich, sonst fände das Tool sie nicht wieder
const ORDNER = new Set(['Rechnungen','Treuhand','Backup']);
export function uebersetze(quelle,texte,melde = () => {},ablage = false){
  const baum = parse(quelle,{ecmaVersion:'latest',sourceType:'module'}), aus = []; let benutzt = false;
  const code = n => { let s = quelle.slice(n.start,n.end), v = n.start; const l = []; geh(n,l); for (const [a,b,t] of l.sort((x,y) => y[0]-x[0])) s = s.slice(0,a-v)+t+s.slice(b-v); return s; };
  // Gibt den neuen Code für einen Text zurück oder null, wenn nichts zu übersetzen ist
  const neu = (t,ausdr) => { const html = /</.test(t); let r = '', p = 0, c = false;
    const roh = x => x.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${').replace(/\u0001(\d+)\u0002/g,(m,i) => '${'+ausdr[i]+'}');
    for (let [a,b] of stuecke(t).sort((x,y) => x[0]-y[0])) { if (a < p) continue;
      for (let x; x = t.slice(a,b).match(/^(\s+|\u0001\d+\u0002(?=\s*(\u0001|$)))/);) a += x[0].length; const e = t.slice(a,b).match(/\s+$/); if (e) b -= e[0].length;
      const s = t.slice(a,b); if (!lang(s)) continue; const args = [], k = (html ? glatt(s) : s).replace(/\u0001(\d+)\u0002/g,(m,i) => `{${args.push(ausdr[i])-1}}`);
      if (ablage && ORDNER.has(k)) continue; if (!Object.hasOwn(texte,k)) { melde(k); continue; }
      r += roh(t.slice(p,a)) + '${L('+[JSON.stringify(k),...args].join(',')+')}'; p = b; c = true; }
    if (!c) return null; benutzt = true; r += roh(t.slice(p)); const nur = r.match(/^\$\{(L\("(?:[^"\\]|\\.)*"\))\}$/); return nur ? nur[1] : '`'+r+'`'; };
  function geh(n,l,eltern,feld){
    if (!n || typeof n.type !== 'string') return;
    if (/^(Import|Export(All|Named)Declaration$)/.test(n.type) && n.source) return;
    if (n.type === 'Literal' && typeof n.value === 'string') {
      const e = eltern; if (e?.type === 'BinaryExpression' && /^[!=]==?$|^in$/.test(e.operator) || e?.type === 'Property' && feld === 'key' || e?.type === 'MemberExpression' || e?.type === 'SwitchCase') return;
      const s = neu(n.value,[]); if (s) l.push([n.start,n.end,s]); return; }
    if (n.type === 'TemplateLiteral') { const ausdr = n.expressions.map(code); let t = ''; n.quasis.forEach((q,i) => { t += q.value.cooked + (i < ausdr.length ? `\u0001${i}\u0002` : ''); });
      const s = eltern?.type === 'TaggedTemplateExpression' ? null : neu(t,ausdr);
      if (s) l.push([n.start,n.end,s]); else n.expressions.forEach((e,i) => { if (ausdr[i] !== quelle.slice(e.start,e.end)) l.push([e.start,e.end,ausdr[i]]); }); return; }
    if (n.type === 'CallExpression' && /^(mz|L)$/.test(n.callee.name)) { n.arguments.forEach(x => x.type !== 'Literal' && geh(x,l,n)); return; }
    // ['Offen','Bezahlt'].includes(…) vergleicht Werte
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && /^(includes|startsWith|endsWith|indexOf|closest|querySelector(All)?|getItem|setAttribute)$/.test(n.callee.property.name)) { if (n.callee.object.type !== 'ArrayExpression') geh(n.callee.object,l,n); if (n.callee.property.name !== 'setAttribute') return; }
    for (const [k,v] of Object.entries(n)) if (v && typeof v === 'object') Array.isArray(v) ? v.forEach(x => geh(x,l,n,k)) : geh(v,l,n,k);
  }
  const l = []; geh(baum,l); let s = quelle; for (const [a,b,t] of l.sort((x,y) => y[0]-x[0])) s = s.slice(0,a)+t+s.slice(b);
  return benutzt ? `import {L} from './sprache.js';\n${s}` : s;
}
export const texte = () => JSON.parse(fs.readFileSync('src/en.json','utf8'));
export const plugin = { name:'uebersetze', setup(b){ const {texte:t} = texte(); b.onLoad({filter:/[\\/]src[\\/][a-z]+\.js$/},a => { const q = fs.readFileSync(a.path,'utf8'); return {contents:OHNE.test(a.path.replace(/\\/g,'/')) ? q : uebersetze(q,t,undefined,ABLAGE.test(a.path)), loader:'js'}; }); } };
// Sieht ein Text nach Deutsch aus? So stehen Namen von Feldern, Ereignissen und Adressen nicht in der Liste
const DEUTSCH = /[äöüÄÖÜ«]|^[A-ZÄÖÜ][a-zäöü]{2,}([\s.:…?!]|$)|(^|\s)(der|die|das|ist|nicht|und|für|mit|von|zu|bis|gehört|fehlt|fehlen|gehören)(\s|$)/;
// Alle Texte ohne Übersetzung, die nicht ausdrücklich bleiben sollen
export function fehlt(){ const {texte:t,bleibt} = texte(), ok = new Set(bleibt), aus = [];
  for (const f of fs.readdirSync('src').filter(f => f.endsWith('.js') && !OHNE.test('/'+f))) uebersetze(fs.readFileSync('src/'+f,'utf8'),t,k => { if (DEUTSCH.test(k.replace(/<[^>]*>/g,'')) && !ok.has(k)) aus.push([f,k]); },ABLAGE.test(f)); return aus; }
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const [f,k] of fehlt()) console.log(f+'\t'+JSON.stringify(k));
