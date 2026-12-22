/* v290 — one default layout for the whole GKL box, optional face overrides. */
const BOX_PREVIEW290=new Map();
const boxCommonFields290={
 w:{min:20,max:3000},h:{min:20,max:3000},gap:{min:0,max:20},reserve:{min:0,max:100},
 thick:{min:1,max:50},glue:{min:0.1,max:30},perBox:{min:0,max:1000},
 off:{min:-3000,max:3000}
};
function boxMaterialValue290(current,key,value){
 const m={...current};
 if(key in boxCommonFields290){
   if(String(value).trim()===''||!Number.isFinite(+value))return null;
   const n=boxCommonFields290[key];
   m[key]=clamp(+value,n.min,n.max);
   if(key==='perBox')m[key]=Math.round(m[key]);
 }else if(key==='dir'&&['h','v'].includes(value))m.dir=value;
 else if(key==='shift'&&[0,.25,1/3,.5].some(v=>Math.abs(v-(+value))<.0001))m.shift=+value;
 else if(key==='startX'&&['left','center','right'].includes(value))m.startX=value;
 else if(key==='startY'&&['floor','ceil'].includes(value))m.startY=value;
 else if(['col','gcol'].includes(key)&&/^#[0-9a-f]{6}$/i.test(value))m[key]=value;
 else return null;
 const F=tileCfg(m),pitch=(F.dir==='v'?Math.min(F.w,F.h):Math.max(F.w,F.h))+F.gap;
 if(['w','h','gap','dir','off'].includes(key))m.off=clamp(F.off,-pitch,pitch);
 return m;
}
function boxSourceChoices290(r,it){
 const C=(r.tiles||[]).filter(z=>z);
 return C.map((z,i)=>({index:r.tiles.indexOf(z),label:'Стена '+((+z.wall||0)+1)+' · '+(z.name||wtKind(z.kind).n),config:tileCfg(z)}));
}
function boxCommonUpdate290(r,it,action,key,value){
 const prev=it.finish288||{},state={...prev,faces:{...(prev.faces||{})}},base=inherited288(r,it);
 if(action==='auto'){delete state.base;state.faces={};}
 else if(action==='source'){
   const source=boxSourceChoices290(r,it).find(x=>x.index===+value);
   if(!source)return false;
   state.base={...source.config,startY:source.config.startY==='ceil'?'ceil':'floor'};state.faces={};
 }else if(action==='material'){
   if(!value)state.base=null;
   else if(value===base?.kind) return false;
   else {const m=material288(value);if(!m)return false;state.base={...m,dir:base?.dir||m.dir,shift:base?.shift??m.shift,startX:base?.startX||'left',startY:base?.startY==='ceil'?'ceil':'floor',reserve:base?.reserve??m.reserve};}
 }else if(action==='all'){state.faces={};}
 else if(action==='quick'){
   if(!base)return false;
   const presets={vertical:{dir:'v'},horizontal:{dir:'h'},center:{startX:'center',off:0},corner:{startX:'left',startY:'floor',off:0}};
   if(!presets[value])return false;state.base={...base,...presets[value]};
 }else if(action==='common'){
   if(!base)return false;
   const next=boxMaterialValue290(base,key,value);if(!next)return false;state.base=next;
 }else if(action==='faceSetting'){
   const f=boxLayout288(r,it).find(q=>q.id===key);if(!f?.mat)return false;
   const next=boxMaterialValue290(f.mat,value.key,value.value);if(!next)return false;state.faces[key]=next;
 }else return false;
 it.finish288=state;return true;
}
function boxUI290(r,it){
 const base=inherited288(r,it),faces=boxLayout288(r,it),sum=k=>faces.reduce((a,f)=>a+(f.C?.[k]||0),0),disabled=S.ro||!layerEditable195(r,it),over=it.finish288?.faces||{};
 const overrideCount=faces.filter(f=>Object.hasOwn(over,f.id)).length,sources=boxSourceChoices290(r,it);
 const id=String(it.id),previewKey=r.id+'|'+id,preview=faces.find(f=>f.id===BOX_PREVIEW290.get(previewKey))||faces.find(f=>f.id==='front')||faces[0];
 const field=(k,label,v,extra='')=>`<label class="field"><span>${label}</span><input type="number" value="${v}" min="${boxCommonFields290[k].min}" max="${boxCommonFields290[k].max}" step="any" data-box-common290="${k}" ${extra}></label>`;
 const select=(k,label,v,opts)=>`<label class="field"><span>${label}</span><select data-box-common290="${k}">${opts.map(([key,n])=>`<option value="${key}" ${String(v)===String(key)?'selected':''}>${n}</option>`).join('')}</select></label>`;
 const F=base?tileCfg(base):null;
 const sourceOpts=sources.map(q=>`<option value="${q.index}">${esc(q.label)}</option>`).join('');
 const directions=[['h','Горизонтально'],['v','Вертикально']],starts=[['left','От левого края'],['center','По центру'],['right','От правого края']],vertical=[['floor','От низа'],['ceil','От верха']],shifts=[[0,'Без смещения'],[.25,'¼ плитки'],[1/3,'⅓ плитки'],[.5,'½ плитки']];
 const faceSelect=(f,k,label,v,opts)=>`<label class="field"><span>${label}</span><select data-box-face-setting290="${f.id}" data-key290="${k}">${opts.map(([key,n])=>`<option value="${key}" ${String(v)===String(key)?'selected':''}>${n}</option>`).join('')}</select></label>`;
 return `<section class="finish288 box-editor290" data-box288="${esc(id)}"><h3>Облицовка короба и ниши</h3><fieldset ${disabled?'disabled':''} style="border:0;padding:0;margin:0">
 <label class="field"><span>Материал всего короба</span><select data-box-material290>${options288(base?.kind)}</select></label>
 ${sources.length?`<label class="field"><span>Скопировать материал и раскладку стены</span><select data-box-source290><option value="">Выбрать стену…</option>${sourceOpts}</select></label><div class="btnrow"><button class="btn" data-box-action290="auto">Как на примыкающей стене</button></div>`:''}
 ${F?`<div class="row">${field('w','Сторона 1, мм',F.w)}${field('h','Сторона 2, мм',F.h)}${field('gap','Шов, мм',F.gap)}</div>
 <div class="btnrow"><button class="btn" data-box-action290="quick" value="center">По центру</button><button class="btn" data-box-action290="quick" value="corner">От угла</button></div><div class="row">${select('dir','Направление',F.dir,directions)}${select('startX','Начало по ширине',F.startX,starts)}</div>
 <div class="row">${select('startY','Начало по высоте',F.startY==='ceil'?'ceil':'floor',vertical)}${select('shift','Смещение рядов',F.shift,shifts)}</div>
 <div class="row">${field('off','Сдвиг по горизонтали, мм',F.off)}${field('reserve','Запас, %',F.reserve)}</div>
 <div class="row"><label class="field"><span>Цвет плитки</span><input type="color" data-box-common290="col" value="${tcolHex(F.col,'#e8e4de')}"></label><label class="field"><span>Цвет шва</span><input type="color" data-box-common290="gcol" value="${gcolHex(F.gcol,'#b4b1ac')}"></label></div>
 <details><summary>Расход и упаковка</summary><div class="row">${field('thick','Толщина, мм',F.thick)}${field('glue','Клей, кг/м²',F.glue)}${field('perBox','Плиток в коробке',F.perBox)}</div></details>`
 :'<p class="note">Выбери материал или скопируй облицовку стены. Все доступные грани и ниша будут облицованы сразу.</p>'}
 <div class="row"><label class="field"><span>Предпросмотр поверхности</span><select data-box-preview290>${faces.map(f=>`<option value="${f.id}" ${preview?.id===f.id?'selected':''}>${esc(f.n)} · ${mm(f.w)} × ${mm(f.h)}</option>`).join('')}</select></label></div>
 <div data-box-preview-art290>${preview?.C?faceSvg288(preview):'<p class="note">На выбранной поверхности нет плитки.</p>'}</div>
 <p class="note">Всего: <b>${m2(sum('area'))} м² · ${sum('withRes')} шт с запасом</b> (${sum('full')} целых, ${sum('cut')} подрезка). Клей ${sum('glueKg').toFixed(2)} кг, затирка ${sum('groutKg').toFixed(2)} кг.</p>
 ${overrideCount?`<p class="note">Индивидуальные настройки: ${overrideCount}. Общие изменения сохраняют эти исключения.</p><button class="btn" data-box-action290="all">Применить общую раскладку ко всем граням</button>`:''}
 <details data-box-individual290><summary>Настроить отдельную грань (${faces.length})</summary>
 ${faces.map(f=>`<details data-face-details290="${f.id}"><summary>${esc(f.n)} · ${mm(f.w)} × ${mm(f.h)} · ${m2(f.C?.area||0)} м²${Object.hasOwn(over,f.id)?' · отдельно':''}</summary>
 <label class="field"><span>Материал</span><select data-box-face288="${f.id}">${options288(f.mat?.kind)}</select></label><button class="btn" data-box-inherit288="${f.id}">Как на всём коробе</button>
 ${f.C?`<div class="row">${faceSelect(f,'dir','Направление',f.C.F.dir,directions)}${faceSelect(f,'startX','Начало по ширине',f.C.F.startX,starts)}</div><div class="row">${faceSelect(f,'startY','Начало по высоте',f.C.F.startY==='ceil'?'ceil':'floor',vertical)}${faceSelect(f,'shift','Смещение рядов',f.C.F.shift,shifts)}</div><div class="row"><label class="field"><span>Сдвиг, мм</span><input type="number" data-box-face-setting290="${f.id}" data-key290="off" value="${f.C.F.off}"></label><label class="field"><span>Запас, %</span><input type="number" data-box-res288="${f.id}" value="${f.C.F.reserve}" min="0" max="100"></label></div>${faceSvg288(f)}<p class="note">${f.C.full} целых + ${f.C.cut} с подрезкой · ${f.C.withRes} шт с запасом</p>`:''}</details>`).join('')}</details>
 </fieldset></section>`;
}
boxUI288=boxUI290;
function handleBox290(e){
 const t=e.target,host=t.closest('[data-box288]');if(!host||S.ro)return;
 const r=room(),it=r.items.find(x=>x.id===host.dataset.box288);if(!it||!layerEditable195(r,it))return;
 const d=t.dataset,previewKey=r.id+'|'+it.id;
 if('boxPreview290'in d){BOX_PREVIEW290.set(previewKey,t.value);const f=boxLayout288(r,it).find(q=>q.id===t.value);host.querySelector('[data-box-preview-art290]').innerHTML=f?.C?faceSvg288(f):'<p class="note">На выбранной поверхности нет плитки.</p>';return;}
 let action,key,value=t.value;
 if('boxMaterial290'in d)action='material';
 else if('boxSource290'in d){if(t.value==='')return;action='source';}
 else if('boxCommon290'in d){action='common';key=d.boxCommon290;}
 else if('boxFaceSetting290'in d){action='faceSetting';key=d.boxFaceSetting290;value={key:d.key290,value:t.value};}
 else if('boxAction290'in d)action=d.boxAction290;
 else return;
 if(!boxCommonUpdate290(r,it,action,key,value))return;
 const open=[...host.querySelectorAll('details')].map(q=>q.open);
 save();render();renderSheet();
 const next=[...document.querySelectorAll('[data-box288]')].find(q=>q.dataset.box288===it.id);
 next?.querySelectorAll('details').forEach((q,i)=>q.open=!!open[i]);
 if(V3.open)v3Rebuild();
}
document.addEventListener('change',handleBox290);
document.addEventListener('click',e=>{if(e.target.matches('[data-box-action290]'))handleBox290(e);});
