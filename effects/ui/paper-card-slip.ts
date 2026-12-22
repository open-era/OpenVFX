import { defineEffect, ease, fade, clamp01, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { slipCard, slipInner, slipWrapper } from '../../shapes/paper-card-slip.ts';

const DURATION = 1.5;

type Param = 'cardSize' | 'travel' | 'slide' | 'lean' | 'notch' | 'band' | 'shine' | 'glints' | 'flecks';

// Geometry in effect units at cardSize 1: the card's own half-size, the sleeve around it, and the rise that clears it.
const CARD_HW = 0.62;
const CARD_HH = 0.86;
const WRAP_HW = 0.72;
const WRAP_HH = 0.96;
const WRAP_CY = -0.62;
const CARD_QUAD = 0.98; // card quad half-size, leaving margin inside its uv for the ink line
const WRAP_QUAD = 1.08;
const HIDE_START = 0.04; // the card's top sits this far below the sleeve mouth at the start
const CLEAR_GAP = 0.06; // gap from the sleeve mouth to the card's bottom once it is out
const RISE = 1.82; // total rise of the card at travel 1 and cardSize 1

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function build(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const D = DURATION;
  const k = p.cardSize;
  const root = Math.sqrt(fx.intensity);

  const y0 = (WRAP_CY + WRAP_HH - HIDE_START - CARD_HH) * k;
  const y1 = y0 + RISE * p.travel * k;
  const mouthY = (WRAP_CY + WRAP_HH) * k;

  // Seed: which way the paper leans, how much, and which way the card drifts as it comes out.
  const leanScale = fx.rand.sign() * (1 + fx.rand.range(-0.35, 0.35));
  const leanAngle = p.lean * leanScale;
  const drift = fx.rand.range(-0.10, 0.10) * k;

  const slideStart = 0.10 * D;
  const slideDur = p.slide * D;
  const emergeAt = slideStart + slideDur;
  const endStart = 0.84;
  const vanish = (u: number): number => 1 - smooth((u - endStart) / (1 - endStart));

  const moveEase = calm ? ease.inOut : ease.outCubic;
  const rise = (u: number): number => moveEase(clamp01((u * D - slideStart) / slideDur));
  const cardY = (u: number): number => y0 + (y1 - y0) * rise(u);
  const cardX = (u: number): number => drift * rise(u);

  // Damped paper spring once the card clears the mouth.
  const emergeU = emergeAt / D;
  const spring = (u: number): number => {
    const x = (u - (emergeU - 0.04)) / 0.30;
    const inside = x > 0 && x < 1 ? 1 : 0;
    return calm ? 0 : Math.sin(x * TAU) * (1 - x) * (1 - x) * inside;
  };
  const tilt = (u: number): number => leanAngle * (calm ? 0.55 : 0.85 + 0.45 * spring(u));

  // The sheen sweeps diagonally across the card face once it is nearly out.
  const sheenStart = clamp01(emergeAt / D - 0.02);
  const sheenSpan = Math.max(0.08, Math.min(0.34, 0.98 - sheenStart));
  const sheenPos: Curve = (u) => -1.15 + 2.3 * ease.inOut(clamp01((u - sheenStart) / sheenSpan));
  const sheenAmt = (u: number): number => {
    const t = clamp01((u - sheenStart) / sheenSpan);
    return p.shine * smooth(t / 0.18) * smooth((1 - t) / 0.22);
  };

  // 1. The dark inner wall of the sleeve, behind the card, given solid cardboard depth.
  for (const zf of [-0.15, -0.1, -0.05] as const) {
    fx.shape(slipInner, {
      name: 'wrapping',
      dur: D,
      pos: (u): Vec3 => [0, WRAP_CY * k, zf * k * vanish(u)],
      facing: 'upright',
      size: (u) => WRAP_QUAD * k * vanish(u),
      rot: tilt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        halfW: WRAP_HW / WRAP_QUAD,
        halfH: WRAP_HH / WRAP_QUAD,
        round: 0.055,
      },
    });
  }

  // 2. The rigid card sandwiched strictly between the back and front sleeve walls.
  for (const zf of [-0.02, 0, 0.02] as const) {
    fx.shape(slipCard, {
      name: 'card',
      dur: D,
      pos: (u): Vec3 => [cardX(u), cardY(u), zf * k * vanish(u)],
      facing: 'upright',
      size: (u) => CARD_QUAD * k * vanish(u),
      rot: tilt,
      color: 'core',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        halfW: CARD_HW / CARD_QUAD,
        halfH: CARD_HH / CARD_QUAD,
        round: 0.075,
        sheen: sheenPos,
        sheenW: 0.17,
        sheenAmt,
      },
    });
  }

  // 3. The paper sleeve front: its thumb notch cuts through a thick stacked front wall.
  for (const zf of [0.05, 0.1, 0.15] as const) {
    fx.shape(slipWrapper, {
      name: 'wrapping',
      dur: D,
      pos: (u): Vec3 => [0, WRAP_CY * k, zf * k * vanish(u)],
      facing: 'upright',
      size: (u) => WRAP_QUAD * k * vanish(u),
      rot: tilt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        halfW: WRAP_HW / WRAP_QUAD,
        halfH: WRAP_HH / WRAP_QUAD,
        round: 0.055,
        notch: p.notch,
        band: p.band,
        lip: 0.075,
      },
    });
  }

  // 4. Sparkles popping around the revealed card face in front and behind.
  const glintAt = Math.max(0, Math.min(emergeAt - 0.22 * D, D - 0.62));
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    count: Math.round(p.glints * fx.intensity),
    at: glintAt,
    emit: 0.09,
    life: [0.3, 0.48],
    from: { shape: 'box', w: 1.3 * k, h: 1.1 * k, at: [drift, y1 + 0.10 * k] },
    depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.26 * k,
    dir: Math.PI / 2,
    spread: 2.7,
    speed: [0.12, 0.5],
    size: [0.07 * k * root, 0.14 * k * root],
    aspect: [1, 1.35],
    rot: [0, TAU],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.12, 0.5),
    glow: 0.85,
  });

  // 5. Paper flecks scraped from the mouth, fluttering up and falling back.
  const emitT = Math.max(0.06, Math.min(slideDur * 0.72, D - slideStart - 0.66));
  fx.sprites({
    name: 'specks',
    sprite: 'shard',
    count: Math.round(p.flecks * fx.intensity),
    at: slideStart + 0.02 * D,
    emit: emitT,
    life: [0.34, 0.6],
    from: { shape: 'line', from: [-WRAP_HW * 0.86 * k, mouthY - 0.025 * k], to: [WRAP_HW * 0.86 * k, mouthY - 0.025 * k] },
    depthOffset: (pt) => (0.06 + (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.22) * k,
    dir: Math.PI / 2,
    spread: 2.2,
    speed: [0.45, 1.3],
    gravity: 3.4,
    drag: 1.15,
    size: [0.05 * k * root, 0.1 * k * root],
    aspect: [1, 1.6],
    rot: [0, TAU],
    spin: [-5, 5],
    color: ['core', 'accent', 'secondary'],
    alphaOver: fade(0.08, 0.45),
    glow: 0.1,
  });

  fx.sound('sweep', { at: slideStart, volume: 0.32, pitch: 1.32 });
  fx.sound('pop', { at: Math.max(0, emergeAt - 0.04), volume: 0.22, pitch: 1.55 });
  fx.sound('sparkle', { at: glintAt + 0.05, volume: 0.2, pitch: 1.5 });
}

export default defineEffect({
  id: 'ui.paper-card-slip',
  title: 'Paper card slips out of wrapper',
  category: 'ui',
  use: 'Play on a reward slot when a gift card or voucher slides out of its paper sleeve and shows its face.',
  find: {
    en: ['paper card slipping out of wrapping', 'card slides out of paper wrapper', 'gift card slips from sleeve', 'unwrap a paper card', 'voucher comes out of its wrap'],
    zh: ['纸卡从包装中滑出', '卡片滑出纸套', '拆开包装露出卡片', '礼品卡抽出', '纸卡脱出包装'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 3.0,
  center: [0, 0.3],
  kind: 'peel',
  objects: ['wrapping'],
  params: {
    cardSize: { default: 1, min: 0.82, max: 1.18, about: 'Overall size of the card and its paper sleeve.' },
    travel: { default: 1, min: 0.9, max: 1.15, about: 'How far the card rises out of the sleeve, as a multiple of clearing it.' },
    slide: { default: 0.56, min: 0.34, max: 0.68, about: 'Fraction of the play the card spends sliding out.' },
    lean: { default: 0.11, min: 0, max: 0.22, about: 'Sideways lean of the card and sleeve in radians; 0 for none.' },
    notch: { default: 0.17, min: 0.09, max: 0.24, about: 'Radius of the thumb notch at the sleeve mouth.' },
    band: { default: 0.18, min: 0.06, max: 0.24, about: 'Height of the coloured band printed across the sleeve.' },
    shine: { default: 0.85, min: 0.2, max: 1, about: 'Strength of the light sheen sweeping across the card.' },
    glints: { default: 6, min: 2, max: 12, about: 'Number of sparkles around the card as it emerges.' },
    flecks: { default: 12, min: 0, max: 24, about: 'Number of paper flecks scattered from the mouth; 0 for none.' },
  },
  variants: {
    giftWrap: {
      about: 'A larger gold and crimson sleeve slips a cream card out quickly with a flourish of sparkles.',
      colors: { primary: '#d89b2b', secondary: '#7a2418', accent: '#ff5a3c', core: '#fff3d6' },
      params: { cardSize: 1.1, slide: 0.42, travel: 1.08, band: 0.23, glints: 10, flecks: 8, lean: 0.16 },
      speed: 1.05,
    },
    slowReveal: {
      about: 'A calmer teal unwrap eases the card out with a heavy lean while flecks settle late.',
      colors: { primary: '#3f7f8c', secondary: '#1c3d4a', accent: '#f2c14e', core: '#f6efe0' },
      params: { lean: 0.2, slide: 0.66, travel: 0.92, band: 0.07, glints: 3, flecks: 20, shine: 0.35 },
      speed: 0.8,
    },
    bareSlip: {
      about: 'A small blue sleeve slips the card out alone, with no sparkles and no paper flecks.',
      colors: { primary: '#7fb8ff', secondary: '#27407a', accent: '#ffe066', core: '#f5f7ff' },
      parts: { glints: { off: true }, specks: { off: true } },
      params: { slide: 0.36, cardSize: 0.9, lean: 0.04, band: 0.09 },
    },
    showy: {
      about: 'A big violet sleeve announces a broad bright card with full band, strong sheen and many sparkles.',
      colors: { primary: '#b06cff', secondary: '#4b1e8a', accent: '#ffd84d', core: '#fffbe0' },
      params: { cardSize: 1.14, travel: 1.12, band: 0.24, glints: 12, flecks: 24, shine: 1, lean: 0.05 },
      speed: 1.1,
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
