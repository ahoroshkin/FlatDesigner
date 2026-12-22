"""Rebuild v291 from v290."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'obmerka-v290.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a))
 s=s.replace(a,b)
replace('const APP_VER="v290", APP_DATE="22.12.2026";','const APP_VER="v291", APP_DATE="22.12.2026";')
replace('    <button id="v3edit"','    <button id="v3finish291" title="Выбрать поверхность для раскладки плитки">Плитка</button>\n    <button id="v3edit"')
replace('if(!tap) return; const now=performance.now();','if(!tap) return; const now=performance.now();\n    if(finishPickTap291(e.clientX,e.clientY)){lastTap=null;return;}')
# Preserve full item metadata for furniture interactions on the new face pick meshes.
replace('if(o.isMesh&&!o.userData.pick) o.userData.pick=pk;', 'if(o.isMesh){if(o.userData.pick?.boxFace291)o.userData.pick={...pk,boxFace291:o.userData.pick.boxFace291};else if(!o.userData.pick)o.userData.pick=pk;}')
# Label sufficiently large cut pieces on the selected/printed wall elevation.
replace('      o.push(`<rect x="${x1}" y="${y1}" width="${(x2-x1).toFixed(1)}" height="${(y2-y1).toFixed(1)}" fill="${tc||(c.whole?P.paper:P["--c-hvac"])}" fill-opacity="${tc?(c.whole?".9":".7"):(c.whole?".55":".30")}" stroke="${gc}" stroke-width=".7"/>`);','      o.push(`<rect x="${x1}" y="${y1}" width="${(x2-x1).toFixed(1)}" height="${(y2-y1).toFixed(1)}" fill="${tc||(c.whole?P.paper:P["--c-hvac"])}" fill-opacity="${tc?(c.whole?".9":".7"):(c.whole?".55":".30")}" stroke="${gc}" stroke-width=".7"/>`);\n      if(!c.whole&&(sel||opt.print)&&x2-x1>55&&y2-y1>17)o.push(tx((x1+x2)/2,(y1+y2)/2,`${mm(c.t2-c.t1)} × ${mm(c.h2-c.h1)}`,P.ink2,8,"middle"));')
# Mark each face mesh, including uncoated surfaces (transparent picking geometry).
replace('for(const f of boxLayout288(source,original)){if(!f.C)continue;const C=f.C,F=C.F,pat=', '''for(const f of boxLayout288(source,original)){
 if(!f.C){
  if(!source?.id||!original.id)continue;
  const pos=[];for(const q of subtract288([rect288(0,0,f.w,f.h)],f.cuts))for(const [a,b] of [[q.t1,q.h1],[q.t2,q.h1],[q.t2,q.h2],[q.t1,q.h1],[q.t2,q.h2],[q.t1,q.h2]])pos.push(...f.P(a,b));
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));m.userData.pick={kind:"item",rid:source.id,iid:original.id,boxFace291:f.id};g.add(m);continue;
 }
 const C=f.C,F=C.F,pat=''')
replace('g.add(v3Mesh(geo,pat.mat,false));','const m=v3Mesh(geo,pat.mat,false);if(source?.id&&original.id)m.userData.pick={kind:"item",rid:source.id,iid:original.id,boxFace291:f.id};g.add(m);')
# Avoid selecting a transparent face as furniture material by default; pick only in new mode.
replace('x.object.userData.pick);\n  return h?', 'x.object.userData.pick&&(!x.object.material?.transparent||!x.object.userData.pick.boxFace291||pickFinish291));\n  return h?')
replace('\nconst SAVED_JSON=','\n'+(root/'tools/finish291.js').read_text()+'\nconst SAVED_JSON=')
for name in ['index.html','obmerka-v291.html']:(root/name).write_text(s)
