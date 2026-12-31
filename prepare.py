"""Run python prepare.py SOURCE with Pillow installed. SOURCE holds 1/, 2/, 3/ and cover.jpg."""
from concurrent.futures import ThreadPoolExecutor
import json
import re
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageOps

def numeric(path):
    return [int(s) if s.isdigit() else s.casefold() for s in re.split(r'(\d+)',path.as_posix())]

def prepare(src, target, maximum):
    with Image.open(src) as raw:
        image=ImageOps.exif_transpose(raw)
        image.thumbnail(maximum, Image.Resampling.LANCZOS)
        image.save(target,quality=92,method=5)
    with Image.open(target) as check:
        check.load()
        assert check.size==image.size
    return image.width>image.height

def run(root):
    formats={'.jpg','.jpeg','.png','.webp','.avif'}
    cover,=[p for p in root.iterdir() if p.stem=='cover' and p.suffix.lower() in formats]
    chapters=[]
    with tempfile.TemporaryDirectory(dir='.') as tmp, ThreadPoolExecutor(3) as pool:
        tmp=Path(tmp)
        prepare(cover,tmp/'cover.webp',(1100,1700))
        for n in range(1,4):
            files=sorted((f for f in (root/str(n)).rglob('*') if f.suffix.lower() in formats and not f.name.startswith('.')),key=numeric)
            if not files:
                raise ValueError(f'Chapter {n} has no images')
            pages=[]
            wide=[]
            jobs = [pool.submit(prepare,f,tmp/f'{n}-{i:03}.webp',(3600,2700))
                    for i,f in enumerate(files,1)]
            for i,f in enumerate(files,1):
                name=f'{n}-{i:03}.webp'
                spread=jobs[i-1].result()
                if spread:
                    wide.append(i-1)
                print(n,i,f.name,'spread' if spread else '')
                pages.append('chapters/'+name)
            thumb=f'thumb-{n}.webp'
            prepare(tmp/Path(pages[0]).name,tmp/thumb,(360,550))
            chapters.append(dict(wide=wide,thumb='chapters/'+thumb,pages=pages,name=f'{len(files)} стр.',date=''))
        data=dict(cover='chapters/cover.webp',chapters=chapters)
        (tmp/'pages.js').write_text('Object.assign(manga,'+json.dumps(data,ensure_ascii=False)+')\n',encoding='utf8')
        Path('chapters').mkdir(exist_ok=True)
        for f in tmp.glob('*.webp'):
            f.replace(Path('chapters')/f.name)
        (tmp/'pages.js').replace('pages.js')

if __name__=='__main__':
    run(Path(sys.argv[1]))
