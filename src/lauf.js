// Zeigt bei jeder Aktion mit Wartezeit, dass etwas läuft: Balken am oberen Rand, Ring im gedrückten Knopf und bei Bedarf ein Text.
const $ = q => document.querySelector(q), NACH = 350; // so lange bleibt die Anzeige mindestens stehen, sonst blitzt sie nur auf
export const ring = '<span class="ring" aria-hidden="true"></span>';
export const balken = (i,n) => `<div class="balken" role="progressbar" aria-label="Fortschritt" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><i style="transform:scaleX(${n ? i/n : 0})"></i></div>`;
let offen = 0, weg;
export function los(){ clearTimeout(weg); offen++; const l = $('#lauf'); if (l.hidden) { wieWeit(); l.hidden = false; } let fertig = false;
  return () => { if (fertig) return; fertig = true; if (!--offen) weg = setTimeout(() => { l.hidden = true; wieWeit(); },NACH); }; }
// Wie weit? Ohne Angabe läuft der Balken ohne Ende
export function wieWeit(i,n){ const l = $('#lauf'), i0 = l.firstElementChild; l.classList.toggle('zahl',n > 0); if (n > 0) { l.setAttribute('aria-valuemax',n); l.setAttribute('aria-valuenow',i); i0.style.transform = `scaleX(${i/n})`; } else { l.removeAttribute('aria-valuemax'); l.removeAttribute('aria-valuenow'); i0.style.transform = ''; } }
// Kurz Luft lassen, damit der Browser die Anzeige zeichnet, bevor er rechnet
export const luft = () => new Promise(r => { const t = setTimeout(r,60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); });
export async function lauf(fn,knopf){
  const ende = los(), frei = knopf && !knopf.disabled; if (frei) { knopf.disabled = true; knopf.classList.add('laeuft'); knopf.setAttribute('aria-busy','true'); }
  try { return await fn(); } finally { ende(); if (frei) { knopf.disabled = false; knopf.classList.remove('laeuft'); knopf.removeAttribute('aria-busy'); } }
}
