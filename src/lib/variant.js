import { dailyIndex, withinCrossings } from './borders.js';

export const VARIANT = {
  number: 15,
  startCode: 'DEU',
  startName: 'Германия',
  taskTitle: 'Подсказка «тепло / холодно»',
  taskDescription:
    'После каждого хода показывает, стало ли до цели меньше границ по сравнению с предыдущим положением.',
};

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Compute deterministic "Задание дня" target for the variant's starting country.
 * Uses all countries reachable by land from `startCode` (sorted by cca3, excluding startCode).
 */
export function getDailyTarget(graph, startCode = VARIANT.startCode, dateISO = todayISO()) {
  if (!(graph instanceof Map) || !graph.has(startCode)) return null;
  const reachable = withinCrossings(graph, startCode, graph.size);
  if (reachable.length === 0) return null;
  const idx = dailyIndex(dateISO, reachable.length);
  return idx >= 0 ? reachable[idx] : null;
}
