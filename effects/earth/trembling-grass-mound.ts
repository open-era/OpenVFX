import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { grassFallback, groundRipple, moundFallback } from '../../shapes/swelling-ground.ts';

const DURATION = 1.8;
const HOLD = 0.34;

export default defineEffect({
  id: 'earth.trembling-grass-mound',
  title: 'Trembling grass on swelling ground',
  category: 'earth',
  use: 'Play on a grassy patch when the ground swells and shudders under it, such as a quake, a burrowing beast or a summoned tremor, so a mound lifts the grass and the blades shake as soil and dust fly.',
  find: {
    en: ['trembling grass on swelling ground', 'swelling mound under grass', 'ground heaving under meadow', 'trembling grass mound', 'earth swells beneath grass', 'quake lifts grassy hill'],
    zh: ['隆起地面上颤抖的草', '草地下的土丘隆起', '地面鼓起草叶颤动', '草地震颤土丘升起'],
  },
  events: ['land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 4.4,
  center: [0, 0.15],
  kind: 'deform',
  objects: ['grass'],
  params: {
    swell: { default: 1, min: 0.6, max: 1.4, about: 'Size of the swelling mound relative to the grass field.' },
    rise: { default: 0.5, min: 0.28, max: 0.8, about: 'Seconds the ground takes to swell up before it settles.' },
    grassHeight: { default: 1, min: 0.85, max: 1.5, about: 'Height of the standing grass blades.' },
    blades: { default: 42, min: 16, max: 60, about: 'Number of grass blades around the mound; rounded to a whole number.' },
    tremble: { default: 0.22, min: 0, max: 0.45, about: 'How far the grass blades shake side to side in radians; 0 leaves them still.' },
    trembleRate: { default: 5.2, min: 2, max: 8, about: 'Shakes per second of the trembling grass.' },
    clods: { default: 8, min: 2, max: 14, about: 'Number of soil clods thrown off the swelling mound.' },
    grit: { default: 70, min: 20, max: 130, about: 'Number of fine soil crumbs sprayed from the mound.' },
    dust: { default: 12, min: 2, max: 20, about: 'Number of dust puffs lifting off the mound.' },
    motes: { default: 16, min: 0, max: 36, about: 'Number of glowing motes shaken loose from the grass; 0 for none.' },
    spread: { default: 1.1, min: 0.7, max: 1.6, about: 'How far the pressure ring spreads over the ground around the mound.' },
  },
  variants: {
    quake: {
      about: 'A violent heave swells higher and faster, shakes the grass hard and throws many clods and thick dust.',
      params: { swell: 1.3, rise: 0.32, grassHeight: 1.15, blades: 56, tremble: 0.36, trembleRate: 6.8, clods: 14, grit: 112, dust: 19, motes: 10, spread: 1.35 },
    },
    meadow: {
      about: 'A slow, gentle swell lifts tall, dense, softly swaying meadow grass while many glowing motes drift up.',
      params: { swell: 0.85, rise: 0.72, grassHeight: 1.45, blades: 58, tremble: 0.16, trembleRate: 3.4, clods: 3, grit: 34, dust: 5, motes: 34, spread: 0.82 },
      speed: 0.85,
    },
    uproot: {
      about: 'Short cropped grass rides a broad, fast-spreading mound that hurls up heavy clods and a wide pressure ring.',
      params: { swell: 1.38, rise: 0.3, grassHeight: 0.88, blades: 28, tremble: 0.28, trembleRate: 5.8, clods: 13, grit: 122, dust: 12, motes: 0, spread: 1.56 },
    },
  },
  build(fx) {
    const { swell, rise, grassHeight, blades, tremble, trembleRate, clods, grit, dust, motes, spread } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R0 = swell * k;
    const soft = fx.look.edge > 0.2;
    const calm = fx.reduced === true;
    const trembleAmp = tremble * (calm ? 0.35 : 1);
    const rate = trembleRate * (calm ? 0.6 : 1);
    const settleAt = rise + HOLD;
    const settleSpan = Math.max(0.12, DURATION - 0.26 - settleAt);

    // The mound swells with a damped spring, holds, then sinks flat before the end.
    const heave = (u: number): number => {
      const t = u * DURATION;
      if (t <= 0) return 0;
      const grow = ease.smooth(clamp01(t / rise));
      const spring = t > rise ? 0.055 * Math.exp(-7 * (t - rise)) * Math.sin(TAU * 2.4 * (t - rise)) : 0;
      const up = grow + spring;
      const down = 1 - ease.smooth(clamp01((t - settleAt) / settleSpan));
      return up * down;
    };
    // Blades are tallest at the crest of the heave and shrink away with the settling soil.
    const bladeGrow = (u: number): number => {
      const t = u * DURATION;
      const lift = 0.78 + 0.22 * clamp01(heave(u));
      const tail = 1 - ease.smooth(clamp01((t - (DURATION - 0.62)) / 0.34));
      return lift * tail;
    };
    const env = (u: number): number => 0.25 + 0.75 * clamp01(heave(u));
    const moundKey = fx.rand.range(0, 9);
    const grainSeed = fx.rand.range(0, 9);

    // 1. Grass blades rooted in the ground in three rings. The mound is drawn over their buried bases, so they
    //    stand out of its surface and shake as the soil rises.
    const rings = [
      { frac: 0.3, hFrac: 1.55, tilt: 0.07, share: 0.2 },
      { frac: 0.58, hFrac: 1.42, tilt: 0.18, share: 0.34 },
      { frac: 0.82, hFrac: 1.3, tilt: 0.3, share: 0.46 },
    ];
    for (const ring of rings) {
      const n = Math.max(1, Math.round(blades * ring.share * fx.intensity));
      const phase = fx.rand.range(0, TAU);
      const lean = fx.rand.range(-0.05, 0.05);
      const baseRot = fx.rand.angle();
      const H = R0 * ring.hFrac * grassHeight;
      fx.mesh({
        name: 'grass',
        geometry: 'spikes',
        dur: DURATION,
        count: n,
        size: (u) => H * bladeGrow(u),
        radius: (u) => R0 * ring.frac * (0.86 + 0.14 * clamp01(heave(u))),
        pos: [0, 0, 0],
        variation: 0.42,
        rot: (u) => {
          const t = u * DURATION;
          return baseRot + 0.28 * trembleAmp * env(u) * Math.sin(TAU * rate * 0.77 * t + phase * 1.5);
        },
        tilt: (u) => {
          const t = u * DURATION;
          return ring.tilt + lean + trembleAmp * env(u) * (Math.sin(TAU * rate * t + phase) + 0.32 * Math.sin(TAU * rate * 1.61 * t + phase * 2.1));
        },
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        rim: 0.5,
        emissive: 0.1,
        fallback: {
          shape: grassFallback,
          spec: {
            dur: DURATION,
            color: 'accent',
            color2: 'secondary',
            color3: 'core',
            size: [u => R0 * (ring.frac + 0.32) * 1.05, u => H * 0.46 * bladeGrow(u)],
            pos: u => [0, H * 0.46 * bladeGrow(u) + R0 * 0.16 * heave(u)],
            alpha: 1,
            glow: soft ? 0.1 : 0,
            p: { blades: n, grow: bladeGrow, phase, rate, amp: 0.1 + 0.45 * tremble },
          },
        },
      });
    }

    // 2. The swelling ground: a real dome mesh lifting out of the floor, drawn over the roots of the grass.
    fx.mesh({
      name: 'mound',
      geometry: 'dome',
      dur: DURATION,
      count: 1,
      size: (u) => R0 * heave(u),
      variation: 0.07,
      rot: fx.rand.angle(),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.12,
      fallback: {
        shape: moundFallback,
        spec: {
          dur: DURATION,
          color: 'secondary',
          color2: 'primary',
          color3: 'accent',
          size: [u => R0 * heave(u) * 1.02, u => R0 * 0.68 * heave(u)],
          pos: u => [0, R0 * 0.18 * heave(u)],
          alpha: 1,
          glow: soft ? 0.12 : 0,
          p: { key: moundKey },
        },
      },
    });

    // 3. The pressure ring running over the grass as the mound spreads.
    const rippleQuad = (R0 * spread * 1.3) / 0.86;
    fx.shape(groundRipple, {
      name: 'ripple',
      space: 'ground',
      at: 0.02,
      dur: 1.32,
      size: rippleQuad,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.35 : 0.05,
      alpha: 1,
      p: {
        radius: (u) => 0.48 + 0.38 * ease.outCubic(clamp01(u / 0.94)),
        width: keys([0, 0.028], [0.1, 0.15], [0.45, 0.11], [0.76, 0.055], [0.94, 0.012], [1, 0]),
        echo: keys([0, 0.85], [0.5, 0.6], [0.86, 0.22], [1, 0]),
        grain: grainSeed,
      },
    });

    // 4. Heavy soil clods thrown off the mound, tumbling and falling under gravity.
    fx.mesh({
      name: 'crumbs',
      geometry: 'chunks',
      at: 0.1,
      dur: 1.25,
      count: Math.max(1, Math.round(clods * fx.intensity)),
      size: u => 0.1 * R0 * keys([0, 0], [0.05, 1], [0.55, 1], [0.78, 0], [1, 0])(u),
      radius: R0 * 0.52,
      pos: [0, 0, 0.55 * R0],
      variation: 0.55,
      speed: 1.3,
      lift: 3.0,
      gravity: 6.5,
      drag: 0.35,
      spin: 5,
      tilt: 0.35,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0.08,
      fallback: 'none',
    });

    // 5. Fine soil grit and crumbs spraying up and out in three dimensions.
    fx.field({
      name: 'crumbs',
      sprite: 'shard',
      count: Math.max(1, Math.round(grit * fx.intensity)),
      at: 0.08,
      emit: 0.5,
      life: [0.32, 0.6],
      from: { shape: 'disc', r: 0.56 * R0, at: [0, 0.34 * R0] },
      from3d: { shape: 'sphere', at: [0, 0.52 * R0, 0], r: 0.5 * R0 },
      speed: [0.55 * k, 1.65 * k],
      gravity: 5.6,
      drag: 1.2,
      size: [0.032 * k, 0.07 * k],
      aspect: [1.1, 1.9],
      spin: [-8, 8],
      color: ['core', 'primary', 'secondary'],
      sizeOver: keys([0, 0], [0.08, 1], [0.55, 0.9], [0.85, 0], [1, 0]),
      glow: soft ? 0.12 : 0,
    });

    // 6. Dust puffs lifting off the dome as it heaves, drifting up and away.
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      count: Math.max(1, Math.round(dust * fx.intensity)),
      at: 0.06,
      emit: 0.55,
      life: [0.5, 0.95],
      from: { shape: 'disc', r: 0.72 * R0, at: [0, 0.12 * R0] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.3 * R0, 0], r: 0.68 * R0 }, tilt: 0.55, dragZ: 1.4 },
      speed: [0.15 * k, 0.5 * k],
      gravity: -0.5,
      drag: 1.6,
      size: [0.1 * R0, 0.22 * R0],
      sizeOver: keys([0, 0.25], [0.22, 0.85], [0.55, 1], [0.85, 0.55], [1, 0]),
      alpha: 0.8,
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.14 : 0,
    });

    // 7. Glowing motes shaken out of the grass and drifting up in the heave's eddies.
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count: Math.round(motes * fx.intensity),
      at: 0.12,
      emit: 0.6,
      life: [0.45, 0.85],
      from: { shape: 'disc', r: 0.66 * R0, at: [0, 0.72 * R0] },
      from3d: { shape: 'sphere', at: [0, 0.84 * R0, 0], r: 0.66 * R0 },
      speed: [0.05 * k, 0.35 * k],
      gravity: -0.45,
      drag: 1.3,
      size: [0.032 * k, 0.066 * k],
      color: ['core', 'primary', 'accent'],
      sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.9], [0.9, 0], [1, 0]),
      alphaOver: fade(0.14, 0.35),
      glow: 0.85,
    });

    fx.feel({ at: rise * 0.55, shake: 0.14 });
    fx.sound('hum', { at: 0.02, pitch: 0.5, volume: 0.28 });
    fx.sound('heavy', { at: rise * 0.55, pitch: 0.62, volume: 0.36 });
  },
});
