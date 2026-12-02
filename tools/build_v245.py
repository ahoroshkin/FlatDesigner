# coding: utf-8
from pathlib import Path
import re,html
r=Path(__file__).resolve().parent.parent
s=(r/'obmerka-v244.html').read_text()
s=s.replace('const APP_VER="v244", APP_DATE="02.12.2026"','const APP_VER="v245", APP_DATE="02.12.2026"',1)
anchor='document.addEventListener("keydown", e=>{ if(V3.open&&e.key==="Escape") close3D(); });'
assert s.count(anchor)==1
s=s.replace(anchor,'\n'.join((r/'tools'/f).read_text() for f in ['heat245.js','corners245.js'])+'\n'+anchor)
# Capture heat gestures before legacy floor/furniture handlers.
anchor='const hfWorld229=e=>'
assert s.count(anchor)==1
s=s.replace(anchor,"for(const ev of ['pointerdown','pointermove','pointerup','pointercancel'])stage.addEventListener(ev,e=>{if(typeof heatPointer245==='function')heatPointer245(ev,e)},true);\n"+anchor,1)
guide=(r/'docs/guide244.html').read_text().replace('v244 · справка','v245 · справка')
help=(r/'tools/help245.html').read_text().replace('id="heat245"','class="page" id="hf" hidden').replace('<h2>','<h1>').replace('</h2>','</h1>')
guide=re.sub(r'<section class="page" id="hf".*?</section>',lambda m:help,guide,count=1,flags=re.S)
mat='<section class="page" id="mat" hidden><h1>Уложить и подогнать маты</h1><p>В разделе тёплого пола нажмите «Разместить автоматически». Комплекты из отмеченных карточек Петровича появятся на плане. Сравните площадь и стоимость, затем нажмите «Применить». Предпросмотр можно отменить без изменения проекта.</p><div class="steps"><div class="step"><b>Переместить</b><p>Нажмите мат и тяните его целиком. В свойствах можно задать точное положение и угол. Пересечение мебели, стен или другого мата не сохраняется.</p></div><div class="step"><b>Другой размер</b><p>Выберите «Заменить целым комплектом». Длина кабеля не сокращается. Для произвольной модели откройте «Добавить мат по паспорту» и задайте ширину, длину и мощность.</p></div><div class="step"><b>Разрез сетки и разворот</b><p>Нажмите мат → «Разворот 180°» на плане или «Разрезать сетку и развернуть на 180°» справа. Нажмите нужное место на полосе. Остаток повернётся, длина и количество комплектов сохранятся. Другую сторону можно выбрать отдельной кнопкой. Паспортный шаг разреза задаётся в «Полосы и развороты».</p></div><div class="step"><b>Змейка кабеля</b><p>Граница полосы показывает реальную ширину мата. Каждый комплект имеет свой цвет. Шаг змейки условный, пока не введён паспортный шаг кабеля. Это отдельное поле, не шаг разреза сетки.</p></div></div><p>Цены каталога справочные, с картой Петровича. Источник и дата указаны в карточках. Подбор не проверяет наличие в момент покупки. Подключение нескольких комплектов и совместимость с покрытием проверяются по инструкции выбранного изделия.</p></section>'
guide=re.sub(r'<section class="page" id="mat".*?</section>',lambda m:mat,guide,count=1,flags=re.S)
bb='<section class="page" id="baseboard" hidden><h1>Плинтус: стены, мебель и углы</h1><div class="steps"><div class="step"><b>1 · Помещение</b><p>Выберите комнату → Отделка → Пол · плинтус. Установка и кнопки всех стен действуют только на указанную комнату. Соседние плинтусы в этом режиме временно скрыты.</p></div><div class="step"><b>2 · Стена на мини-плане</b><p>Раскройте список стен. Красная линия показывает стену, точка — начало отсчёта. Нажмите мини-план для выделения стены на основном плане.</p></div><div class="step"><b>3 · Исключить за мебелью</b><p>Раскройте «Не устанавливать за мебелью» и отметьте предметы. Исключения автоматически пересчитываются при перемещении мебели. Двери и арки вычитаются из длины.</p></div><div class="step"><b>4 · Углы</b><p>Соседние активные участки соединяются под фактический угол стен без выступающих торцов. У дверей, арок и исключённых участков остаются прямые окончания. Те же участки используются в плане, 3D и ведомости.</p></div></div></section>'
guide=re.sub(r'<section class="page" id="baseboard".*?</section>',lambda m:bb,guide,count=1,flags=re.S)
(r/'docs/guide245.html').write_text(guide)
s=re.sub(r'(id="guideFrame241"[^>]*srcdoc=")[^"]*(")',lambda m:m[1]+html.escape(guide,quote=True)+m[2],s,count=1)
s=s.replace('docs/guide244.html','docs/guide245.html')
(r/'index.html').write_text(s);(r/'obmerka-v245.html').write_text(s)
