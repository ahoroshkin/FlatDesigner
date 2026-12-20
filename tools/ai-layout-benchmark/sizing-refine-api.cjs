const fs=require('node:fs');
const {refineAccess}=require('./refine-access.cjs');
const {scene,items,sizing}=JSON.parse(fs.readFileSync(0,'utf8'));
const plan={items,unresolved:[],explanation:''};
const result=refineAccess(scene,plan,undefined,sizing);
console.log(JSON.stringify({items:result.items,furniture:result.furniture,access:result.access}));
