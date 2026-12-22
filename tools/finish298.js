/* v295: free translation of a wall's tile pattern, independent of zone boundaries. */
function wallPhase298(r,z){
 const norm=tileZoneOnSide297(r,z),C=wallLayout288(r,norm),base=wallLayout288(r,{...norm,off:0,offY291:0,gridX291:undefined,gridY291:undefined,phase291:true});
 return {x:C.x0||0,y:C.y0||0,bx:base.x0||0,by:base.y0||0,w:C.zw,h:C.zh,gap:C.F.gap,shift:C.F.shift,zone:C.zone};
}
function wallShift298(z,P,dx,dy){
 delete z.gridX291;delete z.gridY291;
 Object.assign(z,{off:P.x+dx-P.bx,offY291:P.y+dy-P.by,phase291:true});
}
function jointDelta298(target,origin,size,gap){
 const pitch=size+gap;if(!(pitch>0&&Number.isFinite(target)))return 0;
 const mid=origin+size+gap/2;
 return target-(mid+Math.round((target-mid)/pitch)*pitch);
}
function wallSeamHit298(r,i,T,sp,sel){
 if(S.wallDragMode298==='zone'||S.ro||S.editLayers195?.obmer===false||sel?.kind!=='tile')return null;
 const z=(r.tiles||[]).find(z=>+z.wall===i&&z.id===sel.id);if(!z)return null;
 const a=W2SW(T,Math.min(z.t1,z.t2),Math.min(z.h1,z.h2)),b=W2SW(T,Math.max(z.t1,z.t2),Math.max(z.h1,z.h2));
 return sp[0]>=Math.min(a[0],b[0])&&sp[0]<=Math.max(a[0],b[0])&&sp[1]>=Math.min(a[1],b[1])&&sp[1]<=Math.max(a[1],b[1])?{kind:'tile',id:z.id,phase298:true}:null;
}
function wallPhasePanel298(r,z){
 const P=wallPhase298(r,z),zone=P.zone,mode=S.wallDragMode298==='zone'?'zone':'seams',disabled=S.ro||S.editLayers195?.obmer===false;
 const num=v=>Math.round(v*100)/100;
 const W=P.w+P.gap,H=P.h+P.gap;
 if(!(W>0&&H>0&&Number.isFinite(W+H)))return '';
 const joint=(mid,pitch,start)=>mid+Math.ceil((start-mid)/pitch)*pitch;
 const jx=joint(P.x+P.w+P.gap/2,W,zone.t1),jy=joint(P.y+P.h+P.gap/2,H,zone.h1);
 return `<fieldset ${disabled?'disabled':''} style="padding:0;border:0;margin:0 0 8px"><h3>Смещение раскладки</h3><div class="btnrow"><button class="btn${mode==='seams'?' pri':''}" data-wall-mode298="seams">Двигать швы</button><button class="btn${mode==='zone'?' pri':''}" data-wall-mode298="zone">Двигать зону</button></div><p class="note">На развёртке тяните плитку мышью: ${mode==='seams'?'смещаются швы, границы остаются на месте':'перемещается зона облицовки'}. За углы — менять размер зоны.</p><div class="row"><label class="field"><span>Смещение по ширине, мм</span><input type="number" step="0.5" data-wall-phase298="x" value="${num(P.x-P.bx)}"></label><label class="field"><span>Смещение по высоте, мм</span><input type="number" step="0.5" data-wall-phase298="y" value="${num(P.y-P.by)}"></label></div><details><summary>Положение шва по размеру</summary><p class="note">Введите координату середины шва от левого угла стены или от пола. Для смещённых рядов вертикальная координата относится к базовому ряду.</p><div class="row"><label class="field"><span>Вертикальный шов от угла, мм</span><input type="number" step="0.5" data-wall-joint298="x" value="${num(jx)}"></label><label class="field"><span>Горизонтальный шов от пола, мм</span><input type="number" step="0.5" data-wall-joint298="y" value="${num(jy)}"></label></div></details></fieldset>`;
}
const wallPhaseUIBefore298=tileUI;
tileUI=function(r){const html=wallPhaseUIBefore298(r),z=tilesOf(r).find(z=>z.id===S.sel?.id);return z?wallPhasePanel298(r,z)+html:html;};
document.addEventListener('click',e=>{const b=e.target.closest('[data-wall-mode298]');if(!b||!wallTarget291())return;S.wallDragMode298=b.dataset.wallMode298;render();renderSheet();});
document.addEventListener('change',e=>{
 const t=e.target,d=t.dataset,ax=d.wallPhase298||d.wallJoint298;if(!ax)return;const a=wallTarget291();if(!a)return;
 const val=t.valueAsNumber;if(!Number.isFinite(val)||Math.abs(val)>100000)return;
 const P=wallPhase298(a.r,a.z);let delta;
 if(d.wallJoint298){const TS=tileSideOf(a.r,+a.z.wall||0),limit=ax==='x'?TS.L:a.r.ceiling||2700;if(val<0||val>limit){hint('Шов должен находиться в пределах стены',2000);renderSheet();return;}delta=jointDelta298(val,ax==='x'?P.x:P.y,ax==='x'?P.w:P.h,P.gap);}
 else delta=val-(ax==='x'?P.x-P.bx:P.y-P.by);
 markHistory();Object.assign(a.z,tileZoneOnSide297(a.r,a.z));wallShift298(a.z,P,ax==='x'?delta:0,ax==='y'?delta:0);refreshFinish291();
});
