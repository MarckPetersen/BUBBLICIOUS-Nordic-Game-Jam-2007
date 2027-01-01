// Turns key presses into the three things the bubble can do.

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'boost', KeyW: 'boost',
};

export function createInput() {
  const held = new Set();
  const isHeld = (what) => [...held].some((code) => KEYS[code] === what);
  return {
    press(code) {
      if (KEYS[code]) held.add(code);
    },
    release(code) {
      held.delete(code);
    },
    clear() {
      held.clear();
    },
    read: () => ({ left: isHeld('left'), right: isHeld('right'), boost: isHeld('boost') }),
  };
}
