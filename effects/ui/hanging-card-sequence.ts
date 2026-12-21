import { clamp01, defineEffect, ease, fall, keys, TAU, type Fx } from '../../core/index.ts';
import { cardGlint, cardHalo, cardRipple, hangingCard } from '../../shapes/hanging-card-sequence.ts';

type Knob =
  | 'count' | 'spacing' | 'cardHeight' | 'drop' | 'stagger'
  | 'sweepTime' | 'hold' | 'sway' | 'halo' | 'glint' | 'motes';

const DURATION = 2.4;
const ENTER = 0.06;
const EXIT_START = 0.85;
const EXIT_END = 0.945;
const CARD_ASPECT = 0.66;
const FIRST_AT = 0.14;
/** Depth toward the viewer gained per unit of x across the row, so the rail and cards stand in space. */
const DEPTH_SLOPE = 0.16;

/** How lit a card is at q 0..1 through its flash: a quick rise, a short hold and a soft fall. */
function litCurve(q: number): number {
  if (q <= 0 || q >= 1) return 0;
  return ease.outCubic(clamp01(q / 0.14)) * (1 - ease.smooth(clamp01((q - 0.34) / 0.66)));
}

/** A damped kick after a flash, 0 at the flash, peaking at 1 a moment later and wobbling out. */
function kick(s: number): number {
  if (s <= 0) return 0;
  const t = s / 0.11;
  return t * Math.exp(1 - t) * Math.cos(TAU * 1.15 * (s - 0.11));
}

/** Row entry and exit size envelope: pops in, holds, shrinks away with nothing left behind. */
function envelope(u: number): number {
  return ease.outCubic(clamp01(u / ENTER)) * ease.smooth(clamp01((EXIT_END - u) / (EXIT_END - EXIT_START)));
}

type Card = {
  i: number;
  x: number;
  z: number;
  yBase: number;
  cord: number;
  at: number;
  phase: number;
  suit: number;
  side: number;
  glintRot: number;
};

function sequence(fx: Fx<Knob>, calm: boolean): void {
  const { count, spacing, cardHeight, drop, stagger, sweepTime, hold, sway, halo, glint, motes } = fx.p;
  const n = Math.max(2, Math.round(count));
  const unit = Math.sqrt(fx.intensity);
  const H = cardHeight * unit;
  const W = H * CARD_ASPECT;
  const pitch = 2 * W * (1 + spacing);
  const maxTop = H * (1 + stagger);
  const railY = maxTop + drop * unit;
  const swayAmp = calm ? 0 : sway;
  const ambient = calm ? 0 : 0.014;
  const pulseReach = calm ? 0.30 : 0.62;
  const widthScale = 1 + 0.35 * (fx.look.solid > 0 ? 1 : 0) + (fx.look.theme.pixel > 0 ? 0.25 : 0);
  const cordW = 0.06 * unit * widthScale;
  const railW = cordW * 1.6;
  const glintSize = glint * unit;

  const atOf = (i: number): number => FIRST_AT + sweepTime * i / (n - 1);
  const cards: Card[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = (i - (n - 1) / 2) * pitch + fx.rand.range(-0.035, 0.035) * W;
    const z = DEPTH_SLOPE * x;
    const yBase = (i % 2 === 0 ? 1 : -1) * stagger * H + fx.rand.range(-0.02, 0.02) * H;
    const cord = railY - (yBase + H);
    cards.push({
      i, x, z, yBase, cord, at: atOf(i),
      phase: fx.rand.range(0, TAU),
      suit: fx.rand.int(3),
      side: fx.rand.next() < 0.5 ? -1 : 1,
      glintRot: fx.rand.range(-0.35, 0.35),
    });
  }

  const angle = (c: Card, t: number): number => {
    if (calm) return 0;
    const base = ambient * Math.sin(TAU * 1.35 * (t / DURATION) + c.phase);
    return base + swayAmp * kick(t - c.at);
  };
  const pose = (c: Card, t: number): { cx: number; cy: number; rot: number } => {
    const a = angle(c, t);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    return { cx: c.x + sa * (c.cord + H), cy: railY - ca * (c.cord + H), rot: a };
  };

  // ---- Suspension: a horizontal rail and a cord from it down to each card's top edge.
  const railHalf = (pitch * (n - 1)) / 2 + W * 1.05;
  fx.ribbon({
    name: 'cords', dur: DURATION, segments: 2, taper: () => 1, color: 'primary', glow: 0.2,
    width: railW, alpha: (u) => envelope(u),
    path: (s) => {
      const x = -railHalf + 2 * railHalf * s;
      return [x, railY, DEPTH_SLOPE * x];
    },
  });
  for (const c of cards) {
    fx.ribbon({
      name: 'cords', dur: DURATION, segments: 2, taper: () => 1, color: 'secondary', glow: 0.15,
      width: cordW, alpha: (u) => envelope(u),
      path: (s, u) => {
        const t = u * DURATION;
        const a = angle(c, t);
        const tx = c.x + Math.sin(a) * c.cord;
        const ty = railY - Math.cos(a) * c.cord;
        return [c.x + (tx - c.x) * s, railY + (ty - railY) * s, c.z];
      },
    });
  }

  // ---- The glow plate behind a lit card.
  for (const c of cards) {
    fx.shape(cardHalo, {
      name: 'glow', dur: DURATION, color: 'accent', color2: 'core', glow: 0.75,
      pos: (u) => {
        const p = pose(c, u * DURATION);
        return [p.cx, p.cy, c.z - 0.022];
      },
      facing: 'upright',
      rot: (u) => pose(c, u * DURATION).rot,
      size: [(u) => W * halo * envelope(u), (u) => H * halo * envelope(u)],
      alpha: (u) => litCurve((u * DURATION - c.at) / hold),
    });
  }

  // ---- The hanging cards themselves.
  for (const c of cards) {
    fx.shape(hangingCard, {
      name: 'cards', dur: DURATION, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.25,
      pos: (u) => {
        const p = pose(c, u * DURATION);
        return [p.cx, p.cy, c.z];
      },
      facing: 'upright',
      rot: (u) => pose(c, u * DURATION).rot,
      size: [(u) => W * envelope(u), (u) => H * envelope(u)],
      p: {
        lit: (u) => litCurve((u * DURATION - c.at) / hold),
        shine: (u) => {
          const q = (u * DURATION - c.at) / hold;
          return q >= 0 && q <= 1 ? q : -1;
        },
        suit: c.suit,
      },
    });
  }

  // ---- A rounded ripple echoing the card outline, plus glints and motes at each flash.
  for (const c of cards) {
    const start = c.at + 0.01;
    const width = keys([0, 0.16], [0.45, 0.10], [1, 0.02]);
    const alpha = (u: number): number =>
      ease.outCubic(clamp01(u / 0.08)) * (1 - ease.smooth(clamp01((u - 0.28) / 0.72)));
    fx.shape(cardRipple, {
      name: 'pulse', at: start, dur: hold, color: 'accent', color2: 'core', glow: 0.55,
      pos: (u) => {
        const p = pose(c, start + u * hold);
        return [p.cx, p.cy, c.z + 0.018];
      },
      facing: 'upright',
      rot: (u) => pose(c, start + u * hold).rot,
      size: [
        (u) => (W * (1.05 + pulseReach * ease.outCubic(u)) * envelope(u)) / 0.72,
        (u) => (H * (1.05 + pulseReach * ease.outCubic(u)) * envelope(u)) / 0.72,
      ],
      alpha,
      p: { width },
    });

    const glintAt = c.at + 0.01;
    const gx = c.side * W * 0.86;
    const gy = H * 0.92;
    const glintLife = keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]);
    fx.shape(cardGlint, {
      name: 'glints', at: glintAt, dur: hold, color: 'accent', color2: 'core', color3: 'primary', glow: 0.8,
      pos: (u) => {
        const p = pose(c, glintAt + u * hold);
        const cs = Math.cos(p.rot);
        const sn = Math.sin(p.rot);
        return [p.cx + gx * cs - gy * sn, p.cy + gx * sn + gy * cs, c.z + 0.032];
      },
      rot: c.glintRot + 0.25 * c.i,
      size: (u) => glintSize * glintLife(u) * envelope(u),
    });

    const flash = pose(c, c.at + Math.min(0.12, hold * 0.4));
    fx.sprites({
      name: 'sparks', sprite: 'mote', at: c.at + 0.03,
      count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.09,
      life: [0.26, 0.48], drag: 3.2, gravity: 2.6,
      from: { shape: 'box', w: 2 * W * 0.72, h: 2 * H * 0.72, at: [flash.cx, flash.cy] },
      depthOffset: (p) => c.z + (p.r[3] - 0.5) * 0.72 * unit,
      speed: [0.55 * unit, 1.25 * unit],
      size: [0.04 * unit, 0.085 * unit],
      sizeOver: fall(0.25, ease.in), alphaOver: fall(0.35, ease.in),
      color: ['core', 'accent', 'secondary'], glow: 0.75,
    });

    fx.sound('chime', { at: c.at + 0.02, pitch: 0.92 * 2 ** (c.i / 7), volume: 0.3 });
  }
}

export default defineEffect({
  id: 'ui.hanging-card-sequence',
  title: 'Hanging cards flashing in sequence',
  category: 'ui',
  use: 'Hang a row of cards from a rail on a puzzle or fortune panel and light them one after another as the answer.',
  find: {
    en: [
      'hanging cards flashing in sequence',
      'suspended cards lighting up in order',
      'cards on strings flash one by one',
      'hanging card reveal row',
      'dangling card sequence glow',
    ],
    zh: ['悬挂卡片依次闪烁', '吊牌逐个亮起', '一排卡牌顺序闪光', '吊着的卡片闪烁'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 3.7,
  extentMax: 6.4,
  center: [0, 0.35],
  kind: 'lamprow',
  objects: ['cards', 'cords'],
  elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of cards hanging from the rail.' },
    spacing: { default: 0.26, min: 0.06, max: 0.46, about: 'Gap between adjacent cards in card widths.' },
    cardHeight: { default: 0.78, min: 0.58, max: 0.98, about: 'Half the height of each card in game units.' },
    drop: { default: 0.72, min: 0.42, max: 1.0, about: 'Shortest cord length from the rail to a card.' },
    stagger: { default: 0.26, min: 0, max: 0.55, about: 'How far alternate cards hang higher or lower, in card halves; 0 hangs them level.' },
    sweepTime: { default: 0.98, min: 0.55, max: 1.18, about: 'Seconds from the first card flashing to the last.' },
    hold: { default: 0.40, min: 0.24, max: 0.58, about: 'Seconds each card stays lit before it dims.' },
    sway: { default: 0.18, min: 0, max: 0.32, about: 'Swing angle of a card when it flashes, in radians; 0 keeps it still.' },
    halo: { default: 1.45, min: 1.3, max: 1.9, about: 'Reach of the glow plate behind a lit card in card halves.' },
    glint: { default: 0.27, min: 0.16, max: 0.42, about: 'Reach of the star glint on a flashing card.' },
    motes: { default: 8, min: 3, max: 16, about: 'Sparks scattered from a card when it flashes.' },
  },
  variants: {
    festival: {
      about: 'Five small cards hang close and flash fast like warm bunting at a party.',
      colors: ['#ffb347', '#e0553b', '#fff1a8'],
      params: { count: 5, spacing: 0.16, cardHeight: 0.62, drop: 0.55, stagger: 0.42, sweepTime: 0.62, hold: 0.30, sway: 0.28, halo: 1.35, glint: 0.24, motes: 14 },
    },
    tarot: {
      about: 'Three tall violet cards hang low and reveal slowly with a wide glow and large glints.',
      colors: ['#8e6bff', '#3a1d6e', '#f5e6ff'],
      params: { count: 3, spacing: 0.34, cardHeight: 0.94, drop: 1.0, stagger: 0.18, sweepTime: 1.12, hold: 0.54, sway: 0.12, halo: 1.75, glint: 0.38, motes: 4 },
    },
    quiet: {
      about: 'A plain calm row of cards with no glints or sparks for a subtle sequence hint.',
      colors: ['#7fd6ff', '#2a6f9e', '#e8f8ff'],
      params: { count: 4, spacing: 0.20, cardHeight: 0.70, drop: 0.62, stagger: 0.12, sweepTime: 0.9, hold: 0.46, sway: 0.06, halo: 1.35, glint: 0.24, motes: 6 },
      parts: { glints: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) { sequence(fx, false); },
  reduced(fx) { sequence(fx, true); },
});
