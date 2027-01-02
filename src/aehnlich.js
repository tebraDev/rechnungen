// Ähnliche Leistungen zum gleichen Preis finden. Es bleibt ein Vorschlag: zusammengenommen wird nur, was die Person bestätigt.
import {num} from './core.js';
const roh = t => t.trim().split('\n')[0].trim().split(/\s+/), glatt = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''), worte = t => roh(t).map(glatt).filter(Boolean), zahl = l => l.some(w => /\d/.test(w));
// Ein einzelner Tippfehler, zum Beispiel «Schlüsel»
function fast(a,b){ if (a === b) return true; if (Math.min(a.length,b.length) < 8 || Math.abs(a.length-b.length) > 1) return false; let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < Math.min(a.length,b.length)-i && a.at(-1-j) === b.at(-1-j)) j++; return Math.max(a.length,b.length)-i-j <= 1; }
// Ergebnis: gemeinsamer Titel oder ''
export function gleich(a,b){
  const x = worte(a), y = worte(b); if (!x.length || !y.length) return ''; const titel = n => roh(a).filter(glatt).slice(0,n).join(' ').replace(/[\s,;:.–-]+$/,'');
  if (fast(x.join(''),y.join('')) && x.filter(w => /\d/.test(w)).join() === y.filter(w => /\d/.test(w)).join() || [...x].sort().join() === [...y].sort().join()) return titel(x.length);
  let n = 0; while (n < x.length && n < y.length && x[n] === y[n]) n++; const rx = x.slice(n), ry = y.slice(n);
  if (!n || zahl(rx) && zahl(ry)) return ''; if (!rx.length || !ry.length) return titel(n);
  return n >= 2 && n*2 >= Math.max(x.length,y.length) ? titel(n) : '';
}
// Von mehreren Schreibweisen des Titels die häufigste
function schreibweise(q){ const n = new Map(); for (const p of q.l) { const t = roh(p.text).join(' ').replace(/[\s,;:.–-]+$/,''); if (fast(worte(t).join(''),worte(q.titel).join(''))) n.set(t,(n.get(t) || 0) + 1); } return [...n].sort((a,b) => b[1]-a[1])[0]?.[0] || q.titel; }
// Gruppen ab zwei Leistungen mit gleichem Preis, von denen mindestens eine noch nicht beurteilt ist
export function gruppen(liste){
  const g = []; for (const p of [...liste].sort((a,b) => worte(a.text).length - worte(b.text).length)) { const preis = num(p.preis); if (!preis) continue; let da = null, titel = ''; for (const q of g) if (q.preis === preis && (titel = gleich(q.titel,p.text))) { da = q; break; } if (da) { da.l.push(p); da.titel = titel; } else g.push({preis, titel:roh(p.text).join(' ').replace(/[\s,;:.–-]+$/,''), l:[p]}); }
  const platz = new Map(liste.map((p,i) => [p,i])); return g.filter(q => q.l.length > 1 && q.l.some(p => !p.allein)).map(q => ({...q, titel:schreibweise(q), l:q.l.sort((a,b) => platz.get(a)-platz.get(b))})).sort((a,b) => platz.get(a.l[0])-platz.get(b.l[0]));
}
