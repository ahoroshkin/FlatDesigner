/* Test the actual SVG generator on tight corners and optional real project rooms. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const ctx=vm.createContext({console,structuredClone});
vm.runInContext(html.match(/<script[^>]+data-v296-runtime="1"[^>]*>([\s\S]*?)<\/script>/)[1],ctx);
const V=ctx.__v296;
const rooms=[{id:'tight',name:'A long room name not to be printed',ceiling:2876,points:[[3353,13110],[3353,15702],[1289,15700],[1292,13725],[1556,13725],[1556,13106],[2566,13110]],items:[]},{id:'zigzag',name:'steps',ceiling:2700,points:[[0,0],[3000,0],[3000,2000],[2300,2000],[2300,1800],[2000,1800],[2000,2000],[1700,2000],[1700,1800],[1400,1800],[1400,2000],[0,2000]],items:[]}];
if(process.argv[2])rooms.push(...JSON.parse(fs.readFileSync(process.argv[2],'utf8')).rooms);
for(const room of rooms){
 const plan=V.planRoomDiafilmSheets(room),active=[0,1],svg=V.renderRoomMiniPlanWithAxesSvg(room,plan,active,{width:240,height:160});
 const markers=[...svg.matchAll(/data-axis-marker315="(\d+)" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));
 const leaders=[...svg.matchAll(/data-axis-leader315="(\d+)" x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));
 assert.equal(markers.length,plan.walls.length);assert.equal(leaders.length,markers.length);assert(!svg.includes(room.name));
 assert.equal((svg.match(/stroke="#0f766e"/g)||[]).length,active.length);
 for(const [k,x,y,r] of markers){
  assert(x-r>=0&&y-r>=0&&x+r<=240&&y+r<=160,`${room.name}: clipped marker ${k}`);
  assert(leaders.some(l=>l[0]===k&&l[3]===x&&l[4]===y));
  for(const [j,xx,yy,rr] of markers)if(j!==k)assert(Math.hypot(x-xx,y-yy)>=r+rr+2.9,`${room.name}: overlapping ${k},${j}`);
 }
 console.log('PASS',room.name,markers.length,'distinct labelled corners');
 if(process.argv[3]&&room.id==='tight')fs.writeFileSync(process.argv[3],svg);
}
