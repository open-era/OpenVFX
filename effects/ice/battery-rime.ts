import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { batteryProp, batteryFrost, batteryCrystals } from '../../shapes/battery-rime.ts';

type Params =
  | 'cover'
  | 'crystalReach'
  | 'crystals'
  | 'thickness'
  | 'glintRate'
  | 'shardBurst'
  | 'spreadTime';

// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so the hold loops cleanly.
const PERIOD = 2;
// Release after stop(): the ice shatters and clears, then the bare battery leaves.
const RELEASE = 0.6;
// Quad half-sizes in effect units.
const BODY_QUAD = 1.15;
// Half-height of the box the cold glitter flakes lift off, around the casing and terminals.
const BODY_CENTER = 0.12;

/** Shared builder for the plain and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cover, crystalReach, crystals, thickness, glintRate, shardBurst, spreadTime } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();
  const fans = Math.round(crystals);
  // Seconds the opening coating takes; reduced motion keeps the creep but gets there sooner.
  const openDur = calm ? Math.max(0.14, spreadTime * 0.68) : spreadTime;
  const crystalQuad = 1.0 + 0.5 * crystalReach;

  // ---- The battery prop itself. Static while the hold runs, gone only as the play ends.
  fx.shape(batteryProp, {
    name: 'battery',
    size: BODY_QUAD,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    close: { size: keys([0, 1], [0.55, 1], [0.95, 0], [1, 0]) },
  });

  // ---- Frost coating creeping up from the base over the casing and terminals.
  const frostPaint = { color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.38 : 0.05 } as const;
  fx.shape(batteryFrost, {
    name: 'frost',
    loop: false,
    dur: openDur,
    size: BODY_QUAD,
    ...frostPaint,
    p: { grow: ramp(0.02, 1, ease.smooth), cover, thick: thickness, phase },
  });
  fx.shape(batteryFrost, {
    name: 'frost',
    at: openDur,
    size: BODY_QUAD,
    ...frostPaint,
    p: { grow: 1, cover, thick: thickness, phase },
    close: {
      size: keys([0, 1], [0.84, 1], [1, 0]),
      p: { grow: keys([0, 1], [0.1, 1.02], [0.6, 0], [1, 0]) },
    },
  });

  // ---- Crystal fans growing in order from the base corners up to the terminal tops.
  const crystalPaint = { color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.55 : 0.1 } as const;
  fx.shape(batteryCrystals, {
    name: 'crystals',
    loop: false,
    dur: openDur,
    size: crystalQuad,
    ...crystalPaint,
    p: { grow: ramp(0.04, 1, ease.smooth), reach: crystalReach, count: fans, thick: thickness, cover, phase },
  });
  fx.shape(batteryCrystals, {
    name: 'crystals',
    at: openDur,
    size: crystalQuad,
    ...crystalPaint,
    p: { grow: 1, reach: crystalReach, count: fans, thick: thickness, cover, phase },
    close: {
      size: keys([0, 1], [0.78, 1], [1, 0]),
      p: { grow: keys([0, 1], [0.06, 1.06], [0.52, 0], [1, 0]) },
    },
  });

  // ---- Cold glints and snow dust drifting off the frosted surface under gravity.
  const glintsOut = { size: keys([0, 1], [0.35, 0]) };
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glintRate * 0.8 * n,
    life: [0.55, 1],
    from: { shape: 'box', w: 1.36, h: 1.32, at: [0, BODY_CENTER] },
    speed: [0.08, 0.34],
    gravity: 2.2,
    drag: 1.7,
    size: [0.05, 0.1],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.42),
    wobble: calm ? undefined : { amp: 0.045, freq: 3.2 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.25,
    close: glintsOut,
  });
  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    rate: glintRate * 1.4 * n,
    life: [0.4, 0.5],
    from: { shape: 'box', w: 1.38, h: 1.34, at: [0, BODY_CENTER] },
    speed: [0.05, 0.26],
    gravity: 1.9,
    drag: 1.5,
    size: [0.045, 0.075],
    sizeOver: keys([0, 0.3], [0.25, 1], [0.78, 0.9], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.4),
    wobble: calm ? undefined : { amp: 0.035, freq: 2.6 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0.15,
    close: glintsOut,
  });

  // ---- Shattering ice shards thrown off when the game stops the freeze.
  fx.sprites({
    name: 'shards',
    when: 'stop',
    at: 0.02,
    emit: 0.06,
    sprite: 'shard',
    count: Math.max(2, shardBurst * k),
    life: [0.3, 0.48],
    from: { shape: 'ring', r: 0.56, at: [0, BODY_CENTER] },
    speed: [1.1, 2.4],
    gravity: 4.6,
    drag: 2.1,
    size: [0.06, 0.115],
    aspect: pix ? [1, 1.3] : [1.2, 1.8],
    rot: pix ? 0 : [0, TAU],
    spin: calm || pix ? 0 : [-8, 8],
    sizeOver: keys([0, 1], [0.55, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fall(0.4),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.65 : 0.15,
  });

  // ---- Sounds: the creeping freeze, a low icy shimmer while held, a crack and glitter on stop.
  fx.sound('sweep', { at: 0.02, pitch: 1.35, volume: 0.32 });
  fx.sound('shimmer', { loop: true, volume: 0.2, pitch: 1.42 });
  fx.sound('pop', { when: 'stop', at: 0.02, volume: 0.58 });
  fx.sound('sparkle', { when: 'stop', at: 0.07, pitch: 1.2, volume: 0.38 });
  if (!calm && !flat) fx.feel({ when: 'stop', shake: 0.05 });
}

export default defineEffect({
  id: 'ice.battery-rime',
  title: 'Frozen battery',
  category: 'ice',
  kind: 'creep',
  objects: ['battery'],
  elemental: true,
  use: 'Play at the centre of a power cell when blue ice creeps from its base over the casing and terminals, freezing it solid until stopped.',
  find: {
    en: [
      'blue ice spreading over battery',
      'battery freezing over',
      'ice coating battery',
      'frozen battery',
      'frost creeping over battery',
      'battery rime',
      'iced cell',
    ],
    zh: ['蓝色冰霜覆盖电池', '电池结冰', '电池结霜', '冰封电池', '冰蔓延到电池', '电池冻住'],
  },
  events: ['debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.55,
  extentMax: 1.8,
  params: {
    cover: {
      default: 0.92,
      min: 0.5,
      max: 1,
      about: 'How high up the battery the ice finally climbs: 1 coats the casing and terminal tips, 0.5 leaves the terminals bare.',
    },
    crystalReach: {
      default: 1,
      min: 0.45,
      max: 1.6,
      about: 'Length of the ice crystal spikes growing off the battery edges and terminal tops.',
    },
    crystals: {
      default: 6,
      min: 3,
      max: 8,
      about: 'Number of crystal fans drawn around the battery, rounded to a whole number.',
    },
    thickness: {
      default: 1,
      min: 0.5,
      max: 1.7,
      about: 'Thickness of the ice rim, the crystal spikes and the frost ridges.',
    },
    glintRate: {
      default: 14,
      min: 5,
      max: 32,
      about: 'Cold glints and snow dust drifting off the frozen battery per second.',
    },
    shardBurst: {
      default: 16,
      min: 4,
      max: 36,
      about: 'Ice shards thrown off when the ice shatters on stop.',
    },
    spreadTime: {
      default: 0.5,
      min: 0.24,
      max: 1.2,
      about: 'Seconds the ice takes to creep from the base up over the battery.',
    },
  },
  variants: {
    deepFreeze: {
      about: 'Thick deep-blue ice with long crystal spikes that spreads fast and shatters heavily.',
      colors: ['#59c9ff', '#10367f', '#b9ecff', '#ffffff'],
      params: { cover: 1, crystalReach: 1.35, crystals: 8, thickness: 1.5, glintRate: 22, shardBurst: 30, spreadTime: 0.34 },
    },
    mini: {
      about: 'A small quick battery with short crystals, a light dusting of frost and few shards.',
      params: { crystalReach: 0.55, crystals: 4, glintRate: 7, shardBurst: 12, thickness: 0.72, spreadTime: 0.28 },
      scale: 0.68,
    },
    whiteRime: {
      about: 'Pale hoarfrost slowly setting white ice plates over the battery with plenty of sparkling glitter.',
      colors: ['#dff2ff', '#5f97c7', '#9be0ff', '#ffffff'],
      params: { cover: 0.78, crystalReach: 0.82, crystals: 5, thickness: 1.25, glintRate: 30, shardBurst: 10, spreadTime: 0.9 },
    },
    brittle: {
      about: 'Thin glassy teal ice with sparse crystals that breaks into a hail of shards when stopped.',
      colors: ['#a8fff4', '#1f6f80', '#e2ffff', '#ffffff'],
      params: { cover: 0.88, crystalReach: 0.6, crystals: 3, thickness: 0.55, glintRate: 12, shardBurst: 36, spreadTime: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
