# coding: utf-8
from pathlib import Path
r=Path(__file__).resolve().parent.parent
s=(r/'obmerka-v242.html').read_text()
def replace(old,new):
 global s
 assert s.count(old)==1,(old[:90],s.count(old))
 s=s.replace(old,new,1)
replace('const APP_VER="v242", APP_DATE="02.12.2026"','const APP_VER="v243", APP_DATE="02.12.2026"')
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
replace(anchor,(r/'tools/fixes243.js').read_text()+'\n'+anchor)
replace('else { bump(pm2,"Нагревательный мат тёплого пола ("+Math.round(+cf.wm2||150)+" Вт/м²)",H.A);', 'else { if(H.elType!=="mat") bump(pm2,"Нагревательный кабель тёплого пола ("+Math.round(+cf.wm2||150)+" Вт/м²)",H.A);')
replace('{g:"Инженерия",  rows:map(hvac,"hvac","шт")},','{g:"Инженерия",  rows:map(hvac,"hvac","шт")},\n    {g:"Тёплый пол",rows:matEstimateRows243(p,rooms)},')
replace('row.pm=+c.m||0; row.pw=+c.w||0;', 'row.pm=row.kind243==="work"?0:(+c.m||0); row.pw=row.kind243==="material"?0:(+c.w||0);')
replace('row.pk=+c.pk||0; row.ps=+c.ps||0;', 'row.pk=row.kind243==="work"?0:(+c.pk||0); row.ps=+c.ps||0;')
replace('r.pos={x:0,y:0,rot:0};\n    r.points=b.points.map', 'if(b.hf)r.hf=b.hf;\n    r.pos={x:0,y:0,rot:0};\n    r.points=b.points.map')
old='const axisDir=ip.dir||[1,0],along=(ip.start[0]+ip.end[0])/2*axisDir[0]+(ip.start[1]+ip.end[1])/2*axisDir[1];const key=[r.id,other.id].sort().join("|")+"|"+Math.round(Math.abs(along)/10);'
replace(old,'const key=thresholdKey243(r,other,b,it,ip,on);')
replace("${x.calcGroup242?'учитывается в назначенной группе':'эскиз, вне расчёта'}",'${routeCalcLabel243(p,x)}')
replace('<section id="h1">','<section id="h1"><p><b>v243.</b> Материалы матов считаются целыми изделиями, монтаж — по уложенным м². Полосы и контуры обогрева перемещаются и поворачиваются вместе с помещением. Проверка проекта сообщает об удалённой группе ручного кабеля.</p>')
# Update both embedded and standalone guide from the preserved current guide.
import html,re
guide=(r/'docs/guide242.html').read_text().replace('v242 · справка','v243 · справка')
guide=guide.replace('Сохраните раскладку. Наложения,','Сохраните раскладку. В смете материал считается целыми матами в штуках, монтаж — по фактически уложенным м². Характеристики каждого изделия берутся из его паспорта. Наложения,')
guide=guide.replace('Без назначенной группы ручная линия остаётся эскизом и не добавляется в кабельную ведомость.', 'Без назначенной группы ручная линия остаётся эскизом и не добавляется в кабельную ведомость. Если назначенная группа удалена, проверка проекта покажет замечание; выберите существующую группу в свойствах трассы.')
(r/'docs/guide243.html').write_text(guide)
s=re.sub(r'(id="guideFrame241"[^>]*srcdoc=")[^"]*(")',lambda m:m[1]+html.escape(guide,quote=True)+m[2],s,count=1)
s=s.replace('docs/guide242.html','docs/guide243.html')
(r/'index.html').write_text(s);(r/'obmerka-v243.html').write_text(s)
