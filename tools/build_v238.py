from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
src=root/'obmerka-v237.html'
s=src.read_text()
assert 'const APP_VER="v237"' in s
s=s.replace('const APP_VER="v237", APP_DATE="20.11.2026";','const APP_VER="v238", APP_DATE="26.11.2026";')
old='.filter(x=>all.some(c=>c.t===x.it.type));return `<div class="btnrow">'
assert s.count(old)==1
s=s.replace(old,'.filter(x=>workItemMatch238(x.it,w));return `<div class="btnrow">')
# Row labels identify sockets inside objects stored under the historical switch type.
s=s.replace('${esc(x.it.mark||x.it.designCode||byType[x.it.type]?.n||x.it.type)}${x.it.label?', '${esc(x.it.mark||x.it.designCode||byType[x.it.type]?.n||x.it.type)}${w===\'sock\'&&x.it.type===\'switch\'?\' · розетки в общей рамке\':\'\'}${x.it.label?')
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
assert s.count(anchor)==1
s=s.replace(anchor,(root/'tools/engineering238.js').read_text()+'\n'+anchor)

old="if(el.dataset.serviceField){const k=el.dataset.serviceField;if(['height','slope'].includes(k))"
new="if(el.dataset.serviceField){const k=el.dataset.serviceField;if(k==='diameter238'){const n=+el.value;if(el.value==='')delete r.diameter238;else if(Number.isFinite(n)&&n>=1&&n<=1000)r.diameter238=n;else {serviceUI();return;}}else if(['height','slope'].includes(k))"
assert s.count(old)==1
s=s.replace(old,new)

# Update built-in help without altering embedded project.
pos=s.index('<section id="h')
s=s[:pos]+s[pos:].replace('>','><p><b>v238.</b> Смешанные рамки с розетками доступны в списке «Розетки и выводы». Сохранённые трассы ХВС/ГВС и канализации входят в комплект сантехника и расчёт длины. Диаметр задаётся в свойствах трассы.</p>',1)
(root/'index.html').write_text(s)
# Inline both libraries so a downloaded standalone HTML keeps PDF export offline.
vendor='\n'.join('<script data-vendor238="'+n+'">'+'\n'.join(l.rstrip() for l in (root/'vendor'/n).read_text().splitlines()).replace('</script','<\\/script')+'</script>' for n in ['html2canvas-1.4.1.min.js','jspdf-4.2.1.umd.min.js'])
addon='<style>#pdf238{position:fixed;inset:0;z-index:100000;background:#ddd;display:flex;flex-direction:column}#pdf238 header{display:flex;gap:12px;align-items:center;padding:12px;background:white}#pdf238 header b{flex:1}#pdf238 [data-pdf-pages238]{flex:1;min-height:0;overflow:auto;padding:10px;background:#ddd}:root.pv-on #print .single238 .packcell219{width:100%!important;flex:1}:root.pv-on #print .single238 .packgrid219{flex-direction:column}:root.pv-on #print .single238 .elevKey216{font-size:8pt}#pvbar{flex-wrap:wrap}#pdf238 header{flex-wrap:wrap}#pvbar label{display:flex;gap:6px;align-items:center}</style>\n'+vendor+'\n<script>'+ (root/'tools/pdf238.js').read_text()+'</script>'
s=s.replace('</body>',addon+'\n</body>')
s=s.replace('Диаметр задаётся в свойствах трассы.</p>','Диаметр задаётся в свойствах трассы. В комплекте можно выбрать крупные развёртки и сформировать готовый PDF для печати без повторной вёрстки.</p>')
s='\n'.join(l.rstrip() for l in s.splitlines())+'\n'
(root/'index.html').write_text(s)
(root/'obmerka-v238.html').write_text(s)
(root/'sw.js').write_text((root/'sw.js').read_text().replace('obmerka-v237-paper-format','obmerka-v238-stable-pdf'))
