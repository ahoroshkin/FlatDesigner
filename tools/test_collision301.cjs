/* v301 regression — extract actual functions from the release HTML. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const clip=require(process.env.OBMERKA_POLYGON_CLIPPING||path.join(__dirname,'..','vendor','polygon-clipping','polygon-clipping-0.15.7.min.js'));
function between(a,b){const x=html.indexOf(a),y=html.indexOf(b,x+1);assert(x>=0&&y>x,a);return html.slice(x,y);}
const code=[
 between('const CAT = [','/* ---- подгруппы'),
 between('const clamp=','function polyArea'),between('function polyArea(', '\nfunction '),
 between('function furnitureDepth200(', '/* Привязка к стене'),
 between('function thinT(', '\nfunction '),between('function thinD(', '\nfunction '),
 between('function wpenL(', 'const washPenFind'),
 between('function area242(', '\nfunction '),
 between('function furnitureSolid242(', 'function freeFloor242('),
 between('function seatUnder242(', 'function furnitureConflicts242('),
 between('const ROBOT_HOSTS=', '\nfunction robotHost')
].join('\n');
const c={polygonClipping:clip,console};vm.createContext(c);vm.runInContext(code+'\nObject.assign(this,{furniturePairArea242,furnitureSolid242,countertopHosted301,robotNiche301,collisionPairMessage301});',c);
let n=0;function test(name,fn){fn();n++;console.log('PASS',name);}
const R={id:'test'},O={id:'other'};
const cab={type:'kmod',x:2000,y:1000,w:1200,d:600,h:850,mount:0,ang:0};
const sink={type:'sink',x:2100,y:1050,w:770,d:500,h:850,mount:0,ang:0};
const hob={type:'hob',x:2000,y:1000,w:600,d:600,h:850,mount:0,ang:0};
const pair=(a,b,r=R,s=R)=>c.furniturePairArea242(a,b,r,s);
test('small offset sink in larger countertop is intentional and symmetric',()=>{assert.equal(pair(sink,cab),0);assert.equal(pair(cab,sink),0)});
test('hob with rounded angle in its own cabinet is intentional',()=>{assert.equal(pair(hob,{...cab,w:600,ang:359.9}),0)});
test('rotated sink fits a rotated cabinet',()=>{assert.equal(pair({...sink,x:2050,y:1100,ang:90},{...cab,ang:90}),0)});
test('fixture protruding beyond countertop is not exempt',()=>{assert(pair({...sink,x:2500},cab)>1);assert(pair({...sink,d:650},cab)>1)});
test('different countertop height is a true conflict',()=>assert(pair(sink,{...cab,h:720})>1));
test('same projection across rooms is not exempt',()=>assert(pair(sink,cab,R,O)>1));
test('two appliances intersecting each other remain a conflict',()=>assert(pair(sink,hob)>1));
test('unrelated furniture or appliance is not a host',()=>{assert(pair(sink,{...cab,type:'dresser'})>1);assert(pair({...hob,type:'dish'},cab)>1)});
test('matching kitchen island surface is allowed',()=>assert.equal(pair(sink,{...cab,type:'island'}),0));
test('a peninsula bar overhang is not treated as lower countertop',()=>assert(pair({...sink,y:1200},{...cab,type:'penins',d:1000})>1));
const wardrobe={type:'wardrobe',x:2000,y:1000,w:1000,d:600,h:2700,ang:0,mount:0,rniche:{on:true,w:400,h:450,pos:'c'}};
const robot={type:'robot',x:2000,y:1000,w:350,d:470,h:400,mount:0,ang:0};
test('robot in a matching explicit niche is intentional and symmetric',()=>{assert.equal(pair(robot,wardrobe),0);assert.equal(pair(wardrobe,robot),0)});
test('robot can protrude toward the open front but not through the rear',()=>{assert.equal(pair({...robot,y:1150},wardrobe),0);assert(pair({...robot,y:850},wardrobe)>1)});
test('too low or narrow robot niche remains a real collision',()=>{assert(pair(robot,{...wardrobe,rniche:{on:true,w:400,h:350,pos:'c'}})>1);assert(pair(robot,{...wardrobe,rniche:{on:true,w:300,h:450,pos:'c'}})>1)});
test('bad lateral placement remains a collision with human-readable reason',()=>{const bad={...robot,x:2230,h:480};assert(pair(bad,wardrobe)>1);assert.match(c.collisionPairMessage301(bad,wardrobe,R,R),/высота базы.*боковую грань/)});
test('left/right cutout position and rotation are respected',()=>{const w={...wardrobe,rniche:{on:true,w:400,h:450,pos:'l'},ang:90};assert.equal(pair({...robot,x:2000,y:700,ang:90},w),0);assert(pair({...robot,x:2000,y:1300,ang:90},w)>1)});
test('disabled niche or different rooms never grant exemption',()=>{assert(pair(robot,{...wardrobe,rniche:{on:false,w:400,h:450,pos:'c'}})>1);assert(pair(robot,wardrobe,R,O)>1)});
const a={type:'kmod',x:0,y:0,w:600,d:600,h:850,mount:0,ang:0};
test('nominal touch and sub-millimetre modelling sliver are not collisions',()=>{assert.equal(pair(a,{...a,x:600}),0);assert.equal(pair(a,{...a,x:599.5}),0);assert.equal(pair(a,{...a,x:600,ang:.1}),0)});
test('overlap of 3 mm or more remains detected',()=>{assert(pair(a,{...a,x:597})>1);assert(pair(a,{...a,x:300})>1)});
test('different elevations without volume overlap still pass',()=>assert.equal(pair(a,{...a,mount:850}),0));
test('real checking, red graphics and wall guards still share the validator',()=>{assert(html.includes('furniturePairArea242(A.it,B.it,r,r)>1'));assert(html.includes('const A=furniturePairArea242(it,other,roomOwner,r,poly,z)'));assert(html.includes('for(const overlap of divanOverlap281(S.project,r,it))'));assert(html.includes('furnitureWallIssues247(p,r,add,goItem)'));assert(html.includes('const APP_VER="v301"'));});
console.log('Passed collision checks:',n);
