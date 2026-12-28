"""Build v299 from the verified v298 release; no project data embedded."""
from pathlib import Path
import re, html, sys
base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('index-v298.html')
out=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).with_name('index-v299.html')
root=Path(__file__).parent
s=base.read_text()
def repl(a,b):
 global s
 assert s.count(a)==1,(a[:130],s.count(a))
 s=s.replace(a,b,1)
repl('const APP_VER="v298", APP_DATE="29.12.2026";','const APP_VER="v299", APP_DATE="29.12.2026";')
# Persistent project controls and a separate local-save versus export action.
repl('<input class="projname" id="projname" placeholder="Название объекта" aria-label="Название объекта">','<input class="projname" id="projname" placeholder="Название объекта" aria-label="Название объекта" title="Название текущего проекта — можно изменить">')
repl('<button class="iconbtn" id="btnSaveFile" title="Сохранить: JSON, HTML, GitHub" aria-label="Сохранить проект" aria-haspopup="dialog" aria-expanded="false">','<button class="btn pri" id="saveLocal299" title="Сохранить в браузере">Сохранить</button><button class="iconbtn" id="btnSaveFile" title="Экспорт: JSON, HTML, GitHub" aria-label="Экспорт и синхронизация" aria-haspopup="dialog" aria-expanded="false">')
repl('<svg class="i" viewBox="0 0 24 24"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3"/><path d="M8 21v-7h8v7"/></svg>','<span class="top-text299">Экспорт ▾</span>')
repl('<svg class="i" viewBox="0 0 24 24"><path d="M3 7h6l2 2h10v10H3z"/><path d="M3 7V5h6l2 2"/></svg>','<span class="top-text299">Проекты ▾</span>')
repl('clearTimeout(saveT);\n  saveT=setTimeout(async()=>{const p=JSON.parse(JSON.stringify(S.project));try{await putProject(p);await setMeta("last",p.id);syncSoon();}catch(e){S.localSaving195=false;S.localError195=true;saveStatus195();hint("Не удалось сохранить план. Скачайте копию в файл.",5000);} },250);','scheduleProjectSave299(S.project);')
repl('putProject(JSON.parse(json)); setMeta("last",S.project.id);','cancelProjectSave299(S.project.id);S.project.updated=Date.now();histPrev=JSON.stringify(S.project);const restored299=cloneProject299(S.project);queueProjectWrite299(restored299).catch(e=>projectSaveError299(restored299.id,e));')
repl('<h2 id="saveTitle199">Сохранить проект</h2>','<h2 id="saveTitle199">Экспорт и синхронизация</h2>')
repl('if(f) await importBackup(f);','if(f) await projectAction299(()=>importBackup(f));')
# Route all existing project actions through one guarded project manager.
a=s.index('  if(op){ const all=await allProjects()||[]; const p=all.find(x=>x.id===op.dataset.open);')
b=s.index('\n\n  { const pb=',a)
s=s[:a]+'  if(op){await openProject299(op.dataset.open);return;}\n  const dp=e.target.closest("[data-delproj]");\n  if(dp){await deleteProject299(dp.dataset.delproj);return;}'+s[b:]
a=s.index('  if(A==="newproj"){');b=s.index('  if(A==="saveproj"){',a)
s=s[:a]+'  if(A==="newproj"){await createProject299(false);return;}\n'+s[b:]
repl('if(!data||!Array.isArray(data.rooms)){ hint("В файле нет помещений — это не проект «Обмерки»"); return; }','if(!data||!Array.isArray(data.rooms)||!data.rooms.length){ hint("В файле нет помещений — это не проект «Обмерки»"); return; }\n  if(!await saveCurrent299())return;')
repl('S.project=data; S.roomId=data.rooms[0].id; S.sel=null; S.draw=[]; S.mode="view";\n  $("#projname").value=data.name; await setMeta("last",data.id);\n  fitView(); render(); openSheet("summary");','await activateProject299(data);openSheet("summary");')
repl('<div class="plist" id="plist"><div class="empty">Загрузка…</div></div>','<div class="projects-active299"><span>Текущий проект</span><strong>${esc(S.project.name)}</strong></div><div class="project-actions299"><button class="btn pri" data-act="newproj">+ Новый проект</button><button class="btn" data-act="import">Импорт JSON</button><button class="btn" data-project-copy299>Сохранить копию</button></div><label class="field project-search299"><span>Найти проект</span><input id="projectSearch299" type="search" placeholder="Имя, вариант, адрес" autocomplete="off"></label><div class="plist" id="plist"><div class="empty">Загрузка…</div></div>')
repl('<div class="btnrow" style="margin-top:12px"><button class="btn pri" data-act="newproj">+ Новый объект</button>\n    <button class="btn" data-act="import">Загрузить из файла</button></div>','')
# Keep the original program's collision engine for validation, but let ordinary existing furniture
# be freely repositioned. Neither construction editing nor engineering rules are relaxed.
repl('function moveFurniture246(r,it,target,magnet=false) {\n  const check=furnitureMoveGuard246(S.project,r,it,true);','''function moveFurniture246(r,it,target,magnet=false) {
  if(allowArrange299(it)&&Number.isFinite(target.x)&&Number.isFinite(target.y)){
    it.x=target.x;it.y=target.y;if(target.mount!=null&&Number.isFinite(target.mount))it.mount=target.mount;return true;
  }
  const check=furnitureMoveGuard246(S.project,r,it,!freeEligible299(it));''')
repl('function snapFree(r,it,w){\n  const tol=', '''function snapFree(r,it,w){
  if(allowArrange299(it)){S.guides=null;return [snap(w[0]),snap(w[1])];}
  const tol=''')
repl('const prev=collision242.items.get(it.id);partitionResize262(r,it,prev?.geo);const now=geometry242(it);if(prev&&JSON.stringify(prev.geo)===JSON.stringify(now))continue;const hits=furnitureConflicts242(p,it,it.id,null,r,true),before=prev?new Map(furnitureConflicts242(p,{...it,...prev.geo},it.id,null,r,true).map(x=>[x.key,x.area])):new Map(),worse=hits.some(x=>x.area>(before.get(x.key)||0)+1);',
'''const prev=collision242.items.get(it.id);partitionResize262(r,it,prev?.geo);const now=geometry242(it);if(prev&&JSON.stringify(prev.geo)===JSON.stringify(now))continue;
if(allowArrange299(it)&&Number.isFinite(+it.x)&&Number.isFinite(+it.y)){collision242.items.set(it.id,{geo:now,rid:r.id});continue;}
const wallsOnly=!freeEligible299(it),hits=furnitureConflicts242(p,it,it.id,null,r,wallsOnly),before=prev?new Map(furnitureConflicts242(p,{...it,...prev.geo},it.id,null,r,wallsOnly).map(x=>[x.key,x.area])):new Map(),worse=hits.some(x=>x.area>(before.get(x.key)||0)+1);''')
repl('function acceptFurniture257(r,it,c){\n  if(!furnitureBound246(it)) return true;', '''function acceptFurniture257(r,it,c){
  if(!furnitureBound246(it)||allowArrange299(it)) return true;''')
# Keep deliberate overlaps upon reopening project. Never silently force ordinary furniture back in.
repl('if(!c||!isFree(c)||it.x==null) return;\n        if((p.rooms||[]).some(x=>x.points', 'if(!c||!isFree(c)||it.x==null||allowArrange299(it)) return;\n        if((p.rooms||[]).some(x=>x.points')
# Older guard was applied again during manual repositioning following structural edits:
# leave the structural remapping itself intact, but in free mode don't undo the move.
repl('const failed=pending.filter(m=>!furnitureFits246(furnitureMoveGuard246(p,m.r,m.it),m.it,m.allowed));',
     'const failed=pending.filter(m=>!allowArrange299(m.it)&&!furnitureFits246(furnitureMoveGuard246(p,m.r,m.it),m.it,m.allowed));')
# Floor/ceiling view should remain visible during action selection.
# Mouldings in the exact existing combined elevations; table is on the SAME sheet.
repl("const cut=mode==='tile'?tileCutSummary298(r,W,walls):'';", 
     "const cut=mode==='tile'?tileCutSummary298(r,W,walls):'';\n   const mould=mouldPrintRows299(W,walls.map(w=>w.wallIndex));\n   const stock=index===strips.length-1?mouldProcurementHTML299(r):'';")
repl('${drawing}${cut}</section>', '${drawing}${cut}${mould}${stock}</section>') 
# Reserve vertical drawing space for the actual moulding dimension table.
repl('const scale=Math.min(s,maxWidth/walls.reduce((sum,w)=>sum+w.lengthMm,0));',
'''const moldRows=walls.reduce((n,w)=>n+mouldOnWall299(W,w.wallIndex).length,0);
   const reserve=moldRows?Math.min(190,44+Math.min(moldRows,12)*13):0;
   const scale=Math.min(s,maxWidth/walls.reduce((sum,w)=>sum+w.lengthMm,0),Math.max(.025,(paper.height-270-reserve)/h));''')
# Legacy single-wall fallback preserves moulding mounting dimensions as well.
repl('<p class="kitnote">Размеры — в ${unitName()}. Синим — монтажные привязки, серым — мебель.</p></section>',
     '<p class="kitnote">Размеры — в ${unitName()}. Синим — монтажные привязки, серым — мебель.</p>${mouldPrintRows299(r,[i])}</section>')
# In F1, the embedded current guide is the main reference. Keep unrelated chapters.
m=re.search(r'<iframe[^>]+id="guideFrame241"[^>]+>',s)
assert m
tag=m.group()
src=re.search(r'srcdoc="(.*?)"',tag,re.S)
d=html.unescape(src.group(1))
d=d.replace('Обмерка v245 · справка','Обмерка v299 · справка')
def page(key,title,body):
 return f'<section class="page" id="{key}" hidden><h1>{title}</h1>{body}</section>'
start=page('start','Начать работу · v299','''<p class="lead">Выберите помещение, рабочий раздел и действие.</p><div class="steps"><div class="step"><b>Разделы слева</b><p>Планировка, Инженерия, Отделка, Мебель и оснащение, Чертежи и смета. На большом экране разделы закреплены слева; кнопкой «Разделы» панель можно свернуть.</p></div><div class="step"><b>Рабочее поле</b><p>Кнопки «План», «Развёртки» и «3D» переключают представление. Свойства и каталог открываются справа; чертёж не перекрывается.</p></div><div class="step"><b>Отделка</b><p>Полы: стяжка, тёплый пол, покрытия, плинтус. Стены: штукатурка, плитка и ГКЛ, обои, молдинги. Потолки — отдельный пункт.</p></div><div class="step"><b>Проверка и сохранение</b><p>Нажмите «Проверить» перед выпуском чертежей. Вверху «Проекты» — выбор объекта или варианта, поиск, новый проект и сохранение копии. «Сохранить» (Ctrl+S / ⌘S) записывает текущий проект в браузере; «Экспорт» — JSON, HTML и GitHub. Автосохранение работает после каждой правки и завершается перед сменой проекта. Сложные изменения лучше проверять на копии.</p></div></div>''')
d,n=re.subn(r'<section class="page" id="start" hidden>.*?</section>',lambda _:start,d,count=1,flags=re.S);assert n==1
edit=page('edit','Выбрать, переместить и изменить предмет','''<p class="lead">Перестановка мебели не должна требовать освобождать весь путь.</p><div class="steps"><div class="step"><b>Свободная расстановка</b><p>По умолчанию включена в каталоге и свойствах мебели. Перетаскивайте, поворачивайте и задавайте координаты даже при временном наложении. Предмет не откатывается из-за стен или других предметов. Новые положения сохраняются.</p></div><div class="step"><b>Точный поворот</b><p>Выберите предмет, в свойствах введите угол или нажмите ±90°. Можно использовать стрелки (10 мм), Shift (100 мм), Alt (1 мм).</p></div><div class="step"><b>Строгий режим</b><p>Снимите флажок «Свободная расстановка» для контроля пересечений. Отключение не переставляет уже сохранённые предметы. Короба ГКЛ, раздвижные перегородки, инсталляции и душевые ограждения остаются конструктивными объектами с прежними ограничениями.</p></div><div class="step"><b>Контроль перед монтажом</b><p>Временное пересечение — не допустимое монтажное решение. Откройте «Проверить», устраните конфликты и подтвердите размеры проходов.</p></div></div>''')
d,n=re.subn(r'<section class="page" id="edit" hidden>.*?</section>',lambda _:edit,d,count=1,flags=re.S);assert n==1
new=[
('moulding','Молдинги на стенах','''<p class="lead">Отделка → Стены · молдинги.</p><div class="steps"><div class="step"><b>1 · Стена и форма</b><p>Выберите помещение и стену в свойствах. Укажите рамку, горизонтальный или вертикальный профиль. Можно добавить несколько одинаковых рамок с заданным промежутком.</p></div><div class="step"><b>2 · Размеры</b><p>Все размеры задаются по внешним граням. Выберите левый или правый угол отсчёта, отступ до края молдинга, высоту низа от чистового пола, ширину и высоту.</p></div><div class="step"><b>3 · Профиль и проверка</b><p>Укажите ширину, выступ, материал, цвет и длину планки. Пересечение с проёмом или другим молдингом не допускается, инженерные точки отмечаются предупреждением. Если стена удалена, молдинг останется с предупреждением до ручной перепривязки.</p></div><div class="step"><b>4 · Рабочий чертёж и закупка</b><p>Молдинги автоматически появляются на общих развёртках с маркой, габаритами, ближайшим углом, высотой и размером профиля. Раскрой рамки — по внешней грани, запил 45°. В свойствах есть раскрой по планкам; отрезки длиннее планки требуют отдельного решения стыка.</p></div></div>'''),
('ceilings','Потолки','''<p class="lead">Отделка → Потолки. Выберите конкретное помещение.</p><div class="steps"><div class="step"><b>Тип и высота</b><p>Откройте параметры потолка. Высота до плиты и чистовая высота задаются отдельно. Натяжной и подвесной потолок можно настроить существующими инструментами.</p></div><div class="step"><b>Разделение задач</b><p>Конструкция и отделка — «Потолки». Светильники, шинопроводы и выключатели — «Инженерия → Освещение и выключатели».</p></div></div>'''),
('catalog','Мебель и оснащение по помещениям','''<p class="lead">Мебель и оснащение → Каталог по помещениям.</p><div class="steps"><div class="step"><b>Кухня</b><p>Кухонные модули отдельно от техники, вытяжек и моек; обеденная группа — в столовой.</p></div><div class="step"><b>Санузел и постирочная</b><p>Сантехнические приборы, мебель и аксессуары, стиральная и сушильная техника разделены. Точки подключения ХВС, ГВС и канализации — в инженерии.</p></div><div class="step"><b>Остальные помещения</b><p>Спальня, гостиная, гардеробная, детская и кабинет, прихожая, декор. Найдите модель через поисковую строку.</p></div><div class="step"><b>ИИ-планировщик</b><p>Экспериментальный инструмент пока недоступен. Используйте ручное размещение и проверку проекта.</p></div></div>'''),
('walltile','Раскладка плитки на стенах','''<p class="lead">Отделка → Стены · плитка и ГКЛ.</p><div class="steps"><div class="step"><b>Материал и начало</b><p>Выберите стену/грань, формат плитки, шов, ориентацию и точку начала сетки. Если задан старт от короба ГКЛ, сохраняйте этот край без автоматического симметричного пересчёта.</p></div><div class="step"><b>Чертежи</b><p>Подрезки и фактические швы берутся из проекта. Микроподрезки выводятся для проверки, а не исправляются скрытым сдвигом сетки. Проверьте раскладку, размеры ниш и экран ванны перед печатью.</p></div></div>''')]
for key,title,body in new:
 d=d.replace('</nav></header>','<button data-topic="'+key+'">'+title+'</button></nav></header>',1)
 d=d.replace('<div class="paging">',page(key,title,body)+'<div class="paging">',1)
# Replace outdated save guidance, not just the landing page.
saveguide=page('save','Проекты, сохранение и экспорт',"""<p class="lead">Локальная запись, файл и GitHub — разные копии.</p><div class="steps"><div class="step"><b>Проекты</b><p>Кнопка «Проекты» в верхней панели. Найдите объект, разверните варианты, выберите нужный. Перед сменой текущий проект записывается в браузер; при ошибке переключение отменяется. История отмены относится только к открытому проекту.</p></div><div class="step"><b>Сохранить</b><p>Кнопка «Сохранить» или Ctrl+S / ⌘S. Изменения также автоматически сохраняются после редактирования. Надпись «В браузере ✓» означает локальную запись, не резервную копию.</p></div><div class="step"><b>Создать или сохранить копию</b><p>«Проекты → Новый проект» создаёт пустой объект. «Сохранить копию» создаёт независимый вариант с новым именем, не заменяя исходный проект. Для переноса используйте импорт JSON.</p></div><div class="step"><b>Экспорт</b><p>JSON — файл данных без фотографий; HTML — приложение со встроенным проектом. GitHub — приватный репозиторий данных, если он подключён. В режиме «Только в памяти» обязательно выгрузите резервную копию: закрытие вкладки может привести к потере данных.</p></div></div>""")
d,n=re.subn(r'<section class="page" id="save" hidden>.*?</section>',lambda _:saveguide,d,count=1,flags=re.S);assert n==1
# The help topic order follows both button and section order.
newtag=tag[:src.start(1)]+html.escape(d,quote=True)+tag[src.end(1):]
s=s[:m.start()]+newtag+s[m.end():]
repl("const topic={hf:'hf',cover:'cover',baseboard:'baseboard',lite:'light',sw:'light',sock:'edit',cables215:'wire',wire:'wire',water:'water',water215:'water',sewer215:'water',plumb:'water',drawings:'print'}[S.work]||'start'",
     "const topic={hf:'hf',cover:'cover',baseboard:'baseboard',lite:'light',sw:'light',sock:'edit',cables215:'wire',wire:'wire',water:'water',water215:'water',sewer215:'water',plumb:'water',drawings:'print',moulding299:'moulding',ceilw:'ceilings',wallfin:'walltile',furn:'catalog'}[S.work]||'start'")
# Insert code in the original app closure before init, not in an unrelated global script.
needle="\nconst SAVED_JSON='';"
assert s.count(needle)==1
s=s.replace(needle,'\n'+(root/'revision299.js').read_text()+'\n'+(root/'project299.js').read_text()+'\n'+needle,1)
# Append style to normal document. Do not change print geometry or mobile field mode.
assert s.count('</body>\n</html>')==1
s=s.replace('</body>\n</html>','<style id="revision299-style" data-source-tail265>\n'+(root/'revision299.css').read_text()+'\n</style>\n</body>\n</html>')
assert "const SAVED_JSON='';" in s and "const PRELOAD_JSON='null';" in s
out.write_text(s)
print(out, out.stat().st_size)
