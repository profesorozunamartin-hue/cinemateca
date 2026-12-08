#!/usr/bin/env python3
"""Prepare only official public thumbnail references, not media files."""
import json,re,time
from pathlib import Path
import prepare_episode_thumbs as helper
OUT=Path('portal/collection-thumbs')
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    rows=json.loads(Path('portal/collections-data.json').read_text(encoding='utf-8'))['items']
    report={}
    for row in rows:
        slug=row.get('slug','');section=row.get('section','');playlist=row.get('playlist','');n=row.get('count',0)
        if section not in ('infantil','documentales') or not re.fullmatch(r'[a-z0-9-]{1,150}',slug) or not re.fullmatch(r'[\w-]{10,100}',playlist) or not 1<n<=2000:continue
        key=section+'-'+slug;path=OUT/(key+'.json');ids=[None]*n
        for i,ep in enumerate(row.get('episodes',[])[:n]):
            if helper.valid(ep.get('id')):ids[i]=ep['id']
        try:
            if path.exists():
                old=json.loads(path.read_text())
                if old.get('playlist')==playlist and len(old.get('ids',[]))==n:
                    for i,v in enumerate(old['ids']):
                        if helper.valid(v):ids[i]=v
            soup=helper.get(helper.BASE+'/tv/ver/'+slug+'/')
            if not re.search(r'youtube\.com/playlist\?list='+re.escape(playlist)+r'(?![\w-])',helper.txt(soup)):raise ValueError('Playlist mismatch')
            anchors=helper.visible_ids(soup,row)
            full=helper.json_ids(soup,row,anchors)
            for i,v in enumerate(full or []):
                if helper.valid(v):ids[i]=v
            for i,v in anchors.items():
                if helper.valid(v):ids[i]=v
            status='complete' if all(ids) else 'partial'
        except Exception as e:status=str(e)
        if any(ids):path.write_text(json.dumps({'playlist':playlist,'ids':ids},separators=(',',':'))+'\n')
        report[key]={'known':sum(bool(x) for x in ids),'total':n,'status':status}
        print(key,report[key],flush=True)
        time.sleep(.2)
    (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()
