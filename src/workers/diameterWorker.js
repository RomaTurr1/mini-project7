import { buildGraph } from '../lib/borders.js';

/**
 * Web Worker that computes the farthest pair of countries by land borders (graph diameter)
 * using all-pairs BFS without blocking the main UI thread.
 */
self.onmessage = (event) => {
  const { countries } = event.data || {};
  if (!Array.isArray(countries) || countries.length === 0) {
    self.postMessage({ error: 'Нет данных о странах' });
    return;
  }

  const graph = buildGraph(countries);
  const codes = Array.from(graph.keys()).sort();

  let bestDistance = -1;
  let bestFrom = null;
  let bestTo = null;
  let bestParent = null;

  for (const start of codes) {
    const neighbors = graph.get(start) || [];
    if (neighbors.length === 0) continue;

    const dist = new Map([[start, 0]]);
    const parent = new Map([[start, null]]);
    const queue = [start];
    let head = 0;

    while (head < queue.length) {
      const current = queue[head++];
      const d = dist.get(current);

      if (d > bestDistance) {
        bestDistance = d;
        bestFrom = start;
        bestTo = current;
        bestParent = parent;
      }

      for (const next of graph.get(current) || []) {
        if (!dist.has(next)) {
          dist.set(next, d + 1);
          parent.set(next, current);
          queue.push(next);
        }
      }
    }
  }

  let bestPath = [];
  if (bestTo && bestParent) {
    let cur = bestTo;
    while (cur !== null) {
      bestPath.push(cur);
      cur = bestParent.get(cur);
    }
    bestPath.reverse();
  }

  self.postMessage({
    from: bestFrom,
    to: bestTo,
    distance: bestDistance,
    path: bestPath,
  });
};
