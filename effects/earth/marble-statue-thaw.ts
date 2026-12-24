import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  marbleDustVeil,
  marbleStatueShoulder,
} from '../../shapes/earth-marble-statue-thaw.ts';

type Params = 'bustSize' | 'dustCount' | 'veilDrift' | 'raspSpeed' | 'veilDensity' | 'lampGlow' | 'veinDepth' | 'chips';

const DURATION = 1.6;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. `calm` quiets particle spin and drops subtle zoom feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.bustSize;
  const k = Math.sqrt(fx.intensity);
  const quad = S * 1.26;
  const scale = Math.sqrt(S / 1.25);
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Duration of the sculptor's rasp stroke across the exposed gypsum shoulder (inversely scaled by raspSpeed).
  const strokeDur = Math.min(0.92, Math.max(0.32, 0.56 / fx.p.raspSpeed));
  const driftAmt = (calm ? 0.38 : 1) * fx.p.veilDrift;

  // ---- 1. Carved classical veined marble bust & exposed gypsum shoulder resting on the workbench plinth
  const bustDur = 1.46;
  const bustSize = (u: number): number => {
    if (!flat) return quad;
    if (u < 0.06) return quad * (0.72 + 0.28 * ease.outCubic(u / 0.06));
    if (u <= 0.78) return quad;
    return quad * (1 - ease.in(Math.min(1, (u - 0.78) / 0.18)));
  };
  fx.shape(marbleStatueShoulder, {
    name: 'marbleShoulder',
    dur: bustDur,
    size: bustSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? keys([0, 1], [0.95, 1], [0.98, 0], [1, 0]) : keys([0, 0.72], [0.06, 1], [0.78, 1], [0.96, 0], [1, 0]),
    glow: flat ? 0.08 : 0.36,
    p: {
      thaw: (u) => ease.outCubic(Math.min(1, (u * bustDur) / Math.max(strokeDur, 0.2))),
      veins: fx.p.veinDepth,
      lamp: fx.p.lampGlow,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Sweeping sculptor's rasp stroke dragging across the exposed right gypsum shoulder curve
  const strokeW = (flat ? 0.085 * chunk : 0.11) * scale;
  fx.ribbon({
    name: 'raspStroke',
    at: 0.04,
    dur: strokeDur,
    segments: 20,
    path: (s): Vec2 => {
      // Sweeps smoothly along the upper arch of the exposed right shoulder from collarbone out to shoulder edge.
      const ang = 2.0 - s * 1.6;
      return [(0.16 + Math.cos(ang) * 0.24) * quad, (-0.16 + Math.sin(ang) * 0.18) * quad];
    },
    head: (u) => ease.outCubic(Math.min(1, u / 0.66)),
    tail: (u) => ease.inOut(Math.max(0, (u - 0.24) / 0.72)),
    width: (u) => strokeW * (1 - (flat ? 1 : 0.68) * ease.in(Math.min(1, Math.max(0, (u - 0.64) / 0.30)))),
    taper: bump(0.55),
    color: ['secondary', 'primary', 'accent', 'core'],
    alpha: flat ? keys([0, 1], [0.95, 1], [0.98, 0], [1, 0]) : keys([0, 0.35], [0.12, 0.96], [0.84, 0.78], [0.98, 0], [1, 0]),
    glow: flat ? 0.2 : 0.92,
  });

  // ---- 3. Airy lifted gypsum chalk dust veil hanging in the diagonal studio lamp beam, then settling onto the bench
  const veilDur = 1.34;
  const veilQuad = quad * 1.04;
  const veilSize = (u: number): number => {
    if (!flat) return veilQuad;
    if (u < 0.14) return veilQuad * ease.outCubic(u / 0.14);
    if (u <= 0.72) return veilQuad;
    return veilQuad * (1 - ease.in(Math.min(1, (u - 0.72) / 0.24)));
  };
  fx.shape(marbleDustVeil, {
    name: 'dustVeil',
    at: 0.1,
    dur: veilDur,
    size: veilSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? keys([0, 1], [0.95, 1], [0.98, 0], [1, 0]) : keys([0, 0], [0.16, 0.94], [0.68, 0.88], [0.96, 0], [1, 0]),
    glow: flat ? 0.12 : 0.72,
    p: {
      // Lifts off the right shoulder, hangs poised in the lamp light, then settles slowly toward the workbench ledge.
      lift: keys([0, -0.06], [0.34, 0.24], [0.62, 0.26], [1, -0.34]),
      drift: ramp(-0.04, 0.15 * driftAmt, ease.out),
      density: fx.p.veilDensity,
      lamp: fx.p.lampGlow,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Fine white gypsum dust specks lifting off the right shoulder, hanging briefly, then settling under real gravity
  const moteSize = flat ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.22], [0.18, 1], [0.75, 0.82], [1, 0.15]);
  const moteAlpha = flat ? undefined : fade(0.14, 0.36);
  fx.sprites({
    name: 'gypsumDust',
    at: 0.08,
    sprite: 'mote',
    count: fx.p.dustCount * (flat ? 0.72 : 1) * fx.intensity,
    emit: Math.min(0.58, strokeDur * 0.85),
    life: [0.55, 0.88],
    from: { shape: 'arc', r: 0.24 * quad, a0: 0.35, a1: 2.0, at: [0.16 * quad, -0.15 * quad] },
    dir: UP - 0.38 * driftAmt,
    spread: 0.72,
    speed: [0.5 * scale, 1.18 * scale],
    drag: 1.55,
    gravity: 1.45 * scale,
    wobble: calm ? undefined : { amp: 0.07 * scale, freq: 1.4 },
    size: flat ? [0.036 * scale, 0.062 * scale] : [0.048 * scale, 0.088 * scale],
    sizeOver: moteSize,
    alphaOver: moteAlpha,
    color: ['core', 'primary', 'secondary'],
    glow: flat ? 0.16 : 0.88,
  });

  // ---- 5. Gypsum shavings & twinkling studio lamp dust glints flaking off the rasp stroke
  fx.sprites({
    name: 'stoneChips',
    at: 0.06,
    sprite: 'shard',
    count: fx.p.chips * (flat ? 0.55 : 0.65) * k,
    emit: Math.min(0.55, strokeDur * 0.8),
    life: flat ? [0.28, 0.48] : [0.34, 0.58],
    from: { shape: 'arc', r: 0.22 * quad, a0: 0.35, a1: 1.95, at: [0.16 * quad, -0.15 * quad] },
    dir: UP - 0.52,
    spread: 1.05,
    speed: [0.75 * scale, 1.75 * scale],
    drag: 2.6,
    gravity: 3.4 * scale,
    size: [0.048 * (pix ? 0.82 : 1) * scale, 0.088 * (pix ? 0.82 : 1) * scale],
    aspect: pix ? [1, 1.35] : [1.3, 2.2],
    rot: pix ? 0 : [0, TAU],
    spin: calm || pix ? 0 : [-7, 7],
    sizeOver: fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.45) }),
    color: ['primary', 'secondary'],
    glow: flat ? 0.12 : 0.55,
  });

  fx.sprites({
    name: 'stoneChips',
    at: 0.18,
    sprite: 'flare',
    count: fx.p.chips * 0.5 * k,
    emit: 0.55,
    life: [0.3, 0.54],
    from: { shape: 'box', w: 0.88 * S, h: 0.62 * S, at: [(0.26 + 0.12 * driftAmt) * S, 0.18 * S] },
    dir: UP,
    spread: 1.35,
    speed: [0.12 * scale, 0.32 * scale],
    drag: 2.0,
    gravity: 0.75 * scale,
    size: flat ? [0.05 * scale, 0.09 * scale] : [0.062 * scale, 0.11 * scale],
    sizeOver: flat ? keys([0, 0.45], [0.22, 1], [0.75, 0.8], [1, 0]) : bump(0.35),
    alphaOver: flat ? undefined : bump(0.38),
    spin: calm ? 0 : [-2.0, 2.0],
    color: ['core', 'accent'],
    glow: flat ? 0.2 : 1,
  });

  // ---- 6. Warm overhead sculptor's studio lamp light
  fx.light({
    name: 'light',
    dur: 1.44,
    pos: [0.28 * S, 0.38 * S],
    color: 'primary',
    intensity: keys([0, 0.25], [0.35, 1.12 * (0.55 + 0.45 * fx.p.lampGlow)], [0.75, 0.65], [1, 0]),
    radius: S * 2.8,
  });

  // ---- Sound & subtle feel
  fx.sound('whoosh', { at: 0.05, volume: 0.45, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.32, volume: 0.42, pitch: 0.92 });
  fx.sound('heal', { at: 0.68, volume: 0.34, pitch: 0.85 });
  if (!calm) {
    fx.feel({ at: 0.08, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'earth.marble-statue-thaw',
  title: 'Marble Statue Thaw',
  category: 'earth',
  kind: 'vapour',
  objects: ['marbleShoulder'],
  use: 'A sculptor rasp drags across a veined gypsum-marble statue shoulder, lifting a fine white dust veil that hangs softly in warm studio lamp light before settling onto the workbench.',
  find: {
    en: ['marble statue thaw', 'gypsum dust veil', 'sculptor rasp', 'stone dust', 'carrara marble', 'statue awakening', 'workshop dust'],
    zh: ['大理石雕像苏醒', '石膏粉尘面纱', '雕像解冻', '雕刻粉尘', '石像微光'],
  },
  events: ['spawn', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  // At bustSize 1.9 and veilDrift 2.0 the marble bust, floating dust veil and settling specks stay within 3.35 units.
  extentMax: 3.35,
  elemental: true,
  source: 'marble-statue-thaw/gypsum-rasp-dust-veil',
  params: {
    bustSize: { default: 1.25, min: 0.7, max: 1.9, about: 'Half-size of the carved gypsum bust and workbench plinth in units.' },
    dustCount: { default: 24, min: 0, max: 52, about: 'Fine gypsum dust specks lifting off the rasp stroke and settling onto the bench; 0 for none.' },
    veilDrift: { default: 1.0, min: 0.25, max: 2.0, about: 'How far the lifted gypsum dust veil drifts across the studio lamp light before settling.' },
    raspSpeed: { default: 1.0, min: 0.55, max: 1.8, about: 'Pace at which the sculptor rasp drags across the gypsum shoulder and lifts the veil.' },
    veilDensity: { default: 1.0, min: 0.3, max: 1.85, about: 'Thickness and luminosity of the floating chalk veil hanging in the lamp light.' },
    lampGlow: { default: 1.0, min: 0.25, max: 2.0, about: 'Strength of the diagonal studio lamp beam and warm thaw blush across the marble.' },
    veinDepth: { default: 1.0, min: 0.2, max: 1.8, about: 'Contrast and clarity of the carved Carrara marble veins before they soften.' },
    chips: { default: 12, min: 0, max: 28, about: 'Fine gypsum shavings and lamp glints flaking off the rasp stroke; 0 for none.' },
  },
  variants: {
    carraraWarm: {
      about: 'Sunlit Italian marble studio: deep grey veins, golden workshop lamp shaft and lush drifting gypsum dust.',
      colors: ['#f8edeb', '#6d6875', '#ffb703'],
      params: { veinDepth: 1.65, lampGlow: 1.65, dustCount: 38, veilDensity: 1.45 },
    },
    alabasterFrost: {
      about: 'Cool pale blue-white alabaster thawing slowly with a tall drifting veil in soft workshop light.',
      colors: ['#caf0f8', '#4895ef', '#90e0ef'],
      speed: 0.75,
      params: { veilDrift: 1.6, veilDensity: 1.5, raspSpeed: 0.65 },
    },
    terracottaAtelier: {
      about: 'Warm ochre-clay sculptor bust with vigorous fast rasp strokes and abundant falling stone shavings.',
      colors: ['#f4a261', '#9b2226', '#e9c46a'],
      params: { raspSpeed: 1.6, chips: 24, dustCount: 34 },
    },
    quietChisel: {
      about: 'Subtle single-pass stone touch-up with a fine stroke, sparse settling dust and no floating veil cloud.',
      params: { dustCount: 8, chips: 6, lampGlow: 0.7 },
      parts: { dustVeil: { off: true } },
      volume: 0.65,
    },
    miniBust: {
      about: 'Compact tabletop marble study with a tighter bench span and gentle settling dust.',
      params: { bustSize: 0.85, dustCount: 14, chips: 8 },
      volume: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
