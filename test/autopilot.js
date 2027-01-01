// A simple player that steers through a list of points using only the three game keys.
// Used to prove that the level can be completed.

import { createGame, step, STEP } from '../src/rules.js';

export function steer(game, target, minAirToBoost = 18) {
  const b = game.bubble;
  const dx = target[0] - b.x;
  const dy = target[1] - b.y;
  const distance = Math.hypot(dx, dy) || 1;
  // Aim at the target, and correct for the drift and for sideways speed.
  let wantX = (dx / distance) * 5 - b.vx * 0.6;
  let wantY = (dy / distance) * 5 - b.vy * 0.6 + 1;
  // Keep clear of creatures nearby.
  for (const h of [...game.fish, ...game.seahorses]) {
    const away = Math.hypot(b.x - h.x, b.y - h.y);
    if (away > 7) continue;
    wantX += ((b.x - h.x) / away) * (7 - away) * 1.6;
    wantY += ((b.y - h.y) / away) * (7 - away) * 1.6;
  }
  const turn = Math.atan2(wantX, -wantY) - b.heading;
  const diff = Math.atan2(Math.sin(turn), Math.cos(turn));
  return {
    left: diff < -0.06,
    right: diff > 0.06,
    boost: Math.abs(diff) < 0.5 && game.air > minAirToBoost && distance > 1,
  };
}

export function play(route, { config, level, maxSeconds = 400, minAirToBoost } = {}) {
  const game = createGame(config, level);
  let next = 0;
  while (game.status === 'playing' && game.time < maxSeconds) {
    const b = game.bubble;
    while (next < route.length - 1 && Math.hypot(route[next][0] - b.x, route[next][1] - b.y) < 2.2) next++;
    step(game, steer(game, route[next], minAirToBoost), STEP);
  }
  return { game, reached: next };
}

// One leg per overhang with a crack: the safe way around, or the shortcut through it.
const LEGS = [
  { before: [[18, 480], [21, 468], [19, 450], [9, 441], [7, 430], [8, 418]],
    safe: [[18, 411], [28, 407], [30, 397], [26, 386], [16, 383]], risky: [[9, 408], [9, 388]] },
  { before: [[8, 370], [8, 358], [18, 353], [29, 340], [29, 328]],
    safe: [[18, 319], [7, 314], [6, 305], [10, 294], [20, 291]], risky: [[27, 316], [27, 296]] },
  { before: [[29, 277], [28, 265], [18, 261], [7, 247], [7, 235]],
    safe: [[18, 227], [29, 222], [30, 213], [26, 202], [16, 199]], risky: [[8, 225], [8, 204]] },
  { before: [[7, 185], [8, 173], [18, 169], [29, 155], [29, 142]],
    safe: [[18, 135], [6, 130], [4.5, 121], [8, 110], [19, 107]], risky: [[28, 133], [28, 112]] },
  { before: [[30, 93], [28, 81], [18, 77], [6, 63], [7, 51]],
    safe: [[18, 45], [31, 40], [31.5, 31], [26, 20]], risky: [[8, 43], [8, 22]] },
];

// choices[i] = true means: take shortcut number i.
export function route(choices = []) {
  const points = LEGS.flatMap((leg, i) => [...leg.before, ...(choices[i] ? leg.risky : leg.safe)]);
  return [...points, [18, -10]];
}

// The same legs, each with the point before and after it, for timing them one by one.
export function legs() {
  return LEGS.map((leg, i) => ({
    start: leg.before.at(-1),
    safe: leg.safe,
    risky: leg.risky,
    end: LEGS[i + 1]?.before[0] ?? [18, 8],
  }));
}
