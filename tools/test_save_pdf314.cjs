/* Regression checks for the real save menu, diafilm sizing and PDF abort wrapper. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j);};
const ctx=vm.createContext({console,structuredClone,localStorage:{getItem:()=>null},esc:String});
vm.runInContext(html.match(/<script[^>]+data-v296-runtime="1"[^>]*>([\s\S]*?)<\/script>/)[1],ctx);
const names=vm.createContext({TextEncoder,REPORT_LABEL279:new Map([["tile","Раскладка плитки"],["ksock","План розеток"]])});
vm.runInContext(cut('function exportTitle319(','async function previewOpen('),names);
const project={name:"Галерный",rooms:[{id:"r",name:"Санузел"}]};
const name=(type,room)=>names.exportTitle319(project,type,room);
assert.equal(name("3D-вид","Санузел")+".png","Галерный — 3D-вид — Санузел.png");
assert.equal(name("Проект")+".json","Галерный — Проект.json");
assert.equal(names.reportTitle319(project,{name:"Для отделочника",selected:["tile"],rooms:["r"]}),"Галерный — Раскладка плитки — Санузел");
assert.equal(names.reportTitle319(project,{name:"Для отделочника",selected:["tile","elev"],rooms:null}),"Галерный — Для отделочника");
assert.equal(names.reportTitle319(project,null,new Set(["ksock"])),"Галерный — План розеток");
assert.equal(names.reportTitle319(project,null,null,"room","Санузел"),"Галерный — Итоговый план помещения — Санузел");
assert.equal(names.reportTitle319(project,null,null,"flat","Санузел"),"Галерный — Итоговый план квартиры");
const long=names.exportTitle319({name:"Галерный 🚀".repeat(100)},"Раскладка плитки","Санузел");
assert(Buffer.byteLength(long+"_31.12_15-30.html")<=255);
assert(long.endsWith("Раскладка плитки — Санузел"));
assert.equal(names.exportTitle319({name:"Кв. 109 / : ? "},"План"),"Кв. 109 — План");
vm.runInContext(cut('function fileName(p){','function buildSavedHTML(p){'),names);
assert.match(names.fileName(project),/^Галерный — Дизайн-проект_\d\d\.\d\d_\d\d-\d\d\.html$/);
console.log("PASS export naming: project, drawing type, room, safe Unicode and HTML date");
const V=ctx.__v296;ctx.window={__v296:V};
let format='A4';ctx.localStorage.getItem=k=>k==='obmerka-paper237'?format:null;
Object.assign(ctx,{wallOpen:()=>false,elevPanel:(W,i,x,y,s)=>`<rect data-test-body="${W.points.length}" x="${x}" y="${y-W.ceiling*s}" width="${V.planRoomDiafilmSheets(W).walls[i].lengthMm*s}" height="${W.ceiling*s}"/>`,compactWallDimensions298:()=>({bottom:80}),tileCutPages312:()=>['<section class="tile-summary312">Список подрезок</section>'],mouldPrintRows299:()=>'',mouldProcurementHTML299:()=>''});
vm.runInContext(cut('function tilePrintPaper(){','function tilePrintLabels(')+cut('function tileDiafilmSheets(','function compactTileNodes298(')+'\nglobalThis.film=tileDiafilmSheets;',ctx);
const room=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')).rooms.find(r=>r.name==='Совмещённый санузел'):{id:'r',name:'Test',ceiling:2876,points:[[0,0],[2592,0],[2592,2064],[0,2064]],items:[]};
assert(room);const W={...room,...V.buildMergedWallRoom(room)};
for(format of ['A4','A3','A2']){
 const pages=ctx.film(room,W,'',{},'tile'),drawing=pages.filter(p=>p.includes('data-tile-diafilm'));
 assert(drawing.length>0);assert.equal(drawing.flatMap(p=>[...p.matchAll(/data-print-wall=/g)]).length,W.points.length);
 assert(pages.at(-1).includes('tile-summary312'));const box=V.getPaperBoxMm(format,'landscape');
 for(const p of drawing){const a=p.match(/class="tile-print-art"[^>]+viewBox="0 0 ([\d.]+) ([\d.]+)"/);assert(a);assert(+a[1]<=box.innerWidthMm*96/25.4+.01);assert(+a[2]<=box.innerHeightMm*96/25.4);assert(!p.includes('tile-summary312'));}
 console.log('PASS',format,'drawing sheets:',drawing.length,'separate cut list');
}
assert(html.includes("$('#saveLocal299')?.addEventListener('click',openSave199)"));
const menu=cut('function openSave199(){','// Navigation changes');for(const mode of ['json','html','github'])assert(menu.includes('data-save199="'+mode+'"'));
console.log('PASS primary Save opens JSON/HTML/GitHub choices');
const cancel={hidden:true,disabled:false,textContent:''},page={dataset:{},querySelector:()=>({textContent:'Test'}),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:1047,height:718,top:0,left:0}),scrollHeight:718,clientHeight:718};
let outputs=0,abortCapture=true,abortLegacy=true,generatedTitle,printedTitle;
const pdfTitle='Галерный — Раскладка плитки — Санузел';
const win={__pdf238:{async generate({signal,title}){assert(signal);assert.equal(title,pdfTitle);if(abortLegacy)win.__pdf238.cancel();return {size:42};},show(){},setPreviewPages(){}},jspdf:{jsPDF:class{addImage(){}addPage(){}setProperties(p){generatedTitle=p.title;}output(){outputs++;return {size:42};}}},async html2canvas(){if(abortCapture)win.__pdf238.cancel();return {width:5,height:5,toDataURL:()=> 'data:image/jpeg;base64,AAAA'};}};
const doc={title:"Обмерка",addEventListener(){},getElementById:id=>id==='print'?{querySelectorAll:()=>[page]}:null,querySelector:s=>s==='[data-pdf-cancel296]'?cancel:null,querySelectorAll:()=>[page]};
win.print=()=>{printedTitle=doc.title;win.onafterprint();};
const pdf=vm.createContext({V,win,document:doc,currentPdfTitle319:()=>pdfTitle,console,localStorage:{getItem:()=>null},performance,AbortController,DOMException,setTimeout});
vm.runInContext(cut('  // 6. All 3 PDF Export Modes','\n  return true;'),pdf);
(async()=>{
 await assert.rejects(win.__pdf238.generate({mode:V.PDF_EXPORT_MODES.HYBRID_VECTOR}),{name:'AbortError'});assert.equal(outputs,0);assert(cancel.hidden&&!cancel.disabled);
 abortCapture=false;await win.__pdf238.generate({mode:V.PDF_EXPORT_MODES.HYBRID_VECTOR});assert.equal(outputs,1);assert.equal(generatedTitle,pdfTitle);
 await assert.rejects(win.__pdf238.generate({mode:V.PDF_EXPORT_MODES.RASTER_LEGACY}),{name:'AbortError'});assert(cancel.hidden&&!cancel.disabled);
 abortLegacy=false;await win.__pdf238.generate({mode:V.PDF_EXPORT_MODES.RASTER_LEGACY});
 await win.__pdf238.generate({mode:V.PDF_EXPORT_MODES.NATIVE_VECTOR_PRINT,title:pdfTitle});assert.equal(printedTitle,pdfTitle);assert.equal(doc.title,"Обмерка");
 console.log('PASS cancellation in hybrid and raster, no partial PDF, retry succeeds; PDF metadata and native print titles');
})().catch(err=>{console.error(err);process.exitCode=1;});
