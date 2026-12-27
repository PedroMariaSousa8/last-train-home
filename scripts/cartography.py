import mapbox_vector_tile as mvt,mercantile as mt,shapely as sh,requests,concurrent.futures as cf,sys,json,gzip
from pathlib import Path
out=Path(sys.argv[1])
url=requests.get('https://tiles.openfreemap.org/planet').json()['tiles'][0]
def tile(t):
 b=mt.bounds(t);path=out/f'{t.z}-{t.x}-{t.y}.pbf'
 if not path.exists():
  r=requests.get(url.format(**t._asdict()),timeout=50);r.raise_for_status();path.write_bytes(r.content)
 def proj(x,y,z=None):return b.west+x/4096*(b.east-b.west),b.south+y/4096*(b.north-b.south)
 layers=mvt.decode(path.read_bytes(),default_options={'transformer':proj})
 result=[]
 for layer in ['water','landcover','landuse','transportation','place']:
  for ft in layers.get(layer,{}).get('features',[]):
   p=ft['properties'];c=p.get('class')
   if layer=='place':
    if c in ['city','town','village','suburb','neighbourhood'] and 'name' in p:result.append(['label',p['name'],ft['geometry']['coordinates'],c])
    continue
   if layer=='water':kind='w'
   elif layer=='transportation':
    if c not in ('motorway','trunk','primary','secondary','tertiary','rail','minor'):continue
    kind='r' if c=='rail' else 'm' if c in ('motorway','trunk','primary') else 's'
   elif c in ['wood','forest','park','grass','cemetery']:kind='g'
   elif c in ['residential','industrial','commercial','retail']:kind='u'
   else:continue
   geo=sh.set_precision(sh.geometry.shape(ft['geometry']).buffer(0).simplify(.00018) if kind in ["w","u","g"] else sh.geometry.shape(ft["geometry"]).simplify(.00018),.00001)
   for g in sh.get_parts(geo):
    if g.is_empty:continue
    if g.geom_type=='Polygon' and g.area>.000001:result.append([kind,list(g.exterior.coords)])
    if g.geom_type=='LineString':result.append([kind,list(g.coords)])
 return result
for j,b in enumerate([(-9.75,38.2,-8.25,39.22),(-9,40.58,-7.8,41.65)]):
 with cf.ThreadPoolExecutor(6) as pool:
  data=[x for batch in pool.map(tile,mt.tiles(*b,zooms=[10])) for x in batch]
 print(j,len(data),flush=True)
 json.dump(data,open(out/f'{j}.map','w'),separators=(',',':'),ensure_ascii=False)
