import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { shirtFold, shirtStack } from '../../shapes/ambient-suitcase-packing-tuck.ts';

type Params =
  | 'foldCount'
  | 'sleeveTuck'
  | 'stackHeight'
  | 'shirtSize'
  | 'creaseGleam'
  | 'lintCount'
  | 'sparkleCount'
  | 'pressDepth';

const DURATION = 1.5;
const L_START = 0.14;
const L_END = 0.38;
const R_START = 0.34;
const R_END = 0.58;
const FOLD_START = 0.58;
const FOLD_END = 0.90;
const LAND_AT = 0.94;
const END_AT = 1.34;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const folds = Math.round(fx.p.foldCount);
  const tuck = fx.p.sleeveTuck;
  const baseLayers = Math.round(fx.p.stackHeight);
  const S = fx.p.shirtSize * k;
  const gleam = fx.p.creaseGleam;
  const press = calm ? fx.p.pressDepth * 0.5 : fx.p.pressDepth;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Deterministic per-play order: left-then-right or right-then-left sleeve tuck.
  const flip = fx.rand.sign();
  const stackQuad = 1.52 * S;
  const shirtQuad = 1.62 * S;
  const stackBaseY = -0.62;
  // Exact top surface of the existing shirt stack so the newly folded shirt lands cleanly as the next neat layer.
  const stackLayerStep = (0.195 / 1.36) * stackQuad;
  const stackTopY = stackBaseY + (-0.54 / 1.36) * stackQuad + baseLayers * stackLayerStep + 0.18 * S;

  /** Shared clean pop-in / shrink-out envelope (zero ghost in flat and pixel themes). */
  const lifeEnvelope = (t: number): number => {
    if (t < 0.06) return 0.45 + 0.55 * ease.out(t / 0.06);
    if (t <= 1.16) return 1;
    const out = clamp01((t - 1.16) / (END_AT - 1.16));
    const s = 1 - ease.in(out);
    return flat && s < 0.15 ? 0 : s;
  };

  /** Soft pillow-press compression curve on the stack when the newly folded shirt lands. */
  const pressAt = (t: number): number => {
    if (t < LAND_AT) return 0;
    const p = clamp01((t - LAND_AT) / 0.26);
    return press * bump(0.26)(p);
  };

  // ---- 1. Backlit pressed-crease confirmation starburst & warm hotel-lamp light behind the stack on landing.
  const flashMax = (0.95 + 0.48 * gleam) * S;
  fx.shape(burst, {
    name: 'creaseFlash',
    at: LAND_AT,
    dur: 0.26,
    pos: [0, stackTopY + 0.04 * S],
    size: (u) => {
      if (u < 0.36) return lerp(flashMax * 0.4, flashMax, ease.outExpo(u / 0.36));
      return flashMax * (1 - ease.in((u - 0.36) / 0.64));
    },
    rot: fx.rand.angle(),
    color: 'accent',
    color2: 'core',
    alpha: flat ? 1 : (u) => 0.66 * fall(0.42, ease.out)(u),
    glow: 0.55,
    p: { spikes: 8, sharp: 2.0, inner: ramp(0.38, 0.16), jitter: 0.3 },
  });
  fx.light({
    name: 'creaseFlash',
    at: LAND_AT,
    dur: 0.28,
    pos: [0, stackTopY + 0.1],
    color: 'accent',
    intensity: ramp(1.6, 0, ease.out),
    radius: 3.2 * k,
  });

  // ---- 2. Soft cotton lint puffs rising buoyantly out to both sides behind the landing shirt.
  if (fx.p.lintCount >= 1) {
    const halfLint = fx.p.lintCount * 0.5 * fx.intensity;
    for (const dirAngle of [0.3, Math.PI - 0.3] as const) {
      const sideX = dirAngle < 1 ? 0.56 * S : -0.56 * S;
      fx.sprites({
        name: 'lint',
        at: LAND_AT,
        sprite: 'puff',
        count: halfLint,
        emit: 0.04,
        life: [0.22, 0.34],
        from: { shape: 'box', w: 0.36 * S, h: 0.16 * S, at: [sideX, stackTopY - 0.02 * S] },
        dir: dirAngle,
        spread: 0.7,
        speed: [1.6 * k, 3.4 * k],
        gravity: -1.1,
        drag: 3.1,
        size: [0.14 * k, 0.24 * k],
        sizeOver: keys([0, 0.3], [0.18, 1], [0.7, 0.84], [1, 0]),
        rot: [0, TAU],
        spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
        alphaOver: pix ? undefined : fade(0.08, 0.32),
        color: ['core', 'primary', 'secondary'],
        glow: 0.16,
      });
    }
  }

  // ---- 3. Existing neat stack of folded shirts beneath the workspace.
  fx.shape(shirtStack, {
    name: 'stack',
    dur: END_AT,
    pos: [0, stackBaseY],
    size: (u) => stackQuad * lifeEnvelope(u * END_AT),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.16,
    p: {
      layers: baseLayers,
      press: (u) => pressAt(u * END_AT),
    },
  });

  // ---- 4. The cotton shirt itself: flat -> left sleeve tuck -> right sleeve tuck -> body thirds fold -> lands on stack.
  const shirtOpenY = Math.max(0.68, stackTopY + 0.66 * S);
  fx.shape(shirtFold, {
    name: 'shirt',
    dur: END_AT,
    pos: (u): Vec2 => {
      const t = u * END_AT;
      if (t < FOLD_END) {
        const bob = calm ? 0 : Math.sin(t * 7) * 0.025;
        return [0, shirtOpenY + bob];
      }
      if (t < LAND_AT + 0.05) {
        const drop = clamp01((t - FOLD_END) / (LAND_AT + 0.05 - FOLD_END));
        const y = lerp(shirtOpenY, stackTopY, ease.inOut(drop));
        return [0, y];
      }
      const dip = pressAt(t) * baseLayers * stackLayerStep * 0.32;
      const env = lifeEnvelope(t);
      // Stay locked onto the top of the stack as the whole stack shrinks cleanly away together.
      return [0, lerp(stackBaseY, stackTopY - dip, env)];
    },
    size: [
      (u) => {
        const t = u * END_AT;
        const env = lifeEnvelope(t);
        const landSquash = 1 + 0.12 * pressAt(t);
        return shirtQuad * env * landSquash;
      },
      (u) => {
        const t = u * END_AT;
        const env = lifeEnvelope(t);
        const landSquash = 1 - 0.16 * pressAt(t);
        return shirtQuad * env * landSquash;
      },
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: 1,
    glow: 0.18,
    p: {
      leftTuck: (u) => {
        const t = u * END_AT;
        const s0 = flip > 0 ? L_START : R_START;
        const s1 = flip > 0 ? L_END : R_END;
        return ease.inOut(clamp01((t - s0) / (s1 - s0))) * clamp01(0.62 + 0.38 * tuck);
      },
      rightTuck: (u) => {
        const t = u * END_AT;
        const s0 = flip > 0 ? R_START : L_START;
        const s1 = flip > 0 ? R_END : L_END;
        return ease.inOut(clamp01((t - s0) / (s1 - s0))) * clamp01(0.62 + 0.38 * tuck);
      },
      bodyFold: (u) => {
        const t = u * END_AT;
        if (t <= FOLD_START) return 0;
        if (t >= FOLD_END) return 1;
        const p = (t - FOLD_START) / (FOLD_END - FOLD_START);
        const stepPos = p * folds;
        const whole = Math.floor(stepPos);
        const frac = ease.inOut(stepPos - whole);
        return clamp01((whole + frac) / folds);
      },
      folds,
      gleam: (u) => {
        const t = u * END_AT;
        const landBoost = t >= LAND_AT && t < LAND_AT + 0.2 ? 0.55 * fall(0.2)(clamp01((t - LAND_AT) / 0.2)) : 0;
        return gleam * (0.75 + landBoost);
      },
    },
  });

  // ---- 5. Sweeping tactile motion ribbons tracing each sleeve tuck and the body thirds fold.
  const arcWidth = (0.11 + 0.026 * fx.look.chunk) * (0.65 + 0.35 * gleam) * k;
  for (const idx of [0, 1] as const) {
    const side = idx === 0 ? -flip : flip;
    const startAt = idx === 0 ? L_START : R_START;
    const dur = (idx === 0 ? L_END - L_START : R_END - R_START) + 0.06;
    const span = (0.88 + 0.32 * tuck) * S;
    fx.ribbon({
      name: 'foldArcs',
      at: startAt,
      dur,
      segments: 14,
      path: (s): Vec2 => {
        const x = lerp(side * span, -side * 0.16 * S * tuck, s);
        const arch = Math.sin(s * Math.PI) * (0.34 + 0.18 * tuck) * S;
        const y = shirtOpenY + 0.2 * S + arch;
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.52)),
      tail: (u) => (u < 0.25 ? 0 : ease.in(clamp01((u - 0.25) / 0.75))),
      width: (u) => arcWidth * (1 - ease.in(clamp01((u - 0.55) / 0.45))),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: 0.72,
    });
  }
  fx.ribbon({
    name: 'foldArcs',
    at: FOLD_START,
    dur: FOLD_END - FOLD_START + 0.06,
    segments: 14,
    path: (s): Vec2 => {
      const arch = Math.sin(s * Math.PI) * 0.38 * S * flip;
      const y = lerp(shirtOpenY - 0.64 * S, shirtOpenY + 0.22 * S, s);
      return [arch, y];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.5)),
    tail: (u) => (u < 0.26 ? 0 : ease.in(clamp01((u - 0.26) / 0.74))),
    width: (u) => arcWidth * 1.08 * (1 - ease.in(clamp01((u - 0.55) / 0.45))),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'accent', 'primary'],
    alpha: 1,
    glow: 0.74,
  });

  // ---- 6. Tidy packing confirmation stars arcing cleanly off the freshly folded stack under real gravity.
  if (fx.p.sparkleCount >= 1) {
    fx.sprites({
      name: 'sparkles',
      at: LAND_AT,
      sprite: 'star',
      count: fx.p.sparkleCount * fx.intensity,
      emit: 0.04,
      life: [0.24, 0.35],
      from: { shape: 'arc', r: 0.62 * S, a0: 0.22, a1: Math.PI - 0.22, at: [0, stackTopY + 0.14 * S] },
      dir: UP,
      spread: 2.0,
      speed: [2.4 * k, 4.4 * k],
      gravity: 5.2,
      drag: 1.5,
      size: [0.18 * k, 0.28 * k],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.72, 0.85], [1, 0]),
      rot: [0, TAU],
      spin: calm ? [-1.0, 1.0] : [-6.0, 6.0],
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- Signals, subtle tactile feel and cozy cloth-fold audio.
  fx.signal('tuck', R_END);
  fx.signal('stacked', LAND_AT);
  fx.feel({ at: LAND_AT, shake: 0.08, zoom: 0.015 });

  fx.sound('whoosh', { at: L_START, pitch: 1.25, volume: 0.4 });
  fx.sound('whoosh', { at: R_START, pitch: 1.35, volume: 0.4 });
  fx.sound('sweep', { at: FOLD_START, pitch: 1.1, volume: 0.45 });
  fx.sound('pop', { at: LAND_AT, pitch: 0.95, volume: 0.65 });
  if (fx.p.sparkleCount >= 1) {
    fx.sound('sparkle', { at: LAND_AT + 0.04, pitch: 1.25, volume: 0.5 });
  }
}

export default defineEffect({
  id: 'ambient.suitcase-packing-tuck',
  title: 'Suitcase Packing Tuck',
  category: 'ambient',
  kind: 'peel',
  objects: ['shirt', 'stack'],
  source: 'suitcase-packing-tuck/shirt-sleeve-tuck-stack',
  use: 'A cotton shirt folds its sleeves across the back, folds neatly in thirds and settles onto a folded garment stack with a puff of lint and tidy sparkles. Place at the packing spot or inventory slot.',
  find: {
    en: ['suitcase packing', 'shirt fold', 'sleeve tuck', 'clothes stack', 'laundry fold', 'cozy packing', 'inventory tidy'],
    zh: ['行李打包', '叠衬衫', '收衣袖', '衣物叠放', '整齐收纳', '行李箱整理'],
  },
  events: ['pickup.item', 'ui.confirm', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0, 0.25],
  // At max params: shirtSize 1.4 + stackHeight 5 + sleeveTuck 1.4 + buoyant lint under fire lift.
  extentMax: 4.1,
  elemental: true,
  params: {
    foldCount: {
      default: 3, min: 2, max: 4,
      about: 'Number of body folds (2 halves, 3 thirds, 4 quarters); rounded to a whole number.',
    },
    sleeveTuck: {
      default: 1.0, min: 0.4, max: 1.4,
      about: 'How deeply and briskly the sleeves sweep inward across the back before the body folds.',
    },
    stackHeight: {
      default: 3, min: 1, max: 5,
      about: 'Number of folded garment layers already stacked beneath the new shirt; rounded to a whole number.',
    },
    shirtSize: {
      default: 1.0, min: 0.6, max: 1.4,
      about: 'Overall size multiplier for the cotton shirt and folded garment stack.',
    },
    creaseGleam: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Prominence of the pressed fabric crease lines, fold sweep arcs and landing glint.',
    },
    lintCount: {
      default: 10, min: 0, max: 24,
      about: 'Soft cotton lint puffs rising off the cloth as the new fold settles; 0 for none.',
    },
    sparkleCount: {
      default: 7, min: 0, max: 18,
      about: 'Tidy confirmation stars popping around the newly stacked shirt; 0 for none.',
    },
    pressDepth: {
      default: 0.35, min: 0.1, max: 0.65,
      about: 'How deeply the folded garment stack compresses when the newly folded shirt lands on top.',
    },
  },
  variants: {
    hotelLinen: {
      about: 'Crisp ivory-and-sage hotel linen folded neatly in thirds onto a tall five-layer stack with bright sparkles.',
      colors: ['#f0ead8', '#6e8c7a', '#ffd97d', '#ffffff'],
      params: { stackHeight: 5, foldCount: 3, creaseGleam: 1.35, sparkleCount: 12, lintCount: 6 },
    },
    quickPack: {
      about: 'A brisk last-minute half-fold onto a single base layer with snappy playback, no lint and no fold arcs.',
      speed: 1.4,
      params: { foldCount: 2, stackHeight: 1, sleeveTuck: 1.25, lintCount: 0, sparkleCount: 5 },
      parts: { foldArcs: { off: true } },
    },
    winterSweater: {
      about: 'A thick plum-and-coral knit folded in quarters with deep pillow compression and a big puff of soft lint.',
      colors: ['#e8685a', '#4f3359', '#ffcf66', '#fff2e6'],
      speed: 0.85,
      params: { foldCount: 4, shirtSize: 1.22, pressDepth: 0.6, lintCount: 22, stackHeight: 4 },
    },
    boutiqueWrap: {
      about: 'A refined cerulean dress shirt folded crisply with gilded crease arcs, rich sparkles and no base stack.',
      colors: ['#5cb8ff', '#274d7a', '#ffda6b', '#ffffff'],
      params: { creaseGleam: 1.65, sparkleCount: 15, sleeveTuck: 1.3, lintCount: 8 },
      parts: { stack: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
