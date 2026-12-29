/* Rebuild v301 from the tested published v300 HTML. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let html=fs.readFileSync(process.argv[2],'utf8');
const parts=[
  [
    "if(seatUnder242(it,other)||sinkOnKitchenModule242(it,other,roomOwner,r)||\n    (roomOwner===r&&washColumnFitsPen242(it,other))) return 0;",
    "if(seatUnder242(it,other)||sinkOnKitchenModule242(it,other,roomOwner,r)||robotNicheFits301(it,other,roomOwner,r)||\n    (roomOwner===r&&washColumnFitsPen242(it,other))) return 0;"
  ],
  [
    "return area242(polygonClipping.intersection([poly],[footprint242(other)]));",
    "return significantOverlap301(it,other,polygonClipping.intersection([poly],[footprint242(other)]));"
  ],
  [
    "add(\"err\",\"«\"+A.c.n+\"» и «\"+B.c.n+\"» (\"+r.name+\"): физическое пересечение\",goItem(r,A.i));",
    "add(\"err\",collisionPairMessage301(A.it,B.it,r,r)||\"«\"+A.c.n+\"» и «\"+B.c.n+\"» (\"+r.name+\"): физическое пересечение\",goItem(r,A.i));"
  ],
  [
    "if(hits.length)warn='<p class=\"mold-warning299\">Есть пересечения. Откройте «Проверить» перед выпуском рабочих чертежей.</p>';",
    "if(hits.length){const details=hits.map(hit=>{if(hit.key==='wall')return 'За чистовой гранью стены';const rr=S.project.rooms.find(rr=>rr.items?.some(o=>o.id===hit.key)),other=rr?.items.find(o=>o.id===hit.key);return other?(collisionPairMessage301(it,other,r,rr)||'Пересечение: '+(other.label||byType[other.type]?.n||other.type)):'Пересечение с предметом';});warn='<div class=\"mold-warning299\">'+[...new Set(details)].map(d=>'<div>'+esc(d)+'</div>').join('')+'<div>Откройте «Проверить» перед выпуском рабочих чертежей.</div></div>';}"
  ],
  [
    "const APP_VER=\"v300\", APP_DATE=\"29.12.2026\";",
    "const APP_VER=\"v301\", APP_DATE=\"29.12.2026\";"
  ]
];
const old=html.match(/function sinkOnKitchenModule242\([^\n]+/);
assert(old,'v300 sink exception not found');
const patch=fs.readFileSync(path.join(__dirname,'collision301.js'),'utf8').trimEnd();
for(const [a,b] of [[old[0],patch],...parts]){assert.equal(html.split(a).length,2,'expected one occurrence: '+a.slice(0,100));html=html.replace(a,b);}
fs.writeFileSync(process.argv[3]||'index.html',html);
