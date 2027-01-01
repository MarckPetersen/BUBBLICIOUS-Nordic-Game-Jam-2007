// Connects the rules, the drawing, the keyboard and the screens.

import { advance, createGame, scoreFor } from './rules.js';
import { zoneAt } from './level.js';
import { createInput } from './input.js';
import { bubbleLetters } from './lettering.js';
import { createRenderer } from './render.js';
import { setUpTouch } from './touch.js';
import { createSound } from './sound.js';
import { loadBest, loadMuted, saveBest, saveMuted } from './storage.js';

const $ = (id) => document.getElementById(id);
const TEXT_SCREENS = ['credits', 'story'];
const END_PAUSE = 1.1; // seconds to see the burst or the surface before the result appears

for (const el of document.querySelectorAll('[data-letters]')) {
  el.innerHTML = bubbleLetters(el.dataset.letters, el.dataset.style);
  el.setAttribute('aria-label', el.dataset.letters);
}

const renderer = createRenderer($('view'));
const input = createInput();
let muted = loadMuted();
const sound = createSound(muted);

// Exported so the game can be inspected from automated browser tests.
export const app = { screen: 'start', game: createGame() };
let leftover = 0;
let endTimer = 0;

function show(screen) {
  app.screen = screen;
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `screen-${screen}`;
  const inGame = ['playing', 'paused', 'ending'].includes(screen);
  $('hud').hidden = !inGame;
  $('controls').hidden = !inGame;
  makeRoomForButtons();
  if (screen !== 'playing') sound.boost(false);
  const first = document.querySelector(`#screen-${screen} button`);
  if (first) first.focus({ preventScroll: true });
  else document.activeElement?.blur();
}

// On an upright phone the buttons cover the bottom of the screen, so the view moves up.
function makeRoomForButtons() {
  const upright = window.innerHeight > window.innerWidth;
  const top = $('controls').getBoundingClientRect().top;
  renderer.setCovered(upright && top > 0 ? window.innerHeight - top : 0);
}

function showSoundChoice() {
  for (const el of document.querySelectorAll('[data-sound]')) {
    el.classList.toggle('muted', muted);
    if (el.dataset.sound === 'text') el.textContent = muted ? 'Sound is off' : 'Sound is on';
    else el.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  }
}

function showBest(isNew = false) {
  const best = loadBest();
  for (const el of document.querySelectorAll('[data-best]')) {
    el.hidden = best === 0;
    el.textContent = isNew ? 'New best score!' : `Best score: ${best}`;
  }
}

const actions = {
  play() {
    app.game = createGame();
    leftover = 0;
    input.clear();
    renderer.reset(app.game);
    show('playing');
  },
  resume() {
    input.clear();
    show('playing');
  },
  menu() {
    app.game = createGame();
    showBest();
    show('start');
  },
  pause,
  mute() {
    muted = !muted;
    sound.setMuted(muted);
    saveMuted(muted);
    showSoundChoice();
  },
  credits: () => show('credits'),
  story() {
    show('story');
    $('screen-story').scrollTop = 0;
  },
};

function pause() {
  if (app.screen !== 'playing') return;
  input.clear();
  show('paused');
}

function finish() {
  const { game } = app;
  if (game.status === 'won') {
    const score = scoreFor(game.time, game.air);
    const seconds = Math.floor(game.time);
    $('won-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('won-air').textContent = Math.ceil(game.air);
    $('won-score').textContent = score;
    showBest(saveBest(score));
  } else {
    const depth = Math.ceil(game.bestDepth);
    $('lost-depth').textContent = depth;
    $('lost-climb').textContent = `You climbed ${Math.max(0, 500 - depth)} of 500 metres.`;
  }
  show(game.status);
}

function updateHud() {
  const { game } = app;
  const air = Math.ceil(game.air);
  const text = (id, value) => {
    if ($(id).textContent !== String(value)) $(id).textContent = value;
  };
  text('air-number', air);
  text('depth', Math.max(0, Math.round(game.bubble.y)));
  text('zone', zoneAt(game.bubble.y).name);
  $('air-bar').style.width = `${game.air}%`;
  $('meter').setAttribute('aria-valuenow', air);
  $('meter').classList.toggle('low', game.air <= game.config.air.low);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  actions[button.dataset.action]();
  // Otherwise Enter or Space would press the button again during play.
  if (app.screen === 'playing') button.blur();
});

// Browsers only allow sound after the player has pressed something.
for (const type of ['keydown', 'pointerup', 'click']) window.addEventListener(type, () => sound.unlock(), true);

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const { code } = event;
  const isArrow = code.startsWith('Arrow');
  // Arrow keys must never scroll the page, except to read the longer texts.
  if (isArrow && !TEXT_SCREENS.includes(app.screen)) event.preventDefault();
  if (app.screen === 'playing') {
    input.press(code);
    if (code === 'Space') event.preventDefault();
  }
  if (event.repeat) return;

  if (code === 'KeyM') actions.mute();
  if (code === 'KeyP' || code === 'Escape') {
    if (app.screen === 'playing') pause();
    else if (app.screen === 'paused') actions.resume();
    else if (TEXT_SCREENS.includes(app.screen) && code === 'Escape') actions.menu();
  } else if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
    if (event.target.closest?.('button')) return; // the focused button handles it
    if (['start', 'lost', 'won'].includes(app.screen)) {
      event.preventDefault();
      actions.play();
    } else if (app.screen === 'paused') {
      event.preventDefault();
      actions.resume();
    }
  }
});
window.addEventListener('keyup', (event) => input.release(event.code));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

window.addEventListener('resize', makeRoomForButtons);

const touch = setUpTouch({
  controls: $('controls'),
  input,
  isPlaying: () => app.screen === 'playing',
  onTouchScreen: makeRoomForButtons,
});

let last = performance.now();
function frame(now) {
  // After a long stop, such as a sleeping computer, do not try to catch up.
  const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const { game } = app;

  if (app.screen === 'playing') {
    leftover = advance(game, input.read(), seconds, leftover);
    for (const event of game.events.splice(0)) {
      renderer.effect(event, game);
      sound.play(event.type, event);
    }
    sound.boost(game.boosting && game.status === 'playing');
    updateHud();
    if (game.status !== 'playing') {
      endTimer = END_PAUSE;
      show('ending');
    }
  } else if (app.screen === 'ending') {
    endTimer -= seconds;
    if (endTimer <= 0) finish();
  }

  touch.update();
  renderer.draw(game, app.screen, app.screen === 'paused' ? 0 : seconds);
  requestAnimationFrame(frame);
}

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const applyCalm = () => renderer.setCalm(calm.matches);
calm.addEventListener?.('change', applyCalm);
applyCalm();

showSoundChoice();
showBest();
show('start');
requestAnimationFrame(frame);
