// Kasse: Verkäufe im Laden. Ein Bon bleibt, wie er ist. Stornieren legt einen Gegenbon mit Minus an, damit auch ein gedruckter Abschluss stimmt.
import {r2, num, lineTotal, rate, dt} from './core.js';
import {sag, LOC} from './sprache.js';
import {esc} from './paper.js';
export const ZAHLART = ['Bargeld','Twint'];
// Bargeld gibt es nur auf 5 Rappen genau
export const aufFuenf = n => { const v = Math.round(r2(Math.abs(n))*20)/20; return n < 0 ? r2(-v) : r2(v); };
export const korbTotal = pos => r2(pos.reduce((a,p) => a+lineTotal(p),0));
export function bonSumme(b){ const sub = korbTotal(b.pos), total = b.zahlart === 'Bargeld' ? aufFuenf(sub) : sub, mwst = r2(total*b.satz/(100+b.satz)); return {sub, rundung:r2(total-sub), total, satz:b.satz, mwst, netto:r2(total-mwst)}; }
export function bonNummer(bons,datum){ const pre = `K${datum.slice(2,4)}-`; let max = 0; for (const b of bons) if (b.nr.startsWith(pre)) max = Math.max(max,parseInt(b.nr.slice(pre.length),10) || 0); return pre+String(max+1).padStart(4,'0'); }
// Der MWST-Satz wird beim Verkauf fest eingetragen. So ändert sich ein gedruckter Bon nie mehr.
export function neuerBon(bons,s,pos,zahlart,gegeben,jetzt){ return {id:jetzt.id, nr:bonNummer(bons,jetzt.datum), datum:jetzt.datum, zeit:jetzt.zeit, pos:pos.map(p => ({text:p.text, menge:String(p.menge), preis:p.preis})), zahlart, ...(zahlart === 'Bargeld' && gegeben > 0 && {gegeben}), satz:rate({datum:jetzt.datum, leistung:jetzt.datum, status:'Entwurf'},s), updated:jetzt.updated}; }
export function gegenbon(bons,b,jetzt){ return {id:jetzt.id, nr:bonNummer(bons,jetzt.datum), datum:jetzt.datum, zeit:jetzt.zeit, pos:b.pos.map(p => ({...p, menge:String(-num(p.menge))})), zahlart:b.zahlart, satz:b.satz, zu:b.nr, updated:jetzt.updated}; }
export const imZeitraum = (bons,von,bis) => bons.filter(b => b.datum >= von && b.datum <= bis).sort((a,b) => (a.datum+a.zeit).localeCompare(b.datum+b.zeit) || a.nr.localeCompare(b.nr,'de',{numeric:true}));
const plus = (o,t) => { o.n++; for (const k of ['netto','mwst','total']) o[k] = r2(o[k]+t[k]); };
export function summen(bons){
  const leer = () => ({n:0, netto:0, mwst:0, total:0}), alles = leer(), arten = new Map(ZAHLART.map(z => [z,leer()])), saetze = new Map();
  for (const b of bons) { const t = bonSumme(b); if (!saetze.has(b.satz)) saetze.set(b.satz,{satz:b.satz,...leer()}); for (const o of [alles,arten.get(b.zahlart),saetze.get(b.satz)]) plus(o,t); }
  return {...alles, arten:[...arten].map(([art,o]) => ({art,...o})), saetze:[...saetze.values()].sort((a,b) => b.satz-a.satz)};
}
// Wer vor dem Schalter alles gelöscht hat, hat keine Verkäufe mehr und soll die Kasse trotzdem behalten
const SCHALTER = Date.UTC(2027,0,9);
// Die meisten Betriebe schreiben nur Rechnungen und sehen darum keine Kasse. Wer sie schon benutzt hat, behält sie.
export const kasseAn = d => d.settings.kasse ? d.settings.kasse === 'an' : !!(d.bons?.length || d.tasten?.length || d.geleert < SCHALTER);
// Die Kasse hat eigene Tasten, getrennt von den Leistungen für Rechnungen. «platz» bestimmt die Reihenfolge.
export const tastenListe = d => (d.tasten || []).filter(t => !t.weg).sort((a,b) => a.platz-b.platz || a.id.localeCompare(b.id));
const geld = n => { const [a,b] = Math.abs(n).toFixed(2).split('.'); return (n < 0 ? '-' : '') + a.replace(/\B(?=(\d{3})+$)/g,'’') + '.' + b; };
const zl = (a,b,c = '') => `<div class="bz ${c}"><span>${a}</span><span>${b}</span></div>`;
const kopf = s => `<div class="bk"><b>${esc(s.firma)}</b>${[[s.strasse,s.nr].filter(Boolean).join(' '),[s.plz,s.ort].filter(Boolean).join(' '),s.tel,s.web].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
const mwstNr = s => s.uid ? `<p>${esc(s.uid.replace(/\s*MWST\s*$/i,''))} MWST</p>` : '';
export const satzText = z => z ? `${z}%` : 'Ohne MWST';
export function bonHtml(b,s){ const t = bonSumme(b), mal = p => num(p.menge) !== 1 ? `${esc(p.menge)} × ${geld(num(p.preis))}` : '';
  return `${kopf(s)}${b.zu ? `<h4>Storno zu ${esc(b.zu)}</h4>` : ''}${zl(`Bon ${esc(b.nr)}`,`${dt(b.datum)} ${esc(b.zeit)}`)}<hr>${b.pos.map(p => { const [a,...r] = p.text.split('\n'); return zl(`${esc(a)}${[...r,mal(p)].filter(Boolean).map((x,i) => `<small>${i < r.length ? esc(x) : x}</small>`).join('')}`,geld(lineTotal(p))); }).join('')}<hr>
  ${t.rundung ? zl('Rundung',geld(t.rundung)) : ''}${zl('Total CHF',geld(t.total),'bt')}${zl(sag(b.zahlart),geld(b.gegeben || t.total))}${b.gegeben > t.total ? zl('Rückgeld',geld(r2(b.gegeben-t.total))) : ''}
  ${b.satz ? `<hr>${zl(`MWST ${b.satz}% inbegriffen`,geld(t.mwst))}${zl('Netto ohne MWST',geld(t.netto))}${mwstNr(s)}` : ''}${!b.zu && s.bonText ? `<p>${esc(s.bonText)}</p>` : ''}`; }
// Abschluss für die Treuhand: Summen und darunter jeder einzelne Bon
export function abschlussHtml(bons,s,titel,gedruckt){ const t = summen(bons), zurueck = bons.filter(b => b.zu).length;
  return `${kopf(s)}<h4>${titel}</h4>${zl('Gedruckt',gedruckt)}${t.saetze.some(z => z.satz) ? mwstNr(s) : ''}<hr>${zl('Anzahl Bons',t.n)}${zurueck ? zl('Davon Stornos',zurueck) : ''}${t.arten.filter(a => a.n).map(a => zl(sag(a.art),geld(a.total))).join('')}${zl('Total CHF',geld(t.total),'bt')}<hr>
  ${t.saetze.map(z => z.satz ? zl(`Umsatz mit ${z.satz}%`,geld(z.total))+zl('Netto ohne MWST',geld(z.netto))+zl('MWST',geld(z.mwst)) : zl('Umsatz ohne MWST',geld(z.total))).join('')}<hr><h4>Alle Bons</h4>
  ${bons.map(b => zl(`${esc(b.nr)} ${sag(b.zahlart)}<small>${dt(b.datum)} ${esc(b.zeit)}${b.zu ? ` Storno zu ${esc(b.zu)}` : ''}</small>`,geld(bonSumme(b).total))).join('')}`; }
export const monatName = m => new Intl.DateTimeFormat(LOC,{month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(m+'-01'));
