# coding: utf-8
from pathlib import Path
r=Path(__file__).resolve().parent.parent
s=(r/'obmerka-v243.html').read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:80],s.count(a))
 s=s.replace(a,b,1)
replace('const APP_VER="v243", APP_DATE="02.12.2026"','const APP_VER="v244", APP_DATE="02.12.2026"')
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor,'\n'.join((r/'tools'/f).read_text() for f in ['wall_mount244.js','baseboards244.js'])+'\n'+anchor)
replace('const grp=new THREE.Group(); root.add(grp);\n    const wmi=', 'const grp=new THREE.Group(); root.add(grp);(root.userData.wallHosts244||(root.userData.wallHosts244=[])).push({rid:src.id,i,group:grp});\n    const wmi=')
replace('()=>v3WallItem(gp,it,c,nI)); v3Tag(gp,src,it);','()=>v3WallItem(gp,it,c,nI)); placeWallModel244(gp,b,i,it,root); v3Tag(gp,src,it);')
replace('gp.add(v3With(v3Ovr(it,b),()=>v3Furn(it,c,b))); root.add(gp); v3Tag(gp,src,it); return;', 'gp.add(v3With(v3Ovr(it,b),()=>v3Furn(it,c,b))); attachWallFurniture244(gp,b,it,c,root); v3Tag(gp,src,it); return;')
replace("document.addEventListener('change',e=>{const el=e.target,r=room();if(!r)return;if((el.dataset.bb", "document.addEventListener('change',e=>{const el=e.target,r=(el.dataset.bb||el.dataset.bbw||el.hasAttribute('data-bbmodel'))?bbRoomFor244(el):room();if(!r)return;if((el.dataset.bb")
replace("ui=e.target.closest('[data-ui195]'),r=room();", "ui=e.target.closest('[data-ui195]'),r=bbRoomFor244(e.target);")
replace('const r=room(),i=S.bbWall215;if(!r||i==null)return;', 'const r=bbRoomFor244(b),i=S.bbWall215;if(!r||i==null)return;')
replace('<section id="h1">','<section id="h1"><p><b>v244.</b> Подвесная мебель и настенное оборудование в 3D устанавливаются перед поверхностью своей стены с учётом облицовки. При автоматическом скрытии стены закреплённые на ней модели скрываются вместе с ней. Плановые координаты проекта не переписываются.</p>')
import html,re
guide=(r/'docs/guide243.html').read_text().replace('v243 · справка','v244 · справка')
guide=guide.replace('Связи работают между любыми помещениями.','Связи работают между любыми помещениями. В 3D подвесные модели привязаны к своей стене: при её автоматическом скрытии они также скрываются. Для осмотра с обеих сторон включите полный показ стен.')
guide=guide.replace('</body>', '<section><h2>Плинтусы: помещение, стены и мебель</h2><p>Выберите помещение, затем Отделка → Пол · плинтус. Галочка установки и кнопки всех стен действуют только на указанное помещение. В этом режиме плинтусы соседних комнат временно скрыты на плане; их настройки сохраняются.</p><p>Раскройте список стен. Мини-план показывает выбранную стену красным, точка обозначает начало отсчёта. Нажмите мини-план, чтобы выделить стену на основном плане.</p><p>В разделе «Не устанавливать за мебелью» отметьте нужные шкафы или другие напольные предметы. Участки за ними исключаются из плана, развёрток, 3D и ведомости. При перемещении мебели исключение пересчитывается. Дверные проёмы и арки вычитаются автоматически.</p></section></body>')
(r/'docs/guide244.html').write_text(guide)
s=re.sub(r'(id="guideFrame241"[^>]*srcdoc=")[^"]*(")',lambda m:m[1]+html.escape(guide,quote=True)+m[2],s,count=1)
s=s.replace('docs/guide243.html','docs/guide244.html')
(r/'index.html').write_text(s);(r/'obmerka-v244.html').write_text(s)
