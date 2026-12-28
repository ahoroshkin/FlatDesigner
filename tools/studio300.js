/* v300: actual desktop studio layout. Move existing live controls into a grid; no second mock app. */
const STUDIO_WIDTH300=1100;
const studioHomes300=new Map();
const studio300={active:false,railCollapsed:false,raf:0,observer:null,watch:null,observed:new WeakSet(),stageSize:null,fitRaf:0};
try{studio300.railCollapsed=localStorage.getItem('obmerka-studio-rail300')==='1';}catch(e){}
const studioIcons300={plan:'<path d="M3 3h18v18H3zM3 10h8v11M11 3v7h10"/>',engineer:'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',finish:'<path d="M3 5h14v6H3zM17 8h4v5h-8v4M11 17h4v5h-4z"/>',furn:'<path d="M4 10V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M4 10a2 2 0 0 0-2 2v5h20v-5a2 2 0 0 0-4 0v1H6v-1a2 2 0 0 0-2-2Zm1 7v3m14-3v3"/>',ai:'<path d="m12 2 2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4zM19 2v4M17 4h4"/>',drawings:'<path d="M5 2h10l4 4v16H5zM14 2v5h5M8 11h8M8 15h8M8 19h5"/>',cost:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h1m6 0h1m-8 4h1m6 0h1m-8 4h1m6 0h1"/>'};
function studioIcon300(k){return '<svg class="studio-icon300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(studioIcons300[k]||studioIcons300.plan)+'</svg>';}
function studioDesktop300(width=innerWidth,mode=S.uiMode){return width>=STUDIO_WIDTH300&&mode!=='field';}
function studioPlace300(node,host,before=null){
 if(!node||!host)return;
 if(!studioHomes300.has(node)){const marker=document.createComment('studio300:'+ (node.id||node.className||'control'));node.before(marker);studioHomes300.set(node,marker);}
 if(node.parentNode!==host)host.insertBefore(node,before&&before.parentNode===host?before:null);
}
function studioRestore300(node){const home=studioHomes300.get(node);if(!home)return;if(home.parentNode)home.after(node);home.remove();studioHomes300.delete(node);}
function studioDockKind300({three=false,threeProperties=false,service=false,sheet=false,fold=false,panel=true}={}){return three?(threeProperties?'three-properties':'three'):sheet?'sheet':service?'service':!fold&&panel?'tools':'empty';}
function studioNavGroups300(groups){
 const g=k=>groups.find(x=>x.k===k)||{items:[]};
 return [{k:'plan',n:'Планировка',items:g('plan').items},{k:'engineer',n:'Инженерия',items:g('engineer').items},{k:'finish',n:'Отделка',items:g('finish').items},{k:'furn',n:'Мебель',items:g('furn').items.filter(x=>x[0]!=='furnAI299')},{k:'ai',n:'ИИ-дизайнер',items:[['furnAI299','Пока недоступен']]},{k:'drawings',n:'Чертежи',items:g('sum').items.filter(x=>x[0]==='drawings')},{k:'cost',n:'Смета',items:g('sum').items.filter(x=>x[0]!=='drawings')}];
}
function studioNavHTML300(groups,active){return studioNavGroups300(groups).map(g=>{
 const on=g.items.some(x=>x[0]===active);
 if(g.k==='ai')return '<button class="studio-mainnav300 studio-unavailable300" data-studio-ai300 title="ИИ-дизайнер ещё не внедрён">'+studioIcon300(g.k)+'<span>'+g.n+'</span><span class="studio-short300">не готов</span></button>';
 if(g.k==='drawings')return `<button class="studio-mainnav300${on?' current300':''}" data-task242="drawings"${on?' aria-current="page"':''}>${studioIcon300(g.k)}<span>${g.n}</span></button>`;
 return `<details class="studio-group300${on?' current300':''}" data-studio-group300="${g.k}"${on?' open':''}><summary>${studioIcon300(g.k)}<span>${g.n}</span><span class="studio-chevron300" aria-hidden="true">›</span></summary><div class="studio-subnav300">${g.items.map(([id,n])=>`<button data-task242="${esc(id)}"${id===active?' class="active" aria-current="page"':''}>${esc(n)}</button>`).join('')}</div></details>`;
 }).join('');}
function createStudio300(){
 if(document.getElementById('studioGrid300'))return;
 const stageEl=document.querySelector('#app .stage'),top=document.querySelector('#app .topbar'),compact=document.querySelector('#app .compact-controls250'),sbar=document.getElementById('sbar');if(!stageEl||!top||!compact||!sbar)return;
 const grid=document.createElement('main');grid.id='studioGrid300';grid.innerHTML='<div id="studioRail300" aria-label="Разделы проекта"></div><div id="studioCenter300"></div><aside id="studioInspector300" aria-label="Свойства и инструменты"><div id="studioEmpty300"><h2>Свойства</h2><p>Выберите предмет, стену или раздел проекта.</p><button class="btn wide" data-ws-action239="togglePanel">Показать инструменты</button></div><div id="studio3D300"><h2>3D · вид проекта</h2><div class="studio-3d-controls300"><button class="btn wide" data-studio-3d300="v3edit">Редактировать предметы</button><button class="btn wide" data-studio-3d300="v3paint">Материалы и цвет</button><button class="btn wide" data-studio-3d300="v3finish291">Выбрать плитку</button><button class="btn wide" data-studio-3d300="v3png">Сохранить PNG</button></div></div></aside>';
 stageEl.before(grid);
 const views=document.createElement('div');views.id='studioViews300';views.setAttribute('role','group');views.setAttribute('aria-label','Вид проекта');views.innerHTML='<button data-studio-view300="plan">План</button><button data-studio-view300="wall">Развёртки</button><button data-studio-view300="3d">3D</button>';top.insertBefore(views,document.getElementById('saveLocal299'));
 const toggle=document.createElement('button');toggle.type='button';toggle.className='btn';toggle.id='studioToggle300';toggle.innerHTML='☰ Разделы';toggle.setAttribute('aria-controls','studioRail300');compact.prepend(toggle);
 const foot=document.createElement('footer');foot.id='studioFooter300';sbar.before(foot);
 const brand=top.querySelector('.brand');if(brand&&!brand.querySelector('.studio-brand-icon300')){const mark=document.createElement('span');mark.className='studio-brand-icon300';mark.setAttribute('aria-hidden','true');brand.prepend(mark);}
 const stageObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>studioScheduleFit300()):null;if(stageObserver){stageObserver.observe(stageEl);studio300.observer=stageObserver;}
 if(typeof MutationObserver==='function'){studio300.watch=new MutationObserver(()=>scheduleStudio300());}
}
function studioWatch300(node){if(!node||!studio300.watch||studio300.observed.has(node))return;studio300.observed.add(node);studio300.watch.observe(node,{attributes:true,attributeFilter:['hidden','class']});}
function studioScheduleFit300(){
 if(!studio300.active||!S.project)return;const {w,h}=stageSize(),size=w+'|'+h;if(size===studio300.stageSize)return;studio300.stageSize=size;
 if(studio300.fitRaf)cancelAnimationFrame(studio300.fitRaf);
 studio300.fitRaf=requestAnimationFrame(()=>{studio300.fitRaf=0;if(!studio300.active||!S.project)return;fitView();render();if(typeof V3!=='undefined'&&V3.open&&V3.renderer){try{v3Size();}catch(e){console.warn('3D resize',e);}}});
}
function scheduleStudio300(){if(!studio300.raf)studio300.raf=requestAnimationFrame(()=>{studio300.raf=0;layoutStudio300();});}
function studioToolbar300(){
 const three=typeof V3!=='undefined'&&V3.open,key=three?'3d':S.vmode==='wall'?'wall':'plan';
 document.querySelectorAll('[data-studio-view300]').forEach(b=>{const on=b.dataset.studioView300===key;b.classList.toggle('on300',on);b.setAttribute('aria-pressed',String(on));});
 const t=document.getElementById('studioToggle300');if(t)t.setAttribute('aria-expanded',String(!studio300.railCollapsed));
}
function layoutStudio300(){
 if(!S.project)return;const desktop=studioDesktop300();const body=document.body;
 if(!desktop){if(studio300.active){for(const node of [...studioHomes300.keys()].reverse())studioRestore300(node);studio300.active=false;studio300.stageSize=null;body.classList.remove('studio300','rail-collapsed300','studio-three300');const nav=document.getElementById('taskNav242');if(nav)nav.hidden=S.uiMode==='field';requestAnimationFrame(()=>{fitView();render();if(V3.open&&V3.renderer)v3Size();});}return;}
 createStudio300();const grid=$('#studioGrid300'),rail=$('#studioRail300'),center=$('#studioCenter300'),dock=$('#studioInspector300'),foot=$('#studioFooter300');if(!grid)return;
 const entering=!studio300.active;studio300.active=true;body.classList.add('studio300');body.classList.remove('desktop299','nav-collapsed299');
 body.classList.toggle('rail-collapsed300',studio300.railCollapsed);
 const stageEl=document.querySelector('#app .stage'),nav=$('#taskNav242'),workspace=$('#workspace239'),sheet=$('#sheet'),service=$('#servicePanel'),v3=$('#v3d'),pnt=$('#v3pnt'),zoom=$('#zoomers'),status=$('#sbar'),scale=$('#scalePill');
 studioPlace300(stageEl,center);studioPlace300(nav,rail);studioPlace300(workspace,dock);studioPlace300(sheet,dock);studioPlace300(service,dock);studioPlace300(v3,center);studioPlace300(pnt,dock);studioPlace300(scale,foot);studioPlace300(zoom,foot);studioPlace300(status,foot);
 if(nav){nav.hidden=false;studioWatch300(nav);}if(entering&&!S.sheet&&WS239.fold){WS239.fold=false;WS239.sig='';queue239();}
 [sheet,workspace,service,v3,pnt].forEach(studioWatch300);
 const three=typeof V3!=='undefined'&&V3.open&&!v3.hidden,kind=studioDockKind300({three,threeProperties:!!pnt&&!pnt.hidden,service:!!service&&!service.hidden,sheet:!!sheet?.classList.contains('open'),fold:WS239.fold,panel:!!workspace});
 if(dock.dataset.active!==kind)dock.dataset.active=kind;
 body.classList.toggle('studio-three300',three);
 studioToolbar300();studioScheduleFit300();
}
// All normal project tools are still owned by the original implementation.
const studioNavigationBase300=navigation242;
navigation242=function(){studioNavigationBase300(...arguments);if(studioDesktop300()){document.body.classList.remove('desktop299','nav-collapsed299');layoutStudio300();}else if(studio300.active)layoutStudio300();};
const studioNavSearchBase300=renderNavSearch256;
renderNavSearch256=function(nav=document.getElementById('taskNav242')){
 studioNavSearchBase300(nav);if(!nav||!studioDesktop300()||NAVSEARCH256.query.trim())return;
 const result=nav.querySelector('[data-nav-results256]');if(!result)return;result.innerHTML=studioNavHTML300(WORK_GROUPS,S.work);
 const label=nav.querySelector('header b');if(label)label.textContent='Разделы';const count=nav.querySelector('[data-nav-count256]');if(count)count.textContent='';
};
const studioRefreshBase300=refresh239;
refresh239=function(){const result=studioRefreshBase300(...arguments);layoutStudio300();return result;};
const studioSheetOnBase300=setSheetOn;
setSheetOn=function(on){if(!studio300.active)return studioSheetOnBase300(on);document.documentElement.classList.toggle('sheet-on',!!on);scheduleStudio300();};
const studioSheetInsetBase300=sheetInset;
sheetInset=function(){return studio300.active?0:studioSheetInsetBase300();};
const studioOpen3DBase300=open3D;
open3D=function(){if(studioDesktop300()){layoutStudio300();if(S.sheet)closeSheet();}const result=studioOpen3DBase300(...arguments);scheduleStudio300();return result;};
const studioClose3DBase300=close3D;
close3D=function(){const result=studioClose3DBase300(...arguments);scheduleStudio300();return result;};
const studioServicePanelBase300=servicePanel;
servicePanel=function(){const result=studioServicePanelBase300(...arguments);scheduleStudio300();return result;};
document.addEventListener('click',e=>{
 if(!studio300.active)return;
 const v=e.target.closest('[data-studio-view300]');if(v){e.preventDefault();const mode=v.dataset.studioView300;if(mode==='3d'){if(!V3.open)open3D();}else{if(V3.open)close3D();setVMode(mode);fitView();render();refresh239(true);}studioToolbar300();return;}
 const toggle=e.target.closest('#studioToggle300,[data-nav-close242]');if(toggle){e.preventDefault();e.stopImmediatePropagation();studio300.railCollapsed=!studio300.railCollapsed;try{localStorage.setItem('obmerka-studio-rail300',studio300.railCollapsed?'1':'0');}catch(e){}layoutStudio300();return;}
 const ai=e.target.closest('[data-studio-ai300]');if(ai){e.preventDefault();hint('ИИ-дизайнер пока недоступен. Ручная планировка и проверка работают отдельно.',4000);return;}
 const d=e.target.closest('[data-studio-3d300]');if(d){$('#'+d.getAttribute('data-studio-3d300'))?.click();return;}
 if(e.target.closest('#taskNav242 [data-task242],#taskNav242 [data-nav-work256],#taskNav242 [data-nav-type256]')&&V3.open){close3D();}
},true);
window.addEventListener('resize',()=>{navSignature242='';navigation242();scheduleStudio300();});
