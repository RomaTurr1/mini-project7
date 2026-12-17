const HISTORY_KEY = 'borders_game_history_v1';
const ACTIVE_GAME_KEY = 'borders_active_game_v1';
const MAX_HISTORY = 20;

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGameToHistory(entry) {
  try {
    const current = loadHistory();
    const next = [entry, ...current].slice(0, MAX_HISTORY);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadActiveGame() {
  try {
    const raw = localStorage.getItem(ACTIVE_GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.game &&
      typeof parsed.game.from === 'string' &&
      typeof parsed.game.to === 'string' &&
      Array.isArray(parsed.game.path)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveGame(payload) {
  try {
    localStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearActiveGame() {
  try {
    localStorage.removeItem(ACTIVE_GAME_KEY);
  } catch {
    // ignore storage errors
  }
}
