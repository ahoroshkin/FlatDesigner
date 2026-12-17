/* Real furniture catalog v1. Non-destructive adapter for Obmerka. */
(function(){
'use strict';
const STATE={products:[],status:'Загрузка каталога…',filters:{q:'',vendor:'',manufacturer:'',category:'',minW:'',maxW:'',minD:'',maxD:'',minH:'',maxH:'',minPrice:'',maxPrice:''}};
const escHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const valid=p=>p&&typeof p.id==='string'&&/^[a-z0-9_-]+:[a-z0-9_-]+$/i.test(p.id)&&typeof p.name==='string'&&typeof p.vendor==='string'&&typeof p.url==='string'&&/^https:\/\//.test(p.url)&&['kmod','kmodw','kpen'].includes(p.baseType)&&['width','depth','height'].every(k=>p.dimensions?.[k]===null||finite(p.dimensions?.[k]))&& (p.price?.amount===null||Number.isFinite(p.price?.amount)&&p.price.amount>=0);
const placeable=p=>['width','depth','height'].every(k=>finite(p.dimensions?.[k]));
async function load(){
 try{
 const manifest=await (await fetch('./catalog/manifest.json',{cache:'no-cache'})).json();
 if(manifest.schemaVersion!==1||!Array.isArray(manifest.files))throw Error('Неверный манифест');
 const batches=await Promise.allSettled(manifest.files.map(async f=>{
 if(!/^\.\/[-\w/]+\.json$/.test(f)||f.includes('..'))throw Error('Недопустимый путь');
 const resp=await fetch('./catalog/'+f.slice(2));if(!resp.ok)throw Error('HTTP '+resp.status);
 const data=await resp.json();if(data.schemaVersion!==1||!Array.isArray(data.products))throw Error('Неверный формат');
 return data.products;
 }));
 const seen=new Set();STATE.products=batches.filter(x=>x.status==='fulfilled').flatMap(x=>x.value).filter(p=>{if(!valid(p)||seen.has(p.id))return false;seen.add(p.id);return true;});
 const failed=batches.filter(x=>x.status==='rejected').length;
 STATE.status=failed?`Не удалось загрузить поставщиков: ${failed}. Доступные товары показаны.`:(STATE.products.length?'':'Каталог пуст — стандартные модели доступны');
 }catch(e){STATE.status='Внешний каталог недоступен. Стандартная мебель работает.';}
 refresh();
}
function filtered(){
 const f=STATE.filters;
 return STATE.products.filter(p=>(!f.q||(p.name+' '+p.sku+' '+p.manufacturer).toLowerCase().includes(f.q.toLowerCase()))&&(!f.vendor||p.vendor===f.vendor)&&(!f.manufacturer||p.manufacturer===f.manufacturer)&&(!f.category||p.category===f.category)&&(!f.minW||finite(p.dimensions.width)&&p.dimensions.width>=+f.minW)&&(!f.maxW||finite(p.dimensions.width)&&p.dimensions.width<=+f.maxW)&&(!f.minD||finite(p.dimensions.depth)&&p.dimensions.depth>=+f.minD)&&(!f.maxD||finite(p.dimensions.depth)&&p.dimensions.depth<=+f.maxD)&&(!f.minH||finite(p.dimensions.height)&&p.dimensions.height>=+f.minH)&&(!f.maxH||finite(p.dimensions.height)&&p.dimensions.height<=+f.maxH)&&(!f.minPrice||p.price.amount!==null&&p.price.amount>=+f.minPrice)&&(!f.maxPrice||p.price.amount!==null&&p.price.amount<=+f.maxPrice));
}
function ui(){
 const f=STATE.filters,opts=(arr,v)=>'<option value="">Все</option>'+[...new Set(arr.filter(Boolean))].map(x=>'<option value="'+escHtml(x)+'"'+(x===v?' selected':'')+'>'+escHtml(x)+'</option>').join('');
 return '<section id="real-furniture-catalog" style="border-top:1px solid var(--rule);padding:12px 0;margin-top:12px"><strong>Реальные товары</strong><p class="note">'+escHtml(STATE.status||'Товары поставщиков; цены и наличие проверяйте перед покупкой')+'</p>'+
 '<div class="row"><input data-real-filter="q" placeholder="Название или артикул" value="'+escHtml(f.q)+'"><select data-real-filter="vendor">'+opts(STATE.products.map(p=>p.vendor),f.vendor)+'</select><select data-real-filter="category">'+opts(STATE.products.map(p=>p.category),f.category)+'</select></div>'+
 '<div class="row"><select data-real-filter="manufacturer">'+opts(STATE.products.map(p=>p.manufacturer),f.manufacturer)+'</select></div>'+ 
 '<div class="row"><input data-real-filter="minW" type="number" min="1" placeholder="Ширина от, мм" value="'+escHtml(f.minW)+'"><input data-real-filter="maxW" type="number" min="1" placeholder="Ширина до, мм" value="'+escHtml(f.maxW)+'"><input data-real-filter="maxPrice" type="number" min="0" placeholder="Цена до, ₽" value="'+escHtml(f.maxPrice)+'"></div>'+
 '<div class="row"><input data-real-filter="minD" type="number" min="1" placeholder="Глубина от, мм" value="'+escHtml(f.minD)+'"><input data-real-filter="maxD" type="number" min="1" placeholder="Глубина до, мм" value="'+escHtml(f.maxD)+'"><input data-real-filter="minH" type="number" min="1" placeholder="Высота от, мм" value="'+escHtml(f.minH)+'"><input data-real-filter="maxH" type="number" min="1" placeholder="Высота до, мм" value="'+escHtml(f.maxH)+'"><input data-real-filter="minPrice" type="number" min="0" placeholder="Цена от, ₽" value="'+escHtml(f.minPrice)+'"></div>'+ 
 '<div class="cat-grid">'+filtered().map(p=>'<article class="cat-item" style="min-width:0;text-align:left">'+(p.image?.url?'<img loading="lazy" referrerpolicy="no-referrer" alt="" style="width:100%;height:90px;object-fit:contain" src="'+escHtml(p.image.url)+'">':'')+
 '<b>'+escHtml(p.name)+'</b><small>'+escHtml(p.vendor)+' · '+escHtml(p.sku||'Без артикула')+'</small><small>'+['width','depth','height'].map(k=>p.dimensions[k]??'?').join(' × ')+' мм</small><small>'+(p.price.amount===null?'Не оценено':p.price.amount.toLocaleString('ru-RU')+' '+escHtml(p.price.currency))+'</small><small>Цена проверена: '+escHtml(p.price.checkedAt||'нет')+'</small>'+
 '<a href="'+escHtml(p.url)+'" target="_blank" rel="noopener noreferrer">В магазин</a><button type="button" class="btn" data-real-place="'+escHtml(p.id)+'" '+(placeable(p)?'':'disabled title="Нет подтверждённых габаритов"')+'>На план</button></article>').join('')+'</div></section>';
}
function refresh(){const root=document.querySelector('#real-furniture-catalog');if(root)root.outerHTML=ui();}
document.addEventListener('input',e=>{const key=e.target?.dataset?.realFilter;if(!key)return;const start=e.target.selectionStart,end=e.target.selectionEnd;STATE.filters[key]=e.target.value;refresh();const next=document.querySelector('[data-real-filter="'+key+'"]');if(next){next.focus();if(next.setSelectionRange&&start!==null)next.setSelectionRange(start,end);}},true);
document.addEventListener('change',e=>{const key=e.target?.dataset?.realFilter;if(!key)return;STATE.filters[key]=e.target.value;refresh();},true);
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-real-place]');if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 const p=STATE.products.find(x=>x.id===b.dataset.realPlace);if(!p||!placeable(p))return;
 const d=p.dimensions;
 const snapshot=JSON.parse(JSON.stringify(p));
 S.pending=p.baseType;S.mode='place';
 S.proto={type:p.baseType,w:d.width,d:d.depth,h:d.height,realProduct:{id:p.id,snapshot,modified:false}};
 closeSheet();hint('Тапните по плану для размещения '+p.name,3500);render();
},true);
const oldCatalogUI=catalogUI;
catalogUI=function(){return oldCatalogUI()+ui();};
load();
})();