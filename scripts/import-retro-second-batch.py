import os,re,json,hashlib,tempfile,subprocess,collections,shutil,zipfile,stat
from pathlib import Path
import boto3
from botocore.config import Config
endpoint=re.sub(r'\s+','',os.environ['R2_ENDPOINT']).rstrip('/')
endpoint=re.sub(r'/cinemateretro$','',endpoint)
if re.fullmatch(r'[a-fA-F0-9]{32}',endpoint): endpoint='https://'+endpoint+'.r2.cloudflarestorage.com'
elif not endpoint.startswith('https://'): endpoint='https://'+endpoint
if not re.fullmatch(r'https://[a-fA-F0-9]{32}(?:\.(?:eu|fedramp|us))?\.r2\.cloudflarestorage\.com',endpoint): raise SystemExit('Endpoint R2 no valido')
s3=boto3.client('s3',endpoint_url=endpoint,region_name='auto',config=Config(signature_version='s3v4',s3={'addressing_style':'path'}))
bucket='cinemateretro'
existing={}
for page in s3.get_paginator('list_objects_v2').paginate(Bucket=bucket):
    existing.update({o['Key']:o['Size'] for o in page.get('Contents',[])})
def norm(s): return re.sub(r'[^a-z0-9]','',s.casefold())
def system(s):
    n=norm(s)
    if 'neogeo' in n: return 'neogeo'
    if 'mame' in n: return 'mame'
    if n in ('playstation','sonyplaystation','playstationone','psx','ps1') or 'playstation1' in n or 'ps1' in n: return 'psx'
    return None
def archive(k):
    return re.search(r'\.(rar|zip|7z|\d{3})$',k,re.I)
# Explicit second-batch sources; if absent, inspect the exact previously verified ten-volume collection.
sources=[]
for k in existing:
    if k.startswith(('roms/','catalog/','bios/')) or k.endswith('/'): continue
    n=norm(k)
    if ('cinematearcadeps1' in n or any(system(x) for x in Path(k).parts)) and archive(k):
        sources.append(k)
    elif k.startswith('entrada/') and any(system(x) for x in Path(k).parts) and Path(k).suffix.lower() in {'.bin','.iso','.chd','.cue','.pbp'}:
        sources.append(k)
if not sources:
    parts={int(m[1]):k for k in existing if (m:=re.fullmatch(r'entrada/CineMATE_Juegos\.zip\.part(\d{2})\.rar',k,re.I))}
    if set(parts)!=set(range(1,11)):
        raise SystemExit('No hay segunda tanda independiente ni diez volumenes verificados completos.')
    sources=[parts[i] for i in range(1,11)]
    print('Se inspeccionara la coleccion original de diez volumenes exclusivamente para Arcade, Neo Geo y PS1.',flush=True)
print('Fuentes detectadas:',len(sources),'bytes:',sum(existing[k] for k in sources),flush=True)
# All writes are additive and originals are retained.
key_catalog='catalog/games.json'
current=s3.get_object(Bucket=bucket,Key=key_catalog)
old=json.loads(current['Body'].read())
manifest={g['id']:g for g in old['games']}
if len(manifest)!=len(old['games']): raise SystemExit('IDs duplicados en el catalogo previo')
merged=dict(manifest); counts=collections.Counter(); skipped=collections.Counter(); pending={}; bios=None
env={k:v for k,v in os.environ.items() if not k.startswith(('AWS_','R2_','ACTIONS_','GITHUB_'))}
def regular(base):
    return [p for p in base.rglob('*') if p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(base.resolve())]
def extract(p,dest):
    dest.mkdir(parents=True,exist_ok=True)
    info=subprocess.run(['7z','l','-slt',str(p)],check=True,capture_output=True,text=True,errors='replace',env=env)
    total=sum(int(n) for n in re.findall(r'^Size = (\d+)\s*$',info.stdout,re.M))
    if total>shutil.disk_usage(dest).free-200_000_000: raise RuntimeError('Espacio temporal insuficiente para extraer')
    for name in re.findall(r'^Path = (.+)$',info.stdout,re.M)[1:]:
        q=Path(name.replace('\\','/'))
        if q.is_absolute() or '..' in q.parts or re.match(r'^[A-Za-z]:',name): raise RuntimeError('Ruta insegura en archivo')
    subprocess.run(['7z','x','-y','-bd','-bso0','-o'+str(dest),str(p)],check=True,env=env)
def hashfile(p):
    with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def is_romzip(p):
    try:
        with zipfile.ZipFile(p) as z:
            names=[i.filename for i in z.infolist() if not i.is_dir()]
            if not names or any(Path(n.replace('\\','/')).is_absolute() or '..' in Path(n.replace('\\','/')).parts for n in names): return False
            # A ROM set contains chip dumps, not nested collections or executables.
            return not any(Path(n).suffix.lower() in {'.zip','.rar','.7z','.exe','.dll','.bat','.cmd','.ps1','.sh','.js','.msi','.lnk'} for n in names)
    except (OSError,zipfile.BadZipFile): return False
def register(p,core,name=None):
    global bios
    ext=p.suffix.lower()
    if core in ('mame','neogeo'):
        if ext!='.zip' or not is_romzip(p): skipped[core+' no compatible']+=1;return
        if p.name.lower()=='neogeo.zip':
            if core=='neogeo': bios=p
            skipped['BIOS']+=1;return
    elif core=='psx':
        if ext not in ('.chd','.iso','.pbp','.bin'): skipped['PS1 auxiliar']+=1;return
        with p.open('rb') as f: h=f.read(32)
        if ext=='.chd' and h[:8]!=b'MComprHD': skipped['PS1 CHD invalido']+=1;return
        if ext=='.pbp' and h[:4]!=b'\0PBP': skipped['PS1 PBP invalido']+=1;return
        if ext=='.bin':
            # Preserve disc images. Raw data track with sync bytes can be represented by a one-track cue.
            # If a matching cue exists, use it instead. Multi-track files are not silently misassembled.
            cue=next((q for q in p.parent.iterdir() if q.suffix.lower()=='.cue' and q.stem.casefold()==p.stem.casefold()),None)
            if cue:
                lines=cue.read_text(encoding='utf-8',errors='replace')
                if len(re.findall(r'^\s*FILE\s+',lines,re.M|re.I))!=1:
                    skipped['PS1 CUE multipista pendiente']+=1;return
            elif h[:12]!=b'\0'+b'\xff'*10+b'\0' or p.stat().st_size%2352:
                skipped['PS1 BIN sin CUE identificable']+=1;return
            else:
                mode='MODE2/2352' if h[15]==2 else 'MODE1/2352' if h[15]==1 else None
                if not mode: skipped['PS1 modo desconocido']+=1;return
                lines='FILE "disc.bin" BINARY\n  TRACK 01 '+mode+'\n    INDEX 01 00:00:00\n'
            name=p.stem
            output=converted/(hashfile(p)+'.chd')
            if not output.exists():
                work=converted/(hashfile(p)+'-work');work.mkdir()
                # Symlink only to the already extracted regular file; chdman is run with no credentials.
                (work/'disc.bin').symlink_to(p.resolve())
                lines=re.sub(r'^\s*FILE\s+.*$','FILE "disc.bin" BINARY',lines,flags=re.M|re.I)
                (work/'disc.cue').write_text(lines,encoding='utf-8')
                run=subprocess.run(['chdman','createcd','-i',str(work/'disc.cue'),'-o',str(output)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,env=env)
                if run.returncode: 
                    output.unlink(missing_ok=True);skipped['PS1 conversion pendiente']+=1;return
            p=output;ext='.chd'
    else: return
    if p.stat().st_size==0: return
    digest=hashfile(p)
    if digest in merged: counts[core+' duplicados']+=1;return
    key=f'roms/{core}/{digest}{ext}'
    size=p.stat().st_size
    if key in existing and existing[key]!=size: raise RuntimeError('Objeto existente inconsistente')
    title=name or p.stem
    filename=title+ext if core=='psx' else p.name
    merged[digest]={'id':digest,'title':title,'filename':filename,'core':core,'key':key,'size':size}
    if key not in existing: pending[digest]=(p,merged[digest])
    counts[core]+=1
with tempfile.TemporaryDirectory() as td:
    root=Path(td);incoming=root/'incoming';incoming.mkdir();converted=root/'converted';converted.mkdir()
    if sum(existing[k] for k in sources)>shutil.disk_usage(root).free-500_000_000: raise SystemExit('Espacio temporal insuficiente')
    for k in sorted(sources):
        p=incoming/k
        if not p.resolve().is_relative_to(incoming.resolve()): raise SystemExit('Ruta R2 insegura')
        p.parent.mkdir(parents=True,exist_ok=True)
        s3.download_file(bucket,k,str(p))
    roots=[]
    for p in regular(incoming):
        rel=p.relative_to(incoming)
        core=next((system(x) for x in reversed(rel.parts) if system(x)),None)
        n=p.name.lower()
        part=re.search(r'\.part(\d+)\.rar$',n)
        split=re.search(r'\.(\d{3})$',n)
        if (part and int(part[1])!=1) or (split and int(split[1])!=1): continue
        if core in ('mame','neogeo') and p.suffix.lower()=='.zip' and is_romzip(p):
            register(p,core);continue
        if p.suffix.lower() in ('.bin','.iso','.chd','.pbp','.cue'):
            if core=='psx' and p.suffix.lower()!='.cue': register(p,core)
            elif p.suffix.lower()=='.chd': skipped['MAME CHD auxiliar']+=1
            continue
        if not archive(n): continue
        # Aggregate archives can carry all three consoles; infer from inner directory names.
        if 'cinematearcadeps1' in norm(n): core=None
        dest=root/'expanded'/str(len(roots));extract(p,dest);roots.append((dest,core))
    for base,default in roots:
        nested=[]
        for p in regular(base):
            rel=p.relative_to(base)
            core=next((system(x) for x in reversed(rel.parts[:-1]) if system(x)),default)
            if p.suffix.lower() in ('.rar','.7z') or (p.suffix.lower()=='.zip' and (norm(p.stem)=='cinematejuegos' or (core and not is_romzip(p)))):
                if re.search(r'\.part(?!0*1\.rar)\d+\.rar$',p.name,re.I):continue
                dest=root/'nested'/hashlib.sha256(str(p).encode()).hexdigest()[:20]
                extract(p,dest);nested.append((dest,core));continue
            if core in ('mame','neogeo') and p.suffix.lower()=='.chd':skipped['MAME CHD auxiliar']+=1;continue
            if core and p.suffix.lower() in ('.zip','.bin','.iso','.chd','.pbp'):register(p,core)
        roots.extend(nested)
        if len(roots)>500: raise SystemExit('Estructura de archivo inesperada')
    print('Nuevas entradas por consola:',dict(counts),'Auxiliares o pendientes:',dict(skipped),flush=True)
    if not any(counts[k] or counts[k+' duplicados'] for k in ('mame','neogeo','psx')): raise SystemExit('No se encontraron juegos válidos de estas tres consolas en los archivos disponibles; originales y catalogo intactos.')
    print('Catalogo previo:',len(manifest),'Nuevos:',len(merged)-len(manifest),'Bytes adicionales:',sum(g['size'] for p,g in pending.values()),flush=True)
    if bios and 'bios/neogeo.zip' not in existing:
        with bios.open('rb') as f:s3.put_object(Bucket=bucket,Key='bios/neogeo.zip',Body=f,ContentType='application/zip',IfNoneMatch='*')
    for i,(p,g) in enumerate(pending.values(),1):
        with p.open('rb') as f:s3.put_object(Bucket=bucket,Key=g['key'],Body=f,ContentType='application/octet-stream',IfNoneMatch='*')
        if i%25==0:print('Juegos almacenados:',i,flush=True)
    payload=json.dumps({**old,'games':sorted(merged.values(),key=lambda g:g['title'].casefold())},ensure_ascii=False).encode()
    latest=s3.get_object(Bucket=bucket,Key=key_catalog)
    if json.loads(latest['Body'].read())!=old:raise SystemExit('El catalogo cambio; se conserva sin sobrescribir')
    s3.put_object(Bucket=bucket,Key=key_catalog,Body=payload,ContentType='application/json',IfMatch=latest['ETag'])
    print('Importacion completada:',len(merged),'Catalogo por consola:',dict(collections.Counter(g['core'] for g in merged.values())),flush=True)
    print('Originales intactos. No se elimino ningun archivo.',flush=True)
