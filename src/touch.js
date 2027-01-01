// The on-screen buttons for phones and tablets.

export function setUpTouch({ controls, input, isPlaying, onTouchScreen }) {
  const buttons = [...controls.querySelectorAll('[data-hold]')];
  const fingers = new Set();

  const showTouch = () => {
    if (document.body.classList.contains('touch')) return;
    document.body.classList.add('touch');
    onTouchScreen();
  };
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) showTouch();
  // Computers with a touch screen get the buttons the first time the screen is touched.
  window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && showTouch(), true);

  // The button under a finger. Uses the finger's position, so it can slide from one
  // button to the next without being lifted.
  const buttonAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-hold]');
  const follow = (event) => input.touch(event.pointerId, buttonAt(event.clientX, event.clientY)?.dataset.hold);

  controls.addEventListener('pointerdown', (event) => {
    if (!isPlaying()) return;
    fingers.add(event.pointerId);
    follow(event);
  });
  window.addEventListener('pointermove', (event) => {
    if (fingers.has(event.pointerId) && isPlaying()) follow(event);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, (event) => {
      fingers.delete(event.pointerId);
      input.touch(event.pointerId, null);
    });
  }

  // No text selection, menus or zoom while holding the buttons.
  controls.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  controls.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('gesturestart', (event) => event.preventDefault());

  return {
    // Light up the buttons that are in use.
    update() {
      const now = input.read();
      for (const button of buttons) button.classList.toggle('held', now[button.dataset.hold]);
    },
  };
}
