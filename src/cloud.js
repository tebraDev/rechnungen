// Die drei Cloud-Dienste mit gleicher Schnittstelle. Verbunden ist immer nur einer.
import * as dropbox from './dropbox.js';
import * as onedrive from './onedrive.js';
import * as google from './google.js';
import {laden, ablegen, web} from './anmeldung.js';
import {zugaenge} from './zugaenge.js';
const KEY = 'rechnungstool-cloud';
export const dienste = [google,onedrive,dropbox];
export const verfuegbar = () => dienste.filter(d => zugaenge[d.id] && (d.art !== 'web' || web));
export const schluessel = d => zugaenge[d.id];
export const dienst = id => dienste.find(d => d.id === id);
export const aktiv = () => { const d = dienst(laden(KEY)) || dropbox; return d.conf().path != null ? d : null; };
// d = null: kein Dienst mehr, zum Beispiel weil ein Ordner auf dem Computer gewählt wurde
export function setzen(d,o){ for (const x of dienste) if (x !== d && x.conf().path != null) x.save({path:null}); ablegen(KEY,d ? d.id : null); if (d) d.save(o); }
