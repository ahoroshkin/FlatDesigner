# coding: utf-8
from pathlib import Path
r=Path(__file__).resolve().parent.parent
s=(r/'obmerka-v241.html').read_text()
s=s.replace('const APP_VER="v241", APP_DATE="28.11.2026"','const APP_VER="v242", APP_DATE="02.12.2026"')
lib=(r/'vendor/polygon-clipping/polygon-clipping-0.15.7.min.js').read_text()
s=s.replace('<script>', '<script>'+lib+'\n</script>\n<script>',1)
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
s=s.replace(anchor,'\n'.join((r/'tools'/f).read_text() for f in ['core242.js','common242.js','mats242.js','engineering242.js','workspace242.js','light242.js','collision242.js','help242.js','exports242.js'])+'\n'+anchor)
# Preserve zero mounting heights; reject zero physical dimensions.
s=s.replace('h:c.h||300,mount:c.mount||0','h:c.h==null?0:c.h,mount:c.mount||0')
s=s.replace("n>=0&&n<=50000)WS239.draft", "n>=(['w','d'].includes(e.target.dataset.wsDraft239)?1:0)&&n<=50000)WS239.draft")
s=s.replace('const key=[r.id,other.id].sort().join("|")+"|"+Math.round(it.t||0);','const axisDir=ip.dir||[1,0],along=(ip.start[0]+ip.end[0])/2*axisDir[0]+(ip.start[1]+ip.end[1])/2*axisDir[1];const key=[r.id,other.id].sort().join("|")+"|"+Math.round(Math.abs(along)/10);')
s=s.replace('body:has(#hlp:not([hidden])) #workspace239{','body:has(#hlp:not([hidden])) #servicePanel,body:has(#hlp:not([hidden])) #workspace239{')
s=s.replace('cancelEdit(); closeSheet();','editGuard=null; closeSheet();')
s=s.replace('Крестик вверху закроет карточку и вернёт всё как было','Правки сохраняются сразу. Для возврата используйте отмену действия')
s=s.replace('window.__drawing239={begin:beginContour239,commit:contourCommit239,valid:validPoly239};','window.__drawing239={begin:(...a)=>beginContour239(...a),commit:(...a)=>contourCommit239(...a),valid:validPoly239};')
s=s.replace('<section id="h1">','<section id="h1"><p><b>v242 — раскладка матов и навигация.</b> Исправлены пересечения раскладки, крайние полосы рулона, отмена незавершённых режимов и восстановление зоны нагрева. F1 открывает справку. Добавлена раскладка целых матов с поворотами и остатком.</p>',1)
s=s.replace("const captureRoot=captureDoc.getElementById('print');captureRoot.replaceChildren","const captureRoot=captureDoc.getElementById('print');captureRoot.className=root.className;captureRoot.replaceChildren")
s=s.replace("commonView196[key]=localStorage.getItem(key)==='1';}catch(e){commonView196[key]=false;","commonView196[key]=localStorage.getItem(key)!=='0';}catch(e){commonView196[key]=true;")
import re,html
guide=(r/'docs/guide242.html').read_text()
s=re.sub(r'(id="guideFrame241"[^>]*srcdoc=")[^"]*(")',lambda m:m[1]+html.escape(guide,quote=True)+m[2],s,count=1)
s=s.replace('docs/guide241.html','docs/guide242.html')
(r/'index.html').write_text(s);(r/'obmerka-v242.html').write_text(s)
