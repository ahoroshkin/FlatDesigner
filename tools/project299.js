/* v299: project switching and local saves. Store snapshots by project ID, never by the
 * active project at timer execution; serialize local writes and flush before switching. */
const pendingProject299=new Map();
let projectWrites299=Promise.resolve(),projectBusy299=false,projectListEpoch299=0;
function cloneProject299(p){return JSON.parse(JSON.stringify(p));}
function cancelProjectSave299(id){const entry=pendingProject299.get(id);if(entry){clearTimeout(entry.timer);pendingProject299.delete(id);}}
function queueProjectWrite299(p){
 const task=projectWrites299.catch(()=>{}).then(async()=>{
  await putProject(p);
  if(S.project?.id===p.id)await setMeta('last',p.id);
  syncSoon();return storageOK!==false;
 });
 projectWrites299=task;
 return task;
}
function projectSaveError299(id,e){if(S.project?.id===id){S.localSaving195=false;S.localError195=true;saveStatus195();}hint('Не удалось сохранить проект. Выгрузите JSON-копию. '+(e?.message||''),5000);}
function scheduleProjectSave299(p){
 const snap=cloneProject299(p);cancelProjectSave299(snap.id);
 const entry={snapshot:snap,timer:null};
 entry.timer=setTimeout(()=>{if(pendingProject299.get(snap.id)!==entry)return;pendingProject299.delete(snap.id);queueProjectWrite299(snap).catch(e=>projectSaveError299(snap.id,e));},250);
 pendingProject299.set(snap.id,entry);
}
async function saveCurrent299(notify=false){
 if(!S.project||window.OBM_RO||S.ro)return false;
 const p=cloneProject299(S.project);cancelProjectSave299(p.id);S.localSaving195=true;saveStatus195();
 try{const durable=await queueProjectWrite299(p);if(notify)hint(durable?'Проект сохранён в этом браузере':'Проект только в памяти вкладки. Скачайте JSON, чтобы не потерять данные.',4000);return true;}
 catch(e){projectSaveError299(p.id,e);return false;}
}
function isolateProjectHistory299(){HIST.length=0;HISTL.length=0;REDO.length=0;histPrev=JSON.stringify(S.project);updateHistBtn();}
async function activateProject299(p){
 if(!p?.rooms?.length)throw Error('В проекте нет помещений');
 ensureFlat(p);migrateNet(p);
 // Do not carry geometry, selection, operation, undo stack, view cache or wall index across projects.
 closeSheet();cancelOperation242();S.project=p;S.roomId=p.rooms[0].id;S.sel=null;S.multi=new Set();S.marq=null;S.draw=[];S.mline=[];S.wall=0;S.elevWall=0;S.views={};S.vmode='plan';S.stage='final';S.work='rooms';S.catGroup=null;S.palG=null;S.palS=null;S.netFrom=null;S.repeat=false;S.structEdit=false;S.roomsAll=false;S.roomsAllFor=null;S.palOpen=false;S.serviceId=null;S.serviceProject=null;S.localSaving195=false;S.localError195=false;
 if(S.soloPrev)LAYERS.forEach(([k])=>S.layers[k]=S.soloPrev[k]!==false);S.solo=null;S.soloPrev=null;
 moldSelection299=null;const panel=document.getElementById('servicePanel');if(panel)panel.hidden=true;
 $('#projname').value=p.name;await setMeta('last',p.id);isolateProjectHistory299();fitView();renderRooms();render();
}
async function projectAction299(fn){
 if(projectBusy299)return;projectBusy299=true;
 try{await fn();}catch(e){hint('Не удалось открыть или сохранить проект: '+e.message,5000);}finally{projectBusy299=false;}
}
async function openProject299(id){return projectAction299(async()=>{
 if(S.project?.id===id){closeSheet();return;}
 if(!(window.OBM_RO||S.ro)&&!await saveCurrent299())return;
 const list=await allProjects()||[],p=list.find(x=>x.id===id);if(!p)throw Error('Проект не найден');await activateProject299(p);hint('Открыт: '+p.name,2200);
});}
async function createProject299(copy=false){return projectAction299(async()=>{
 if(window.OBM_RO||S.ro||!S.project)return;
 const suggested=copy?S.project.name+' — вариант':('Объект '+new Date().toLocaleDateString('ru-RU'));
 const name=window.prompt(copy?'Название новой копии проекта':'Название нового проекта',suggested)?.trim();if(!name)return;
 if(!await saveCurrent299())return;
 const p=copy?cloneProject299(S.project):newProject(name);if(copy){p.id=uid();p.updated=Date.now();p.name=name;}
 // Preserve nested IDs and wall/room references within the copy; only project identity changes.
 await putProject(p);await activateProject299(p);syncSoon();hint(copy?'Открыта отдельная копия. Исходный проект сохранён.':'Создан новый проект',3000);
});}
async function deleteProject299(id){return projectAction299(async()=>{
 if(window.OBM_RO||S.ro)return;
 const list=await allProjects()||[];if(list.length<2){hint('Нельзя удалить единственный проект');return;}
 const target=list.find(x=>x.id===id);if(!target)return;
 if(!window.confirm('Удалить локальную версию «'+target.name+'»? Копия в GitHub, если она существует, не удаляется.'))return;
 if(!await saveCurrent299())return;
 cancelProjectSave299(id);await projectWrites299.catch(()=>{});await delProject(id);
 if(S.project?.id===id){const rest=await allProjects()||[];await activateProject299(rest.sort((a,b)=>projectTime261(b.updated)-projectTime261(a.updated))[0]);}
 openSheet('projects');hint('Локальная версия удалена',2500);
});}
function projectFilter299(list,q){const key=String(q||'').trim().toLocaleLowerCase('ru-RU');if(!key)return list;return list.filter(p=>[p.name,projectObject264(p.name),projectVariant264(p),projectDate261(p.updated),p.address].some(v=>String(v||'').toLocaleLowerCase('ru-RU').includes(key)));}
async function loadProjectList299(){
 const epoch=++projectListEpoch299,list=await allProjects()||[],box=$('#plist');if(!box||epoch!==projectListEpoch299||S.sheet!=='projects')return;
 const q=$('#projectSearch299')?.value||'',matches=projectFilter299(list,q),groups=projectGroups261(matches,S.project?.id);
 for(const g of groups)if(q.trim()||(!projectOpen261.has(g.key)&&(g.current||groups.length<=3)))projectOpen261.set(g.key,true);
 box.innerHTML=matches.length?projectList261(matches,S.project?.id):'<div class="empty">Проекты не найдены</div>';
}
loadProjects=loadProjectList299;
const statusProjectBase299=saveStatus197;
saveStatus197=function(){statusProjectBase299();const label=$('#saveLocal299'),top=$('#storageControl250 .storage-label250');if(!S.project)return;
 const status=S.localSaving195?'Сохранение…':S.localError195?'Ошибка сохранения':storageOK===false?'Только в памяти':storageOK===null?'Проверка…':'В браузере ✓';
 if(label){label.disabled=!!(window.OBM_RO||S.ro);label.title='Сохранить в текущем браузере (Ctrl+S / ⌘S)';}if(top){top.textContent=status;top.title='Локальная запись; статус файла и GitHub — отдельно';}
};
$('#saveLocal299')?.addEventListener('click',()=>saveCurrent299(true));
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'&&!e.altKey&&S.project){e.preventDefault();e.stopImmediatePropagation();if(e.shiftKey)openSave199();else saveCurrent299(true);}},true);
document.addEventListener('input',e=>{if(e.target.id==='projectSearch299')loadProjectList299();});
document.addEventListener('click',e=>{const btn=e.target.closest('[data-project-copy299]');if(btn){e.preventDefault();createProject299(true);}});
window.addEventListener('pagehide',()=>{if(S.project&&pendingProject299.has(S.project.id)&&!window.OBM_RO){const p=cloneProject299(S.project);cancelProjectSave299(p.id);queueProjectWrite299(p).catch(()=>{});}});
