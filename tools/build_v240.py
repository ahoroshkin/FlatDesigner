# coding: utf-8
from pathlib import Path
root=Path(__file__).resolve().parent.parent
s=(root/'obmerka-v239.html').read_text()
a=(root/'tools/workspace239.js').read_text()
assert s.count(a)==1
s=s.replace(a,(root/'tools/workspace240.js').read_text())
s=s.replace('const APP_VER="v239"','const APP_VER="v240"')
helpold='<p><b>v239 — единое рабочее пространство.</b>'
a=s.index(helpold);b=s.index('</p>',a)+4
s=s[:a]+'<p><b>v240 — навигация без дублей.</b> Выберите помещение и раздел сверху. Панель появляется для работы с содержимым раздела и скрывается при открытии свойств или начале установки. Открыть её повторно можно кнопкой «Добавить» / «Действия». Доступны конкретные действия: «Покрытие и раскладка», «Модель и участки плинтуса», каталог розеток или мебели. Список «Установлено в помещении» появляется только при наличии предметов. Нажатие на предмет сразу открывает его свойства. Переключение «План / Развёртки / 3D» находится в одной верхней панели. Нижняя панель замеров сохранена в режиме «Объект».</p>'+s[b:]
pos=s.rfind('</body>');s=s[:pos]+'<style>'+(root/'tools/workspace240.css').read_text()+'</style>\n'+s[pos:]
(root/'index.html').write_text(s);(root/'obmerka-v240.html').write_text(s)
p=root/'sw.js';p.write_text(p.read_text().replace('obmerka-v239-workspace','obmerka-v240-direct-actions'))
