/**
 * Build an undirected adjacency graph (Map<string, string[]>) from world-countries data.
 * Symmetric edges are enforced; unknown codes are dropped; neighbor arrays are sorted alphabetically.
 */
export function buildGraph(countries) {
  const graph = new Map();
  if (!Array.isArray(countries)) return graph;

  const validCodes = new Set();
  for (const country of countries) {
    if (country && typeof country.cca3 === 'string' && country.cca3) {
      validCodes.add(country.cca3);
      graph.set(country.cca3, new Set());
    }
  }

  for (const country of countries) {
    const code = country?.cca3;
    if (!code || !validCodes.has(code)) continue;
    const borders = Array.isArray(country.borders) ? country.borders : [];
    for (const neighbor of borders) {
      if (neighbor !== code && validCodes.has(neighbor)) {
        graph.get(code).add(neighbor);
        graph.get(neighbor).add(code);
      }
    }
  }

  for (const [code, neighbors] of graph.entries()) {
    graph.set(code, Array.from(neighbors).sort());
  }

  return graph;
}

/**
 * Find the shortest path between `from` and `to` using BFS.
 * Neighbors are visited in alphabetical order for deterministic results.
 */
export function shortestPath(graph, from, to) {
  if (!(graph instanceof Map) || !graph.has(from) || !graph.has(to)) {
    return null;
  }
  if (from === to) {
    return [from];
  }

  const queue = [from];
  let head = 0;
  const parent = new Map([[from, null]]);

  while (head < queue.length) {
    const current = queue[head++];
    const neighbors = [...(graph.get(current) || [])].sort();

    for (const neighbor of neighbors) {
      if (parent.has(neighbor)) continue;
      parent.set(neighbor, current);
      if (neighbor === to) {
        const path = [];
        let node = to;
        while (node !== null) {
          path.push(node);
          node = parent.get(node);
        }
        return path.reverse();
      }
      queue.push(neighbor);
    }
  }

  return null;
}

/**
 * Return the number of border crossings on the shortest path, or null if unreachable/unknown.
 */
export function crossings(graph, from, to) {
  const path = shortestPath(graph, from, to);
  return path ? path.length - 1 : null;
}

/**
 * Return sorted country codes reachable within at most `k` border crossings (excluding `from`).
 */
export function withinCrossings(graph, from, k) {
  if (!(graph instanceof Map) || !graph.has(from) || typeof k !== 'number' || k < 1) {
    return [];
  }

  const result = [];
  const dist = new Map([[from, 0]]);
  const queue = [from];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    const d = dist.get(current);
    if (d >= k) continue;

    const neighbors = graph.get(current) || [];
    for (const neighbor of neighbors) {
      if (!dist.has(neighbor)) {
        const nextDist = d + 1;
        dist.set(neighbor, nextDist);
        result.push(neighbor);
        queue.push(neighbor);
      }
    }
  }

  return result.sort();
}

/**
 * Return sorted cca3 codes of doubly landlocked countries:
 * landlocked === true, at least one neighbor, and all neighbors are also landlocked.
 */
export function doublyLandlocked(countries) {
  if (!Array.isArray(countries)) return [];

  const byCode = new Map();
  for (const country of countries) {
    if (country && country.cca3) {
      byCode.set(country.cca3, country);
    }
  }

  const result = [];
  for (const country of countries) {
    if (!country || country.landlocked !== true) continue;
    const borders = Array.isArray(country.borders) ? country.borders : [];
    if (borders.length === 0) continue;

    const allLandlocked = borders.every(
      (code) => byCode.get(code)?.landlocked === true
    );
    if (allLandlocked) {
      result.push(country.cca3);
    }
  }

  return result.sort();
}

/**
 * Return Russian common name if available, otherwise English common name, otherwise cca3.
 */
export function countryName(country) {
  return (
    country?.translations?.rus?.common ||
    country?.name?.common ||
    country?.cca3 ||
    ''
  );
}

/**
 * Deterministic daily index: sum of char codes of `dateISO` ("YYYY-MM-DD") modulo `n`.
 * Returns -1 when n < 1.
 */
export function dailyIndex(dateISO, n) {
  if (typeof n !== 'number' || n < 1 || typeof dateISO !== 'string') {
    return -1;
  }
  let sum = 0;
  for (let i = 0; i < dateISO.length; i++) {
    sum += dateISO.charCodeAt(i);
  }
  return sum % n;
}

/**
 * Calculate game score: 0 if unfinished, otherwise max(100, 1000 - 150*(steps - optimal) - 100*hints).
 */
export function scoreGame({ finished, steps, optimal, hints }) {
  if (!finished) return 0;
  const raw = 1000 - 150 * (steps - optimal) - 100 * hints;
  return Math.max(100, raw);
}

/**
 * Calculate timed mode score: deducts 25 points per full 10-second interval, minimum 100 if finished.
 */
export function scoreTimedGame({ finished, steps, optimal, hints, elapsedSeconds }) {
  if (!finished) return 0;
  const base = scoreGame({ finished, steps, optimal, hints });
  const intervals = Math.max(0, Math.floor((elapsedSeconds || 0) / 10));
  return Math.max(100, base - intervals * 25);
}

export const initialGame = {
  from: null,
  to: null,
  path: [],
  hints: 0,
  status: 'idle',
};

/**
 * Pure reducer for game state transitions.
 * Invalid/ignored actions return the exact same `state` reference.
 */
export function gameReducer(state, action, graph) {
  if (!action || typeof action.type !== 'string') {
    return state;
  }

  if (state.status === 'won' || state.status === 'gaveup') {
    return state;
  }

  switch (action.type) {
    case 'START': {
      const { from, to } = action;
      if (
        !(graph instanceof Map) ||
        !from ||
        !to ||
        from === to ||
        !graph.has(from) ||
        !graph.has(to)
      ) {
        return state;
      }
      return {
        from,
        to,
        path: [from],
        hints: 0,
        status: 'playing',
      };
    }

    case 'MOVE': {
      if (state.status !== 'playing') return state;
      const current = state.path[state.path.length - 1];
      const neighbors = graph instanceof Map ? graph.get(current) || [] : [];
      if (!action.to || !neighbors.includes(action.to)) {
        return state;
      }
      const nextPath = [...state.path, action.to];
      const nextStatus = action.to === state.to ? 'won' : 'playing';
      return {
        ...state,
        path: nextPath,
        status: nextStatus,
      };
    }

    case 'UNDO': {
      if (state.status !== 'playing' || state.path.length <= 1) {
        return state;
      }
      return {
        ...state,
        path: state.path.slice(0, -1),
      };
    }

    case 'HINT': {
      if (state.status !== 'playing') return state;
      return {
        ...state,
        hints: state.hints + 1,
      };
    }

    case 'GIVE_UP': {
      if (state.status !== 'playing') return state;
      return {
        ...state,
        status: 'gaveup',
      };
    }

    default:
      return state;
  }
}
