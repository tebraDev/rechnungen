# Testdateien in verschiedenen Bauarten, wie sie von Hand in Word entstehen
from docx import Document
from docx.shared import Cm
import copy, os
os.makedirs('test/out/w',exist_ok=True)
def base(d,nr,dat,kd,tab=False):
    for l in['Muster Schlüsselservice','A. Muster','Hauptstrasse 1','4998 Beispielen','Mobil: 079 000 00 00','','E-Mail: info@example.ch','www.example.ch','']: d.add_paragraph(l)
    if tab:
        left=[f'Rechnung {nr}','',f'Datum: {dat}','Unsere Referenz: AM','Ihre Referenz:  Herr Muster','Kommission: Seestrasse 3, Horw']
        for i in range(max(len(left),len(kd))): d.add_paragraph((left[i] if i<len(left) else '')+'\t\t\t'+(kd[i] if i<len(kd) else ''))
    else:
        for l in kd+['',f'Rechnung {nr}','',f'Datum: {dat}','Unsere Referenz: AM','Ihre Referenz:  Herr Muster','Kommission: Seestrasse 3, Horw','']: d.add_paragraph(l)
K=['Gemeinde Musterwil','Abteilung Liegenschaften','Hauswartung','Rathausgasse 12','Postfach 100','4999 Musterwil']
def tbl(d,rows,head=True):
    t=d.add_table(0,6)
    for r in ([['Pos.','Artikel','Bezeichnung','Stück','Preis','Gesamtpreis']] if head else [])+rows:
        c=t.add_row().cells
        for x,v in zip(c,r):
            ls=v.split('\n'); x.paragraphs[0].text=ls[0]
            for l in ls[1:]: x.add_paragraph(l)
    return t
A=['1','Schl.','Zimmerschlüssel\nModell M1, Nr. 100\nGemäss Muster','1','28.00','28.00']
B=['1','Schl.','Briefkasten Schlüssel\nNachgemacht\nGemäss Schraubzylinder','2','24.00','48.00']
d=Document(); base(d,'26-0101','05.03.2026',K); tbl(d,[A,B]); d.add_paragraph('Total in CHF\t76.00'); d.add_paragraph('Abgeholt Herr Muster am 04.03.2026'); d.save('test/out/w/a Tabelle.docx')
d=Document(); base(d,'25-0044','11.11.2025',['Frau Anna Beispiel','Dorfstrasse 7a','6048 Horw'],True); t=tbl(d,[['1','Schuh','Absätze  erneuern\ngummi','1 Paar','35.-','35.-'],['2','Schl.','zimmerschlüssel\nModell M1 Nr. 100\ngemäss muster','3','26.00','78.00'],['','','','','Total in CHF','1\'113.00'],]); 
r=t.rows[-1]._tr; t.rows[-1]._tr.addprevious(copy.deepcopy(t.rows[1]._tr)); c=t.rows[-2].cells
for x,v in zip(c,['3','Zyl.','Kaba Zylinder','2',"500.00","1'000.00"]):
    for p in x.paragraphs[1:]: p._p.getparent().remove(p._p)
    x.paragraphs[0].text=v
d.save('test/out/w/b Tabs Adresse.docx')
d=Document(); base(d,'25-0050','01.12.2025',K); tbl(d,[A,['2','Mont.','Montage','1','90.00','90.00']],False); d.add_paragraph('Total in CHF 120.00'); d.save('test/out/w/c ohne Titel falsches Total.docx')
d=Document(); base(d,'25-0051','02.12.2025',K); d.add_paragraph('Pos.\tArtikel\tBezeichnung\tStück\tPreis\tGesamtpreis'); d.add_paragraph('1\tGrav.\tTürschild graviert\t2\t22.00\t44.00'); d.add_paragraph('\t\tAluminium'); d.add_paragraph('Total in CHF\t44.00'); d.save('test/out/w/d nur Tabs.docx')
d=Document(); d.add_paragraph('Brief ohne Positionen'); d.save('test/out/w/e Brief.docx')
open('test/out/w/f kaputt.docx','wb').write(b'nix')
# Nummer und Kunde fehlen, Referenz steht in der Tabelle in der nächsten Zelle
d=Document()
for l in ['Muster Schlüsselservice','Rechnung','Datum: 07.04.2026']: d.add_paragraph(l)
tbl(d,[['Ihre Referenz','Frau Vogel']],False)
tbl(d,[A]); d.add_paragraph('Total in CHF 28.00'); d.save('test/out/w/g ohne Nummer.docx')
# Nur Text und ein Total, keine lesbaren Leistungen
d=Document(); base(d,'26-0120','09.05.2026',['Frau Anna Beispiel','Dorfstrasse 7a','6048 Horw']); d.add_paragraph('Diverse Arbeiten im Haus'); d.add_paragraph('Total CHF 320.00'); d.save('test/out/w/h nur Total.docx')
# Alte Word-Datei (.doc): liegt fertig im Repo, weil python-docx dieses Format nicht schreibt (mit LibreOffice umgewandelt, erfundene Angaben)
import shutil
shutil.copy('test/daten/alt.doc','test/out/w/i alt.doc'); open('test/out/w/k Text.doc','w').write('{\\rtf1 Rechnung}')
