import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { LEVEL, SHORTCUTS, WIDTH } from '../src/level.js';
import { createGame, overlapWithRock, radiusFor, step, STEP } from '../src/rules.js';
import { legs, play, route, steer } from './autopilot.js';

const ALL = SHORTCUTS.map(() => true);

test('#4 AC6: the game can be won by the safe route, in about 2-3 minutes', () => {
  const { game } = play(route());
  assert.equal(game.status, 'won');
  assert.ok(game.time > 110 && game.time < 190, `took ${game.time}`);
});

test('#4 AC6: the game can be won through all the shortcuts', () => {
  assert.equal(play(route(ALL)).game.status, 'won');
});

test('the game is lost by a player who boosts without collecting air', () => {
  const { game } = play(route(), { level: { ...LEVEL, pickups: [], seahorses: [] } });
  assert.equal(game.status, 'lost');
});

// Times one leg, starting small enough to fit, without creatures in the way.
function timeLeg(points, air = 45) {
  const level = { ...LEVEL, pickups: [], seahorses: [], fish: [] };
  const game = createGame({ ...CONFIG, air: { ...CONFIG.air, leakPerSecond: 0, boostPerSecond: 0 } }, level);
  game.air = air;
  Object.assign(game.bubble, { x: points[0][0], y: points[0][1] });
  let next = 1;
  while (next < points.length && game.time < 60) {
    step(game, steer(game, points[next]), STEP);
    const b = game.bubble;
    if (Math.hypot(points[next][0] - b.x, points[next][1] - b.y) < 2.2) next++;
  }
  return { time: game.time, hits: game.events.filter((e) => e.type === 'hit').length };
}

legs().forEach(({ start, safe, risky, end }, i) => {
  test(`#4 AC3: shortcut ${i + 1} is quicker than the detour, and can be passed unharmed`, () => {
    const detour = timeLeg([start, ...safe, end]);
    const shortcut = timeLeg([start, ...risky, end]);
    assert.ok(detour.time < 60);
    assert.ok(shortcut.time < detour.time - 1, `shortcut ${shortcut.time}, detour ${detour.time}`);
    assert.equal(shortcut.hits, 0);
  });

  test(`#4 AC4: a full bubble cannot get through shortcut ${i + 1}`, () => {
    assert.equal(timeLeg([start, ...risky, end], 100).time >= 60, true);
  });
});

test('#4 AC5: rock bounces the bubble softly and costs no air', () => {
  const level = { ...LEVEL, pickups: [], seahorses: [], fish: [], urchins: [] };
  const game = createGame({ ...CONFIG, air: { ...CONFIG.air, leakPerSecond: 0, boostPerSecond: 0 } }, level);
  for (let i = 0; i < 20 / STEP; i++) {
    step(game, { left: false, right: false, boost: true });
    const r = radiusFor(game.air);
    assert.ok(game.bubble.x >= r - 0.1 && game.bubble.x <= WIDTH - r + 0.1);
    for (const rock of level.solid) {
      const hit = overlapWithRock(game.bubble.x, game.bubble.y, r, rock);
      assert.ok(!hit || hit.depth < 0.1, `stuck in rock at ${game.bubble.y}`);
    }
  }
  assert.equal(game.air, 60);
  assert.ok(game.events.some((e) => e.type === 'bump'));
});

test('#5: every bubble can be reached, outside the rocks', () => {
  for (const p of LEVEL.pickups) {
    for (const rock of LEVEL.solid) assert.equal(overlapWithRock(p.x, p.y, 0.5, rock), null, `pickup at ${p.x}, ${p.y}`);
  }
});

test('#5 AC3: every shortcut has a large bubble', () => {
  for (const { crack } of SHORTCUTS) {
    assert.ok(LEVEL.pickups.some((p) => p.size === 'large' && Math.hypot(p.x - crack.x, p.y - crack.y) < 14));
  }
});

test('#6 AC4: red fish are only in the two upper zones, and nothing swims through rock', () => {
  for (const f of LEVEL.fish) {
    assert.ok(f.y < 330);
    for (let x = f.from; x <= f.to; x += 0.5) {
      for (const rock of LEVEL.solid) assert.equal(overlapWithRock(x, f.y, 0.8, rock), null, `fish at ${x}, ${f.y}`);
    }
  }
  for (const h of LEVEL.seahorses) {
    for (const rock of LEVEL.solid) assert.equal(overlapWithRock(h.x, h.y, 1.3 + h.bob, rock), null, `seahorse at ${h.y}`);
  }
});
