"""P2.1: inventory of extracted/ (type, size, magic). Usage: python3 -I tools_src/inventory.py extracted extracted_out/inventory.json"""
import os, sys, json, collections
MAG = [(b'MZ','PE/DOS exe-dll'),(b'ID3','MP3 (ID3)'),(b'\xff\xfb','MP3 frame'),(b'\xff\xf3','MP3 frame'),(b'\xff\xe3','MP3 frame'),
       (b'\xff\xd8\xff','JPEG'),(b'BIK','Bink video'),(b'MSCF','MS Cabinet'),(b'%PDF','PDF'),(b'\x00\x00\x01\x00','ICO'),(b'RIFF','RIFF'),(b'[','INI/text')]
def kind(h):
    for m,n in MAG:
        if h.startswith(m): return n
    return 'unknown'
root,out=sys.argv[1:3]
rows=[]
for d,_,fs in os.walk(root):
    for f in sorted(fs):
        p=os.path.join(d,f); h=open(p,'rb').read(16)
        rows.append(dict(path=os.path.relpath(p,root),size=os.path.getsize(p),magic=h.hex(),kind=kind(h)))
rows.sort(key=lambda r:r['path'])
json.dump(rows,open(out,'w'),indent=1)
agg=collections.defaultdict(lambda:[0,0])
for r in rows:
    k=(os.path.dirname(r['path']).split(os.sep)[0] or '.',r['kind']); agg[k][0]+=1; agg[k][1]+=r['size']
for k,v in sorted(agg.items()): print(f"{k[0]:12} {k[1]:18} n={v[0]:4} {v[1]/1e6:8.2f} MB")
for r in rows:
    if r['kind']=='unknown' or r['path'].endswith(('.cpr','.dat','.ini','.txt')): print(r['path'],r['size'],r['magic'])
