// The level. It is the same every time.
// x goes from 0 (left) to WIDTH (right). y is the depth: 0 is the surface, 500 the sea floor.

export const WIDTH = 36;
export const FLOOR = 500;
export const START = { x: 18, y: 494 };

export const ZONES = [
  { name: 'Sea floor', from: 500, to: 330 },
  { name: 'The cliffs', from: 330, to: 150 },
  { name: 'The light', from: 150, to: 0 },
];

export function zoneAt(y) {
  return ZONES.find((z) => y > z.to) ?? ZONES[ZONES.length - 1];
}

// Round off the corners, so rocks look worn by water. The result is used both for
// drawing and for collisions: what you see is what you hit.
function smooth(points, rounds = 2) {
  let p = points;
  for (let i = 0; i < rounds; i++) {
    const next = [];
    p.forEach(([ax, ay], n) => {
      const [bx, by] = p[(n + 1) % p.length];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      next.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    });
    p = next;
  }
  return p;
}

const mirror = (points) => points.map(([x, y]) => [WIDTH - x, y]);

function rock(points, { right = false, behind = false } = {}) {
  const shape = smooth(right ? mirror(points) : points);
  const xs = shape.map((p) => p[0]);
  const ys = shape.map((p) => p[1]);
  return {
    points: shape,
    behind, // true = only scenery, seen at the back of a crack
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

// An overhang from the left wall (or the right one). Its underside slopes up towards the
// tip, so a drifting bubble slides towards the open water instead of getting trapped.
function shelf(y, reach, right) {
  return rock([
    [-8, y - 7], [reach * 0.45, y - 4.5], [reach - 2, y - 3.5], [reach, y - 1],
    [reach - 1, y + 1.5], [reach * 0.55, y + 4.5], [-8, y + 9],
  ], { right });
}

// A long overhang with a crack through it. The crack is the risky shortcut;
// the way around the tip is the safe detour.
function crackedShelf({ y, reach, crackX, gap, right }) {
  const a = crackX - gap / 2;
  const b = crackX + gap / 2;
  return {
    rocks: [
      rock([[-8, y - 5], [reach - 5, y - 2.5], [reach - 5, y + 2], [-8, y + 5]], { right, behind: true }),
      rock([
        [-8, y - 7], [a - 2.5, y - 4.5], [a, y - 4], [a, y + 4], [a - 1.5, y + 6], [-8, y + 10],
      ], { right }),
      rock([
        [b, y - 4], [b + 2.5, y - 5], [reach - 4, y - 4], [reach, y - 1],
        [reach - 1, y + 1.5], [reach - 6, y + 4.5], [b + 2, y + 6], [b, y + 4],
      ], { right }),
    ],
    crack: { x: right ? WIDTH - crackX : crackX, y, gap },
  };
}

// Measured from the wall the overhang grows out of.
export const SHORTCUTS = [
  { y: 398, reach: 24, crackX: 9, gap: 4.2, right: false },
  { y: 306, reach: 25, crackX: 9, gap: 3.7, right: true },
  { y: 214, reach: 25, crackX: 8, gap: 3.4, right: false },
  { y: 122, reach: 27, crackX: 8, gap: 3.2, right: true },
  { y: 32, reach: 27, crackX: 8, gap: 3.1, right: false },
].map(crackedShelf);

// Plain overhangs sit between the cracked ones. They lead the player to the side where the
// next crack is, so the detour means crossing the whole width twice.
const ROCKS = [
  // The sea bed.
  rock([[-9, 501], [5, 499], [13, 500.8], [24, 500.5], [31, 498.5], [45, 501], [45, 530], [-9, 530]]),
  ...SHORTCUTS.flatMap((s) => s.rocks),
  // Zone 1: a small outcrop first, then the first overhang to go around.
  shelf(458, 11, false),
  shelf(430, 20, true),
  shelf(368, 21, true),
  shelf(338, 22, false),
  // Zone 2
  shelf(276, 22, false),
  shelf(246, 22, true),
  shelf(184, 23, true),
  shelf(154, 23, false),
  // Zone 3
  shelf(92, 24, false),
  shelf(62, 24, true),
];

const SOLID = ROCKS.filter((r) => !r.behind);

// The edge of the rock at this x that is closest to the depth y. Lets plants and urchins
// sit exactly on the rock.
function edgeAt(x, y) {
  let best = y;
  let distance = Infinity;
  for (const { points } of SOLID) {
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if (ax > x === bx > x) return;
      const edge = ay + ((x - ax) / (bx - ax)) * (by - ay);
      if (Math.abs(edge - y) < distance) {
        distance = Math.abs(edge - y);
        best = edge;
      }
    });
  }
  return best;
}

const small = (x, y) => ({ x, y, size: 'small' });
const large = (x, y) => ({ x, y, size: 'large' });

const PICKUPS = [
  // Zone 1: sea floor
  small(18, 480), small(21, 468), small(19, 450), small(9, 441), small(7, 430), small(8, 418),
  large(9, 388),
  small(18, 411), small(28, 407), small(30, 397), small(26, 386), small(16, 383),
  small(8, 370), small(8, 358), small(18, 353), small(29, 340), small(29, 328),
  // Zone 2: cliffs
  large(27, 296),
  small(18, 319), small(7, 314), small(6, 305), small(10, 294), small(20, 291),
  small(29, 277), small(28, 265), small(18, 261), small(7, 247), small(7, 235),
  large(8, 204),
  small(18, 227), small(29, 222), small(30, 213), small(26, 202), small(16, 199),
  small(7, 185), small(8, 173), small(18, 169), small(29, 155),
  // Zone 3: light
  small(29, 142), large(28, 112),
  small(18, 135), small(6, 130), small(4.5, 121), small(8, 110), small(19, 107),
  small(30, 93), small(28, 81), small(18, 77), small(6, 63), small(7, 51),
  large(8, 22),
  small(18, 45), small(31, 40), small(31.5, 31), small(26, 20),
];

const SEAHORSES = [
  { x: 27, y: 474, bob: 1.2, phase: 0 },
  { x: 25, y: 416, bob: 1.5, phase: 2 },
  { x: 3.5, y: 378, bob: 1.2, phase: 4 },
  { x: 22, y: 324, bob: 1.5, phase: 1 },
  { x: 14, y: 288, bob: 1.5, phase: 3 },
  { x: 13, y: 232, bob: 1.5, phase: 5 },
  { x: 24, y: 171, bob: 1.5, phase: 2 },
  { x: 14, y: 104, bob: 1.5, phase: 0 },
  { x: 24, y: 48, bob: 1.5, phase: 1 },
];

// Each crack has urchins at its mouth, on the side away from the wall.
const urchin = (x, y, up) => ({ x, y: edgeAt(x, y) + up * 0.5, up }); // up: -1 = on top, 1 = hanging
const URCHINS = [
  urchin(31, 499, -1),
  urchin(13.2, 393, -1),
  ...SHORTCUTS.slice(1).flatMap(({ crack, right }) => {
    const x = crack.x + (crack.gap / 2 + 1.9) * (right ? -1 : 1);
    return [urchin(x, crack.y - 5, -1), urchin(x, crack.y + 6, 1)];
  }),
];

// Fish swim back and forth between "from" and "to".
const FISH = [
  { from: 9, to: 27, y: 314.5, speed: 3, phase: 0 },
  { from: 11, to: 31, y: 258, speed: 3.2, phase: 2 },
  { from: 9, to: 26, y: 194, speed: 3.4, phase: 1 },
  { from: 5, to: 29, y: 141, speed: 3.6, phase: 0 },
  { from: 8, to: 29, y: 109, speed: 3.8, phase: 3 },
  { from: 8, to: 30, y: 74, speed: 4, phase: 1 },
  { from: 9, to: 32, y: 42, speed: 4, phase: 2 },
  { from: 6, to: 30, y: 12, speed: 3.6, phase: 0 },
];

// Decoration only. Nothing here affects the bubble.
const DECOR = [
  ['seagrass', 2, 499], ['branch', 5, 499], ['coral', 8, 499], ['starfish', 11, 500],
  ['conch', 14, 501], ['seagrass', 16, 501], ['mussel', 21, 501], ['starfish', 24, 500],
  ['coral', 27, 500], ['seagrass', 33, 499], ['branch', 35, 499],
  ['seagrass', 3, 452], ['starfish', 7, 453], ['branch', 32, 424], ['conch', 24, 426],
  ['seagrass', 19, 394], ['starfish', 4, 392], ['seagrass', 31, 362], ['starfish', 22, 364],
  ['mussel', 6, 332], ['coral', 15, 334], ['coral', 32, 300], ['starfish', 16, 302], ['conch', 8, 270],
  ['seagrass', 31, 240], ['starfish', 18, 210], ['coral', 30, 178], ['starfish', 7, 148],
  ['mussel', 15, 118], ['branch', 6, 86], ['starfish', 16, 88], ['seagrass', 30, 56],
  ['conch', 20, 58], ['branch', 18, 28], ['coral', 3, 26],
  ['trail', 13, 283], ['trail', 26, 192], ['trail', 11, 162], ['trail', 14, 100],
].map(([kind, x, y]) => ({ kind, x, y: edgeAt(x, y) }));

export const LEVEL = {
  rocks: ROCKS,
  solid: SOLID,
  pickups: PICKUPS,
  seahorses: SEAHORSES,
  urchins: URCHINS,
  fish: FISH,
  decor: DECOR,
};
