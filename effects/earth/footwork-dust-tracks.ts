import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  sandSpillCrest,
  zenkutsuRearTrack,
  zenkutsuSandBowl,
} from '../../shapes/earth-footwork-dust-tracks.ts';

type Params =
  | 'bowlDepth'
  | 'sandSpill'
  | 'fadeSpeed'
  | 'bowlRadius'
  | 'stanceLength'
  | 'rimWidth'
  | 'grainCount'
  | 'dustCount';

const DURATION = 1.25;

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bowlRadius;
  const depth = fx.p.bowlDepth;
  const spill = fx.p.sandSpill;
  const rim = fx.p.rimWidth;
  const stride = fx.p.stanceLength;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const flatFlag = flat ? 1 : 0;

  // Higher fadeSpeed levels the carved sand bowl sooner; every value in range finishes well before DURATION.
  const holdFrac = (1.9 - fx.p.fadeSpeed) / (1.9 - 0.55);
  const bowlDur = 0.68 + 0.52 * holdFrac;

  // Authentic hip-width zenkutsu-dachi stance: front foot plants forward-right, rear foot braces back-left
  // with a clear gap of undisturbed sand separating the two tracks.
  const frontX = 0.42 + 0.08 * stride;
  const frontY = -0.16 * R;
  const rearX = frontX - (0.52 + stride * 0.96);
  const rearY = 0.44 * R;

  // Fast sink/carve on impact; holds full bowl shape for a breath; then loose sand softens and levels out.
  const carveIn = (u: number): number => (u < 0.14 ? ease.outCubic(u / 0.14) : 1);
  const levelOut = (u: number): number => {
    if (u < 0.5) return 0;
    const v = ease.inOut(Math.min(1, (u - 0.5) / 0.47));
    return flat && v > 0.86 ? 1 : v;
  };
  const rearLevelOut = (u: number): number => {
    if (u < 0.44) return 0;
    const v = ease.inOut(Math.min(1, (u - 0.44) / 0.5));
    return flat && v > 0.86 ? 1 : v;
  };

  // ---- Offset angled rear-foot heel-brace track pushing off into the forward lunge.
  fx.shape(zenkutsuRearTrack, {
    name: 'stanceBrace', at: 0, dur: bowlDur * 0.92, space: 'ground',
    pos: [rearX, rearY], size: [R * 0.62, R * 0.56],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.24,
    p: { carve: carveIn, level: rearLevelOut, depth, rim, phase, flat: flatFlag },
  });

  // ---- Main front-knee packed sand bowl: sculpted basin, foot imprint, ripples and heaped forward lip.
  fx.shape(zenkutsuSandBowl, {
    name: 'sandBowl', at: 0.03, dur: bowlDur, space: 'ground',
    pos: [frontX, frontY], size: [R * 1.18, R * 0.96],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.28,
    p: { carve: carveIn, level: levelOut, depth, rim, phase, flat: flatFlag },
  });

  // ---- Forward-spilling crescent wave of loose displaced sand driven by sandSpill.
  const spillDur = Math.min(0.64, bowlDur * 0.64);
  const spillQuadX = R * (0.86 + 0.38 * spill);
  const spillQuadY = R * (0.72 + 0.28 * spill);
  const spillW = (u: number): number => {
    const peak = (0.14 + 0.08 * rim) * (0.78 + 0.22 * spill);
    const v = u < 0.22 ? peak * ease.outCubic(u / 0.22) : peak * (1 - ease.in(Math.min(1, (u - 0.22) / 0.72)));
    return flat && v < 0.02 ? 0 : v;
  };
  fx.shape(sandSpillCrest, {
    name: 'sandSpill', at: 0.04, dur: spillDur, space: 'ground',
    pos: [frontX + 0.1 * R, frontY], size: [spillQuadX, spillQuadY],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: flat ? 0 : 0.42,
    p: {
      reach: ramp(0.24, calm ? 0.62 : 0.76, ease.outCubic),
      width: spillW,
      phase,
      flat: flatFlag,
    },
  });

  // ---- Crisp ground-skimming stance shock arc curving around the front lip on impact.
  const arcDur = Math.min(0.38, bowlDur * 0.45);
  fx.ribbon({
    name: 'stanceArc', at: 0.02, dur: arcDur, space: 'ground',
    path: (s, u) => {
      const sweep = (s - 0.5) * 2.15;
      const rad = R * (0.58 + (calm ? 0.22 : 0.42) * ease.outCubic(u)) * (0.85 + 0.18 * spill);
      return [frontX + Math.cos(sweep) * rad * 1.12, frontY + Math.sin(sweep) * rad * 0.82];
    },
    head: ramp(0.18, 1, ease.outCubic),
    tail: ramp(0, 0.92, ease.in),
    width: keys([0, 0], [0.18, (0.085 + 0.045 * rim) * R], [0.88, 0], [1, 0]),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'accent', 'primary'],
    alpha: 1,
    glow: flat ? 0 : 0.75,
    segments: 24,
  });

  // ---- Heavy kicked sand grains arcing out of the front lip and falling back under real gravity.
  const spillScale = 0.6 + 0.4 * spill;
  fx.sprites({
    name: 'sandGrains', at: 0.04, emit: 0.09, sprite: 'shard',
    count: fx.p.grainCount * k, life: [0.32, 0.54],
    from: { shape: 'arc', r: R * 0.58, a0: -1.15, a1: 1.15, at: [frontX, frontY + 0.04] },
    dir: 0.52, spread: 1.15,
    speed: calm ? [0.6 * spillScale, 1.3 * spillScale] : [1.35 * spillScale, 2.85 * spillScale],
    gravity: 6.5, drag: 1.9,
    size: [0.06, 0.105], aspect: pix ? [1, 1.4] : [1.3, 2.1],
    rot: pix ? 0 : 'velocity',
    sizeOver: keys([0, 0.6], [0.16, 1], [0.75, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.35),
    color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.55,
  });

  // ---- Fine chalky dust puffs lifting gently off the displaced sand lip under buoyant negative gravity.
  fx.sprites({
    name: 'dustPlume', at: 0.05, emit: 0.14, sprite: 'puff',
    count: fx.p.dustCount * k, life: [0.42, 0.72],
    from: { shape: 'ring', r: R * 0.64, at: [frontX, frontY + 0.04] },
    dir: 0.78, spread: 1.65,
    speed: calm ? [0.25 * spillScale, 0.6 * spillScale] : [0.45 * spillScale, 1.18 * spillScale],
    gravity: -0.75, drag: 2.5,
    size: [0.11, 0.21],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.25, 1], [1, 1.25]),
    alphaOver: pix ? undefined : fade(0.12, 0.48),
    color: ['accent', 'primary', 'secondary'], glow: flat ? 0 : 0.32,
  });

  // ---- Brief grounded accent light as the stance plants into the sand.
  fx.light({
    name: 'groundLight', at: 0.02, dur: Math.min(0.46, bowlDur * 0.52),
    pos: [frontX, frontY + 0.08], color: 'primary',
    intensity: keys([0, 0], [0.16, 0.95], [1, 0]), radius: R * 2.8,
  });

  // ---- Timed sounds and tactile stance-plant feel.
  fx.sound('heavy', { at: 0.02, volume: 0.55, pitch: 0.86 });
  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 0.94 });
  fx.sound('sweep', { at: Math.min(0.45, bowlDur * 0.45), volume: 0.26, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.14, zoom: 0.025, hitstop: 25 });
  }
}

export default defineEffect({
  id: 'earth.footwork-dust-tracks',
  title: 'Footwork Dust Tracks',
  category: 'earth',
  kind: 'deform',
  objects: [],
  source: 'footwork-dust-tracks/zenkutsu-stance-sand-bowl',
  use: 'A deep forward martial-arts stance carves a shallow bowl and offset rear brace track in packed sand, holds for a breath, then softens and levels out.',
  find: {
    en: ['footwork dust tracks', 'sand bowl', 'stance track', 'martial arts footstep', 'zenkutsu stance', 'sand crater', 'dust kickup'],
    zh: ['步法沙迹', '沙坑足迹', '弓步压沙', '脚步扬尘', '地面沙痕'],
  },
  events: ['footstep', 'land', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0.05, 0],
  // At bowlRadius 1.75, stanceLength 1.75 and sandSpill 1.75, the spill crest, rear track and kicked grains stay within 3.5 units of center.
  extentMax: 3.5,
  elemental: true,
  params: {
    bowlDepth: {
      default: 1, min: 0.35, max: 1.8,
      about: 'Depth of the sand bowl pressed under the front stance, deepening inner shading and rim contours.',
    },
    sandSpill: {
      default: 1, min: 0.35, max: 1.75,
      about: 'How far loose sand spills outward from the front lip and how widely kicked grains spray forward.',
    },
    fadeSpeed: {
      default: 1, min: 0.55, max: 1.9,
      about: 'How quickly the carved sand bowl softens and levels back out; higher values level the sand sooner.',
    },
    bowlRadius: {
      default: 1.15, min: 0.7, max: 1.75,
      about: 'Radius of the main front-stance sand bowl in units.',
    },
    stanceLength: {
      default: 1.15, min: 0.65, max: 1.75,
      about: 'Distance between the offset rear brace track and the front sand bowl along the forward stance axis.',
    },
    rimWidth: {
      default: 1, min: 0.55, max: 1.65,
      about: 'Thickness of the displaced sand lip heaped around the bowl and rear brace ridge.',
    },
    grainCount: {
      default: 22, min: 0, max: 48,
      about: 'Kicked sand grains spraying forward out of the bowl; 0 for none.',
    },
    dustCount: {
      default: 14, min: 0, max: 32,
      about: 'Fine sand dust puffs lifting from the bowl rim; 0 for none.',
    },
  },
  variants: {
    duneGold: {
      about: 'Warm sunlit desert sand with a deep wide bowl, generous spill and thick golden dust puffs.',
      colors: ['#f2c166', '#8a5624', '#fff0b8'],
      params: { bowlDepth: 1.5, sandSpill: 1.45, bowlRadius: 1.4, dustCount: 26, grainCount: 34 },
    },
    ashCourtyard: {
      about: 'Pale volcanic ash and cool slate dust that settles quickly with sharp kicked grit.',
      colors: ['#b8c2cc', '#464d59', '#eef5ff'],
      params: { fadeSpeed: 1.6, bowlDepth: 1.35, rimWidth: 0.75, grainCount: 38, dustCount: 10 },
    },
    redClay: {
      about: 'Heavy terracotta clay that carves a deep, thick-rimmed bowl and holds its shape longer.',
      colors: ['#d95f36', '#6b2214', '#ffb685'],
      params: { bowlDepth: 1.7, rimWidth: 1.5, fadeSpeed: 0.65, sandSpill: 0.75, grainCount: 16 },
    },
    quickStep: {
      about: 'A light, compact sparring step with a narrow bowl, brief dust and no shock arc.',
      params: { bowlRadius: 0.8, stanceLength: 0.8, bowlDepth: 0.65, fadeSpeed: 1.7, grainCount: 10, dustCount: 6 },
      parts: { stanceArc: { off: true } },
      volume: 0.6,
      shake: 0.4,
    },
    cobbleStep: {
      about: 'A footstep on dry cobbles kicks up a short puff of grey dust and scattered grit without leaving a dent.',
      colors: ['#a6a6a2', '#565962', '#dad8cf'],
      speed: 1.4, glow: 0, volume: 0.35, shake: 0,
      params: { bowlRadius: 0.7, sandSpill: 1.4, grainCount: 16, dustCount: 27 },
      parts: {
        stanceBrace: { off: true }, sandBowl: { off: true }, sandSpill: { off: true },
        stanceArc: { off: true }, groundLight: { off: true },
        sandGrains: { size: 1.05 }, dustPlume: { size: 2.5 },
      },
    },
    jadeDojo: {
      about: 'Luminous jade-mineral courtyard sand sprayed across a long deep lunge with bright rim accents.',
      colors: ['#5ce6a8', '#175946', '#d4ff8a'],
      params: { stanceLength: 1.6, sandSpill: 1.5, bowlDepth: 1.3, rimWidth: 1.25, grainCount: 30 },
    },
    seaCucumberTrail: {
      about: 'A slow dragged furrow in wet sea sand for a sea cucumber or bottom crawler, with a damp dark trench and a low pale bank of pushed-up sand.',
      colors: ['#e2cf8f', '#5a5330', '#fff3c4'],
      stretch: [2.5, 0.58],
      speed: 0.55, glow: 0.5, volume: 0.35, shake: 0,
      params: { bowlRadius: 1.75, bowlDepth: 1.6, rimWidth: 1.65, sandSpill: 0.6, fadeSpeed: 0.55, grainCount: 6, dustCount: 10 },
      parts: {
        sandBowl: { off: true },
        sandSpill: { off: true },
        stanceArc: { off: true },
        groundLight: { off: true },
        stanceBrace: { offset: [0.8, -0.15] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
