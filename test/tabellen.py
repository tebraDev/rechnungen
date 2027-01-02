# Erfundene Tabellen für test/tabelle.cjs, so wie sie aus Excel und anderen Programmen kommen
import datetime as D, os, openpyxl
from openpyxl.styles import numbers
Z='test/out/t'; os.makedirs(Z,exist_ok=True)
b=openpyxl.Workbook(); s=b.active; s.title='Adressen'
s.append(['Meine Kundenliste']); s.append([])
s.append(['Kunden-Nr.','Firma','Anrede','Vorname','Nachname','Strasse','Nr.','PLZ/Ort','Land','E-Mail','Telefon','Verwaltung'])
s.append([7,'Muster Bau GmbH','Frau','Anna','Keller','Dorfstrasse 4b',None,'6000 Musterwil','Schweiz','bau@example.ch','041 000 00 00',None])
s.append([8,None,'Herr','Beat','Beispiel','Seeweg',2,'6010 Beispielwil','Deutschland','falsch@',None,'Hausverwaltung Neu AG'])
s.append([9,None,None,None,'Gemeinde Musterwil',None,None,None,None,'gemeinde@example.ch',None,None])
s=b.create_sheet('Preise'); s.append(['Art.-Nr.','Artikel','Preis exkl. MWST']); s.append(['0012','Schloss liefern',100]); s.append([13,'Griff ersetzen',28.000000000000004])
s=b.create_sheet('Faktura'); s.append(['Rechnungsnr.','Rechnungsdatum','Fällig am','Kundennummer','Leistung','Anzahl','Einheit','Einzelpreis','Total','Bezahlt am'])
s.append(['26-0300',D.datetime(2026,11,3),D.datetime(2026,11,20),7,'Schloss montieren',2,'Stk',50,100,D.datetime(2026,11,18)])
s.append([None,None,None,None,'Anfahrt pauschal',1,None,40,40,None])
s.append(['26-0301',D.datetime(2026,12,1),None,8,'Notöffnung',1,None,180,180,None])
s.append(['26-0302',D.datetime(2026,12,2),None,8,'Falsch gerechnet',2,None,10,50,None])
s['B2'].number_format=s['B4'].number_format='dd/mm/yyyy'
b.create_sheet('Versteckt').sheet_state='hidden'; b['Versteckt'].append(['Firma','Ort']); b['Versteckt'].append(['Geheim AG','Nirgends'])
b.save(Z+'/alles.xlsx')
open(Z+'/mac.csv','wb').write('Name;Straße;PLZ;Ort\rMüller Söhne;Zürcherstraße 5;8000;Zürich\r'.replace('\r','\n').encode('mac_roman'))
open(Z+'/win.csv','wb').write('sep=,\r\nName,Strasse,PLZ,Ort,Ansprechperson\r\n"Bär, Käser & Co",Gässli 3,3000,Bern,"Frau A\nHerr B"\r\n'.encode('cp1252'))
open(Z+'/total.csv','w').write('Rechnung Nr;Datum;Kunde;Betrag CHF;Status\n500;03.02.2026;Muster Bau GmbH;1\'250.50;bezahlt\n501;31.02.2026;Muster Bau GmbH;80.-;offen\n502;5.2.26;Neu AG;90;\nTotal;;;1420.50;\n')
open(Z+'/ohne.csv','w').write('foo;bar\n1;2\n'); open(Z+'/leer.csv','w').write('\n'); open(Z+'/alt.xls','wb').write(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'+b'0'*600)
