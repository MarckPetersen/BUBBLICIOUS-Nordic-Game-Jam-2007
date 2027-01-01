// Hand-drawn bubble letters, built as SVG. No font is used.
// Each letter is a few thick lines in a box that is about 90 wide and 270 tall.

const GLYPHS = {
  B: [98, 'M20 20L20 195M20 22C85 5 90 90 24 98C100 100 95 200 20 197'],
  C: [98, 'M82 45C50 0 12 50 14 110C16 190 60 220 86 170'],
  M: [128, 'M18 198L26 20L64 130L102 20L112 198'],
  P: [94, 'M20 18L22 200M20 22C95 5 100 110 24 112'],
  S: [96, 'M78 45C55 5 10 25 18 65C26 105 82 100 82 145C80 205 30 215 12 170'],
  T: [98, 'M10 25L90 20M48 22L50 200'],
  a: [94, 'M75 110C40 85 12 120 15 155C18 200 60 205 75 165M75 105L78 200'],
  b: [95, 'M18 15L18 190M18 130C40 85 82 105 78 150C75 200 35 210 18 180'],
  c: [90, 'M75 115C45 80 12 115 14 155C16 205 60 210 78 180'],
  d: [95, 'M76 15L78 195M76 130C55 85 12 105 15 150C18 205 60 208 76 175'],
  e: [92, 'M17 150L75 142C72 85 18 90 15 150C14 205 60 208 78 180'],
  f: [72, 'M70 30C40 5 30 40 32 70L34 200M12 100L62 96'],
  g: [94, 'M75 110C40 85 12 120 15 150C18 195 60 195 75 160M76 105L76 225C72 265 30 265 18 240'],
  i: [42, 'M20 98L22 198M20 32L21 46'],
  k: [90, 'M18 15L18 198M70 95L22 150L74 198'],
  l: [42, 'M20 12L22 198'],
  n: [94, 'M16 100L18 198M18 125C35 85 75 88 74 125L76 198'],
  o: [94, 'M45 98C5 98 5 200 46 200C88 200 85 98 45 98Z'],
  p: [95, 'M18 100L18 265M18 130C40 85 82 105 78 150C75 200 35 205 18 175'],
  r: [76, 'M16 100L18 198M18 130C28 100 50 92 66 104'],
  s: [88, 'M68 112C45 85 12 100 18 125C24 150 68 145 70 170C70 205 30 210 12 188'],
  t: [76, 'M32 40L34 170C36 200 55 202 66 190M12 92L62 88'],
  u: [94, 'M15 98L17 160C20 210 65 205 74 165M74 98L77 200'],
  y: [94, 'M14 98C16 160 30 175 50 170M78 98L66 190C60 250 40 265 18 255'],
  '!': [42, 'M20 15L21 130M21 180L21 194'],
  ' ': [46, ''],
};

// Small, fixed irregularities, so the letters look drawn by hand.
const LIFT = [6, -5, 3, -7, 5, -2, 7, -4, 2, -6, 4];
const TILT = [-3, 2, -1, 3, -2, 2, -3, 1, 3, -2, 2];

const DARK = [10, 135, 144];
const BRIGHT = [136, 254, 254];

// The title is brightest in the middle and darker towards both sides.
function titleColor(position) {
  const light = Math.max(0, 1 - Math.abs(position - 0.47) / 0.42);
  return `rgb(${DARK.map((v, i) => Math.round(v + (BRIGHT[i] - v) * light)).join()})`;
}

let count = 0;

export function bubbleLetters(text, style = 'menu') {
  const title = style === 'title';
  const id = `letters-${count++}`;
  const stretch = title ? 1.45 : 1; // the title letters are tall and narrow
  let x = 16;
  const letters = [...text].map((letter, i) => {
    const [width, path] = GLYPHS[letter];
    const from = x;
    const at = `translate(${x} ${14 + LIFT[i % 11]}) rotate(${TILT[i % 11]} ${width / 2} 130)`;
    x += width + (title ? 2 : 8);
    return path ? { at, path, from, to: from + width, fill: `url(#${id}-${i})` } : null;
  }).filter(Boolean);
  const width = x + 10;
  const deep = /[gpy]/.test(text);
  const height = deep ? 306 : 240;

  const layer = (color, thickness, extra = '') =>
    `<g fill="none" ${color ? `stroke="${color}"` : ''} stroke-width="${thickness}" stroke-linecap="round" stroke-linejoin="round" ${extra}>` +
    letters.map((l) => `<path transform="${l.at}" d="${l.path}"${color ? '' : ` stroke="${l.fill}"`}/>`).join('') + '</g>';
  const gradients = letters.map((l) => {
    const [first, last] = title ? [titleColor(l.from / width), titleColor(l.to / width)] : ['#8dfbff', '#45b4c8'];
    const line = title ? `x2="${l.to - l.from}" y2="0"` : 'x2="40" y2="230"';
    return `<linearGradient id="${l.fill.slice(5, -1)}" gradientUnits="userSpaceOnUse" x1="0" y1="0" ${line}>` +
      `<stop stop-color="${first}"/><stop offset="1" stop-color="${last}"/></linearGradient>`;
  }).join('');

  return `<svg viewBox="0 0 ${width} ${height * stretch}" aria-hidden="true">
    <defs>${gradients}</defs>
    <g transform="scale(1 ${stretch})">
      ${layer('#04343a', 41)}
      ${layer(null, 32)}
      ${layer('#fff', 6, 'opacity=".38" transform="translate(-6 -5)"')}
    </g></svg>`;
}
