const profiles=require('./furniture-profiles.json');
const {footprint}=require('./geometry-core.cjs');
const AXES=['w','d','h'];
const sizes=item=>Object.fromEntries(AXES.map(k=>[k,item[k]]));
const hasProduct=i=>Boolean(i.sku||i.productId||i.model?.m||i.furnModel195||i.furnitureSpec?.category==='product');

function classify(item) {
  const spec=item.furnitureSpec||{};
  return {category:hasProduct(item)?'product':spec.category||'standard',
    resizable:spec.resizable!==false,
    lockedPosition:Boolean(item.locked||item.fixed||spec.lockedPosition)};
}

function sizeOptions(item, options={}) {
  const {category,resizable,lockedPosition}=classify(item);
  const profile=profiles.types[item.type];
  const mode=options.mode||profiles.defaultMode;
  if(mode==='ready'||!profile||!resizable||lockedPosition||
    ['product','customer','modular'].includes(category)||options.lockedIds?.includes(item.id)) return [item];
  const baseline=sizes(item);
  const candidates=[item];
  const dimensions=[{},{}];
  for(const [key,[min,preferred,max,step]] of Object.entries(profile.axes)) {
    const values=[min,preferred,max,baseline[key]-step,baseline[key]+step];
    for(const value of new Set(values.filter(v=>v>=min&&v<=max&&(v-min)%step===0&&v!==baseline[key]))) {
      dimensions.push({[key]:value});
    }
    dimensions[0][key]=min;
    dimensions[1][key]=max;
  }
  for(const overrides of dimensions) {
    const next={...baseline,...overrides};
    if(AXES.every(k=>next[k]===baseline[k]))continue;
    const furnitureSpec={id:item.id,category:'custom',resizable:true,lockedPosition:false,
      name:item.label||item.type,room:item.room,original:baseline,final:next,
      configuration:profile.configuration,mountingGapMm:profile.gap,
      reason:'Подбор хранения под доступную геометрию и подходы',
      constructionStatus:'experimental',materials:null,interior:null,cost:null,
      catalogAlternative:'unknown',comments:'Монтаж и наполнение требуют проверки изготовителем.'};
    candidates.push({...item,...next,furnitureSpec});
  }
  return candidates;
}

function productAlternatives(item, products) {
  if(classify(item).lockedPosition||item.furnitureSpec?.resizable===false||
    item.furnitureSpec?.category==='customer')return [];
  return products.filter(p=>p.type===item.type&&p.art&&AXES.every(k=>Number.isFinite(p[k])&&p[k]>0))
    .map(p=>({...item,...sizes(p),productId:p.art,model:{m:p.name},
      furnitureSpec:{id:item.id,category:'product',resizable:false,lockedPosition:false,
        original:sizes(item),final:sizes(p),catalogName:p.name}}));
}

function allowedSize(item, catalogItem, products=[]) {
  if(!catalogItem)return false;
  const spec=item.furnitureSpec;
  if(spec?.category==='product')return products.some(p=>p.type===item.type&&p.art===item.productId&&
    p.name===item.model?.m&&AXES.every(k=>p[k]===item[k]));
  if(spec?.category!=='custom') return AXES.every(k=>item[k]===catalogItem[k]);
  if(hasProduct(item)||!spec.original||!spec.final||!AXES.every(k=>Number.isFinite(spec.original[k])))return false;
  const profile=profiles.types[item.type];
  if(!profile||spec.mountingGapMm!==profile.gap)return false;
  return AXES.every(k=>{
    if(item[k]!==spec.final[k])return false;
    const range=profile.axes[k];
    if(item[k]===spec.original[k])return item[k]===catalogItem[k]||Boolean(range&&item[k]>=range[0]&&item[k]<=range[2]);
    return Boolean(range&&item[k]>=range[0]&&item[k]<=range[2]&&(spec.fitPolicy==='measured-mm'?Number.isSafeInteger(item[k]):(item[k]-range[0])%range[3]===0));
  });
}

function installationFootprint(item) {
  const gap=item.furnitureSpec?.category==='custom'?profiles.types[item.type]?.gap||0:0;
  return footprint({...item,w:item.w+2*gap,d:item.d+2*gap});
}

function furnitureSummary(items) {
  const counts={ready:0,custom:0,modular:0,customer:0}, changes=[];
  let storageVolumeM3=0;
  for(const item of items){
    const category=classify(item).category;
    counts[Object.hasOwn(counts,category)?category:'ready']++;
    if(profiles.types[item.type])storageVolumeM3+=item.w*item.d*item.h/1e9;
    if(category==='custom') changes.push({...item.furnitureSpec,
      volumeChangeM3:(item.w*item.d*item.h-AXES.reduce((v,k)=>v*item.furnitureSpec.original[k],1))/1e9});
  }
  return {counts,changes,storageVolumeM3,usefulStorageM3:null,cost:null};
}
module.exports={profiles,classify,sizeOptions,productAlternatives,allowedSize,installationFootprint,furnitureSummary};
