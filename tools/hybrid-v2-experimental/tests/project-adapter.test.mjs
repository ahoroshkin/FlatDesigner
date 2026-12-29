import assert from 'node:assert/strict';
import {projectToPlannerScene, plannerRequestFromProject, applyPlannerVariant} from '../../../src/solver-local/project-adapter.mjs';

const project = {
  id:'p1',
  rooms:[{id:'kitchen',name:'Кухня',points:[[0,0],[3000,0],[3000,2400],[0,2400]],items:[{id:'old',type:'table',w:800,d:600,x:1200,y:1200}]}]
};
const scene = projectToPlannerScene(project);
assert.equal(scene.rooms[0].id,'kitchen');
assert.equal(scene.items[0].roomId,'kitchen');
assert.equal(scene.items[0].semanticType,'table');

const request = plannerRequestFromProject(project,{scenario:'rental',requirements:[{roomId:'kitchen',semanticType:'base-cabinet'}]});
assert.equal(request.projectSnapshot.rooms[0].name,'Кухня');
assert.equal(request.scenario,'rental');

const applied = applyPlannerVariant(project,{items:[
  {...scene.items[0],x:1500,roomId:'kitchen'},
  {id:'new',type:'cabinet',w:600,d:600,x:600,y:300,roomId:'kitchen'}
]});
assert.equal(applied.rooms[0].items.length,2);
assert.equal(applied.rooms[0].items[0].x,1500);
assert.equal(applied.rooms[0].items[1].generatedBy,'local-planner');

console.log('project adapter: 3 scenarios passed');
