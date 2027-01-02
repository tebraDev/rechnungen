from fontTools.ttLib import TTFont
from fontTools import subset
U=set(range(0x20,0x7f))|set(range(0xa0,0x180))|{0x218,0x219,0x21a,0x21b,0x1e9e,0x2009,0x202f,0x2011,0x2013,0x2014,0x2018,0x2019,0x201a,0x201c,0x201d,0x201e,0x2020,0x2022,0x2026,0x2030,0x2032,0x2033,0x2039,0x203a,0x20ac,0x2122,0x2190,0x2192,0x2212,0x2248,0x2264,0x2265,0xd7,0xf7}
for w in ('Regular','SemiBold'):
    f=TTFont(f'package/web/Inter-{w}.woff2'); print(w,sorted(f.keys()),f['head'].unitsPerEm)
    # Ziffern gleich breit: Tabellenziffern (tnum) fest einsetzen, damit PDF und Bildschirm dieselben Glyphen nutzen
    m={}
    for r in f['GSUB'].table.FeatureList.FeatureRecord:
        if r.FeatureTag=='tnum':
            for i in r.Feature.LookupListIndex:
                for st in f['GSUB'].table.LookupList.Lookup[i].SubTable:
                    st=getattr(st,'ExtSubTable',st); m.update(getattr(st,'mapping',{}))
    for t in f['cmap'].tables:
        for u in range(0x30,0x3a):
            if u in t.cmap and t.cmap[u] in m: t.cmap[u]=m[t.cmap[u]]
    o=subset.Options(); o.layout_features=['kern','mark','ccmp']; o.hinting=False; o.name_IDs=[0,1,2,3,4,6,13,14]; o.notdef_outline=True; o.drop_tables+=['GSUB','STAT','GDEF','DSIG','meta']
    s=subset.Subsetter(o); s.populate(unicodes=U); s.subset(f)
    f.flavor=None; n=f'Beleg-{w}.ttf'; f.save(n)
    c=f.getBestCmap(); print(n,__import__('os').path.getsize(n),len(c),sorted(f.keys()),[f['hmtx'][c[u]][0] for u in range(0x30,0x3a)],[t.format for t in f['cmap'].tables],'missing',[hex(u) for u in U if u not in c])
