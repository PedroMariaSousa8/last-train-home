"""Compile 30 days of operator data to deduplicated trip patterns and service masks."""
import csv,io,sys,json,zipfile,datetime as dt,hashlib,duckdb,os,shutil
from collections import defaultdict
from pathlib import Path
base=Path(sys.argv[1])
start=dt.date.fromisoformat(sys.argv[2])-dt.timedelta(days=1)
dates=[(start+dt.timedelta(days=i)).strftime('%Y%m%d') for i in range(32)]
db=duckdb.connect(config={'threads':3,'memory_limit':'2600MB'})
def read(k):
 p=base/(k+'.zip')
 z=zipfile.ZipFile(p)
 def rows(name):
  if name+'.txt' in z.namelist():yield from csv.DictReader(io.TextIOWrapper(z.open(name+'.txt'),encoding='utf-8-sig'))
 if 'frequencies.txt' in z.namelist():raise ValueError('Frequency feed requires expansion')
 masks=defaultdict(int)
 # A weekday rule can extend beyond the publisher's validated plan window.
 feed=next(rows('feed_info'),{})
 start_day=feed.get('feed_start_date') or dates[0]
 end_day=feed.get('feed_end_date') or dates[-1]
 if k in ('mobi','unir','tcb') and not feed.get('feed_end_date'):
  raise ValueError(f'{k} needs a published validity window')
 window=sum(1<<i for i,d in enumerate(dates) if start_day<=d<=end_day)
 for row in rows('calendar'):
  for i,d in enumerate(dates):
   if row['start_date']<=d<=row['end_date'] and row['monday tuesday wednesday thursday friday saturday sunday'.split()[(start.weekday()+i)%7]]=='1':masks[row['service_id']]|=1<<i
 for row in rows('calendar_dates'):
  if row['date'] not in dates:continue
  bit=1<<dates.index(row['date'])
  if row['exception_type']=='1':masks[row['service_id']]|=bit
  else:masks[row['service_id']]&=~bit
 if k in ('mobi','unir','tcb'):
  for key in masks:masks[key]&=window
 routes={r['route_id']:r['route_short_name'] for r in rows('routes') if k!='cp' or r['route_short_name']=='U'}
 stops={r['stop_id']:[r['stop_name'].strip(),round(float(r['stop_lon']),6),round(float(r['stop_lat']),6),k] for r in rows('stops') if r['stop_lat'] and r['stop_lon']}
 trips={r['trip_id']:(routes[r['route_id']],masks[r['service_id']],r.get('trip_short_name') or '') for r in rows('trips') if r['route_id'] in routes and masks[r['service_id']]}
 print(k,len(trips),flush=True)
 if not trips:return
 path=base/(k+'.csv')
 with z.open('stop_times.txt') as f,open(path,'wb') as out:shutil.copyfileobj(f,out)
 db.execute('create or replace table allowed as select unnest(?) as trip_id',[list(trips)])
 cols=path.open().readline()
 def opt(n):return f"if({n} in ('1','2','3'),1,0)" if n in cols else '0'
 sql=f"""select trip_id,stop_id,arrival_time,departure_time,{opt('pickup_type')}+2*{opt('drop_off_type')} from read_csv(?,header=true,all_varchar=true,delim=',') semi join allowed using(trip_id) order by trip_id,cast(stop_sequence as int)"""
 def seconds(t):
  h,m,s=map(int,t.split(':'));return h*3600+m*60+s
 result=db.execute(sql,[str(path)])
 last=None
 def save():
  if len(seq)<2:return
  line,mask,code=trips[last]
  for j,reg in enumerate(regions):
   if k!='cp' and j!=int(k in ('stcp','unir')):continue
   def inside(s):
    _,x,y,_=stops[s[0]]
    return (-9.56<x<-8.43 and 38.36<y<39.05) if j==0 else (-8.83<x<-8 and 40.72<y<41.52)
   if not inside(seq[0]) and not inside(seq[-1]):continue
   a=[];t=seq[0][1]
   for sid,arr,dep,b in seq:
    if arr<t or dep<arr:return
    if (k,sid) not in reg['ids']:
     reg['ids'][k,sid]=len(reg['s']);reg['s'].append(stops[sid])
    a.extend([reg['ids'][k,sid],arr-t,dep-t,b])
   pat=(line,tuple(a));reg['p'][pat].append([t,mask,code if k=='cp' else ''])
   reg['hash'][k]=digest
 digest=hashlib.sha256(p.read_bytes()).hexdigest()
 while chunk:=result.fetchmany(30000):
  for tid,sid,arr,dep,b in chunk:
   if tid!=last:
    if last:save()
    seq=[];last=tid
   seq.append((sid,seconds(arr),seconds(dep),b))
 if last:save()
regions=[dict(ids={},s=[],p=defaultdict(list),hash={}) for i in range(2)]
for k in 'cp fert mts stcp mobi tcb unir carris cm'.split():
 read(k)
 for j,r in enumerate(regions):
  data=dict(s=r['s'],hash=r['hash'],dates=dates,p=[[l,a,sorted(b)] for (l,a),b in r['p'].items()])
  json.dump(data,open(base/f'{j}.schedule','w'),separators=(',',':'),ensure_ascii=False)
  print(j,len(data['s']),len(data['p']),flush=True)
