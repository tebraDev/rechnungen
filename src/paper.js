// Baut die druckfertigen A4-Seiten
import {SwissQRBill} from 'swissqrbill/svg';
import {T, chf, dt, lineTotal, num, totals, usedPos, qrData, ibanOk, qrIban, lesbar, teileMenge, zeilenText} from './core.js';
import {worte, sprache} from './dokumentsprache.js';
import {L} from './sprache.js';
export const esc = s => String(s ?? '').normalize('NFC').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
// Die Bibliothek kennt nur Breiten westeuropäischer Zeichen und bricht «Živković» sonst falsch um: mit dem Grundbuchstaben messen
const umbruch = SwissQRBill.prototype._fitTextToWidth, grund = c => { const g = c.normalize('NFD')[0]; return g.charCodeAt(0) < 256 ? g : 'n'; };
SwissQRBill.prototype._fitTextToWidth = function(text,...rest){ const roh = [...String(text)]; let i = 0;
  return umbruch.call(this,roh.map(grund).join(''),...rest).map(z => { let n = 0; while (n < z.length && i+n < roh.length && z[n] === grund(roh[i+n])) n++; const zeile = roh.slice(i,i+n).join('')+z.slice(n); i += n; return zeile; }); };
export function qrSvg(d,s){
  if (!s.iban) return {error:L('Für den QR-Einzahlungsschein fehlt die IBAN in den Einstellungen.')};
  if (!ibanOk(s.iban)) return {error:L('Die IBAN in den Einstellungen stimmt nicht.')};
  if (qrIban(s.iban)) return {error:L('In den Einstellungen steht eine QR-IBAN. Damit fehlt der Einzahlungsschein.')};
  try { return {svg:new SwissQRBill(qrData(d,s),{language:sprache(d).toUpperCase(),fontName:'Liberation Sans',scissors:false,outlines:true}).toString()}; }
  catch (e) { return {error:{text:L('Der Einzahlungsschein konnte nicht erstellt werden. Prüfe die Adresse des Kunden und deine IBAN.'), technik:e.message}}; }
}
export function render(d,s,box){
  const t = T[d.typ], w = worte(d), sum = totals(d,s), k = d.kunde, pages = []; box.replaceChildren(); let problem = '';
  const addr = [k.name, ...(k.zusatz||'').split('\n'), [k.strasse,k.nr].filter(Boolean).join(' '), k.postfach, [(k.land && k.land.toUpperCase() !== 'CH' ? k.land.toUpperCase()+'-' : '')+(k.plz||''),k.ort].filter(Boolean).join(' ')].filter(x => x && x.trim());
  const titel = `${w.name[d.typ]} ${esc(d.nr)}`, ort = [s.plz,s.ort].filter(Boolean).join(' ');
  const fuss = `<footer><div>${[t.prices && s.iban && `${s.bank ? esc(s.bank)+', ' : ''}IBAN ${esc(s.iban)}`, s.uid && `${sum.satz ? w.nummer : w.uid} ${esc(s.uid)}${sum.satz ? ' MWST' : ''}`].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</div><div class="pn"></div></footer>`;
  const page = () => { const p = h(`<section class="page" style="--firmatext:${lesbar(s.farbe)}"><div class="body">${pages.length ? `<div class="fort"><b>${titel}</b><span>${esc(k.name)}</span></div>` : ''}</div>${fuss}</section>`); box.append(p); pages.push(p); return p.firstElementChild; };
  const full = b => b.scrollHeight > b.clientHeight + 1;
  let body = page();
  const leist = dt(d.leistung) + (d.leistungBis ? ' – ' + dt(d.leistungBis) : '');
  const meta = [[w.datum[d.typ],dt(d.datum)], d.typ === 'mahnung' ? [w.bezugR,d.bezug] : d.typ !== 'lieferschein' ? [d.typ === 'rechnung' ? w.leistung : w.ausfuehrung,leist] : [w.bezugA,d.bezug], [w.frist[d.typ],t.due && dt(d.faellig)], [w.ref,d.ref]].filter(m => m[0] && m[1]);
  const liste = l => `<div class="meta">${l.map(m => `<div><i>${esc(m[0])}</i><span>${esc(m[1])}</span></div>`).join('')}</div>`;
  const kopf = `<div class="top"><div>${s.logo ? `<img src="${esc(s.logo)}" alt="${esc(s.firma)}">` : `<strong>${esc(s.firma)}</strong>`}</div><div class="from"><b>${esc(s.firma)}</b><br>${[s.inhaber !== s.firma && s.inhaber,[s.strasse,s.nr].filter(Boolean).join(' '),ort].filter(Boolean).map(esc).join('<br>')}</div><div class="from">${[[s.tel,'tel:'+(s.tel||'').replace(/[^\d+]/g,'')],[s.mail,'mailto:'+s.mail],[s.web,/^https?:/i.test(s.web) ? s.web : 'https://'+s.web]].filter(x => x[0]).map(([x,l]) => `<span data-link="${esc(l)}">${esc(x)}</span>`).join('<br>')}</div></div>`;
  const betrifft = d.an && d.fuer ? w.betrifft+': '+esc([d.fuer,d.objekt].filter(Boolean).join(', ')) : d.objekt ? w.objekt+': '+esc(d.objekt) : '';
  body.append(h(kopf),h(`<div class="adr">${liste(meta)}<div class="to">${addr.map(esc).join('<br>')}</div></div>`),h(`<h1>${titel}</h1>`));
  if (betrifft) body.append(h(`<p class="obj">${betrifft}</p>`));
  const table = () => { const x = h(`<table><thead><tr><th>${w.pos}</th><th>${w.bezeichnung}</th><th>${w.menge}</th>${t.prices ? `<th>${w.preis}</th><th>${w.betrag}</th>` : ''}</tr></thead><tbody></tbody></table>`); body.append(x); return x.tBodies[0]; };
  let tb = table(), last;
  const weiter = () => { if (!tb.rows.length) tb.parentNode.remove(); body = page(); tb = table(); };
  // So viel Text wie auf die Seite passt, getrennt an Wortgrenzen. Gibt den Rest zurück, oder null, wenn gar nichts passt.
  const teile = (text,set) => {
    let stellen = [...text.matchAll(/\s+/g)].map(m => m.index).filter(Boolean); if (!stellen.length) stellen = Array.from({length:text.length/80|0},(_,i) => (i+1)*80);
    let a = 0, z = stellen.length; while (a < z) { const m = (a+z+1) >> 1; set(text.slice(0,stellen[m-1])); if (full(body)) z = m-1; else a = m; }
    if (!a) return null; set(text.slice(0,stellen[a-1])); return text.slice(stellen[a-1]).trimStart();
  };
  // «1 Pauschal» wäre doppelt gesagt
  const menge = m => { const [z,e] = teileMenge(m), u = w.einheit[e] || (e === 'Pauschal' ? 'pauschal' : e); return e === 'Pauschal' && z === '1' ? u : [z,u].filter(Boolean).join(' '); };
  usedPos(d).forEach((p,i) => {
    let rest = zeilenText(p), erste = true;
    for (;;) {
      const tr = h(`<table><tbody><tr><td>${erste ? i+1 : ''}</td><td></td><td>${erste ? esc(menge(p.menge)) : ''}</td>${t.prices ? `<td>${erste ? chf(num(p.preis)) : ''}</td><td>${erste ? chf(lineTotal(p)) : ''}</td>` : ''}</tr></tbody></table>`).querySelector('tr');
      const set = text => { const [a,...z] = text.split('\n'); tr.cells[1].innerHTML = erste ? esc(a) + (z.length ? `<small>${z.map(esc).join('<br>')}</small>` : '') : `<small>${w.fort(i+1)}<br>${[a,...z].map(esc).join('<br>')}</small>`; };
      const neueSeite = pages.length > 1 && !tb.rows.length; set(rest); tb.append(tr); last = tr; if (!full(body)) break;
      if (neueSeite || tr.offsetHeight > body.clientHeight*.4) { // sehr lange Position: auf der nächsten Seite weiterschreiben
        const r = teile(rest,set); if (r !== null && (neueSeite || tr.offsetHeight > body.clientHeight*.1)) { rest = r; erste = false; weiter(); continue; }
        if (neueSeite) break;
      }
      tr.remove(); weiter();
    }
  });
  const pay = d.typ === 'rechnung' || d.typ === 'mahnung';
  const tail = h(`<div class="tail">${t.prices ? `<div class="sum">
      ${sum.rab ? `<div><span>${w.zwischen}</span><span>${chf(sum.sub)}</span></div><div><span>${w.rabatt} ${esc(d.rabatt)}%</span><span>${chf(-sum.rab)}</span></div>` : ''}
      ${sum.satz ? `<div><span>${w.netto}</span><span>${chf(sum.netto)}</span></div><div><span>${w.mwst} ${sum.satz.toFixed(1)}%</span><span>${chf(sum.mwst)}</span></div>` : ''}
      <div class="tot"><span>${w.total}${sum.satz ? w.inkl : ''}</span><span>${chf(sum.total)}</span></div></div>` : ''}
    <div class="txt">${d.bemerkung ? `<p>${esc(d.bemerkung).replace(/\n/g,'<br>')}</p>` : ''}
      ${pay && sum.total > 0 ? `<p>${w.zahlen(d.faellig && dt(d.faellig),'<span class="qrs"></span>')}</p>` : ''}
      ${d.schluss ? `<p>${esc(d.schluss).replace(/\n/g,'<br>')}</p>` : ''}
      ${d.typ === 'lieferschein' ? '<p class="sign"><span>'+w.datumFeld+'</span><span>'+w.unterschrift+'</span></p>' : `<p class="gr">${w.gruss}<br><b>${esc(s.inhaber || s.firma)}</b></p>`}</div></div>`);
  body.append(tail);
  if (full(body)) {
    const txt = tail.querySelector('.txt'), ps = [...txt.children], allein = pages.length > 1 && tb.rows.length === 1;
    const umziehen = () => { tail.remove(); const move = last && tb.rows.length > 1 ? last : null; body = page(); if (move) { move.remove(); tb = table(); tb.append(move); } body.append(tail); }; // Total bleibt mit der letzten Position zusammen
    if (!allein && tail.offsetHeight < body.clientHeight*.7) umziehen();
    if (full(body)) { // langer Schlusstext: Absatz für Absatz, sehr lange werden geteilt
      txt.replaceChildren(); if (full(body)) umziehen(); let ziel = txt;
      const neu = () => { body = page(); ziel = h('<div class="txt"></div>'); body.append(ziel); };
      for (const p of ps) {
        ziel.append(p); if (!full(body)) continue;
        if (p.offsetHeight < body.clientHeight*.4) { p.remove(); neu(); ziel.append(p); continue; }
        p.innerHTML = p.innerHTML.replace(/<br>/g,'\n'); let rest = p.textContent.trim(), q = p;
        for (;;) { const set = x => { q.innerHTML = esc(x).replace(/\n/g,'<br>'); }; set(rest); if (!full(body)) break; const r = teile(rest,set); if (r !== null) rest = r; else if (ziel.children.length === 1 && ziel !== txt) break; else q.remove(); neu(); q = h('<p></p>'); ziel.append(q); }
      }
    }
  }
  if (t.qr && sum.total > 0) {
    const q = qrSvg(d,s);
    if (q.svg) {
      const slip = h(`<div class="slip"><small>${w.trennen}</small>${q.svg}</div>`); let p = pages.at(-1);
      const mm = p.getBoundingClientRect().height / 297, passt = () => p.getBoundingClientRect().bottom - body.lastElementChild.getBoundingClientRect().bottom > 121*mm; // Zahlteil und Fusszeile darüber
      let gleich = s.qrSeite === 'gleiche' && passt();
      if (s.qrSeite === 'gleiche' && !gleich && pages.length === 1) { p.classList.add('dicht'); gleich = passt(); if (!gleich) p.classList.remove('dicht'); } // etwas enger setzen, wenn es dann auf eine Seite passt
      if (gleich) p.classList.add('withslip'); else {
        // Eigene Seite für den Zahlteil: nur eine Zeile sagt, wozu das Blatt gehört, der Rest steht im Zahlteil
        p = h(`<section class="page only"><div class="body"><div class="fort"><b>${titel}</b><span class="pn"></span></div></div></section>`);
        box.append(p); pages.push(p); }
      p.append(slip); const wo = box.querySelector('.qrs'); if (wo) wo.textContent = gleich ? w.unten : w.seite(pages.length);
    } else problem = q.error;
  }
  pages.forEach((p,i) => p.querySelector('.pn').textContent = w.von(i+1,pages.length));
  return problem;
}
