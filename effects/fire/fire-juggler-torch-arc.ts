import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { chalkPitchRing, cobblePitch, jugglerTorchFlame } from '../../shapes/fire-fire-juggler-torch-arc.ts';

type Params =
  | 'ringRadius'
  | 'chalkGlow'
  | 'grainStrength'
  | 'lineWidth'
  | 'arcWidth'
  | 'flameSize'
  | 'sparkCount';

const DURATION = 1.5;
const UP = Math.PI / 2;

/** Both normal and reduced-motion versions share one builder; `calm` softens torch flicker and omits camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const cGlow = fx.p.chalkGlow;
  const grain = fx.p.grainStrength;
  const lineW = fx.p.lineWidth;
  const arcW = fx.p.arcWidth;
  const flameS = fx.p.flameSize;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const phase = fx.rand.next();
  const ringUV = 0.74;
  const pitchQuad = R / ringUV;
  const startDraw = 0.10;
  const drawDur = 0.76;
  const bodyDur = 1.32;

  // Sweep progress 0..1 across startDraw..(startDraw + drawDur), holding complete on the full cobble pitch.
  const sweepAt = (u: number): number => {
    const t = u * bodyDur;
    if (t <= startDraw) return 0;
    if (t >= startDraw + drawDur) return 1;
    return ease.inOut((t - startDraw) / drawDur);
  };
  const openEnv = keys([0, 0.35], [0.08, 1], [0.84, 1], [0.96, 0], [1, 0]);

  // ---- Circular market-square cobblestone pitch lit by the pacing torch lamplight.
  fx.shape(cobblePitch, {
    name: 'cobbles',
    space: 'ground',
    dur: bodyDur,
    size: pitchQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.25 : 0.06,
    p: {
      sweep: sweepAt,
      glow: cGlow,
      grain,
      phase,
      open: openEnv,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Soft-theme warm lamplight wash sweeping around the freshly chalked edge.
  if (soft) {
    fx.shape(glow, {
      name: 'torch',
      space: 'ground',
      at: startDraw,
      dur: 0.84,
      pos: (u) => {
        const a = (phase + ease.inOut(Math.min(1, u / 0.88))) * TAU;
        return [Math.cos(a) * R, Math.sin(a) * R];
      },
      size: 0.65 * (0.8 + 0.25 * cGlow) * (0.7 + 0.3 * flameS),
      color: 'primary',
      color2: 'core',
      glow: 0.9,
      alpha: (u) => Math.min(0.75, 0.42 * cGlow * keys([0, 0], [0.1, 1], [0.82, 0.85], [1, 0])(u)),
      p: { power: 1.7 },
    });
  }

  // ---- Rough grainy chalk pitch ring drawn progressively inside the cobbles, flaring warm then settling and thinning cleanly BEFORE cobbles shrink.
  const strokeUV = Math.min(0.14, ((0.105 * lineW) / pitchQuad) * (flat ? Math.min(1.45, 1.05 + 0.25 * chunk) : 1));
  fx.shape(chalkPitchRing, {
    name: 'chalkRing',
    space: 'ground',
    at: startDraw,
    dur: 1.06,
    size: pitchQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    p: {
      sweep: (u) => ease.inOut(Math.min(1, (u * 1.06) / drawDur)),
      radius: ringUV,
      width: keys([0, strokeUV], [0.80, strokeUV], [0.95, 0], [1, 0]),
      glow: (u) => cGlow * keys([0, 1], [0.68, 1], [0.84, 0.32], [1, 0.2])(u),
      grain,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- Fiery juggler torch arc ribbon sweeping along the newly drawn chalk perimeter.
  const bandW = arcW * (flat ? Math.max(1.15, chunk * 0.88) : 1);
  fx.ribbon({
    name: 'torchArc',
    space: 'ground',
    at: startDraw,
    dur: 0.84,
    path: (s) => {
      const a = (phase + s) * TAU;
      return [Math.cos(a) * R, Math.sin(a) * R];
    },
    head: (u) => ease.inOut(Math.min(1, u / 0.88)),
    tail: (u) => Math.max(0, ease.inOut(Math.min(1, u / 0.88)) - 0.30 * keys([0, 0.5], [0.18, 1], [0.80, 0.85], [1, 0])(u)),
    width: keys([0, bandW * 0.6], [0.15, bandW], [0.80, bandW * 0.85], [1, 0]),
    taper: (s) => Math.sin(s * Math.PI) ** 0.55,
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : 0.94,
    glow: soft ? 0.95 : 0.14,
    segments: 36,
  });

  // ---- Sculpted burning juggler torch flame tip in ground space so it stays locked to the ring even in side-view squash.
  fx.shape(jugglerTorchFlame, {
    name: 'torch',
    space: 'ground',
    at: startDraw,
    dur: 0.82,
    pos: (u) => {
      const a = (phase + ease.inOut(Math.min(1, u / 0.90))) * TAU;
      return [Math.cos(a) * R, Math.sin(a) * R];
    },
    size: 0.34 * flameS,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.95 : 0.16,
    p: {
      open: keys([0, 0.35], [0.10, 1], [0.84, 1], [0.98, 0], [1, 0]),
      flicker: calm ? 0 : ramp(0, 1),
      solid: flat ? 1 : 0,
    },
  });

  // ---- Torch embers falling onto the cobbles (real downward gravity) + buoyant chalk dust puffs along the ring.
  if (fx.p.sparkCount > 0) {
    fx.sprites({
      name: 'sparks',
      space: 'ground',
      at: startDraw + 0.02,
      sprite: 'spark',
      count: fx.p.sparkCount * 0.65 * k,
      emit: 0.60,
      life: [0.22, 0.38],
      from: { shape: 'ring', r: R },
      speed: [0.65, 1.65],
      gravity: 3.4,
      drag: 2.6,
      size: pix ? [0.055, 0.085] : [0.05, 0.085],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.8, 0.7], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fade(0.06, 0.4),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.95 : 0.18,
    });
    const puffScale = flat && !pix ? 0.72 : 1;
    fx.sprites({
      name: 'sparks',
      space: 'ground',
      at: startDraw + 0.04,
      sprite: 'puff',
      count: Math.max(4, fx.p.sparkCount * 0.4) * k,
      emit: 0.56,
      life: [0.24, 0.40],
      from: { shape: 'ring', r: R },
      dir: UP,
      spread: 1.6,
      speed: [0.25, 0.75],
      gravity: -0.95,
      drag: 2.4,
      size: pix ? [0.065, 0.10] : [0.075 * puffScale, 0.125 * puffScale],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.8, 0.7], [1, 0]) : keys([0, 0.4], [0.25, 1], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.1, 0.45),
      color: ['accent', 'secondary'],
      glow: soft ? 0.4 : 0.08,
    });
  }

  // ---- Warm pitch lamplight point light.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.15,
    color: 'primary',
    intensity: (u) => 1.0 * cGlow * keys([0, 0], [0.12, 1], [0.72, 0.75], [1, 0])(u),
    radius: R * 2.4,
  });

  // ---- Torch whoosh, cobble chalk scrape, and settling chime.
  fx.sound('whoosh', { at: 0.04, pitch: 0.92, volume: 0.45 });
  fx.sound('sweep', { at: 0.42, pitch: 1.05, volume: 0.35 });
  fx.sound('sparkle', { at: 0.78, pitch: 0.95, volume: 0.42 });
  if (!calm) {
    fx.feel({ at: 0.06, shake: 0.025, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'fire.fire-juggler-torch-arc',
  title: 'Fire juggler torch arc',
  category: 'fire',
  kind: 'trace',
  objects: ['cobbles', 'torch'],
  source: 'fire-juggler-torch-arc/juggler-chalk-ring-pitch',
  use: 'A grainy chalk ring is traced across market-square cobbles by a pacing fire juggler torch arc, catching warm lamplight at the tip before settling cool; place on the ground to mark a performance pitch, arena boundary or fire circle.',
  find: {
    en: [
      'fire juggler',
      'torch arc',
      'chalk ring',
      'cobble pitch',
      'street performer',
      'fire circle',
      'lamplight ring',
      'chalk circle',
      'torch sweep',
    ],
    zh: ['杂耍火把', '火炬弧线', '粉笔圆环', '鹅卵石场地', '街头艺人', '火环', '灯光圆圈'],
  },
  events: ['spawn', 'spell.cast', 'attack.warning'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 3.15,
  elemental: true,
  params: {
    ringRadius: {
      default: 1.35,
      min: 0.75,
      max: 2.1,
      about: 'Radius of the chalked juggler pitch ring drawn across the market cobbles, in units.',
    },
    chalkGlow: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Brightness of the warm lamplight catching each freshly drawn chalk stroke before it settles.',
    },
    grainStrength: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Roughness of the cobblestone mortar texture and broken chalk grain across the stones.',
    },
    lineWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'Thickness of the chalk ring boundary and its radial stance tick marks.',
    },
    arcWidth: {
      default: 0.16,
      min: 0.07,
      max: 0.32,
      about: 'Thickness of the fiery torch sweep ribbon pacing around the ring edge.',
    },
    flameSize: {
      default: 1.0,
      min: 0.55,
      max: 1.7,
      about: 'Size of the lit juggler torch flame tracing the circle perimeter.',
    },
    sparkCount: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Torch embers and chalk dust puffs scattered along the cobbles as the ring is drawn; 0 for none.',
    },
  },
  variants: {
    lampGold: {
      about: 'Warm dusk market cobbles with golden lantern light catching rough chalk strokes and lively torch embers.',
      colors: ['#ff9e2c', '#544a57', '#ffe885'],
      params: { ringRadius: 1.4, chalkGlow: 1.25, grainStrength: 1.15, sparkCount: 22 },
    },
    hearthEmber: {
      about: 'Blazing crimson-amber fire pitch with a wide heavy torch ribbon, intense chalk flare and dense ember shower.',
      colors: ['#ff3d24', '#3d242e', '#ffd447'],
      params: { ringRadius: 1.85, chalkGlow: 1.7, arcWidth: 0.28, flameSize: 1.5, sparkCount: 34 },
    },
    moonChalk: {
      about: 'Cool twilight street square: pale cyan chalk traced over indigo cobbles with coarse stone grain and light sparks.',
      colors: ['#63d8ff', '#2b3b66', '#d6f7ff'],
      params: { chalkGlow: 0.8, grainStrength: 1.6, lineWidth: 1.35, sparkCount: 10 },
    },
    tightPitch: {
      about: 'Compact alley circle with thin clean chalk lines, a small flame tip and no scattered sparks.',
      params: { ringRadius: 0.85, lineWidth: 0.75, arcWidth: 0.10, flameSize: 0.7, sparkCount: 0 },
      volume: 0.65,
    },
    grandSquare: {
      about: 'Expansive plaza performance ring with bold double chalk lines, wide torch sweep and abundant sparks.',
      params: { ringRadius: 2.0, lineWidth: 1.45, arcWidth: 0.26, flameSize: 1.4, sparkCount: 32 },
      pitch: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
