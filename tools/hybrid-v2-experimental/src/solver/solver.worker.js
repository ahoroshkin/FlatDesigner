/**
 * Browser Web Worker entrypoint for FlatDesigner Hybrid V2 Solver.
 * Usage in FlatDesigner index.html:
 *   const worker = new Worker('./src/solver/solver.worker.js', { type: 'module' });
 *   worker.postMessage({ type: 'SOLVE_PORTFOLIO', scene, rawItems, options });
 */
import { adaptLegacyItem } from '../semantics/catalog-adapter.mjs';
import { validateLayoutV2 } from '../validator/validator-v2.mjs';
import { solvePortfolio } from './hybrid-v2-solver.mjs';

self.onmessage = (event) => {
  const { type, requestId, scene, rawItems, items, options } = event.data || {};
  try {
    const semanticItems = items || (rawItems || []).map(adaptLegacyItem);
    if (type === 'VALIDATE_ONLY') {
      const validation = validateLayoutV2(scene, semanticItems, options || {});
      self.postMessage({ type: 'VALIDATION_RESULT', requestId, validation });
    } else if (type === 'SOLVE_PORTFOLIO') {
      const result = solvePortfolio(scene, semanticItems, options || {});
      self.postMessage({ type: 'PORTFOLIO_RESULT', requestId, result });
    } else {
      self.postMessage({ type: 'ERROR', requestId, error: `Unknown worker message type: ${type}` });
    }
  } catch (err) {
    self.postMessage({
      type: 'ERROR',
      requestId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
