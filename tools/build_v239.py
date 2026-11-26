from pathlib import Path
root=Path(__file__).resolve().parent.parent
s=(root/'obmerka-v238.html').read_text()
assert 'const APP_VER="v238"' in s
s=s.replace('const APP_VER="v238", APP_DATE="26.11.2026"','const APP_VER="v239", APP_DATE="26.11.2026"')
# The same predicate handles standalone devices and posts in a common frame.
a='const kitIn=(it,kind)=>{ const k=kitKind(it); return !(it.type==="ac"&&kind==="sock"&&!acOut(it,"power").on)&&!!k&&k.split("+").includes(kind); };'
assert a in s
s=s.replace(a,'const kitIn=(it,kind)=>physicalIn239(it,kind);')
a="if(k==='diameter238'){"
assert s.count(a)==1
s=s.replace(a,"if(k==='from239'||k==='to239'){setRouteEndpoint239(r,k,el.value);}else if(k==='diameter238'){")
a='pts=r.points.map(q=>W2S(T,q));'
assert s.count(a)==1
s=s.replace(a,'pts=resolvedRoute239(p,r).points.map(q=>W2S(T,q));')
s=s.replace('const q=pts[Math.floor((pts.length-1)/2)],st=serviceStats(r);','const q=pts[Math.floor((pts.length-1)/2)],st=serviceStats(r,p);')
a='for(let i=1;i<x.points.length;i++){const d=projSeg(q,x.points[i-1],x.points[i]).dist*S.view.s;'
assert s.count(a)==1
s=s.replace(a,'const points=resolvedRoute239(S.project,x).points;for(let i=1;i<points.length;i++){const d=projSeg(q,points[i-1],points[i]).dist*S.view.s;')
a='const base=inPoly(q,pts)&&distBoundary(pts,q)>=edge;'
assert a in s
s=s.replace(a,'const base=inPoly(q,pts)&&(!cfg.poly239||inPoly(q,cfg.poly239))&&distBoundary(pts,q)>=edge;')
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
modules=['workspace239.js','connections239.js','finish239.js','drawing239.js','underlay239.js']
s=s.replace(anchor,'\n'.join((root/'tools'/n).read_text() for n in modules)+'\n'+anchor)
pos=s.rfind('</body>');s=s[:pos]+'<style>'+(root/'tools/workspace239.css').read_text()+'</style>\n'+s[pos:]
helptext='<p><b>v239 — единое рабочее пространство.</b> Выберите раздел: слева его инструменты и поиск, во вкладке «Объекты» — размещённые предметы, во вкладке «Свойства» — редактор. Размеры задаются до установки. Доступны привязки концов трасс к объектам, переход свет ↔ выключатель, режимы развёрток, контуры тёплого пола и своих предметов, местная подложка по двум точкам и независимые варианты проекта. Старые JSON открываются без обязательных новых полей.</p>'
pos=s.index('<section id="h');s=s[:pos]+s[pos:].replace('>','>'+helptext,1)
s='\n'.join(l.rstrip() for l in s.splitlines())+'\n'
(root/'index.html').write_text(s);(root/'obmerka-v239.html').write_text(s)
p=root/'sw.js';sw=p.read_text();sw=sw.replace('obmerka-v238-stable-pdf','obmerka-v239-workspace');p.write_text(sw)
