import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { advance, createGame, radiusFor, scoreFor, step, STEP } from '../src/rules.js';

const IDLE = { left: false, right: false, boost: false };
const BOOST = { ...IDLE, boost: true };

// Open water: no rocks, creatures or bubbles unless the test adds them.
function openWater(extra = {}) {
  const level = { rocks: [], solid: [], pickups: [], seahorses: [], urchins: [], fish: [], decor: [], ...extra };
  const game = createGame(CONFIG, level);
  Object.assign(game.bubble, { x: 18, y: 250 });
  return game;
}
function run(game, input, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(game, input);
  return game;
}
const types = (game) => game.events.map((e) => e.type);

test('#1 AC2: the same input gives the same result at 30, 60 and 144 frames per second', () => {
  const results = [30, 60, 144].map((fps) => {
    const game = openWater();
    let leftover = 0;
    for (let i = 0; i < fps * 2; i++) leftover = advance(game, { ...BOOST, right: true }, 1 / fps, leftover);
    return game.bubble;
  });
  for (const b of results.slice(1)) {
    assert.ok(Math.abs(b.x - results[0].x) < 0.1, `x differs: ${b.x} and ${results[0].x}`);
    assert.ok(Math.abs(b.y - results[0].y) < 0.1, `y differs: ${b.y} and ${results[0].y}`);
  }
});

test('#2 AC1: without keys the bubble drifts upwards', () => {
  const game = run(openWater(), IDLE, 3);
  assert.ok(game.bubble.y < 249);
  assert.ok(Math.abs(game.bubble.x - 18) < 0.001);
});

test('#2 AC1: the bubble still rises when it faces down', () => {
  const game = openWater();
  game.bubble.heading = Math.PI;
  run(game, IDLE, 5);
  assert.ok(game.bubble.y < 250);
});

test('#2 AC2: left and right turn the bubble', () => {
  assert.ok(run(openWater(), { ...IDLE, right: true }, 0.5).bubble.heading > 1);
  assert.ok(run(openWater(), { ...IDLE, left: true }, 0.5).bubble.heading < -1);
});

test('#2 AC3: boost moves the bubble the way it faces', () => {
  const game = openWater();
  game.bubble.heading = Math.PI / 2;
  run(game, BOOST, 1);
  const drift = openWater();
  drift.bubble.heading = Math.PI / 2;
  run(drift, IDLE, 1);
  assert.ok(game.bubble.x > drift.bubble.x + 1);
});

test('#2 AC4: after a boost the bubble glides instead of stopping', () => {
  const game = run(openWater(), BOOST, 3);
  const fast = -game.bubble.vy;
  run(game, IDLE, 0.2);
  assert.ok(-game.bubble.vy > fast * 0.7);
  run(game, IDLE, 4);
  assert.ok(-game.bubble.vy < fast * 0.6);
});

test('#3 AC1: a new game starts with 60 air', () => {
  assert.equal(createGame().air, 60);
});

test('#3 AC2 and AC3: air leaks, and clearly faster while boosting', () => {
  const idle = 60 - run(openWater(), IDLE, 5).air;
  const boost = 60 - run(openWater(), BOOST, 5).air;
  assert.ok(Math.abs(idle - CONFIG.air.leakPerSecond * 5) < 0.01);
  assert.ok(boost > idle * 2);
});

test('#3 AC4: the bubble grows and shrinks with its air', () => {
  assert.equal(radiusFor(0), CONFIG.bubble.minRadius);
  assert.equal(radiusFor(100), CONFIG.bubble.maxRadius);
  assert.ok(radiusFor(60) > radiusFor(30));
});

test('#3 AC5: the bubble bursts at 0 air, and then nothing more happens', () => {
  const game = openWater();
  game.air = 0.1;
  run(game, IDLE, 1);
  assert.equal(game.status, 'lost');
  assert.equal(game.air, 0);
  const { time } = game;
  step(game, BOOST);
  assert.equal(game.time, time);
  assert.equal(types(game).filter((t) => t === 'burst').length, 1);
});

for (const [size, amount] of [['small', 8], ['large', 20]]) {
  test(`#5: a ${size} bubble gives ${amount} air, once`, () => {
    const game = openWater({ pickups: [{ x: 18, y: 250, size }] });
    step(game, IDLE);
    step(game, IDLE);
    assert.ok(Math.abs(game.air - (60 + amount)) < 0.1);
    assert.deepEqual(types(game), ['collect']);
  });
}

test('#3 AC6: air never exceeds 100', () => {
  const game = openWater({ pickups: [{ x: 18, y: 250, size: 'large' }] });
  game.air = 95;
  step(game, IDLE);
  assert.equal(game.air, 100);
});

test('#5 AC4: all pickups are back in a new game', () => {
  const first = createGame();
  first.pickups.forEach((p) => (p.taken = true));
  assert.ok(createGame().pickups.every((p) => !p.taken));
});

const HAZARDS = {
  seahorse: [{ seahorses: [{ x: 18, y: 251, bob: 0, phase: 0 }] }, 15],
  urchin: [{ urchins: [{ x: 18, y: 251, up: -1 }] }, 20],
  fish: [{ fish: [{ from: 18, to: 20, y: 251, speed: 1, phase: 0 }] }, 15],
};
for (const [name, [level, damage]] of Object.entries(HAZARDS)) {
  test(`#6: touching a ${name} costs ${damage} air`, () => {
    const game = openWater(level);
    step(game, IDLE);
    assert.ok(Math.abs(game.air - (60 - damage)) < 0.1);
    assert.deepEqual(types(game), ['hit']);
  });
}

test('#6 AC5: after a hit the bubble is safe for 1.5 seconds', () => {
  const game = openWater(HAZARDS.urchin[0]);
  const hold = (seconds) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      Object.assign(game.bubble, { x: 18, y: 250, vx: 0, vy: 0 });
      step(game, IDLE);
    }
  };
  hold(1.4);
  assert.equal(types(game).length, 1);
  hold(0.2);
  assert.equal(types(game).length, 2);
});

test('#6 AC2: a seahorse nearby blows one large and one small bubble, up to its limit', () => {
  const game = openWater({ seahorses: [{ x: 30, y: 250, bob: 1, phase: 0 }] });
  run(game, IDLE, 2);
  assert.deepEqual(game.puffs.map((p) => p.size).sort(), ['large', 'small']);

  const far = openWater({ seahorses: [{ x: 30, y: 100, bob: 1, phase: 0 }] });
  run(far, IDLE, 5);
  assert.equal(far.puffs.length, 0);

  const generous = openWater({ seahorses: [{ x: 30, y: 250, bob: 1, phase: 0 }] });
  generous.seahorses[0].gifts = CONFIG.seahorseBubbles.maxGifts;
  run(generous, IDLE, 9);
  assert.equal(generous.puffs.length, 0);
});

test('#6 AC4: fish stay on their path', () => {
  const game = openWater({ fish: [{ from: 5, to: 12, y: 100, speed: 4, phase: 1 }] });
  for (let i = 0; i < 2000; i++) {
    step(game, IDLE);
    assert.ok(game.fish[0].x >= 5 && game.fish[0].x <= 12);
  }
});

test('#7 AC6: both less time and more air give a higher score', () => {
  assert.ok(scoreFor(120, 50) > scoreFor(150, 50));
  assert.ok(scoreFor(150, 60) > scoreFor(150, 50));
  assert.equal(scoreFor(9999, 0), 0);
});
