// Turns key presses and fingers into the three things the bubble can do.

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'boost', KeyW: 'boost',
};

export function createInput() {
  // Which key or finger is holding what. Each one is tracked on its own, so several can
  // be used at once.
  const held = new Map();
  const isHeld = (what) => [...held.values()].includes(what);
  return {
    press(code) {
      if (KEYS[code]) held.set(code, KEYS[code]);
    },
    release(code) {
      held.delete(code);
    },
    touch(finger, what) {
      if (what) held.set(`finger-${finger}`, what);
      else held.delete(`finger-${finger}`);
    },
    clear() {
      held.clear();
    },
    read: () => ({ left: isHeld('left'), right: isHeld('right'), boost: isHeld('boost') }),
  };
}
