"""Extract pedestrian edges and context from the Portugal OSM PBF."""
import osmium as o,sys,numpy as np,json
from array import array
data=[array('i'),array('i')]
roads=[open(f'{j}.ways','w') for j in range(2)]
groups = [
 'footway path steps crossing cycleway bridleway trail via_ferrata corridor',
 'service track bus_guideway busway escape raceway',
 'residential unclassified road living_street pedestrian',
 'secondary secondary_link tertiary tertiary_link',
 'primary primary_link trunk trunk_link motorway motorway_link'
]
classes={value:k for k,group in enumerate(groups) for value in group.split()}
for w in o.FileProcessor(sys.argv[1]).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('highway')):
 if len(w.nodes)<2 or not w.nodes[0].location.valid():continue
 x,y=w.nodes[0].lon,w.nodes[0].lat
 if -9.58<x<-8.40 and 38.34<y<39.08:r=0
 elif -8.86<x<-7.97 and 40.69<y<41.55:r=1
 else:continue
 t=w.tags;h=t['highway']
 if h in classes and t.get('area')!='yes':
  pts=[(round(n.lon*1e6),round(n.lat*1e6)) for n in w.nodes if n.location.valid()]
  if len(pts)>1:
   roads[r].write(json.dumps([classes[h],t.get('name') or t.get('ref',''),pts],ensure_ascii=False,separators=(',',':'))+'\n')
 if t.get('foot') in ('no','private','use_sidepath') or (t.get('access') in ('no','private','customers') and t.get('foot') not in ('yes','designated')):continue
 if h not in 'primary secondary tertiary residential unclassified road service living_street pedestrian track footway path steps crossing primary_link secondary_link tertiary_link'.split() and t.get('foot') not in ('yes','designated'):continue
 a=None
 for n in w.nodes:
  if not n.location.valid():a=None;continue
  b=(round(n.lon*1e6),round(n.lat*1e6))
  if a and a!=b:data[r].extend(a+b)
  a=b
for r,v in enumerate(data):
 print(len(v)//4)
 np.frombuffer(v,dtype='i').reshape(-1,4).tofile(f'{r}.edges')
 roads[r].close()
