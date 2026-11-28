# coding: utf-8
from pathlib import Path
import html
root=Path(__file__).resolve().parent.parent
s=(root/'obmerka-v240.html').read_text()
a=s.index('function planTabs201(){');b=s.index('\nconst renderRoomsBase201=',a)
s=s[:a]+"function planTabs201(){document.getElementById('planTabs201')?.remove();}\n"+s[b:]
s=s.replace('const APP_VER="v240", APP_DATE="26.11.2026"','const APP_VER="v241", APP_DATE="28.11.2026"')
guide=root/'docs/guide241.html'
if guide.exists():
 section='<section id="hguide241"><h2>Инструкция по кнопкам с иллюстрациями</h2><p>Выберите тему внутри инструкции. На телефоне листайте вниз. Для печати и сохранения инструкции откройте отдельную версию.</p><button class="btn" data-guide241-open>Открыть инструкцию отдельно</button><iframe id="guideFrame241" title="Инструкция Обмерки по кнопкам" loading="lazy" style="width:100%;height:72vh;border:1px solid var(--rule);margin-top:12px;background:white" srcdoc="'+html.escape(guide.read_text(),quote=True)+'"></iframe></section>'
 a=s.index('<div class="toc">');s=s[:a]+section+s[a:]
 s=s.replace('<div class="toc"><button','<div class="toc"><button data-hgo="hguide241">Инструкция с иллюстрациями</button><button',1)
 module="""document.addEventListener('click',e=>{if(!e.target.closest('[data-guide241-open]'))return;const frame=document.getElementById('guideFrame241');const url=URL.createObjectURL(new Blob([frame.srcdoc],{type:'text/html;charset=utf-8'}));window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000);});"""
 anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
 assert anchor in s;s=s.replace(anchor,module+'\n'+anchor)
s=s.replace('<b>Внизу в Офисе</b> — виды: План, Развёртки, 3D. Чертежи и ведомости находятся в верхнем меню «Итоги». На объекте — инструменты замеров.','<b>Верхняя рабочая строка</b> — виды: План, Развёртки, 3D. Этапы выбираются только через «Планировка». На объекте внизу сохранены инструменты замеров.')
s=s.replace('Внизу Офиса остаются виды «План», «Развёртки», «3D».','Виды «План», «Развёртки», «3D» находятся в верхней рабочей строке.')
s=s.replace('<button class="btn" data-ui195="ui">Размер и контраст</button>', '<button class="btn" data-ui195="ui">Размер и контраст</button><button class="btn" data-guide241-help>Инструкция с иллюстрациями</button>',1)
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
s=s.replace(anchor,"document.addEventListener('click',e=>{if(e.target.closest('[data-guide241-help]')){document.getElementById('hlp').hidden=false;document.getElementById('hlpBody').scrollTop=0;}});\n"+anchor)
s=s.replace('<section id="h1">','<section id="h1"><p><b>v241.</b> Убрана повторная строка этапов планировки. Выбирайте этап в меню «Планировка». Добавлена инструкция с реальными иллюстрациями кнопок; кнопка «План по изображению» разобрана по шагам.</p>',1)
pos=s.rfind('</body>');s=s[:pos]+'<style>body:has(#hlp:not([hidden])) #workspace239{display:none!important}</style>\n'+s[pos:]
(root/'index.html').write_text(s);(root/'obmerka-v241.html').write_text(s)
p=root/'sw.js';p.write_text(p.read_text().replace('obmerka-v240-direct-actions','obmerka-v241-illustrated-help'))
