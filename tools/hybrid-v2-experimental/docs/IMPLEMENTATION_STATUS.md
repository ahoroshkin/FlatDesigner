# Перечень реализованных, частично реализованных и нереализованных функций

## Полностью реализовано в `FlatDesigner_Hybrid_V2_JS.zip`
- Единый локальный 2.5D-базис (`coordinate-frame.mjs`): `getLocalBasis`, `getFootprintPoly`, `getSideGeometry`, `getZonePoly`, `angleFromInwardNormal`, `translateItem`, `rotateItem`, `mirrorItemLocalX`, `mirrorItemWorldX`, `resizeItem` с защитой `catalog_fixed` SKU.
- Семантическая база всех **120 типов** `catalog-v287.json` (`catalog-semantics.json`, `catalog-adapter.mjs`) с явным статусом `unknown` для 4 неасимметричных типов (`acout`, `box`, `gkbox`, `humid`).
- Строгие конструктивные правила (`constructive-rules.mjs`) с запретом послаблений только по `groupId`/`assemblyId`.
- 2.5D-геометрия (`geometry-25d.mjs`) и линейный $O(N)$ точный EDT (`edt-fast.mjs`) с консервативной растеризацией против туннелирования.
- Строгий `Validator V2` (`validator-v2.mjs`) с 6 категориями диагностики и пересмотренными жёсткими порогами (открывание >= 98%, рабочая зона >= 92% внутри и >= 50% достижимости).
- Декларативный компилятор базы знаний v3.1 без динамического исполнения кода (`knowledge-compiler.mjs`).
- Гибридный решатель `Hybrid V2` (`macro-assemblies.mjs`, `cspace-candidates.mjs`, `objective.mjs`, `hybrid-v2-solver.mjs`) + браузерный Web Worker (`solver.worker.js`).
- 5 JSON-схем (`schemas/`), 10 воспроизводимых сценариев (`benchmarks/scenarios-10.mjs`), отдельный сценарий «Галерный» на 38 предметов (`benchmarks/run-galerny-38.mjs`), скрипт сравнения Legacy vs V2 (`benchmarks/compare-legacy-vs-v2.mjs`) и 5 наборов тестов (`tests/*.test.mjs`).

## Частично реализовано
- **Интеграция с `vendor/polygon-clipping` для `custom_polygon`:** сейчас геометрическое ядро работает с точными OBB (SAT + `polyInsideRoom`), а обрезка нестандартных многоугольных шкафов вокруг колонн/коробов (`sizing_mode: "custom_polygon"`) оставлена как точка расширения над `vendor/polygon-clipping`.
- **Подключение `DESIGN_DECISION_TREE.json` и `DESIGN_COMPROMISES.json`:** структура компилятора (`knowledge-compiler.mjs`) загружает эти артефакты, но автоматическая пошаговая релаксация по лестнице компромиссов внутри цикла LNS и привязка `DESIGN_PATTERNS.json` к стартовым топологиям требуют интеграции на следующем шаге в Codex.
- **Покомнатный кэш EDT внутри LNS:** текущий `hybrid-v2-solver.mjs` кэширует общеквартирную сетку `FloorGrid25D` (45 мм в поиске / 30 мм на сертификации), но ещё не использует изолированный покомнатный EDT для многокомнатных квартир (потенциальное ускорение до ~9x).
- **Угловой диван `sofaL` с параметром `cor`:** базовая ориентация фасада `+v` проверена, но Г-образная невыпуклая форма (2 прямоугольника) пока аппроксимируется единым OBB.

## Не реализовано (намеренно вынесено на этап интеграции в Codex)
- Прямая правка монолитного `index.html` (4,28 МБ) для UI-переключателя вариантов и визуализации слоёв EDT.
- Пространственный индекс `rbush` (R-tree) — для сцен до 40–60 объектов AABB-отсечение в `satIntersect` уже быстрее построения дерева; R-tree целесообразен при >100 объектах.
- Инженерный расчёт уклонов канализации и электрических групп по реальным координатам стояков (при отсутствии координат входов возвращается `unknown`).
