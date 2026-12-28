"""Build the v300 desktop studio from the verified v299 candidate."""
from pathlib import Path
import sys,html,re
root=Path(__file__).parent
base=Path(sys.argv[1]) if len(sys.argv)>1 else root/'index-v299.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'index-v300.html'
s=base.read_text();assert s.count('const APP_VER="v299", APP_DATE="29.12.2026";')==1
s=s.replace('const APP_VER="v299", APP_DATE="29.12.2026";','const APP_VER="v300", APP_DATE="29.12.2026";',1)
needle="\nconst SAVED_JSON='';";assert s.count(needle)==1
s=s.replace(needle,'\n'+(root/'studio300.js').read_text()+'\n'+needle,1)
s=s.replace('</body>\n</html>','<style id="studio300-style" data-source-tail265>\n'+(root/'studio300.css').read_text()+'\n</style>\n</body>\n</html>',1)
# Update actual guide, not merely the version label.
m=re.search(r'<iframe[^>]+id="guideFrame241"[^>]+>',s);tag=m.group();src=re.search(r'srcdoc="(.*?)"',tag,re.S);d=html.unescape(src.group(1));d=d.replace('Обмерка v299 · справка','Обмерка v300 · справка').replace('Начать работу · v299','Начать работу · v300')
d=d.replace('На большом экране разделы закреплены слева; кнопкой «Разделы» панель можно свернуть.','На экране шириной от 1100 px в рабочем режиме слева постоянно видны разделы с пиктограммами; кнопка «Разделы» сворачивает левую колонку. На узком экране остаётся компактный интерфейс.').replace('Свойства и каталог открываются справа; чертёж не перекрывается.','Постоянная правая колонка показывает свойства выбранного предмета, инструменты раздела или настройки 3D. План, развёртки и объёмная модель используют одну центральную область. Масштаб, измерение, поворот вида, слои и проверка — в нижней строке.').replace('ИИ-планировщик</b><p>Экспериментальный инструмент пока недоступен.','ИИ-дизайнер</b><p>Отдельный пункт слева обозначен как недоступный эксперимент.');s=s[:m.start()]+tag[:src.start(1)]+html.escape(d,quote=True)+tag[src.end(1):]+s[m.end():]
assert "const SAVED_JSON='';" in s and "const PRELOAD_JSON='null';" in s
out.write_text(s);print(out,out.stat().st_size)
