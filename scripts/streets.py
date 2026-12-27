"""Extract pedestrian edges and context from the Portugal OSM PBF."""
import osmium as o,sys,numpy as np
from array import array
data=[array('i'),array('i')]
roads=[[],[]]
for w in o.FileProcessor(sys.argv[1]).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)).with_filter(o.filter.KeyFilter('highway')):
 if len(w.nodes)<2 or not w.nodes[0].location.valid():continue
 x,y=w.nodes[0].lon,w.nodes[0].lat
 if -9.56<x<-8.43 and 38.36<y<39.05:r=0
 elif -8.83<x<-8 and 40.72<y<41.52:r=1
 else:continue
 t=w.tags;h=t['highway']
 if h in ('primary','secondary','trunk','motorway','tertiary'):
  roads[r].append([h[0:2],[[round(n.lon,5),round(n.lat,5)] for n in w.nodes if n.location.valid()]])
 if t.get('foot') in ('no','private','use_sidepath') or (t.get('access') in ('no','private','customers') and t.get('foot') not in ('yes','designated')):continue
 if h not in 'primary secondary tertiary residential unclassified road service living_street pedestrian track footway path steps crossing primary_link secondary_link tertiary_link'.split() and t.get('foot') not in ('yes','designated'):continue
 a=None
 for n in w.nodes:
  if not n.location.valid():a=None;continue
  b=(round(n.lon*1e6),round(n.lat*1e6))
  if a and a!=b:data[r].extend(a+b)
  a=b
import json
for r,v in enumerate(data):
 print(len(v)//4)
 np.frombuffer(v,dtype='i').reshape(-1,4).tofile(f'{r}.edges')
 json.dump(roads[r],open(f'{r}.roads','w'))
