// The rules of the game. Nothing here knows about the screen, the keyboard or sound,
// so everything can be tested on its own.

import { CONFIG } from './config.js';
import { LEVEL, START, WIDTH } from './level.js';

// The rules always move forward in steps of this length, whatever the screen does.
export const STEP = 1 / 120;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function radiusFor(air, config = CONFIG) {
  const { minRadius, maxRadius } = config.bubble;
  return minRadius + (maxRadius - minRadius) * clamp(air / config.air.max, 0, 1);
}

export function createGame(config = CONFIG, level = LEVEL) {
  return {
    config,
    level,
    status: 'playing', // 'playing', 'won' or 'lost'
    time: 0,
    air: config.air.start,
    bestDepth: START.y, // the highest point reached
    safeFor: 0, // seconds left without damage after a hit
    boosting: false,
    bubble: { x: START.x, y: START.y, vx: 0, vy: 0, heading: 0 }, // heading 0 = up, clockwise
    pickups: level.pickups.map((p) => ({ ...p, taken: false })),
    seahorses: level.seahorses.map((s) => ({ ...s, baseY: s.y, timer: 1.5, gifts: 0 })),
    fish: level.fish.map((f) => ({ ...f, x: f.from, dir: 1 })),
    urchins: level.urchins,
    puffs: [], // bubbles blown by seahorses
    events: [], // what happened in the latest update, for sound and effects
  };
}

// input = { left, right, boost }
export function step(game, input, dt = STEP) {
  if (game.status !== 'playing') return;
  game.time += dt;
  game.safeFor = Math.max(0, game.safeFor - dt);

  moveBubble(game, input, dt);
  useAir(game, dt);
  moveCreatures(game, dt);
  collideWithRocks(game);
  collectAir(game);
  touchHazards(game);

  game.bestDepth = Math.min(game.bestDepth, Math.max(0, game.bubble.y));

  if (game.air <= 0) {
    game.air = 0;
    game.status = 'lost';
    game.events.push({ type: 'burst' });
  } else if (game.bubble.y - radiusFor(game.air, game.config) <= 0) {
    game.status = 'won';
    game.bestDepth = 0;
    game.events.push({ type: 'win' });
  }
}

// Turns uneven screen updates into equal steps. Returns the time left over for next time.
export function advance(game, input, seconds, leftover = 0) {
  let time = leftover + seconds;
  while (time >= STEP - 1e-9) {
    step(game, input, STEP);
    time -= STEP;
  }
  return Math.max(0, time);
}

function moveBubble(game, input, dt) {
  const b = game.bubble;
  const c = game.config.bubble;
  const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  b.heading += turn * c.turnSpeed * dt;

  game.boosting = Boolean(input.boost);
  const push = c.glide + (game.boosting ? c.boost : 0);
  b.vx += Math.sin(b.heading) * push * dt;
  b.vy += (-Math.cos(b.heading) * push - c.buoyancy) * dt;

  const slow = Math.exp(-c.drag * dt);
  b.vx *= slow;
  b.vy *= slow;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
}

function useAir(game, dt) {
  const a = game.config.air;
  game.air -= (a.leakPerSecond + (game.boosting ? a.boostPerSecond : 0)) * dt;
}

export function addAir(game, amount) {
  game.air = Math.min(game.config.air.max, game.air + amount);
}

function moveCreatures(game, dt) {
  const s = game.config.seahorseBubbles;
  for (const horse of game.seahorses) {
    horse.y = horse.baseY + Math.sin(game.time * 0.9 + horse.phase) * horse.bob;
    const near = Math.abs(horse.y - game.bubble.y) < s.wakeDistance;
    if (!near || horse.gifts >= s.maxGifts) continue;
    horse.timer -= dt;
    if (horse.timer <= 0) {
      horse.timer += s.every;
      game.puffs.push({ x: horse.x - 0.5, y: horse.y - 3.2, size: 'large', age: 0, horse });
      game.puffs.push({ x: horse.x + 0.9, y: horse.y - 4.6, size: 'small', age: 0, horse });
    }
  }

  for (const puff of game.puffs) {
    puff.age += dt;
    puff.y -= s.riseSpeed * dt;
  }
  game.puffs = game.puffs.filter((p) => !p.taken && p.age < s.life);

  for (const fish of game.fish) {
    const length = fish.to - fish.from;
    const swum = (game.time * fish.speed + fish.phase * fish.speed) % (2 * length);
    fish.dir = swum < length ? 1 : -1;
    fish.x = swum < length ? fish.from + swum : fish.to - (swum - length);
  }
}

// How far a circle is pushed into a rock, and which way is out. Null if they do not touch.
export function overlapWithRock(x, y, radius, rock) {
  if (x + radius < rock.minX || x - radius > rock.maxX) return null;
  if (y + radius < rock.minY || y - radius > rock.maxY) return null;
  const pts = rock.points;
  let inside = false;
  let best = Infinity;
  let nearX = 0;
  let nearY = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const ex = bx - ax;
    const ey = by - ay;
    const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
    const px = ax + ex * t;
    const py = ay + ey * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) {
      best = d;
      nearX = px;
      nearY = py;
    }
  }
  if (!inside && best >= radius) return null;
  const sign = inside ? -1 : 1;
  const length = best || 1;
  return {
    nx: (sign * (x - nearX)) / length,
    ny: (sign * (y - nearY)) / length,
    depth: inside ? radius + best : radius - best,
  };
}

function bounce(game, nx, ny, depth) {
  const b = game.bubble;
  b.x += nx * depth;
  b.y += ny * depth;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return;
  if (into < -1.5) game.events.push({ type: 'bump', x: b.x, y: b.y });
  const change = into * (1 + game.config.bubble.rockBounce);
  b.vx -= change * nx;
  b.vy -= change * ny;
}

function collideWithRocks(game) {
  const b = game.bubble;
  const radius = radiusFor(game.air, game.config);
  for (let round = 0; round < 3; round++) {
    let touched = false;
    for (const rock of game.level.solid) {
      const hit = overlapWithRock(b.x, b.y, radius, rock);
      if (!hit) continue;
      touched = true;
      bounce(game, hit.nx, hit.ny, hit.depth);
    }
    if (b.x < radius) bounce(game, 1, 0, radius - b.x);
    if (b.x > WIDTH - radius) bounce(game, -1, 0, b.x - (WIDTH - radius));
    if (!touched) break;
  }
}

function collectAir(game) {
  const p = game.config.pickups;
  const b = game.bubble;
  for (const item of [...game.pickups, ...game.puffs]) {
    if (item.taken) continue;
    const isLarge = item.size === 'large';
    const reach = radiusFor(game.air, game.config) + (isLarge ? p.largeRadius : p.smallRadius) + p.reach;
    if (Math.hypot(item.x - b.x, item.y - b.y) > reach) continue;
    item.taken = true;
    if (item.horse) item.horse.gifts++;
    addAir(game, isLarge ? p.largeAir : p.smallAir);
    game.events.push({ type: 'collect', size: item.size, x: item.x, y: item.y });
  }
}

function touchHazards(game) {
  const h = game.config.hazards;
  const groups = [
    [game.seahorses, h.seahorseRadius, h.seahorseDamage, 'seahorse'],
    [game.urchins, h.urchinRadius, h.urchinDamage, 'urchin'],
    [game.fish, h.fishRadius, h.fishDamage, 'fish'],
  ];
  for (const [items, size, damage, by] of groups) {
    for (const item of items) {
      if (game.safeFor > 0) return;
      const b = game.bubble;
      const dx = b.x - item.x;
      const dy = b.y - item.y;
      const distance = Math.hypot(dx, dy);
      if (distance > size + radiusFor(game.air, game.config)) continue;
      game.air = Math.max(0, game.air - damage);
      game.safeFor = h.safeSeconds;
      b.vx = (dx / (distance || 1)) * h.knockback;
      b.vy = (dy / (distance || 1)) * h.knockback;
      game.events.push({ type: 'hit', by, x: b.x, y: b.y });
    }
  }
}

export function scoreFor(seconds, airLeft, config = CONFIG) {
  const s = config.score;
  const timePoints = Math.max(0, s.parSeconds - seconds) * s.perSecondSaved;
  return Math.round(timePoints + Math.max(0, airLeft) * s.perAirLeft);
}
