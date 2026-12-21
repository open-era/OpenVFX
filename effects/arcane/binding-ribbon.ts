import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bindingBow, bindingFigure } from '../../shapes/ribbon-binding.ts';

type Params = 'span' | 'turns' | 'ribbonWidth' | 'rise' | 'bowSize' | 'motes' | 'coilTilt';

// One and a half seconds: the ribbon sweeps out, coils around both people and knots in a bow, then clears.
const DURATION = 1.5;
// Half-height of a figure's quad in units; its feet rest on y = 0.
const FIGURE = 0.82;
// Height at which the lowest coil sits, at the waist.
const BASE_Y = 0.35;
// Share of a ring quad its animated radius spans.
const RING_ROOM = 0.74;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Shared builder for the full and reduced-motion versions: `calm` keeps the main wrap, drops the counter-coil,
 * steadies the sparkles and keeps both sounds so the two builds cannot drift apart.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, turns, ribbonWidth, rise, bowSize, coilTilt, motes } = fx.p;
  const halfSpan = span * 0.5;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Seeded variation: where the wrap starts on the pair and a slight bow tilt per play.
  const seedPhase = fx.rand.next();
  const seedTilt = fx.rand.range(-0.10, 0.10);

  // Radius of a loop hugging one figure, plus room for the ribbon's own width.
  const loopR = 0.38 + ribbonWidth * 0.35;
  const bowY = BASE_Y + rise;

  // ---- Ground sigil: two chalk-like rings under the pair that open, hold, then close (0.02 .. 1.28 s).
  const ringQuad = (halfSpan + 0.22) / RING_ROOM;
  const ringRadius = keys([0, 0.26], [0.22, 0.74], [0.72, 0.74], [0.94, 0.62], [1, 0.62]);
  const ringFade = keys([0, 0], [0.12, 1], [0.76, 1], [0.96, 0], [1, 0]);
  if (flat) {
    fx.shape(solidRing, {
      name: 'sigil', space: 'ground', at: 0.02, dur: 1.26, size: ringQuad,
      color: 'primary', color2: 'accent',
      p: { radius: ringRadius, width: (u) => 0.08 * ringFade(u) },
    });
    if (!calm) {
      fx.shape(solidRing, {
        name: 'sigil', space: 'ground', at: 0.08, dur: 1.20, size: ringQuad * 0.78,
        color: 'accent', color2: 'core',
        p: { radius: ringRadius, width: (u) => 0.065 * ringFade(u) },
      });
    }
  } else {
    fx.shape(ring, {
      name: 'sigil', space: 'ground', at: 0.02, dur: 1.26, size: ringQuad,
      color: 'primary', color2: 'accent', glow: 0.85,
      alpha: keys([0, 0.75], [0.10, 1], [0.70, 0.85], [0.92, 0], [1, 0]),
      p: { radius: ringRadius, width: (u) => 0.06 * ringFade(u), bloom: 0.7 },
    });
    if (!calm) {
      fx.shape(ring, {
        name: 'sigil', space: 'ground', at: 0.08, dur: 1.20, size: ringQuad * 0.78,
        color: 'accent', color2: 'core', glow: 0.8,
        alpha: keys([0, 0.65], [0.10, 1], [0.68, 0.8], [0.92, 0], [1, 0]),
        p: { radius: ringRadius, width: (u) => 0.05 * ringFade(u), bloom: 0.6 },
      });
    }
  }

  // ---- Two standing figures the ribbon binds, one at each side of the gap (0 .. 1.35 s).
  const figIn = (u: number): number => (u < 0.09 ? 0.55 + 0.45 * ease.outBack(u / 0.09) : 1);
  const figOut = keys([0, 1], [0.72, 1], [0.92, 0], [1, 0]);
  const figSize = (u: number): number => FIGURE * figIn(u) * figOut(u);
  const figAlpha = flat ? 1 : keys([0, 0], [0.04, 1], [0.72, 1], [0.90, 0], [1, 0]);
  for (const side of [-1, 1]) {
    fx.shape(bindingFigure, {
      name: 'figures', dur: DURATION, pos: [side * halfSpan, FIGURE], size: figSize,
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: figAlpha, glow: flat ? 0 : 0.18,
    });
  }

  // ---- Binding ribbon: one wide ribbon loops around each figure in turn, crossing the gap on the diagonals,
  // and tucks its end into the bow at centre front. The remaining part of each turn carries it across the gap.
  const ribbonTaper = (s: number): number => 0.30 + 0.70 * Math.sin(Math.PI * clamp01(s)) ** 0.5;
  const sweepHead = (v: number): number => ease.outCubic(clamp01(v));
  const widthFade = keys([0, 0.10], [0.10, 1], [0.84, 1], [0.97, 0], [1, 0]);
  const LOOP_END = 0.80;

  const coilPath = (s: number, u: number, phase: number, dir: number, turnCount: number, climb: number): Vec2 => {
    // The loop pulls in slightly as it wraps, like a gentle cinch.
    const tight = ease.out(clamp01(u / 0.8));
    const r = loopR * (1.04 - 0.08 * tight);
    const w = s * turnCount + phase;
    const k = Math.floor(w);
    const f = w - k;
    const side = ((((k % 2) + 2) % 2) === 0 ? -1 : 1) * dir;
    let x = 0;
    let tilt = 0;
    if (f < LOOP_END) {
      // Circle one figure: inner side, front, outer side, back, inner side again.
      const a = (f / LOOP_END) * TAU * dir;
      x = side * (halfSpan - r * Math.cos(a));
      tilt = Math.sin(a);
    } else {
      // Cross the gap in front to the other figure, arcing forward and up.
      const c = (f - LOOP_END) / (1 - LOOP_END);
      const e = ease.smooth(c);
      const inner = halfSpan - r;
      x = side * inner * (1 - e) - side * inner * e;
      tilt = 0.55 * Math.sin(Math.PI * c);
    }
    // The last stretch tucks the ribbon end into the knot at the front centre.
    const snap = 1 - ease.inOut(clamp01((s - 0.90) / 0.10));
    const y = BASE_Y + climb * s + coilTilt * tilt;
    return [x * snap, y * snap + bowY * (1 - snap)];
  };

  fx.ribbon({
    name: 'ribbon', at: 0.04, dur: 1.26,
    path: (s, u) => coilPath(s, u, seedPhase, 1, turns, rise),
    head: (u) => sweepHead(u / 0.72),
    tail: 0,
    width: (u) => ribbonWidth * widthFade(u),
    taper: ribbonTaper,
    color: ['secondary', 'accent', 'primary', 'core', 'primary', 'secondary'],
    alpha: 1, glow: soft ? 0.85 : 0.12, segments: 64,
  });

  if (!calm) {
    // A thinner counter-wound ribbon weaves the other way and gives the binding a woven look.
    const secondTurns = Math.max(1.5, turns - 1.5);
    fx.ribbon({
      name: 'ribbon', at: 0.14, dur: 1.16,
      path: (s, u) => coilPath(s, u, seedPhase + 0.5, -1, secondTurns, rise),
      head: (u) => sweepHead(u / 0.70),
      tail: 0,
      width: (u) => ribbonWidth * 0.58 * widthFade(u),
      taper: ribbonTaper,
      color: ['accent', 'secondary', 'primary', 'core'],
      alpha: 1, glow: soft ? 0.85 : 0.12, segments: 48,
    });
  }

  // ---- Tied bow knot at the front centre where the ribbon ends (0.72 .. 1.32 s).
  const bowCurve = (u: number): number => {
    if (u < 0.20) return ease.outBack(clamp01(u / 0.20));
    if (u <= 0.66) return 1;
    return 1 - ease.in(clamp01((u - 0.66) / 0.32));
  };
  const bowScale = (u: number): number => bowSize * Math.max(0, bowCurve(u));
  const bowAlpha = flat ? 1 : keys([0, 0], [0.10, 1], [0.66, 1], [0.88, 0], [1, 0]);
  const bowSway = (u: number): number => seedTilt + (calm ? 0 : 0.055 * Math.sin(Math.PI * 3 * clamp01(u / 0.96)) * (1 - u));

  if (soft) {
    fx.shape(glow, {
      name: 'bow', at: 0.71, dur: 0.63, pos: [0, bowY], size: (u) => bowSize * 1.45 * Math.max(0, bowCurve(u)),
      color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.12, 0.45], [0.66, 0.42], [0.94, 0], [1, 0]),
    });
  }
  fx.shape(bindingBow, {
    name: 'bow', at: 0.72, dur: 0.62, pos: [0, bowY], size: bowScale,
    rot: bowSway, color: 'primary', color2: 'core', color3: 'accent', alpha: bowAlpha, glow: flat ? 0.1 : 0.7,
  });

  // ---- Sparkles drifting along the coil and a small burst where the bow is tied.
  const driftCount = Math.max(1, Math.round(motes * (calm ? 0.55 : 1) * fx.intensity));
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.08, count: driftCount, emit: 0.70,
    life: [0.34, 0.60],
    from: { shape: 'box', w: Math.max(0.5, (halfSpan + loopR) * 1.9), h: Math.max(0.35, rise * 0.9), at: [0, BASE_Y + rise * 0.52] },
    dir: Math.PI / 2, spread: 0.9, speed: [0.10, 0.32],
    gravity: -0.34, drag: 0.6,
    size: [0.06, 0.12],
    sizeOver: keys([0, 0.25], [0.15, 1], [0.70, 0.8], [1, 0]),
    alphaOver: fade(0.12, 0.28),
    wobble: calm ? undefined : { amp: 0.07, freq: 2.4 },
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.15,
  });

  const burstCount = Math.max(1, Math.round((calm ? 4 : 10) * (motes / 18) * fx.intensity));
  fx.sprites({
    name: 'motes', sprite: 'spark', at: 0.72, count: burstCount, emit: 0.06,
    life: [0.26, 0.50],
    from: { shape: 'point', at: [0, bowY] },
    speed: [0.5, 1.3], drag: 2.4, gravity: -0.22,
    size: [0.05, 0.095],
    sizeOver: keys([0, 0.25], [0.12, 1], [0.65, 0.8], [1, 0]),
    alphaOver: fade(0.10, 0.25),
    color: ['core', 'primary', 'secondary'], glow: soft ? 0.95 : 0.15,
  });

  fx.sound('sweep', { at: 0.03, volume: 0.55 });
  fx.sound('chime', { at: 0.72, volume: 0.8 });
  fx.feel({ at: 0.72, shake: 0.07, zoom: 0.025 });
}

export default defineEffect({
  id: 'arcane.binding-ribbon',
  title: 'Binding ribbon',
  category: 'arcane',
  use: 'Play when a spell or vow ties two characters together: place it between their feet so the ribbon coils around both and knots in a bow between them.',
  find: {
    en: ['ribbon binding two people', 'binding ribbon', 'fate ribbon', 'tie two together', 'love knot ribbon', 'vow ribbon'],
    zh: ['丝带绑定两人', '命运红丝带', '丝带缠绕捆绑', '结缘丝带'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.6,
  center: [0, 0.45],
  kind: 'cord',
  objects: ['figures'],
  params: {
    span: { default: 1.6, min: 1.0, max: 2.4, about: 'Distance between the two people, in units.' },
    turns: { default: 4, min: 2, max: 6, about: 'Loops the ribbon makes around the two people in turn.' },
    ribbonWidth: { default: 0.19, min: 0.10, max: 0.30, about: 'Width of the main ribbon in units.' },
    rise: { default: 0.78, min: 0.35, max: 1.25, about: 'How high the loops climb from waist to chest.' },
    bowSize: { default: 0.70, min: 0.40, max: 0.95, about: 'Half-size of the tied bow knot at the front.' },
    motes: { default: 22, min: 6, max: 40, about: 'Sparkles drifting around the binding.' },
    coilTilt: { default: 0.20, min: 0.08, max: 0.34, about: 'Depth tilt of each loop, which opens it into a visible oval.' },
  },
  variants: {
    rose: {
      about: 'A soft rose-coloured ribbon with one less coil and extra sparkles, for weddings and healing links.',
      colors: ['#ff4d8d', '#ffa3c4', '#fff0f5'],
      params: { turns: 3, motes: 32 },
    },
    mini: {
      about: 'A small tidy binding for little characters and tight arenas.',
      scale: 0.68,
      params: { span: 1.2, turns: 2, ribbonWidth: 0.14, bowSize: 0.48, motes: 12 },
    },
    wide: {
      about: 'A looser wrap with only two long loops and a wide gap, for a pair standing far apart.',
      colors: ['#ffb347', '#ff7a2f', '#fff3c4'],
      params: { span: 2.2, turns: 2, ribbonWidth: 0.24, bowSize: 0.80, motes: 18 },
    },
    grand: {
      about: 'A large ceremonial binding with extra coils, a plump ribbon and a big bow.',
      scale: 1.22,
      params: { span: 2.1, turns: 5, ribbonWidth: 0.24, rise: 1.05, bowSize: 0.92, motes: 36 },
    },
    unseen: {
      about: 'Only the ribbon, bow and sparkles, for games that draw their own two characters.',
      parts: { figures: { off: true } },
      params: { motes: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
