# Проверка комплектности реализации относительно технического задания

| Требование ТЗ | Статус | Фактическое расположение в архиве |
| :--- | :---: | :--- |
| 1. JavaScript ES Modules, браузер, Web Worker, Node.js, без платных API и Python-сервера | **Выполнено** | `package.json`, `src/**/*.mjs`, `src/solver/solver.worker.js` |
| 2. Единая семантическая модель, адаптер каталога, повороты/зеркалирование, статус `unknown` | **Выполнено** | `src/semantics/coordinate-frame.mjs`, `catalog-adapter.mjs`, `catalog-semantics.json` |
| 3. Семантика всех типов каталога (120 типов) | **Выполнено** | `src/semantics/catalog-semantics.json` (103 verified, 13 symmetric, 4 unknown) |
| 4. Validator V2 (2.5D, EDT, 6 категорий, без послаблений по `groupId`, строгие пороги 98%/92%/50%, анти-туннелирование) | **Выполнено** | `src/validator/validator-v2.mjs`, `src/geometry/edt-fast.mjs`, `src/semantics/constructive-rules.mjs` |
| 5. Математическое ядро Hybrid V2 (макросборки, C-Space, ресайз, Lex-Pareto, LNS) | **Выполнено** | `src/solver/*.mjs` |
| 6. JSON-схемы входных, выходных данных, ограничений, валидации и семантики | **Выполнено** | `schemas/*.json` (5 схем Draft 2020-12) |
| 7. Все 10 воспроизводимых сценариев + отдельный сценарий «Галерный» (38 предм.) + скрипт сравнения | **Выполнено** | `benchmarks/scenarios-10.mjs`, `run-galerny-38.mjs`, `compare-legacy-vs-v2.mjs` |
| 8. Проверка соответствия 2D и 3D отображения в `index.html` | **Выполнено** | `docs/SEMANTICS_2D_3D_VERIFICATION.md` |
| 9. Инструкция интеграции для Codex, статус функций и перечень невыполненных Node-тестов | **Выполнено** | `docs/CODEX_INTEGRATION_GUIDE.md`, `IMPLEMENTATION_STATUS.md`, `UNEXECUTED_NODE_TESTS.md` |
