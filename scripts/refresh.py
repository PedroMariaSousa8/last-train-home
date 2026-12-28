"""Rebuild deterministic bundles. Only the CI publish step changes the live snapshot."""
import datetime,hashlib,requests,subprocess,sys,json,zipfile,shutil,gzip,os
from zoneinfo import ZoneInfo
from pathlib import Path
import geopandas as gp
base=Path('.cache');base.mkdir(exist_ok=True)
def get(url,name,weekly=False):
    target=base/name
    if weekly and target.exists():return target
    etag=base/(name+'.etag')
    headers={'If-None-Match':etag.read_text()} if etag.exists() and target.exists() else {}
    for attempt in range(3):
        try:
            with requests.get(url,headers=headers,stream=True,timeout=120) as r:
                if r.status_code==304:return target
                r.raise_for_status()
                tmp=target.with_suffix('.partial')
                with tmp.open('wb') as f:
                    for part in r.iter_content(2**20):
                        f.write(part)
                        if f.tell()>1_500_000_000:raise ValueError(name)
                if name.endswith('.zip'):
                    with zipfile.ZipFile(tmp) as z:
                        if sum(m.file_size for m in z.infolist())>6_000_000_000:raise ValueError('Archive too large')
                tmp.replace(target)
                if r.headers.get('etag'):etag.write_text(r.headers['etag'])
                return target
        except requests.RequestException:
            if attempt==2:raise
            import time
            time.sleep(2**attempt)
def run(*cmd):subprocess.run(cmd,check=True)
today=datetime.datetime.now(ZoneInfo('Europe/Lisbon')).date()
sources=json.load(open('sources.json'))
portal=requests.get('https://dadosabertos.cm-porto.pt/api/3/action/package_show?id=horarios-paragens-e-rotas-stcp',timeout=40)
if portal.ok:
    links=[r['url'] for r in portal.json()['result']['resources'] if r['url'].startswith('https://dadosabertos.cm-porto.pt/') and r['url'].endswith('.zip')]
    if links:sources['stcp']=links[-1]
hashes={}
for k in 'cp fert mts stcp carris cm mobi tcb unir'.split():
    f=get(sources[k],k+'.zip')
    hashes[k]=hashlib.sha256(f.read_bytes()).hexdigest()
streets=base/'0.edges'
old=json.load(gzip.open('public/0.s'))
previous=old['hash']|json.load(gzip.open('public/1.s'))['hash']
if hashes==previous and old['dates'][1]==today.strftime('%Y%m%d') and streets.exists() and (base/'1.edges').exists():
    print('No timetable change');sys.exit(0)
run(sys.executable,'scripts/timetable.py',str(base),today.isoformat())
rebuild=not streets.exists() or not (base/'1.edges').exists()
if rebuild:
    get('https://download.geofabrik.de/europe/portugal-latest.osm.pbf','pt.pbf',True)
    subprocess.run([sys.executable,'../scripts/streets.py','pt.pbf'],cwd=base,check=True)
    run(sys.executable,'scripts/cartography.py',str(base))
if not (base/'grid.csv').exists():
    grid=get('https://gisco-services.ec.europa.eu/census/2021/Eurostat_Census-GRID_2021_V3.zip','grid.zip',True)
    with zipfile.ZipFile(grid) as z,open(base/'grid.csv','wb') as dst:
        for line in z.open(next(n for n in z.namelist() if n.endswith('V3.csv'))):
            if b'PT' in line:dst.write(line)
if not (base/'lau.geojson').exists():
    g=get('https://gisco-services.ec.europa.eu/distribution/v2/lau/geojson/LAU_RG_01M_2024_4326.geojson','lau.geojson.src',True)
    gp.read_file(g,where="CNTR_CODE='PT'").to_file(base/'lau.geojson')
if rebuild:
    run(sys.executable,'scripts/detail.py',str(base))
    for f in base.glob('[01].r[012]'):shutil.copyfile(f,Path('public',f.name))
run('g++','-O3','-std=c++17','scripts/paths.cpp','-o',str(base/'paths'))
run(sys.executable,'scripts/access.py',str(base))
for i in [0,1]:
    new=json.load(open(base/f'{i}.schedule'))
    old=json.load(gzip.open(f'public/{i}.s'))
    for op in old['hash']:
        # A known end of service should not prevent other operators renewing.
        valid=any(day>=today.strftime('%Y%m%d') and any(
            old['s'][seq[0]][3]==op and any(mask>>i&1 for _,mask,_ in trips)
            for _,seq,trips in old['p']) for i,day in enumerate(old['dates']))
        if not valid:continue
        if op not in new['hash'] or sum(p[3]==op for p in new['s'])<.8*sum(p[3]==op for p in old['s']):
            raise RuntimeError('Service loss requires review: '+op)
    for k,suffix in [('schedule','s'),('map','m')]:
        if (base/f'{i}.{k}').exists():
            Path(f'public/{i}.{suffix}').write_bytes(gzip.compress((base/f'{i}.{k}').read_bytes(),compresslevel=6,mtime=0))
run(sys.executable,'scripts/manifest.py')
run('node','--test')
