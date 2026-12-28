"""Pack all street geometries as delta-encoded paths grouped by z14 tiles.

One regional download, split for CDN limits. This avoids revealing which street
the visitor looked at. A bbox per group handles ways crossing tile boundaries.
"""
from collections import defaultdict
from pathlib import Path
import math, gzip, json, struct, sys
import geopandas as gp
import shapely as sh
import numpy as np
from regions import codes, names

root=Path(sys.argv[1])
lau=gp.read_file(root/'lau.geojson')
def varint(buf,n):
    while n>127:
        buf.append((n&127)|128)
        n>>=7
    buf.append(n)

def project(x,y):
    # whole pixels at zoom 18
    return (round((.5+x/360000000)*(1<<26)),
            round((.5-math.asinh(math.tan(math.radians(y/1e6)))/(2*math.pi))*(1<<26)))

def pack(j):
    by_area=dict(zip(codes[j].split(),names[j].split('|')))
    local=lau[lau.GISCO_ID.str.slice(3,7).isin(by_area)].reset_index(drop=True)
    index=sh.STRtree(local.geometry)
    groups=defaultdict(list)
    labels={'':0}
    samples=[]
    count=0
    with open(root/f'{j}.ways') as f:
        for record in f:
            kind,name,pts=json.loads(record)
            p=[project(*point) for point in pts]
            u,v=p[len(p)//2]
            label=labels.setdefault(name,len(labels))
            groups[(u>>12,v>>12)].append((kind,label,p))
            count+=1
            if label:
                # The middle of an actual segment is preferable to a bounding-box centre.
                i=len(p)//2
                x,y=pts[i-1];a,b=pts[i]
                length=sum(abs(c-e)+abs(d-f) for (c,d),(e,f) in zip(p,p[1:]))
                samples.append((label,length,(x+a)//2,(y+b)//2))
    loc=np.asarray(samples,dtype=np.int64)
    hits,areas=index.query(sh.points(loc[:,2:]/1e6),predicate='within')
    best={}
    for i,area in zip(hits,areas):
        label,length,x,y=samples[i]
        key=(label,int(area))
        if key not in best or best[key][0]<length:best[key]=(length,x,y)
    municipalities=[by_area[x[3:7]] for x in local.GISCO_ID]
    areas=[[n,m] for n,m in zip(local.LAU_NAME,municipalities)]
    search=[[label,area,x,y] for (label,area),(_,x,y) in best.items()]
    header=[]
    buf=bytearray()
    for key,ways in sorted(groups.items()):
        x=y=0
        left=top=1<<26
        right=bottom=0
        start=len(buf)
        for k,name,pts in sorted(ways,key=lambda rec:(rec[0],rec[2][0])):
            buf.append(k)
            varint(buf,name)
            varint(buf,len(pts))
            for u,v in pts:
                dx,dy=u-x,v-y
                varint(buf,(dx<<1)^(dx>>31))
                varint(buf,(dy<<1)^(dy>>31))
                x,y=u,v
                left=min(left,x);top=min(top,y)
                right=max(right,x);bottom=max(bottom,y)
        header.append([left,top,right,bottom,start,len(buf)])
    meta=json.dumps(dict(names=list(labels),areas=areas,search=search,groups=header,count=count),
                    separators=(',',':'),ensure_ascii=False).encode()
    out=gzip.compress(struct.pack('<I',len(meta))+meta+buf,compresslevel=6,mtime=0)
    print(j,count,'ways',len(search),'street entries',len(out),'bytes',flush=True)
    if len(search)<10000 or len(out)>12_000_000:raise ValueError('Street pack needs review')
    for part in range(3):
        (root/f'{j}.r{part}').write_bytes(out[part*len(out)//3:(part+1)*len(out)//3])
for region in (0,1):
    pack(region)
