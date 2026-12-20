# Перечень тестов, которые невозможно было выполнить в песочнице из-за отсутствия Node.js

В среде сборки пакета отсутствует исполняемый файл `node` (Node.js 18+). Поэтому выполнялись только **статические проверки** (синтаксис JSON, валидация 5 JSON-схем через `jsonschema 4.21.1`, проверка всех относительных ES-импортов между модулями, отсутствие пустых файлов, секретов и запрещённых вызовов).

**Статическая проверка НЕ является выполнением автоматизированных тестов.** Следующие тесты и скрипты необходимо запустить локально на MacBook Air M1 или в среде Codex (Node.js >= 18):

1. `npm run test:semantics` (`tests/semantics-orientation.test.mjs`) — 4 теста ориентации (0°/90°/180°/270°/135°), зеркалирования, 120 типов каталога и защиты SKU.
2. `npm run test:validator` (`tests/validator-v2.test.mjs`) — 4 теста Validator V2 (запрет послаблений по `groupId`, анти-туннелирование 8-мм перегородки, строгий порог открывания 98%, конструктивные пересечения).
3. `npm run test:solver` (`tests/hybrid-solver.test.mjs`) — тест Hybrid V2 в комнате с нишей (расширение параметрического шкафа и неизменность `catalog_fixed` кровати).
4. `npm run test:galerny` (`tests/galerny-adapter.test.mjs`) — аудит 38 предметов реального проекта «Галерный» через адаптер и Validator V2.
5. `npm run test:benchmarks` (`tests/benchmarks-10.test.mjs`) — проверка всех 10 обязательных сценариев и дымовой прогон S01, S04, S06, S07.
6. `node benchmarks/run-galerny-38.mjs benchmarks/galerny-v2-result.json` — полная оптимизация реального проекта «Галерный» с сохранением всех 38 предметов.
7. `node benchmarks/compare-legacy-vs-v2.mjs benchmarks/comparison-10.json` — сравнительный бенчмарк Legacy Greedy vs Hybrid V2 на 10 сценариях × 3 seed (`42, 101, 202`).
