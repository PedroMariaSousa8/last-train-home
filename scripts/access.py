import numpy as np,geopandas as gp,shapely as sh,json,gzip,sys,subprocess,re
from pathlib import Path
from scipy.spatial import cKDTree
from pyproj import Transformer
d=Path(sys.argv[1])
lau=gp.read_file(d/'lau.geojson')
codes=['1105 1106 1107 1109 1110 1111 1114 1115 1116 1502 1503 1504 1506 1507 1508 1510 1511 1512','0104 0107 0109 0113 0116 0119 1304 1306 1308 1310 1312 1313 1314 1315 1316 1317 1318']
names=['Cascais|Lisboa|Loures|Mafra|Oeiras|Sintra|Vila Franca de Xira|Amadora|Odivelas|Alcochete|Almada|Barreiro|Moita|Montijo|Palmela|Seixal|Sesimbra|Setúbal','Arouca|Espinho|Santa Maria da Feira|Oliveira de Azeméis|São João da Madeira|Vale de Cambra|Gondomar|Maia|Matosinhos|Paredes|Porto|Póvoa de Varzim|Santo Tirso|Valongo|Vila do Conde|Vila Nova de Gaia|Trofa']
pops={}
for l in open(d/'grid.csv'):
 gid,pop,*_=l.split(',')
 if int(pop)>0:
  y,x=map(int,re.findall('[0-9]{5,8}',gid));pops[x//1000*10000+y//1000]=int(pop)
forward=Transformer.from_crs(4326,3035,always_xy=True)
back=Transformer.from_crs(3035,4326,always_xy=True)
def write(j,data):
 with gzip.open('public/'+j,'wt',compresslevel=6) as stream:json.dump(data,stream,separators=(',',':'),ensure_ascii=False)
for j in [1,0]:
 region=lau.GISCO_ID.str.slice(3,7)
 polys=[sh.union_all(lau.geometry[region==c]) for c in codes[j].split()]
 stops=json.load(open(d/f'{j}.schedule'))['s']
 raw=np.fromfile(d/f'{j}.edges',dtype='i').reshape(-1,2)
 loc,ix=np.unique(raw,axis=0,return_inverse=True)
 edges=ix.reshape(-1,2)
 lon,lat=loc.T/1e6
 xy=np.array(forward.transform(lon,lat)).T
 length=np.linalg.norm(xy[edges[:,0]]-xy[edges[:,1]],axis=1)
 # One representative network node per occupied 200m subcell
 block=xy.astype(int)//200
 parent=block[:,0]//5*10000+block[:,1]//5
 use=np.where(np.isin(parent,list(pops)))[0]
 detour=np.linalg.norm(xy[use]-block[use]*200-100,axis=1)
 best=use[detour.argsort()]
 _,index=np.unique(block[best],axis=0,return_index=True)
 keep=best[index]
 ids=np.full(len(keep),-1)
 for i,poly in enumerate(polys):ids[sh.contains_xy(poly,lon[keep],lat[keep])]=i
 ok=ids>=0
 sizes=np.bincount(np.unique(parent[keep],return_inverse=True)[1])
 _,counts=np.unique(parent[keep],return_inverse=True)
 weights=np.array([pops[key] for key in parent[keep]])/sizes[counts]
 keep=keep[ok];weights=weights[ok];ids=ids[ok]
 cells=[[round(lon[n],5),round(lat[n],5),round(w,2),int(i)] for n,w,i in zip(keep,weights,ids)]
 points=np.array([[x,y] for name,x,y,k in stops])
 dist,near=cKDTree(xy).query(np.array(forward.transform(*points.T)).T)
 with open(d/'input','wb') as f:
  for a in [[len(loc),len(edges),len(keep)],np.column_stack([edges,np.maximum(1,length.round())]),keep,[len(stops)],np.column_stack([near,np.ceil(dist)])]:np.array(a,dtype='i').tofile(f)
 with open(d/'input','rb') as f:paths=[list(map(int,l.split())) for l in subprocess.check_output([d/'paths'],stdin=f).splitlines()]
 print(j,len(stops),len(cells),weights.sum(),len(paths),sum(map(len,paths)),flush=True)
 assert len(paths)==len(stops)
 write(f'{j}.a',dict(c=cells,n=names[j].split('|'),w=paths))
