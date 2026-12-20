const {solveGroups}=require('./group-planner.cjs');
const scene=require('./results/scene.json');
const template=require('./galerny-groups.json');
const inventory=require('./results/Gemini-3.6-Flash-initial.json').items.map((item,i)=>({...item,id:'i'+i}));
const start=performance.now();
const result=solveGroups(scene,inventory,template,{mode:Number(process.argv[2]||0),preferWorkingSpace:process.argv.includes("--working-space")});
console.log(JSON.stringify({...result,explanation:'Групповой поиск с резервом проходов',seconds:(performance.now()-start)/1000},null,2));
