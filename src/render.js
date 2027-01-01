// Draws the game. Reads the game state, but never changes it.
// Everything is drawn in metres; the canvas is scaled to fit the screen.

import { FLOOR, WIDTH } from './level.js';
import { radiusFor } from './rules.js';

const TAU = Math.PI * 2;
const MIN_VIEW_HEIGHT = 46; // metres of water visible on a wide screen
const MENU_DEPTH = 46; // the part of the level seen behind the start screen

// Water colour by depth.
const WATER = [
  [500, [18, 62, 39]],
  [330, [40, 113, 84]],
  [150, [76, 165, 137]],
  [0, [111, 215, 190]],
];

function waterAt(depth) {
  if (depth >= 500) return WATER[0][1];
  for (let i = 1; i < WATER.length; i++) {
    const [low, a] = WATER[i - 1];
    const [high, b] = WATER[i];
    if (depth >= high) {
      const t = (low - depth) / (low - high);
      return a.map((v, n) => v + (b[n] - v) * t);
    }
  }
  return WATER[WATER.length - 1][1];
}
const rgb = (c) => `rgb(${c.map(Math.round).join()})`;

// Predictable "random" numbers, so the rocks look the same every time.
function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 10;
  let viewW = WIDTH;
  let viewH = 60;
  let camera = null; // depth at the top of the screen
  let clock = 0;
  let flip = 1;
  let particles = [];
  let trailTimer = 0;
  let calm = false; // true when the player has asked for less motion
  let covered = 0; // height at the bottom hidden by the touch buttons, in screen pixels
  const pictures = new Map(); // finished drawings of the rocks

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    scale = Math.min(w / WIDTH, h / MIN_VIEW_HEIGHT);
    viewW = w / scale;
    viewH = h / scale;
    pictures.clear();
  }

  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  function line(points, width, color) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  // --- Water -------------------------------------------------------------

  function drawWater(top) {
    const g = ctx.createLinearGradient(0, top, 0, top + viewH);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, rgb(waterAt(top + (viewH * i) / 8)));
    ctx.fillStyle = g;
    ctx.fillRect(-viewW, top, viewW * 3, viewH);
    if (top > 2) return;
    // The surface: gently wavy, with white above.
    const left = (WIDTH - viewW) / 2;
    ctx.beginPath();
    ctx.moveTo(left, top - 1);
    for (let x = 0; x <= viewW + 1; x += 1) {
      ctx.lineTo(left + x, Math.sin(x * 0.35 + clock * 0.8) * 0.25 + Math.sin(x * 0.13 - clock * 0.5) * 0.3);
    }
    ctx.lineTo(left + viewW + 1, top - 1);
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 0.18;
    ctx.strokeStyle = '#d9fff4';
    ctx.stroke();
  }

  // Soft rays of light below the surface.
  function drawLight(top) {
    if (top > 110) return;
    for (let i = 0; i < 6; i++) {
      const x = -4 + i * 8 + Math.sin(clock * 0.15 + i * 2) * 1.5;
      const wide = 1.6 + (i % 3) * 1.1;
      const g = ctx.createLinearGradient(0, 0, 0, 105);
      g.addColorStop(0, 'rgb(235 255 240 / .2)');
      g.addColorStop(1, 'rgb(235 255 240 / 0)');
      ctx.beginPath();
      ctx.moveTo(x, 0.6);
      ctx.lineTo(x + wide, 0.6);
      ctx.lineTo(x + wide * 3 - 20, 105);
      ctx.lineTo(x - 20, 105);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
  }

  // Dim hills with seagrass behind the sea floor.
  function drawHills(top) {
    if (top + viewH < 474) return;
    const hill = (x, far) => (far ? 487 : 492) - Math.sin(x * (far ? 0.13 : 0.19) + (far ? 0.5 : 3.4)) * (far ? 4 : 3);
    for (const far of [true, false]) {
      const color = far ? '#1d5238' : '#184630';
      for (let x = -1; x < WIDTH + 1; x += 0.55) {
        const tall = 1.6 + Math.sin(x * 7.3) * 0.9 + Math.sin(x * 0.7) * 1.1;
        if (tall > 1.2) line([[x, hill(x, far) + 0.3], [x + Math.sin(x * 3 + clock * 0.5) * 0.35, hill(x, far) - tall]], 0.1, color);
      }
      ctx.beginPath();
      ctx.moveTo(-1, 505);
      for (let x = -1; x <= WIDTH + 1; x += 1) ctx.lineTo(x, hill(x, far));
      ctx.lineTo(WIDTH + 1, 505);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  // --- Rocks -------------------------------------------------------------

  function trace(c, points) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }

  // Smooth moss green near the sea floor and the surface, dark cliffs with gold between.
  const isMossy = (rock) => rock.minY > 345 || rock.minY < 75;

  function paintRock(rock, index) {
    const pad = 0.4;
    const w = rock.maxX - rock.minX + pad * 2;
    const h = rock.maxY - rock.minY + pad * 2;
    const picture = document.createElement('canvas');
    picture.width = Math.ceil(w * scale);
    picture.height = Math.ceil(h * scale);
    const c = picture.getContext('2d');
    c.scale(scale, scale);
    c.translate(pad - rock.minX, pad - rock.minY);
    const random = randomFrom(index * 977 + 13);
    const mossy = isMossy(rock);
    const floor = rock.maxY > 510;

    trace(c, rock.points);
    c.save();
    c.clip();
    const g = c.createLinearGradient(0, rock.minY, 0, floor ? 512 : rock.maxY);
    const colors = floor
      ? ['#2f5a3a', '#173d2a', '#0c2619']
      : mossy
        ? ['#7d9440', '#5d7a35', '#2f4f2b']
        : ['#3b4038', '#23292b', '#141b20'];
    colors.forEach((color, i) => g.addColorStop(i / 2, color));
    c.fillStyle = g;
    c.fillRect(rock.minX - 1, rock.minY - 1, w + 2, h + 2);

    if (mossy) {
      // Soft folds.
      for (let i = 0; i < 9; i++) {
        const y = rock.minY + random() * (floor ? 14 : h);
        const bend = (random() - 0.5) * 5;
        c.beginPath();
        c.moveTo(rock.minX, y);
        c.bezierCurveTo(rock.minX + w * 0.3, y + bend, rock.minX + w * 0.6, y - bend, rock.maxX, y + bend * 0.5);
        c.lineWidth = 0.5 + random() * 1.1;
        c.strokeStyle = i % 2 ? 'rgb(190 205 90 / .13)' : 'rgb(10 35 20 / .2)';
        c.stroke();
      }
    } else {
      // Rough facets, with golden patches where the light falls.
      const gold = [0, 1].map(() => [rock.minX + w * (0.25 + random() * 0.65), rock.minY + h * (0.25 + random() * 0.35)]);
      for (let i = 0; i < w * h * 1.1; i++) {
        const x = rock.minX + random() * w;
        const y = rock.minY + random() * h;
        const size = 0.3 + random() * 0.9;
        const near = Math.min(...gold.map(([gx, gy]) => Math.hypot((x - gx) * 0.55, y - gy)));
        const isGold = near < 1 + random() * 2.2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + size * 1.5, y + size * (random() - 0.3));
        c.lineTo(x + size * (0.4 + random()), y + size);
        c.closePath();
        c.fillStyle = isGold
          ? ['#a8823a', '#86652b', '#c29a4c', '#6b5225'][Math.floor(random() * 4)]
          : ['#2f3a3c', '#1b2226', '#444a42', '#10161a'][Math.floor(random() * 4)];
        c.globalAlpha = isGold ? 0.75 : 0.5;
        c.fill();
      }
      c.globalAlpha = 1;
    }
    c.restore();
    trace(c, rock.points);
    c.lineWidth = 0.22;
    c.strokeStyle = mossy ? 'rgb(20 45 25 / .7)' : 'rgb(200 225 215 / .35)';
    c.stroke();
    return { picture, x: rock.minX - pad, y: rock.minY - pad, w: picture.width / scale, h: picture.height / scale };
  }

  function drawRock(rock, index) {
    if (rock.behind) {
      // The dim back wall of a crack.
      trace(ctx, rock.points);
      ctx.fillStyle = 'rgb(8 34 30 / .38)';
      ctx.fill();
      return;
    }
    if (!pictures.has(rock)) pictures.set(rock, paintRock(rock, index));
    const p = pictures.get(rock);
    ctx.drawImage(p.picture, p.x, p.y, p.w, p.h);
  }

  // On wide screens the level is framed by rock on both sides.
  function drawSides(top) {
    const side = (viewW - WIDTH) / 2;
    if (side <= 0.05) return;
    for (const dir of [-1, 1]) {
      const edge = dir < 0 ? 0 : WIDTH;
      ctx.beginPath();
      ctx.moveTo(edge + dir * (side + 1), top - 1);
      for (let y = Math.floor(top) - 1; y <= top + viewH + 1; y++) {
        const wobble = Math.min(side, 0.5 + 0.5 * Math.sin(y * 0.45 + dir) * Math.sin(y * 0.17));
        ctx.lineTo(edge + dir * wobble, Math.max(y, -0.5));
      }
      ctx.lineTo(edge + dir * (side + 1), top + viewH + 1);
      ctx.closePath();
      const g = ctx.createLinearGradient(edge, 0, edge + dir * Math.max(side, 1), 0);
      const c = waterAt(top + viewH / 2);
      g.addColorStop(0, rgb(c.map((v) => v * 0.5)));
      g.addColorStop(1, rgb(c.map((v) => v * 0.28)));
      ctx.fillStyle = g;
      ctx.fill();
    }
    if (top < 0) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-side - 1, top - 1, side + 1, -top + 0.6);
      ctx.fillRect(WIDTH, top - 1, side + 1, -top + 0.6);
    }
  }

  // --- Plants, shells and starfish -----------------------------------------

  const decorations = {
    seagrass(random) {
      for (let i = 0; i < 13; i++) {
        const x = (i - 6) * 0.28;
        const tall = 2.5 + random() * 3;
        const sway = Math.sin(clock * 0.8 + i * 0.5) * 0.3 + (random() - 0.5);
        ctx.beginPath();
        ctx.moveTo(x, 0.3);
        ctx.quadraticCurveTo(x, -tall * 0.5, x + sway, -tall);
        ctx.lineWidth = 0.13;
        ctx.strokeStyle = i % 3 ? '#174a2b' : '#2f6b34';
        ctx.stroke();
      }
    },
    branch(random) {
      const grow = (x, y, angle, length, width) => {
        const ex = x + Math.sin(angle) * length;
        const ey = y - Math.cos(angle) * length;
        line([[x, y], [ex, ey]], width, '#1f4a26');
        if (length < 0.8) return;
        for (const turn of [-0.55, 0.1, 0.5]) grow(ex, ey, angle + turn + (random() - 0.5) * 0.3, length * 0.62, width * 0.62);
      };
      grow(0, 0.3, 0.15 + Math.sin(clock * 0.5) * 0.03, 2, 0.34);
    },
    coral(random) {
      for (let i = -3; i <= 3; i++) {
        const tall = 1.1 + random() * 0.9;
        const x = i * 0.4;
        line([[x * 0.4, 0.3], [x * 0.8, -tall * 0.5], [x * 1.3, -tall]], 0.17, '#8c4a42');
        line([[x * 0.8, -tall * 0.5], [x * 0.8 + 0.35, -tall * 0.85]], 0.13, '#a65c4e');
      }
    },
    // Tiny bubbles caught under a rock, as in one of the 2007 screenshots.
    trail() {
      const spots = [[-2.2, 1, 0.34], [-1.7, 0.55, 0.18], [-1.35, 0.7, 0.2], [-1, 0.35, 0.22], [-0.6, 0.3, 0.2], [-0.2, 0.25, 0.26],
        [0.25, 0.3, 0.2], [0.65, 0.35, 0.22], [1, 0.5, 0.18], [1.5, 0.8, 0.09], [1.9, 1, 0.08], [2.5, 1.6, 0.17], [2.85, 2, 0.14]];
      for (const [x, y, r] of spots) drawAir(x, y + Math.sin(clock + x) * 0.06, r, 0.85);
    },
    starfish() {
      ctx.translate(0, -0.15);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.34 : 1.15;
        const a = (i / 10) * TAU - Math.PI / 2 + 0.2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
      }
      ctx.closePath();
      ctx.lineWidth = 0.3;
      ctx.strokeStyle = ctx.fillStyle = '#b9893a';
      ctx.stroke();
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2 + 0.2;
        line([[0, 0], [Math.cos(a) * 0.8, Math.sin(a) * 0.6]], 0.1, '#e0bd6c');
      }
    },
    conch() {
      for (let i = 0; i < 4; i++) {
        circle(-0.6 + i * 0.42, -0.35 + i * 0.1, 0.62 - i * 0.14);
        ctx.fillStyle = i % 2 ? '#a7a683' : '#c4c09c';
        ctx.fill();
        ctx.lineWidth = 0.07;
        ctx.strokeStyle = '#5d6650';
        ctx.stroke();
      }
    },
    mussel() {
      for (const x of [-0.8, 0, 0.8]) {
        ctx.beginPath();
        ctx.moveTo(x - 0.45, 0.1);
        ctx.quadraticCurveTo(x - 0.3, -0.9, x + 0.1, -1.1);
        ctx.quadraticCurveTo(x + 0.5, -0.5, x + 0.45, 0.1);
        ctx.closePath();
        ctx.fillStyle = '#5f7f78';
        ctx.fill();
        line([[x, 0], [x + 0.1, -0.9]], 0.06, '#a5bdb0');
      }
    },
  };

  function drawDecor(item, index) {
    ctx.save();
    ctx.translate(item.x, item.y);
    decorations[item.kind](randomFrom(index + 5));
    ctx.restore();
  }

  // --- Bubbles ------------------------------------------------------------

  // Pale blue with a soft green centre and a thin rim, as in the screenshots.
  function drawAir(x, y, r, alpha = 1) {
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x - r * 0.08, y - r * 0.05, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgb(176 214 196 / .88)');
    g.addColorStop(0.55, 'rgb(146 188 196 / .84)');
    g.addColorStop(0.92, 'rgb(118 160 192 / .84)');
    g.addColorStop(1, 'rgb(190 206 244 / .95)');
    circle(x, y, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(0.05, r * 0.05);
    ctx.strokeStyle = 'rgb(197 211 245 / .9)';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawPickup(item, seconds) {
    const { pickups } = app.config;
    const r = item.size === 'large' ? pickups.largeRadius : pickups.smallRadius;
    const fade = item.age === undefined ? 1 : Math.min(1, item.age * 2, (seconds - item.age) * 1.5);
    const bob = item.age === undefined ? Math.sin(clock * 1.3 + item.x) * 0.15 : 0;
    drawAir(item.x, item.y + bob, r, Math.max(0, fade));
    circle(item.x - r * 0.35, item.y + bob - r * 0.38, r * 0.17);
    ctx.fillStyle = `rgb(255 255 255 / ${0.75 * Math.max(0, fade)})`;
    ctx.fill();
  }

  function drawHero(game, seconds) {
    const b = game.bubble;
    const r = radiusFor(game.air, game.config);
    // The face points along +x. Mirror it when facing left, so the eye stays on top.
    const facing = Math.sin(b.heading);
    const target = facing < -0.08 ? -1 : facing > 0.08 ? 1 : Math.sign(flip) || 1;
    flip += (target - flip) * Math.min(1, seconds * 10);
    // A calm pulse while nothing can hurt the bubble.
    const alpha = game.safeFor <= 0 ? 1 : calm ? 0.6 : 0.68 + 0.27 * Math.cos(game.safeFor * TAU * 1.33);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading - Math.PI / 2);
    ctx.globalAlpha = alpha;
    // Tail.
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 0);
    ctx.lineTo(-r * 1.3, -r * 0.26);
    ctx.quadraticCurveTo(-r * 1.15, 0, -r * 1.3, r * 0.26);
    ctx.closePath();
    ctx.fillStyle = '#b9c8f0';
    ctx.fill();
    drawAir(0, 0, r, alpha);
    ctx.globalAlpha = alpha;

    ctx.scale(1, flip);
    // Eye.
    const worried = game.air <= game.config.air.low;
    ctx.beginPath();
    ctx.ellipse(r * 0.6, -r * 0.28, r * 0.2, r * (worried ? 0.24 : 0.17), 0, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();
    circle(r * 0.67, -r * 0.27, r * (worried ? 0.07 : 0.1));
    ctx.fillStyle = '#2a211c';
    ctx.fill();
    ctx.lineCap = 'round';
    if (worried) line([[r * 0.38, -r * 0.5], [r * 0.7, -r * 0.66]], r * 0.07, '#4a5c86');
    // Mouth.
    ctx.beginPath();
    if (worried) ctx.ellipse(r * 0.74, r * 0.25, r * 0.1, r * 0.07, 0, 0, TAU);
    else {
      ctx.moveTo(r * 0.52, r * 0.1);
      ctx.quadraticCurveTo(r * 0.66, r * 0.26, r * 0.9, r * 0.14);
    }
    ctx.lineWidth = r * 0.07;
    ctx.strokeStyle = '#5b6ea6';
    ctx.stroke();
    ctx.restore();
  }

  // --- Creatures ------------------------------------------------------------

  function drawSeahorse(h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(Math.sin(clock * 0.9 + h.phase) * 0.05);
    ctx.lineCap = 'round';
    // Curled blue-grey tail.
    ctx.beginPath();
    ctx.moveTo(-0.1, 0.9);
    ctx.bezierCurveTo(0.2, 1.7, -0.9, 1.9, -0.7, 2.6);
    ctx.bezierCurveTo(-0.5, 3.1, 0.3, 2.9, 0.1, 2.4);
    ctx.lineWidth = 0.42;
    ctx.strokeStyle = '#4b5c80';
    ctx.stroke();
    // Yellow back.
    ctx.beginPath();
    ctx.ellipse(-0.75, 0.3, 0.55, 1, 0.1, 0, TAU);
    ctx.fillStyle = '#d8b440';
    ctx.fill();
    for (let i = -2; i <= 2; i++) line([[-1.15, 0.3 + i * 0.3], [-0.7, 0.3 + i * 0.25]], 0.07, '#8f7426');
    // Red body.
    ctx.beginPath();
    ctx.ellipse(-0.05, 0.1, 0.72, 1.25, -0.12, 0, TAU);
    ctx.fillStyle = '#b5433b';
    ctx.fill();
    // Green ringed fin.
    circle(0.75, 0.45, 0.62);
    ctx.fillStyle = 'rgb(40 110 84 / .75)';
    ctx.fill();
    for (const r of [0.6, 0.38, 0.16]) {
      circle(0.75, 0.45, r);
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = '#6fe0ae';
      ctx.stroke();
    }
    // Orange-brown head with a long snout and a small crest.
    line([[0.2, -1.5], [1.65, -1.38]], 0.3, '#8a4a2c');
    circle(-0.1, -1.55, 0.72);
    ctx.fillStyle = '#99552a';
    ctx.fill();
    for (const x of [-0.55, -0.2, 0.15]) line([[x, -2.1], [x - 0.12, -2.45]], 0.14, '#99552a');
    // Dots.
    ctx.fillStyle = '#f3c98b';
    for (const [x, y] of [[-0.5, -1.6], [-0.35, -1.25], [-0.2, -1.9], [-0.35, -0.5], [0, -0.6], [-0.4, 0], [-0.05, -0.1], [-0.35, 0.5], [0, 0.45], [-0.15, 0.95]]) {
      circle(x, y, 0.09);
      ctx.fill();
    }
    circle(0.15, -1.68, 0.22);
    ctx.fillStyle = '#fff';
    ctx.fill();
    circle(0.2, -1.68, 0.11);
    ctx.fillStyle = '#1b1512';
    ctx.fill();
    ctx.restore();
  }

  function drawUrchin(u) {
    ctx.save();
    ctx.translate(u.x, u.y - u.up * 0.25);
    ctx.lineCap = 'round';
    for (let i = 0; i < 21; i++) {
      const a = (i / 20 - 0.5) * 3.5 + (u.up < 0 ? -Math.PI / 2 : Math.PI / 2);
      const r = i % 2 ? 1.25 : 1;
      line([[0, 0], [Math.cos(a) * r, Math.sin(a) * r]], 0.11, i % 2 ? '#d9cbe0' : '#6b5578');
    }
    circle(0, 0, 0.56);
    ctx.fillStyle = '#2b2035';
    ctx.fill();
    ctx.restore();
  }

  function drawFish(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);
    const wag = Math.sin(clock * 5 + f.phase) * 0.2;
    ctx.fillStyle = '#b3200f';
    ctx.beginPath();
    ctx.moveTo(-0.9, 0);
    ctx.lineTo(-1.95, -0.85 + wag);
    ctx.lineTo(-1.6, wag);
    ctx.lineTo(-1.95, 0.85 + wag);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.6, -0.6);
    ctx.lineTo(-0.3, -1.3);
    ctx.lineTo(0.5, -0.6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.3, 0.78, 0, 0, TAU);
    ctx.fillStyle = '#e03a1e';
    ctx.fill();
    for (const x of [-0.5, -0.05]) line([[x, -0.6], [x + 0.12, 0], [x, 0.6]], 0.14, '#7c1408');
    circle(0.7, -0.2, 0.22);
    ctx.fillStyle = '#fff';
    ctx.fill();
    circle(0.76, -0.2, 0.11);
    ctx.fillStyle = '#1b1512';
    ctx.fill();
    line([[0.5, -0.52], [0.98, -0.34]], 0.12, '#7c1408'); // an angry brow
    ctx.restore();
  }

  // --- Small effects ----------------------------------------------------------

  function addParticles(x, y, count, speed, size) {
    if (calm) count = Math.ceil(count / 4);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.4 + Math.random() * 0.6);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size * (0.5 + Math.random()), age: 0, life: 0.7 + Math.random() * 0.8 });
    }
  }

  function drawParticles(game, seconds) {
    if (game.boosting && game.status === 'playing' && seconds > 0) {
      trailTimer += seconds;
      const b = game.bubble;
      const r = radiusFor(game.air, game.config);
      const gap = calm ? 0.12 : 0.035;
      while (trailTimer > gap) {
        trailTimer -= gap;
        addParticles(b.x - Math.sin(b.heading) * r * 1.2, b.y + Math.cos(b.heading) * r * 1.2, 1, 0.9, 0.15);
      }
    }
    for (const p of particles) {
      p.age += seconds;
      p.x += p.vx * seconds;
      p.y += p.vy * seconds;
      p.vx *= 1 - Math.min(1, seconds * 2);
      p.vy += (-1.5 - p.vy) * Math.min(1, seconds * 2);
      circle(p.x, p.y, p.r);
      ctx.fillStyle = `rgb(205 230 240 / ${0.75 * Math.max(0, 1 - p.age / p.life)})`;
      ctx.fill();
    }
    particles = particles.filter((p) => p.age < p.life && p.y > 0.2);
  }

  // --- The whole picture ------------------------------------------------------

  let app = null;

  return {
    reset(game) {
      camera = null;
      particles = [];
      flip = 1;
      app = game;
    },

    setCalm(value) {
      calm = value;
    },

    setCovered(pixels) {
      covered = pixels;
    },

    effect(event) {
      if (event.type === 'collect') addParticles(event.x, event.y, 7, 2.2, 0.12);
      if (event.type === 'hit') addParticles(event.x, event.y, 16, 4, 0.16);
      if (event.type === 'burst' && app) addParticles(app.bubble.x, app.bubble.y, 30, 5, 0.2);
      if (event.type === 'win' && app) addParticles(app.bubble.x, app.bubble.y + 1, 30, 4, 0.2);
    },

    draw(game, screen, seconds) {
      app = game;
      if (!calm) clock += seconds; // only moves decoration, never the game itself
      resize();
      const menu = ['start', 'credits', 'story'].includes(screen);
      const wanted = Math.min(
        menu ? MENU_DEPTH - viewH * 0.5 : Math.max(game.bubble.y - viewH * 0.58, -viewH * 0.3),
        FLOOR + 7 - viewH + (menu ? 0 : (covered * viewH) / canvas.clientHeight),
      );
      if (camera === null || menu) camera = wanted;
      camera += (wanted - camera) * (1 - Math.exp(-5 * seconds));
      const top = camera;
      const bottom = top + viewH;

      ctx.setTransform(scale, 0, 0, scale, ((viewW - WIDTH) / 2) * scale, -top * scale);
      ctx.lineJoin = 'round';
      drawWater(top);
      drawLight(top);
      drawHills(top);

      const visible = (y, margin = 6) => y > top - margin && y < bottom + margin;
      const { level } = game;
      level.decor.forEach((d, i) => visible(d.y, 8) && drawDecor(d, i));
      level.rocks.forEach((r, i) => r.maxY > top && r.minY < bottom && drawRock(r, i));
      drawSides(top);

      for (const u of game.urchins) if (visible(u.y)) drawUrchin(u);
      if (menu) return; // keep the background calm behind the menu text
      for (const h of game.seahorses) if (visible(h.y)) drawSeahorse(h);
      for (const f of game.fish) if (visible(f.y)) drawFish(f);
      for (const p of [...game.pickups, ...game.puffs]) {
        if (!p.taken && visible(p.y)) drawPickup(p, game.config.seahorseBubbles.life);
      }
      drawParticles(game, seconds);
      if (game.status !== 'lost') drawHero(game, seconds);
    },
  };
}
