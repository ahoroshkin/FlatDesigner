# Обмерка

Версия программы в этой ветке: **v298** (29.12.2026).

Рабочие чертежи: совмещённые развёртки, привязки от ближайшего угла, раскладка от короба ГКЛ без балансировки подрезок. Карты раскроя — дополнительная опция. Встроенный проект из публикуемого HTML исключён; ранее сохранённые в браузере проекты не удаляются.

[Изменения тестовой сборки v296](docs/v296.md) · [Изменения сборки v295](docs/v295.md) · [v294](docs/v294.md) · [v293](docs/v293.md) · [v292](docs/v292.md) · [v291](docs/v291.md) · [v290](docs/v290.md) · [v289](docs/v289.md) · [v288](docs/v288.md) · [v287](docs/v287.md) · [v286](docs/v286.md) · [v285](docs/v285.md) · [v284](docs/v284.md) · [v283](docs/v283.md) · [v282](docs/v282.md) · [v281](docs/v281.md) · [v280](docs/v280.md) · [v279](docs/v279.md) · [v278](docs/v278.md) · [v277](docs/v277.md) · [v276](docs/v276.md) · [v275](docs/v275.md) · [v274](docs/v274.md) · [v273](docs/v273.md) · [v272](docs/v272.md) · [v271](docs/v271.md) · [v270](docs/v270.md) · [v269](docs/v269.md) · [v268](docs/v268.md) · [v267](docs/v267.md) · [v266](docs/v266.md) · [v265](docs/v265.md) · [v264](docs/v264.md) · [v263](docs/v263.md) · [v262](docs/v262.md) · [v261](docs/v261.md) · [v260](docs/v260.md) · [v259](docs/v259.md) · [v258](docs/v258.md) · [v257](docs/v257.md) · [v256](docs/v256.md) · [v255](docs/v255.md) · [v254](docs/v254.md) · [v253](docs/v253.md) · [v252](docs/v252.md) · [v251](docs/v251.md) · [v250](docs/v250.md) · [v249](docs/v249.md) · [v248](docs/v248.md) · [v247](docs/v247.md) · [v246](docs/v246.md).

Открыть: https://ahoroshkin.github.io/FlatDesigner/

Снимки версий: [v194](obmerka-v194.html), [v195](obmerka-v195.html), [v196](obmerka-v196.html), [v197](obmerka-v197.html).

[Инструкция v197](docs/v197.md): ручки светильников, автосохранение, HTML-копия и показ размеров на экране.

[Инструкция v196](docs/v196.md): режим квартиры, отображение, замеры.

[Инструкция v195](docs/v195.md): плинтусы, каталог моделей, подсветка, режим Объект, слои и сохранение.

## Разработка и публикация

Согласованные изменения сохраняются в локальной папке проекта и в этом репозитории. Главная страница — index.html; каждый выпуск дополнительно хранится в obmerka-vNNN.html. При выпуске обновляется имя кэша в sw.js. После push проверяется удалённый коммит и версия на GitHub Pages.



Сборка v295: `python3 tools/build_v295.py` (основа v294); проверка: `node tools/t295_finish.cjs`.

Сборка v294: `python3 tools/build_v294.py` (основа v293); проверка: `node tools/t294_finish.cjs`.

Сборка v293: `python3 tools/build_v293.py` (основа v292); проверка: `node tools/t293_finish.cjs`.

Сборка объединённого выпуска v292: `python3 tools/build_v292.py` (основа v291); проверка: `node tools/t292_finish.cjs`.

Сборка v291: `python3 tools/build_v291.py` (основа v290); проверка: `node tools/t291_finish.cjs`.

Сборка v290: `python3 tools/build_v290.py` (основа v289); проверка: `node tools/t290_finish.cjs`.

Сборка v286: `python3 tools/build_v286.py`, проверка `node tools/t286_geometry.cjs`; браузерная проверка `node tools/t286_bathroom.cjs` (Playwright и Chromium).

Сборка v197: `python3 tools/build_v197.py` (основа obmerka-v196.html). Проверка: `node tools/make_test.js obmerka-v197.html`, затем `node tools/t197.js <файл проекта.json>`.

Сборка v196: `python3 tools/build_v196.py` (основа obmerka-v195.html). Проверка переключателя: `node tools/make_test.js obmerka-v196.html`, затем `node tools/t196_entry_view.js <файл проекта.json>`.

Сборка v195: Python 3, `python3 tools/build_v195.py` (основа obmerka-v194.html). Проверка: `node tools/make_test.js "Дизайн-проект кв. 109 — Шаумяна 14 (v195).html"`, затем `node tools/t195.js` с установленным Playwright и его Chromium. Снимки тестов сохраняются в drawings/; перед проверкой создайте эту папку.

Публикация приложения и синхронизация пользовательских планов — разные операции. Данные планов сохраняются локально в браузере, в скачанных файлах и, при отдельной настройке, в выбранном репозитории данных GitHub.

Сборка v287: `python3 tools/build_v287.py`, проверка `node tools/t287_geometry.cjs`.

Сборка v288: `python3 tools/build_v288.py`; расчётный тест `node tools/t288_geometry.cjs`; браузерный тест `node tools/t288_finish.cjs`.

Сборка v289: `python3 tools/build_v289.py`.


## Сборка v298 (28.12.2026)

- В самостоятельный Python-генератор PDF добавлены отдельные планы расположения выключателей по помещениям с привязкой к стенам и таблицей назначений клавиш. Встроенный браузерный генератор пока остаётся на v297.
- Карты раскроя плитки по умолчанию исключены из PDF; сводная ведомость плитки сохраняется.
- Генератор документации синхронизирован со структурой `bathScreen297` и выбором материала экрана ванны.
- Разные материалы не объединяются при совпадающем названии, если различаются артикул, формат, толщина, цвет, упаковка или партия.
