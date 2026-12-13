"""Produce a local updater that uses the saved project embedded in an HTML copy."""
import base64
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
version = sys.argv[2] if len(sys.argv)>2 else "v246"
app = (root / f"obmerka-{version}.html").read_bytes()
output = Path(sys.argv[1])
page = r"""<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Обновление HTML-копии Обмерки до v246</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f3eb;color:#23231f;font:16px/1.5 system-ui,sans-serif}
main{width:min(650px,calc(100% - 32px));margin:9vh auto;padding:clamp(20px,5vw,36px);background:white;border:1px solid #dcd7ca;border-radius:12px}
h1{font-size:clamp(23px,5vw,32px);line-height:1.2;margin:0 0 16px}
input{display:block;width:100%;margin:8px 0 16px;font:inherit}
input::file-selector-button,button{padding:9px 13px;border:1px solid #155e75;border-radius:6px;font:inherit;cursor:pointer}
input::file-selector-button{background:#edf5f5;color:#164656;margin-right:8px}
button{color:white;background:#155e75}button:disabled{opacity:.45;cursor:default}
#status{min-height:1.5em;margin-bottom:0}
</style></head>
<body><main>
<h1>Обновить HTML-копию «Обмерки»</h1>
<p>Выберите сохранённый HTML или JSON проекта. Обновление выполняется на вашем устройстве. Новая копия откроется с выбранным планом, а исходный файл останется у вас.</p>
<label for="source">Файл проекта</label>
<input id="source" type="file" accept=".html,.htm,.json,text/html,application/json">
<button id="download" disabled>Скачать копию с v246</button>
<p id="status" role="status"></p>
</main>
<script id="app-template" type="application/octet-stream">__APP_BASE64__</script>
<script>
const input=document.querySelector('#source'), status=document.querySelector('#status'), button=document.querySelector('#download');
let project=null, filename='';
input.addEventListener('change',async()=>{
  project=null; button.disabled=true; status.textContent='';
  const file=input.files[0];
  if(!file) return;
  try {
    const source=await file.text();
    if(input.files[0]!==file) return;
    let data;
    if(file.name.toLowerCase().endsWith('.json')) {
      data=JSON.parse(source);
    } else {
      const prefix='const SAVED_JSON=';
      const line=source.split(String.fromCharCode(10)).map(x=>x.trim()).find(x=>x.startsWith(prefix));
      if(!line) throw Error('В HTML не найден сохранённый проект. Выберите копию из меню сохранения «Обмерки».');
      const literal=line.slice(prefix.length);
      data=JSON.parse(JSON.parse(literal.endsWith(';')?literal.slice(0,-1):literal));
    }
    if(!data || !Array.isArray(data.rooms) || !data.rooms.length ||
       (data.ver!=null && (!Number.isFinite(+data.ver) || +data.ver>1))) {
      throw Error('Файл не содержит совместимого проекта «Обмерки».');
    }
    project=data;
    filename=file.name.slice(0,file.name.lastIndexOf('.'))+'_v246.html';
    status.textContent=(data.name||'Проект')+' · помещений '+data.rooms.length;
    button.disabled=false;
  } catch(e) { status.textContent=e instanceof SyntaxError?'Не удалось прочитать данные проекта.':e.message; }
});
button.addEventListener('click',()=>{
  if(!project) return;
  const bytes=Uint8Array.from(atob(document.querySelector('#app-template').textContent.trim()),x=>x.charCodeAt(0));
  const html=new TextDecoder().decode(bytes);
  const slash=String.fromCharCode(92);
  const lit=JSON.stringify(JSON.stringify(project))
    .replaceAll('<',slash+'u003c')
    .replaceAll(String.fromCharCode(0x2028),slash+'u2028')
    .replaceAll(String.fromCharCode(0x2029),slash+'u2029');
  const patched=html
    .replace(/^const SAVED_JSON=.*$/m,()=> 'const SAVED_JSON='+lit+';')
    .replace(/^const PRELOAD_JSON=.*$/m,()=> 'const PRELOAD_JSON="null";');
  const url=URL.createObjectURL(new Blob([patched],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download=filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30_000);
  status.textContent='Копия готова к скачиванию. Откройте скачанный HTML.';
});
</script></body></html>"""
output.write_text(page.replace("v246",version).replace("__APP_BASE64__",base64.b64encode(app).decode("ascii")),encoding="utf-8")
