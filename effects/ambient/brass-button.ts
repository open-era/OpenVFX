import { defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { brassButton, cuffCloth, gleamStreak, sparkGlint } from '../../shapes/brass-button.ts';

// Geometry of the little vignette, in effect units. The cuff stands behind the rolling floor line,
// its placket face drawn at depth A. Ground meshes keep away == height so the flat 2D projection
// and the three.js floor view place every button and its face overlay in the same spot.
const A = 0.42; // depth of the placket face, and the local shift that lands its base at the floor
const CUFF_X = -1.12; // centre of the placket along x
const CUFF_H = 1.78; // height of the placket
const CUFF_HALF = 0.42; // half width of the placket
const FAST_P = 0.36; // depth of the fastened button, just in front of the cloth
const FAST_H = 1.12; // height of the fastened button on the placket
const FAST_SHARE = 0.9; // fastened button radius as a share of the loose button radius

const cuffOutline: readonly (readonly [number, number])[] = (() => {
  const w = CUFF_HALF, top = CUFF_H - A, bot = -A, r = 0.14;
  return [
    [-w, bot], [w, bot], [w, top - r], [w - r * 0.29, top - r * 0.29], [w - r, top],
    [-w + r, top], [-w + r * 0.29, top - r * 0.29], [-w, top - r],
  ];
})();

const CUFF_SOLID = { kind: 'extrude', outline: cuffOutline, depth: 0.14, bevel: 0.025 } as const;

// A circular button outline in the local [right, up] plane, centred at local height centerUp.
function buttonOutline(centerUp: number): [number, number][] {
  return Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * TAU;
    return [Math.cos(a), Math.sin(a) + centerUp] as [number, number];
  });
}

const DISC_OUTLINE = buttonOutline(1);

function paint(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, travel, settle, rim, hole, sparkle, glintSize, dust, wobble, gleam } = fx.p as Record<
      'radius' | 'travel' | 'settle' | 'rim' | 'hole' | 'sparkle' | 'glintSize' | 'dust' | 'wobble' | 'gleam', number>;
    const rand = fx.rand;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const rf = r * FAST_SHARE;
    const fastUp = (FAST_H - FAST_P) / rf;
    const spinStart = rand.range(-0.4, 0.4);
    const fastAngle = rand.range(-0.35, 0.35);
    const twA = rand.range(0, 1);
    const twB = rand.range(0, 1);
    const rockA = rand.range(-0.25, 0.25);
    const rockB = rand.range(-0.25, 0.25);

    const rollEnd = Math.max(0.24, settle);
    const rollStart = 0.02;
    const track = travel * k * (calm ? 0.32 : 1);
    const x0 = CUFF_X + CUFF_HALF + 0.14 + r;
    const x1 = x0 + track;
    const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
    const roll = (u: number) => clamp01((u - rollStart) / Math.max(0.05, rollEnd - rollStart));
    const posX = (u: number) => x0 + track * ease.outCubic(roll(u));
    // Engraved holes turn clockwise as the button rolls right; after it stops it rocks on its rim.
    const after = (u: number) => Math.max(0, u - rollEnd);
    const rock = (u: number) => Math.min(1, after(u) * 26) * Math.exp(-after(u) * 6.2) * Math.sin(after(u) * 30);
    const spin = (u: number) => spinStart - (posX(u) - x0) / r - wobble * (calm ? 0.3 : 1) * rock(u);
    // It settles away before the play ends so nothing is left.
    const sz = (u: number) => 1 - ease.smooth(clamp01((u - 0.875) / 0.1));
    const twinkle = (u: number, phase: number, rate: number) => Math.pow(0.5 + 0.5 * Math.sin(TAU * (rate * u + phase)), 2.4);
    const shA = (u: number) => twinkle(u, twA, 1.5) * (0.5 + 0.5 * clamp01((roll(u) + 0.2) / 0.4));
    const shB = (u: number) => Math.pow(0.5 + 0.5 * Math.sin(TAU * (2.6 * u + twB)), 2.2) * (1 - 0.5 * clamp01((u - rollEnd) / 0.14));
    const dismiss = (u: number) => keys([0, 0], [0.1, 0.8], [rollEnd, 0.62], [0.86, 0.14], [0.97, 0])(u);

    // --- the coat placket the fastened button is sewn to (scenery, stays put) ---------------
    fx.mesh({
      name: 'cuff',
      geometry: CUFF_SOLID,
      size: u => sz(u),
      pos: u => [CUFF_X, A * sz(u), A * sz(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.4, emissive: 0.03, fallback: 'none',
    });
    fx.shape(cuffCloth, {
      name: 'cuff',
      pos: u => [CUFF_X, (CUFF_H / 2) * sz(u), -(A - 0.07) * sz(u) + 0.008],
      size: [u => (CUFF_HALF + 0.01) * 1.08 * sz(u), u => (CUFF_H / 2) * 1.08 * sz(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { folds: 5, stitches: 12, shade: 1 },
    });

    // --- the fastened brass button: it never leaves the placket ------------------------------
    fx.mesh({
      name: 'fastenedButton',
      geometry: { kind: 'extrude', outline: buttonOutline(fastUp), depth: 0.3, bevel: 0.075 },
      size: u => rf * sz(u),
      pos: u => [CUFF_X, FAST_P * sz(u), FAST_P * sz(u)],
      color: 'gold', color2: 'secondary', color3: 'accent',
      rim: 0.65, emissive: 0.12, fallback: 'none',
    });
    fx.shape(brassButton, {
      name: 'fastenedButton',
      pos: u => [CUFF_X, FAST_H * sz(u), (-FAST_P + 0.15 * rf) * sz(u) + 0.006],
      size: u => (rf * sz(u)) / 0.96,
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.2,
      p: { angle: fastAngle, hole, rim, thread: 1, sheen: 0.9 },
    });

    // --- the one loose brass button rolling across the flat floor ---------------------------
    fx.mesh({
      name: 'looseButton',
      geometry: { kind: 'extrude', outline: DISC_OUTLINE, depth: 0.3, bevel: 0.075 },
      size: u => r * sz(u),
      pos: u => [posX(u), 0, 0],
      color: 'gold', color2: 'secondary', color3: 'accent',
      rim: 0.65, emissive: 0.12, fallback: 'none',
    });
    fx.shape(brassButton, {
      name: 'looseButton',
      pos: u => [posX(u), r * sz(u), 0.15 * r * sz(u) + 0.006],
      size: u => (r * sz(u)) / 0.96,
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.2,
      p: { angle: u => spin(u), hole, rim, thread: 0, sheen: 1 },
    });

    // --- shine: star glints riding each button's polished rim -------------------------------
    fx.shape(sparkGlint, {
      name: 'glints',
      pos: u => [CUFF_X - 0.44 * rf * sz(u), (FAST_H + 0.78 * rf) * sz(u), (-FAST_P + 0.15 * rf) * sz(u) + 0.02],
      size: u => glintSize * 1.38 * (0.95 + 0.55 * shA(u)) * sz(u),
      rot: u => rockA + 0.2 * Math.sin(TAU * (1.3 * u + twA)),
      color: 'core', color2: 'accent', color3: 'gold', glow: 0.72,
      p: { radius: 0.66, inner: 0.065, sharp: 3.2, twinkle: u => 0.42 + 0.58 * shA(u), bloom: 0.7 },
    });
    fx.shape(sparkGlint, {
      name: 'glints',
      pos: u => [posX(u) - 0.44 * r * sz(u), 1.78 * r * sz(u), 0.15 * r * sz(u) + 0.024],
      size: u => glintSize * 1.38 * (1.05 + 0.55 * shB(u)) * sz(u),
      rot: u => rockB + 0.28 * Math.sin(TAU * (2.2 * u + twB)),
      color: 'core', color2: 'accent', color3: 'gold', glow: 0.78,
      p: { radius: 0.66, inner: 0.065, sharp: 3.2, twinkle: u => 0.42 + 0.58 * shB(u), bloom: 0.75 },
    });
    // Scattered twinkles that lift off the rolling button as its polish catches the light.
    fx.sprites({
      name: 'glints', sprite: 'flare',
      count: sparkle * fx.intensity * (calm ? 0.45 : 1),
      emit: fx.duration * rollEnd * 0.94,
      life: [0.24, 0.52],
      from: { shape: 'line', from: [x0 - r * 0.2, r * 1.12], to: [x1 - r * 0.2, r * 1.12] },
      speed: [0.06 * k, 0.36 * k], spread: 2.6, drag: 2.4, gravity: -0.28,
      size: [glintSize * 0.5, glintSize * 1.05],
      sizeOver: keys([0, 0.9], [0.25, 1], [1, 0.12]),
      rot: [0, TAU], spin: [-4, 4],
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary', 'gold'],
      glow: 0.85,
      depthOffset: p => (p.r[3] - 0.5) * r * 0.9,
    });

    // --- contact and ground: shadow and the gleam it leaves on the flat floor ---------------
    fx.shape(disc, {
      name: 'shadow', space: 'ground',
      pos: u => [posX(u), 0.02],
      size: [u => 1.5 * r * sz(u), u => 0.42 * r * sz(u)],
      color: 'dark', color2: 'dark', alpha: fx.look.solid ? 1 : 0.52,
      p: { radius: 0.8, hole: -0.1, bloom: 0 },
    });
    fx.shape(gleamStreak, {
      name: 'gleam', space: 'ground',
      pos: u => [(x0 + posX(u)) * 0.5 - r * 0.08, 0.05],
      size: [u => Math.max(0.001, (posX(u) - x0) * 0.5 + r * 0.5) * sz(u) * 1.06, u => 0.42 * r * sz(u)],
      color: 'primary', color2: 'accent', color3: 'core', alpha: u => gleam * dismiss(u), glow: 0.4,
      p: { taper: 0.58 },
    });

    // --- dust kicked back from the floor behind the roll ------------------------------------
    fx.sprites({
      name: 'dust', sprite: 'puff',
      count: dust * fx.intensity * (calm ? 0.5 : 1),
      emit: fx.duration * rollEnd * 0.94,
      life: [0.34, 0.66],
      from: { shape: 'line', from: [x0, r * 0.14], to: [x1, r * 0.14] },
      dir: Math.PI * 0.95, spread: 0.85, speed: [0.12 * k, 0.52 * k],
      gravity: 0.22, drag: 2.8,
      size: [0.15 * r, 0.3 * r],
      sizeOver: keys([0, 0.35], [0.2, 1], [1, 0.55]),
      alphaOver: keys([0, 0], [0.14, 0.85], [0.55, 0.5], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.03,
      depthOffset: p => (p.r[3] - 0.5) * r * 0.9,
    });

    fx.sound('tick', { at: fx.duration * 0.06, pitch: 1.35, volume: 0.16 });
    fx.sound('sparkle', { at: fx.duration * 0.42, pitch: 1.25, volume: 0.1 });
    fx.sound('coin', { at: fx.duration * Math.min(0.9, rollEnd + 0.03), pitch: 1.25, volume: 0.18 });
  };
}

export default defineEffect({
  id: 'ambient.brass-button',
  title: 'Brass button roll',
  category: 'ambient',
  use: 'Play on a flat patch of floor where one loose shiny brass uniform button rolls past a coat placket whose own button stays sewn on.',
  find: {
    en: ['shiny brass buttons rolling downhill', 'shiny brass buttons rolling', 'brass button rolling on flat floor', 'loose uniform button rolls past a fastened one', 'shiny brass coat button', 'fastened brass button stays sewn'],
    zh: ['闪亮的黄铜纽扣滚下斜坡', '黄铜纽扣在地板上滚动', '系牢的铜纽扣', '一枚松脱的制服纽扣', '闪亮的铜扣子滚动'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 2.4,
  center: [0.45, 0.72],
  extent: 1.95,
  extentMax: 2.8,
  kind: 'glints',
  objects: ['cuff', 'fastenedButton', 'looseButton'],
  params: {
    radius: { default: 0.4, min: 0.28, max: 0.54, about: 'Radius of the loose brass button in scene units.' },
    travel: { default: 1.9, min: 1.1, max: 2.3, about: 'Distance the loose button rolls across the flat floor.' },
    settle: { default: 0.7, min: 0.5, max: 0.84, about: 'Fraction of the play when the button slows to a stop.' },
    rim: { default: 0.2, min: 0.13, max: 0.3, about: 'Width of the raised brass rim as a share of the radius.' },
    hole: { default: 0.115, min: 0.08, max: 0.16, about: 'Radius of each of the four holes as a share of the radius.' },
    sparkle: { default: 12, min: 4, max: 24, about: 'Number of twinkling glints scattered along the roll.' },
    glintSize: { default: 0.2, min: 0.12, max: 0.3, about: 'Size of the star glints on the polished rims.' },
    dust: { default: 8, min: 2, max: 16, about: 'Dust puffs kicked up from the floor behind the button.' },
    wobble: { default: 0.22, min: 0.05, max: 0.5, about: 'How far the holes rock back and forth as the button settles.' },
    gleam: { default: 0.75, min: 0.15, max: 1, about: 'Brightness of the gleam streak left on the floor.' },
  },
  variants: {
    coat: { about: 'A broad coat button lumbers a short way and settles hard in a cloud of dust.', speed: 0.9,
      params: { radius: 0.54, travel: 1.3, rim: 0.28, hole: 0.13, settle: 0.6, dust: 14, sparkle: 8, glintSize: 0.24, wobble: 0.4, gleam: 0.6 } },
    shirt: { about: 'A small shirt button zips far across the floor in a scatter of bright glints.', speed: 1.2,
      params: { radius: 0.29, travel: 2.25, hole: 0.1, settle: 0.78, sparkle: 22, glintSize: 0.15, dust: 4, wobble: 0.14, gleam: 0.7 } },
    tarnished: { about: 'An old dull button rolls a medium way with only a few faint sparkles.', colors: ['#b08a45', '#3d2d14', '#6f5a34', '#d9c9a0'],
      params: { travel: 1.7, sparkle: 4, glintSize: 0.13, dust: 4, gleam: 0.25 } },
    parade: { about: 'A dress-uniform button gleams under full polish with huge star glints and a long bright trail.', colors: ['#ffe066', '#a35f12', '#fff7c2', '#fffbe8'],
      params: { radius: 0.46, travel: 2.25, sparkle: 24, glintSize: 0.29, gleam: 1, rim: 0.24, settle: 0.72, wobble: 0.3 } },
  },
  build: paint(false),
  reduced: paint(true),
});
