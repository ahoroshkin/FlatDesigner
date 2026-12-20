# Инструкция по интеграции Hybrid V2 JS в FlatDesigner (для Codex)

## 1. Целевое расположение модулей в репозитории FlatDesigner
Скопировать каталог `src/` из `FlatDesigner_Hybrid_V2_JS.zip` в `src/solver-v2/` репозитория FlatDesigner (ветка `feature/intelligent-auto-layout`), сохранив без переписывания `index.html` (UI/экспорт), `vendor/polygon-clipping/polygon-clipping-0.15.7.min.js`, `tools/ai-layout-benchmark/catalog-v287.json`, `portals.cjs` и `opening-zones.cjs`.

## 2. Точечные исправления существующих файлов
1. **`tools/ai-layout-benchmark/group-planner.cjs` (L18–24):** заменить зеркальный расчёт угла `180 - facing + turn` на `mirrorItemWorldX` / `mirrorItemLocalX` из `src/semantics/coordinate-frame.mjs`, чтобы устранить 180-градусную инверсию фасада `+v` в стену.
2. **`tools/ai-layout-benchmark/work-sides.cjs` (L4–26):** перевести определение рабочих сторон на `adaptLegacyItem()` + `getSideGeometry()` + `getZonePoly()` из `src/semantics/`.
3. **`tools/ai-layout-benchmark/routing.cjs` и `refine-access.cjs`:** переключить проверку доступности на `validateLayoutV2()` (`src/validator/validator-v2.mjs`) и поиск на `solvePortfolio()` (`src/solver/hybrid-v2-solver.mjs`).

## 3. Интерфейс подключения в браузерном `index.html` (Web Worker)
```js
const solverWorker = new Worker('./src/solver-v2/solver/solver.worker.js', { type: 'module' });

// Запуск генерации портфеля вариантов (не блокирует UI)
solverWorker.postMessage({
  type: 'SOLVE_PORTFOLIO',
  requestId: 'req-1',
  scene: { rooms, portals, entryPoints }, // координаты в мм
  rawItems: legacyItems,                  // элементы текущего проекта FlatDesigner
  options: { seed: 42, profiles: ['balanced', 'max_circulation', 'max_storage'] }
});

solverWorker.onmessage = ({ data }) => {
  if (data.type === 'PORTFOLIO_RESULT') {
    // data.result.variants[i] -> { variantId, profile, items, validation, runtimeMs }
  }
};
```

## 4. Обязательный порядок верификации в Codex (после интеграции)
1. Выполнить `npm test` (все 5 наборов `tests/*.test.mjs`).
2. Выполнить `node benchmarks/run-galerny-38.mjs benchmarks/galerny-v2-result.json` и проверить сохранение всех 38 ID, 0 геометрических нарушений и резкое снижение реальных блокировок.
3. Выполнить `node benchmarks/compare-legacy-vs-v2.mjs benchmarks/comparison-10.json` и сохранить фактическую таблицу времени/памяти на MacBook Air M1.
4. Запустить существующий `tools/ai-layout-benchmark/test-preview-browser.mjs` для проверки отсутствия регрессий UI.
