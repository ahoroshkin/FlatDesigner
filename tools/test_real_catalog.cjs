const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const dir=path.join(__dirname,'..','catalog');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
assert.equal(m.schemaVersion,1);
const ids=new Set();
for(const file of m.files){
 assert.match(file,/^\.\/[\w/-]+\.json$/);
 const batch=JSON.parse(fs.readFileSync(path.join(dir,file.slice(2)),'utf8'));
 assert.equal(batch.schemaVersion,1);
 for(const p of batch.products){
 assert.match(p.id,/^[a-z0-9_-]+:[a-z0-9_-]+$/i);
 assert(!ids.has(p.id),'duplicate SKU: '+p.id);ids.add(p.id);
 assert(['kmod','kmodw','kpen'].includes(p.baseType));
 for(const k of ['width','depth','height'])assert(p.dimensions[k]===null||Number.isFinite(p.dimensions[k])&&p.dimensions[k]>0);
 assert(p.price.amount===null||Number.isFinite(p.price.amount)&&p.price.amount>=0);
 assert.match(p.url,/^https:\/\//);
 }
}
console.log('Catalog JSON validated:',ids.size,'items');