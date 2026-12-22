import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustCrown, rainDrop, regolithCrater } from '../../shapes/water-first-rain-barren-ground.ts';

type Param = 'puffSize' | 'liftHeight' | 'settleTime' | 'puffCount' | 'gritCount' | 'droplets' | 'craterSize' | 'dropSize';

/** Moment the falling raindrop strikes the barren ground, in seconds. */
const HIT = 0.11;

/**
 * A single raindrop hits dry regolith and kicks up a dust puff that hangs and settles.
 * `calm` is the reduced-motion version: gentler drop descent, soft crown and low slow-settling puffs, no shake.
 */
function firstRainDust(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const puffS = fx.p.puffSize * k;
  const lift = fx.p.liftHeight * k;
  const settle = fx.p.settleTime;
  const craterS = fx.p.craterSize * k;
  const dropS = fx.p.dropSize * k;

  // Flat themes enlarge small particles by `chunk`; scale large puffs back slightly so toon/pixel keep crisp proportions.
  const P = puffS / Math.sqrt(fx.look.chunk);

  // 1. Falling raindrop: a shape (not a particle) so wind and lift cannot blow it off its own impact crater.
  const startY = calm ? 1.05 + 0.22 * lift : 1.38 + 0.28 * lift;
  const dropDur = HIT + 0.04;
  fx.shape(rainDrop, {
    name: 'drop',
    at: 0,
    dur: dropDur,
    pos: (u) => {
      const fallU = Math.min(1, u / 0.76);
      const y = startY * (1 - ease.in(fallU)) + 0.05 * (1 - fallU);
      return [0, Math.max(0.02, y)];
    },
    size: (u) => {
      const s = 0.48 * dropS * (u < 0.76 ? 0.88 + 0.12 * u : Math.max(0, 1 - (u - 0.76) / 0.24));
      return Math.max(0.001, s);
    },
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: keys([0, 0.35], [0.14, 1], [0.76, 1], [1, 0]),
    glow: 0.75,
    p: {
      radius: 0.5,
      stretch: calm ? 1.12 : keys([0, 1.25], [0.74, 1.32], [1, 0.65]),
      squash: keys([0, 0], [0.7, 0], [0.9, 0.96], [1, 1]),
      sheen: keys([0, 0.85], [0.72, 1], [1, 0.2]),
    },
  });

  // Brief light glint timed to the drop impact, sharing the `drop` part name.
  fx.light({
    name: 'drop',
    at: HIT,
    dur: 0.22,
    color: 'accent',
    intensity: keys([0, 1.4], [0.25, 0.8], [1, 0]),
    radius: 2.4 * craterS,
    pos: [0, 0.1],
  });

  // 2. Ground impact crater: a damp wet spot ringed by an organic displaced dust rim that opens fast and settles cleanly.
  const craterDur = Math.min(1.02, settle * 0.96);
  fx.shape(regolithCrater, {
    name: 'crater',
    space: 'ground',
    at: HIT,
    dur: craterDur,
    pos: [0, 0],
    size: ramp(0.42 * craterS, 0.95 * craterS, ease.outCubic),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0.85], [0.12, 0.95], [0.6, 0.78], [0.9, 0.22], [1, 0]),
    glow: 0.18,
    p: {
      radius: ramp(0.24, 0.78, ease.outCubic),
      rim: keys([0, 0.15], [0.14, 0.18], [0.52, 0.11], [0.85, 0.02], [1, 0]),
      wet: keys([0, 0.14], [0.18, 0.41], [0.72, 0.34], [0.92, 0.08], [1, 0]),
      glint: keys([0, 0.95], [0.28, 0.55], [0.65, 0], [1, 0]),
    },
  });

  // 3. Cupped dust crown: a quick sculpted collar of displaced grit flaring upward off the impact rim.
  const crownDur = Math.min(0.4, 0.2 + settle * 0.17);
  const crownW = 0.98 * (0.5 * dropS + 0.5 * puffS);
  const crownH = Math.max(0.75 * crownW, 0.88 * lift) * (calm ? 0.68 : 1);
  fx.shape(dustCrown, {
    name: 'crown',
    at: HIT,
    dur: crownDur,
    pos: [0, 0.36 * crownH],
    size: [crownW, crownH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: keys([0, 0.8], [0.16, 1], [0.6, 0.78], [0.92, 0.18], [1, 0]),
    glow: 0.28,
    p: {
      open: ramp(0.28, calm ? 0.76 : 0.92, ease.outCubic),
      thick: keys([0, 0.24], [0.2, 0.28], [0.66, 0.14], [0.95, 0.01], [1, 0]),
      spread: calm ? 0.86 : 0.96,
    },
  });

  // 4. Hanging dust puff: rises off the dry ground, hangs near its apex under drag, and settles back under gravity.
  const puffCount = fx.p.puffCount * n;
  const puffLifeMin = Math.max(0.28, settle * 0.72);
  const puffLifeMax = Math.max(0.36, settle * 0.96);
  // Real upward launch + drag + downward gravity so the puff visibly lifts, hangs at its apex, then settles back down.
  const riseTop = (calm ? 2.2 : 3.7) * lift;
  const settleGrav = (calm ? 1.55 : 2.55) * (0.72 + 0.28 * lift);

  // Main rising & hanging dust plume.
  fx.sprites({
    name: 'dustPuff',
    sprite: 'puff',
    at: HIT + 0.01,
    count: puffCount,
    emit: calm ? 0.07 : 0.045,
    life: [puffLifeMin, puffLifeMax],
    from: { shape: 'disc', r: 0.24 * craterS, at: [0, 0.06] },
    dir: Math.PI / 2,
    spread: calm ? 1.2 : 1.58,
    speed: [riseTop * 0.52, riseTop],
    drag: calm ? 2.9 : 2.45,
    gravity: settleGrav,
    size: [0.28 * P, 0.47 * P],
    sizeOver: keys([0, 0.3], [0.18, 1.0], [0.62, 1.18], [0.88, 0.54], [1, 0.02]),
    rot: [0, 6.28],
    spin: calm ? [-0.4, 0.4] : [-1.0, 1.0],
    wobble: { amp: calm ? 0.03 : 0.07, freq: 1.35 },
    color: ['core', 'primary', 'secondary', 'secondary'],
    alpha: 0.94,
    alphaOver: keys([0, 0.1], [0.14, 1], [0.62, 0.78], [0.88, 0.24], [1, 0]),
    glow: 0.24,
  });

  // Low curling dust collar rolling outward around the crater rim and settling back down.
  fx.sprites({
    name: 'dustPuff',
    sprite: 'puff',
    at: HIT + 0.015,
    count: Math.max(3, puffCount * 0.55),
    emit: 0.055,
    life: [puffLifeMin * 0.82, puffLifeMax * 0.9],
    from: { shape: 'ring', r: 0.28 * craterS, at: [0, 0.04] },
    dir: Math.PI / 2,
    spread: 2.35,
    speed: [riseTop * 0.26, riseTop * 0.55],
    drag: 2.85,
    gravity: settleGrav * 1.15,
    size: [0.22 * P, 0.38 * P],
    sizeOver: keys([0, 0.34], [0.2, 1.0], [0.65, 1.1], [0.9, 0.44], [1, 0.02]),
    rot: [0, 6.28],
    spin: [-0.85, 0.85],
    color: ['accent', 'primary', 'secondary'],
    alpha: 0.85,
    alphaOver: keys([0, 0.05], [0.16, 0.95], [0.58, 0.72], [0.88, 0.2], [1, 0]),
    glow: 0.2,
  });

  // 5. Kicked regolith grit: crisp dry grains arcing outside the dust cloud and falling back into the dust.
  if (fx.p.gritCount >= 1) {
    const gritSpeed = (calm ? 2.4 : 4.7) * (0.55 + 0.45 * lift);
    fx.sprites({
      name: 'grit',
      sprite: 'shard',
      at: HIT,
      count: fx.p.gritCount * n,
      emit: 0.025,
      life: [Math.min(0.46, settle * 0.46), Math.min(0.76, settle * 0.74)],
      from: { shape: 'ring', r: 0.18 * craterS, at: [0, 0.05] },
      dir: Math.PI / 2,
      spread: calm ? 1.55 : 2.1,
      speed: [gritSpeed * 0.48, gritSpeed],
      drag: 1.55,
      gravity: calm ? 6.5 : 11.2,
      size: [0.07 * (0.72 + 0.28 * puffS), 0.115 * (0.72 + 0.28 * puffS)],
      aspect: [1.15, 1.85],
      rot: [0, 6.28],
      spin: calm ? [-2.5, 2.5] : [-6.5, 6.5],
      sizeOver: keys([0, 0.6], [0.14, 1], [0.76, 0.82], [1, 0]),
      alphaOver: keys([0, 1], [0.74, 0.9], [1, 0]),
      color: ['primary', 'secondary', 'accent'],
      glow: 0.32,
    });
  }

  // 6. Rebounding water droplets: bright glinting beads hopping cleanly above the dust collar.
  if (fx.p.droplets >= 1) {
    const dropSpd = (calm ? 2.2 : 4.2) * (0.55 + 0.45 * lift);
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: HIT + 0.005,
      count: fx.p.droplets * n,
      emit: 0.02,
      life: [Math.min(0.4, settle * 0.4), Math.min(0.65, settle * 0.62)],
      from: { shape: 'disc', r: 0.12 * dropS, at: [0, 0.08] },
      dir: Math.PI / 2,
      spread: calm ? 1.25 : 1.7,
      speed: [dropSpd * 0.5, dropSpd],
      drag: 1.65,
      gravity: calm ? 7.0 : 11.8,
      size: [0.068 * (0.75 + 0.25 * dropS), 0.105 * (0.75 + 0.25 * dropS)],
      aspect: [1.35, 2.2],
      rot: 'velocity',
      sizeOver: keys([0, 0.5], [0.15, 1], [0.74, 0.72], [1, 0]),
      alphaOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'accent', 'accent'],
      glow: 0.88,
    });
  }

  if (!calm) {
    fx.feel({ at: HIT, shake: 0.06 });
  }
  fx.sound('pop', { at: HIT, pitch: 1.18, volume: 0.7 });
  fx.sound('whoosh', { at: HIT + 0.02, pitch: 1.35, volume: 0.35 });
}

export default defineEffect({
  id: 'water.first-rain-barren-ground',
  title: 'First rain dust puff',
  category: 'water',
  kind: 'vapour',
  objects: [],
  use: 'A single raindrop strikes dry, barren dust and kicks up a brief puff that hangs and settles. Play it on the ground where the drop lands.',
  find: {
    en: ['first rain', 'raindrop dust puff', 'barren ground rain', 'dust puff', 'dry ground splash', 'regolith impact', 'rain impact'],
    zh: ['初雨扬尘', '雨滴尘烟', '干地落雨', '尘土微爆', '雨点溅尘'],
  },
  events: ['water.splash', 'footstep'],
  timing: 'once',
  duration: 1.15,
  // Origin is the impact point on the ground; the drop enters from above and the dust puff rises and hangs above it.
  extent: 1.68,
  // At max puffSize, liftHeight, craterSize and dropSize together, the lifted puff, crown, grit and drop stay inside 3.3 units from centre.
  extentMax: 3.3,
  center: [0, 0.52],
  elemental: true,
  source: 'first-rain-barren-ground/ombrine-drop-dust-puff',
  params: {
    puffSize: { default: 1, min: 0.45, max: 1.8, about: 'Size of the dust billows kicked up from the dry ground.' },
    liftHeight: { default: 1, min: 0.45, max: 1.8, about: 'How high the dust puff, splash crown and kicked grit lift into the air.' },
    settleTime: { default: 0.94, min: 0.45, max: 1.02, about: 'Seconds the dust puff hangs in the air before thinning and settling back down.' },
    puffCount: { default: 14, min: 5, max: 28, about: 'How many soft dust billows make up the hanging puff.' },
    gritCount: { default: 14, min: 0, max: 32, about: 'How many fine regolith grains kick up on impact; 0 for none.' },
    droplets: { default: 8, min: 0, max: 20, about: 'How many bright water droplets rebound from the strike; 0 for none.' },
    craterSize: { default: 1, min: 0.45, max: 1.75, about: 'Width of the wet impact dimple and displaced dust rim on the ground.' },
    dropSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the falling raindrop and its initial splash crown on contact.' },
  },
  variants: {
    redDust: {
      about: 'Dry iron-oxide dust on a barren desert world: terracotta billows, a wide rust crater and bright blue droplets.',
      colors: ['#e07a52', '#9e3b24', '#59d2ff', '#fff0d6'],
      params: { puffSize: 1.25, puffCount: 20, gritCount: 22, craterSize: 1.25 },
    },
    heavyDrop: {
      about: 'A heavy storm drop slamming into dry grit: a taller splash crown, wide crater and a denser, long-hanging dust cloud.',
      params: { dropSize: 1.55, liftHeight: 1.45, puffSize: 1.4, settleTime: 1.02, craterSize: 1.45, droplets: 15 },
      shake: 2,
      volume: 1.3,
    },
    ashPuff: {
      about: 'A pale volcanic ash impact: buoyant, slow-settling slate plumes with no rebounding droplets.',
      colors: ['#8b9bb0', '#485668', '#5cc4e8', '#edf4ff'],
      params: { puffSize: 1.35, liftHeight: 1.35, settleTime: 1.02, puffCount: 22, droplets: 0 },
      gravity: 0.55,
    },
    soilGust: {
      about: 'A gust lifts loose soil into tawny clouds that drift sideways as the heavier grains fall back.',
      colors: ['#b37b49', '#73452c', '#d09c62', '#e3bd87'],
      wind: 5.4,
      gravity: 0.85,
      glow: 0,
      shake: 0,
      volume: 0,
      params: { puffSize: 1.3, liftHeight: 1.15, settleTime: 0.92, puffCount: 22, gritCount: 15, craterSize: 1.7, droplets: 0 },
      parts: { drop: { off: true }, crater: { off: true }, crown: { off: true } },
    },
    mistyTap: {
      about: 'A delicate drizzle tap on compact sand: a small, quick-settling puff with sparkling droplets and no loose grit.',
      scale: 0.78,
      colors: ['#4ec8f5', '#2579a8', '#b8ecff', '#ffffff'],
      params: { puffSize: 0.65, liftHeight: 0.7, settleTime: 0.5, gritCount: 0, droplets: 16, dropSize: 0.8 },
    },
    drizzleSettles: {
      about: 'The last drop of a light drizzle: a small pale drop wakes a low dust veil that hangs long and settles gently back to the ground.',
      colors: ['#c9b795', '#7d6d55', '#7ccfe8', '#eef3f2'],
      params: { puffSize: 0.92, liftHeight: 0.65, settleTime: 1.02, puffCount: 18, gritCount: 4, droplets: 3, craterSize: 0.62, dropSize: 0.55 },
      gravity: 0.62,
      glow: 0.38,
      speed: 0.8,
      volume: 0.5,
    },
  },
  build(fx) {
    firstRainDust(fx, false);
  },
  reduced(fx) {
    firstRainDust(fx, true);
  },
});
