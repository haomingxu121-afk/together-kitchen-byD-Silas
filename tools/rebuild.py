"""Build both static Pages and self-contained file:// deliverables from the Step 2C media archive."""
import argparse
import base64
import gzip
import json
import re
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
project = Path(__file__).resolve().parents[1]
previous = project.parent / '一起厨房-v39-Step-2C'
parser.add_argument('--base', type=Path, default=previous/'一起厨房-Step-2C-离线版.html')
parser.add_argument('--order', type=Path, default=previous/'src/script-order.txt')
args = parser.parse_args()
src = project/'src'
shell = (src/'shell.html').read_text()
archive = re.search(r'<script id="kitchen-preview"[^>]*>([^<]+)', args.base.read_text())
pack = json.loads(gzip.decompress(base64.b64decode(archive[1])))
base_scripts = dict(zip(args.order.read_text().splitlines(), pack['scripts']))
order = (src/'script-order.txt').read_text().splitlines()
modules = {n:(src/n).read_text() if (src/n).is_file() else base_scripts[n] for n in order}
css_files = ['style.css','theme-ghibli-apple.css','theme-ghibli-watercolor.css','theme-ghibli-bright-pages.css','theme-kitchen-nav.css','theme-home-mobile.css','theme-demo-route.css','theme-board-shelf.css','theme-kanshan-slip.css']
pack['css'] = '\n'.join((src/n).read_text() for n in css_files)
pack['scripts'] = list(modules.values())
pack['copyPack'] = json.loads((project/'kanshan-copy-pack.json').read_text())
def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(',',':'))
compressed = gzip.compress(compact(pack).encode(), compresslevel=8, mtime=0)
(project/'一起厨房-Step-3-离线版.html').write_text(shell.replace('__PAYLOAD__',base64.b64encode(compressed).decode()))
pages = project/'pages'
files = []
def emit(name, content):
    dest = pages/name
    dest.parent.mkdir(parents=True,exist_ok=True)
    if isinstance(content,bytes):
        dest.write_bytes(content)
    else:
        dest.write_text(content)
    files.append(name)

for name,uri in pack['images'].items():
    emit(name,base64.b64decode(uri.split(',',1)[1]))
for bank,folder in [('kitchen-audio-bank.js','assets/sounds'),('assets/soundscape/offline.js','assets/soundscape')]:
    source = modules.pop(bank)
    for key,value in json.loads(source.split('=',1)[1].strip().rstrip(';')).items():
        emit(f'{folder}/{key}.mp3',base64.b64decode(value))
source = modules['kitchen-sounds.js']
a=source.index('const data = window.KitchenAudioBank')
b=source.index('.catch(error =>',a)
modules['kitchen-sounds.js'] = source[:a]+"""const decoded = fetch('assets/sounds/'+encodeURIComponent(name)+'.mp3')
        .then(r=>{if(!r.ok)throw Error('缺少音效 '+name);return r.arrayBuffer()})
        .then(bytes=>context.decodeAudioData(bytes))"""+source[b:]
source = modules['kitchen-music.js']
a=source.index('  function fileTracks()')
b=source.index('  function buffer(',a)
modules['kitchen-music.js']=source[:a]+"""  async function readAudio(name){
    const response=await fetch(dir+encodeURIComponent(name)+'.mp3');
    if(!response.ok)throw Error('缺少音乐 '+name);
    return ctx.decodeAudioData(await response.arrayBuffer());
  }
"""+source[b:]
# Local sharing uses a compact code inside file:// and a navigable link on Pages.
modules['design-room.js']=modules['design-room.js'].replace("const localShare='file:'==='file:'","const localShare=location.protocol==='file:'")
emit('kitchen.js','\n;\n'.join(modules.values()))
for n in css_files:
    emit(n,(src/n).read_text())
# Related articles are read only when opened.
for name,article in pack['recipes'].items():
    emit('reading/'+name,article)
emit('reading/source-notes.html',pack['sourceNotes'])
metadata={key:pack[key] for key in ('galleryNames','knowledge','workshop','copyPack')}
metadata['images']={key:key for key in pack['images']}
emit('kitchen-data.json',compact(metadata))
online = shell.replace("connect-src 'none'","connect-src 'self'").replace("img-src data:", "img-src 'self' data:").replace("media-src data:", "media-src 'self' data:").replace("font-src data:", "font-src 'self' data:")
online = re.sub(r'<script id="kitchen-preview".*?</script>', '', online, count=1, flags=re.S)
a=online.index('  const encoded=')
b=online.index('  const images=',a)
online=online[:a]+"""  const loadStyle=name=>new Promise((resolve,reject)=>{
    const link=document.createElement('link');link.rel='stylesheet';link.href=name;
    link.onload=resolve;link.onerror=()=>reject(Error(name));document.head.append(link);
  });
  const [pack]=await Promise.all([fetch('kitchen-data.json').then(r=>r.json()),..."""+compact(css_files)+""".map(loadStyle)]);
"""+online[b:]
online=online.replace("window.self===window.top&&location.protocol==='file:'","window.self===window.top").replace("document.addEventListener('click',e=>{\n   const a=e.target.closest('a[href]')","document.addEventListener('click',async e=>{\n   const a=e.target.closest('a[href]')")
online=online.replace("const article=source?pack.sourceNotes:pack.recipes[path.split('/').at(-1)];","const name=source?'source-notes.html':path.split('/').at(-1);\n   const article=await fetch('reading/'+encodeURIComponent(name)).then(r=>r.ok?r.text():'').catch(()=>'');")
a=online.index('  const style=document.createElement')
b=online.index('  if(!window.KitchenRoom)',a)
online=online[:a]+"""  await new Promise((resolve,reject)=>{const js=document.createElement('script');js.src='kitchen.js';js.onload=resolve;js.onerror=reject;document.body.append(js)});
"""+online[b:]
# Preload the executable while the theme and tiny configuration are being read.
online=online.replace('</head>','<link rel="preload" as="script" href="kitchen.js"></head>')
emit('index.html',online)
emit('.nojekyll','')
with zipfile.ZipFile(project/'pages.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for name in sorted(files):
        z.write(pages/name,name)
print(len(files),'files;',len(online.encode()),'byte index')
