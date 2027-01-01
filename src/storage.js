// Remembers the best score and the sound choice in this browser. If storage is blocked, the game simply
// remembers it until the page is closed.

const KEY = 'bubblicious.best';
let memory = 0;

function defaultStore() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadBest(store = defaultStore()) {
  try {
    const value = Number(store.getItem(KEY));
    if (Number.isFinite(value) && value > memory) return value;
  } catch {
    // Storage is not available.
  }
  return memory;
}

// Returns true if this is a new best score.
export function saveBest(score, store = defaultStore()) {
  if (score <= loadBest(store)) return false;
  memory = score;
  try {
    store.setItem(KEY, String(score));
  } catch {
    // Storage is not available.
  }
  return true;
}

const MUTED_KEY = 'bubblicious.muted';

export function loadMuted(store = defaultStore()) {
  try {
    return store.getItem(MUTED_KEY) === 'yes';
  } catch {
    return false;
  }
}

export function saveMuted(muted, store = defaultStore()) {
  try {
    store.setItem(MUTED_KEY, muted ? 'yes' : 'no');
  } catch {
    // Storage is not available.
  }
}
