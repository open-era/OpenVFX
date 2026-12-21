import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'sporeSize' | 'motes' | 'flare' | 'rise' | 'spread' | 'ringReach' | 'moteSize';

/** Total length of the play: the spore swells up, ignites, holds its green glow, then darkens away. */
const DURATION = 2.0;
/** Seconds after the start when the ignition begins. */
const T_IN = 0.10;

/** Lathe profile of the spore: a rounded cap on a short foot, bottom to top, in local units. */
const SPORE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.10, 0], [0.12, 0.12], [0.17, 0.22], [0.33, 0.30],
  [0.45, 0.44], [0.48, 0.58], [0.44, 0.72], [0.33, 0.85], [0.17, 0.94], [0, 0.97],
];

/** The lit-in, burn, fade-out envelope shared by every layer; one ignition pulse, no flicker. */
function build(fx: Fx<Params>): void {
  const { radius, sporeSize, motes, flare, rise, spread, ringReach, moteSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Seeded lean of the bulb and oval of the ground light, so two plays never draw the same picture.
  const lean = fx.rand.range(-0.14, 0.14);
  const oval = fx.rand.range(0.86, 1.14);

  const fadeStart = T_IN + flare + 0.55;
  const fadeSpan = Math.max(0.15, DURATION - fadeStart);
  const tOf = (u: number): number => u * DURATION;
  // Brightness envelope over layer time: rises fast after T_IN, holds, then dies away to zero.
  const lit = (u: number): number => ease.outCubic(clamp01((tOf(u) - T_IN) / Math.max(0.05, flare)));
  const hold = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - fadeStart) / fadeSpan));
  const level = (u: number): number => lit(u) * hold(u);

  // The bulb swells into place, puffs a little on ignition, then shrinks away to nothing.
  const swell = (u: number): number => {
    const t = tOf(u);
    const grow = ease.outCubic(clamp01(t / 0.14));
    const puff = 1 + 0.08 * Math.sin(Math.PI * clamp01((t - T_IN) / (flare + 0.10)));
    const out = 1 - ease.inCubic(clamp01((t - (fadeStart + 0.10)) / Math.max(0.1, DURATION - fadeStart - 0.10)));
    return grow * puff * out;
  };
  const centreY = (u: number): number => 0.33 * sporeSize * k * swell(u);

  // ---- 1. Ground pool of green light spreading on the floor around the spore.
  const poolScale = (u: number): number => {
    const t = tOf(u);
    const open = ease.outCubic(clamp01((t - T_IN * 0.4) / (0.55 + 0.25 * flare)));
    const shut = 1 - ease.inCubic(clamp01((t - (DURATION - 0.36)) / 0.36));
    return open * shut;
  };
  const poolBase = (flat ? 0.88 : 1.22) * radius * k;
  if (soft) {
    fx.shape(glow, {
      name: 'pool', dur: DURATION, space: 'ground', pos: [0, 0, 0.004],
      size: [u => poolBase * poolScale(u), u => poolBase * poolScale(u) * oval],
      color: 'secondary', color2: 'primary',
      alpha: u => 0.9 * level(u),
      glow: 0.85,
      p: { radius: 0.96, power: 1.7 },
    });
  } else {
    fx.shape(disc, {
      name: 'pool', dur: DURATION, space: 'ground', pos: [0, 0, 0.004],
      size: [u => poolBase * poolScale(u), u => poolBase * poolScale(u) * oval],
      color: 'secondary', color2: 'primary',
      alpha: 1,
      glow: 0,
      p: { radius: 0.94, hole: -0.1 },
    });
  }

  // ---- 2. Ring of green light running out along the floor as the spore ignites.
  const ringU = (u: number): number => clamp01((tOf(u) - T_IN - 0.04) / 1.05);
  const ringBase = 1.12 * ringReach * k;
  const ringSize = (u: number): number => ringBase * (0.35 + 0.65 * ease.outCubic(ringU(u)));
  const ringOn = (u: number): number => (ringU(u) > 0 && ringU(u) < 1 ? 1 : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', dur: DURATION, space: 'ground', pos: [0, 0, 0.008],
      size: [u => ringSize(u), u => ringSize(u) * oval],
      color: 'primary', color2: 'accent',
      alpha: ringOn,
      glow: 0,
      p: {
        radius: u => 0.14 + 0.78 * ease.outCubic(ringU(u)),
        width: u => 0.17 * Math.pow(1 - ringU(u), 1.2),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', dur: DURATION, space: 'ground', pos: [0, 0, 0.008],
      size: [u => ringSize(u), u => ringSize(u) * oval],
      color: 'accent', color2: 'primary',
      alpha: ringOn,
      glow: 0.78,
      p: {
        radius: u => 0.14 + 0.78 * ease.outCubic(ringU(u)),
        width: u => 0.15 * Math.pow(1 - ringU(u), 1.4),
        bloom: 0.8,
      },
    });
  }

  // ---- 3. Soft halo swelling behind the bulb, in space around the spore's centre.
  const haloBase = 0.98 * radius * k;
  const haloPos = (u: number): [number, number, number] => [0, centreY(u), 0.05];
  if (soft) {
    fx.shape(glow, {
      name: 'halo', dur: DURATION, pos: haloPos,
      size: u => haloBase * (0.4 + 0.6 * lit(u)) * (0.5 + 0.5 * hold(u)),
      color: 'accent', color2: 'core',
      alpha: u => 0.78 * level(u),
      glow: 0.88,
      p: { radius: 0.94, power: 2.0 },
    });
  } else {
    fx.shape(disc, {
      name: 'halo', dur: DURATION, pos: haloPos,
      size: u => 0.56 * haloBase * swell(u) * (0.45 + 0.55 * lit(u)) * hold(u),
      color: 'accent', color2: 'core',
      alpha: 1,
      glow: 0,
      p: { radius: 0.9, hole: -0.1 },
    });
  }

  // ---- 4. The spore itself: a solid lathed bulb standing on the ground, the thing that lights up.
  fx.mesh({
    name: 'spore', dur: DURATION,
    geometry: { kind: 'lathe', profile: SPORE_PROFILE, segments: 20 },
    size: u => 0.78 * sporeSize * k * swell(u),
    pos: [0, 0, 0],
    tilt: lean,
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.55,
    emissive: 0.4,
    alpha: u => keys([0, 0], [0.04, 1], [0.92, 1], [1, 0])(u),
    fallback: 'none',
  });

  // ---- 5. Glowing spores lifting off around the bulb in three dimensions, buoyant and curling.
  const moteCount = Math.max(8, Math.round(motes * fx.intensity));
  const scatter = 0.36 * spread * sporeSize * k;
  const launch = 0.6 + 0.4 * spread;
  // Flat themes enlarge marks smaller than a unit, so keep the motes a little smaller there.
  const moteK = flat ? 0.72 : 1;
  fx.field({
    name: 'motes', sprite: 'mote', at: T_IN, count: moteCount, emit: 0.55,
    life: [0.72, 1.24],
    from3d: { shape: 'sphere', at: [0, 0.48 * sporeSize * k, 0], r: scatter },
    from: { shape: 'disc', at: [0, 0.48 * sporeSize * k], r: scatter },
    speed: [0.20 * rise * launch, 0.85 * rise * launch],
    gravity: -0.34 * rise, gravityZ: 0, drag: 0.9, dragZ: 0.9,
    flow: { strength: 0.10 * rise, z: 0.14, scale: 0.6, scroll: 0.7 },
    size: [0.07 * moteSize * k * moteK, 0.14 * moteSize * k * moteK],
    sizeOver: flat
      ? keys([0, 0.35], [0.16, 1], [0.66, 0.86], [0.9, 0.32], [1, 0])
      : keys([0, 0.35], [0.16, 1], [0.7, 0.88], [1, 0.1]),
    alphaOver: flat ? 1 : keys([0, 0], [0.1, 1], [0.62, 0.85], [0.95, 0], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.95,
  });

  // ---- 6. The green light the spore throws on the scene.
  fx.light({
    name: 'light', dur: DURATION, pos: [0, 0.36 * sporeSize * k],
    color: 'primary',
    intensity: u => 1.5 * level(u),
    radius: 2.3 * radius * k + 0.4,
  });

  fx.sound('rise', { at: T_IN, volume: 0.4, pitch: 0.9 });
  fx.sound('chime', { at: T_IN + flare, volume: 0.35, pitch: 1.2 });
  fx.sound('sparkle', { at: T_IN + 0.12, volume: 0.5, pitch: 1.12 });
}

export default defineEffect({
  id: 'nature.spore-lights-up',
  title: 'Spore lights up green',
  category: 'nature',
  use: 'Place on a single fungus spore or button mushroom on the ground when the player finds it and it lights up with a green bioluminescent glow.',
  find: {
    en: ['spore lights up', 'spore lights up green', 'glowing spore', 'bioluminescent spore', 'mushroom spore glow', 'fungal light up'],
    zh: ['孢子亮起绿光', '发光孢子', '孢子变绿', '蘑菇发光', '荧光孢子'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0, 0.55],
  extentMax: 3.35,
  elemental: true,
  kind: 'glow',
  objects: ['spore'],
  params: {
    radius: { default: 1.1, min: 0.65, max: 1.7, about: 'Reach of the green ground pool and soft halo around the spore.' },
    sporeSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the bulb spore standing on the ground.' },
    motes: { default: 90, min: 24, max: 220, about: 'Number of glowing spores that lift off around the bulb.' },
    flare: { default: 0.42, min: 0.2, max: 0.75, about: 'Seconds the spore takes to brighten from dim to full green glow.' },
    rise: { default: 1, min: 0.35, max: 1.9, about: 'How quickly the loose spores lift and drift away from the bulb.' },
    spread: { default: 1, min: 0.35, max: 1.8, about: 'How widely the loose spores scatter around the spore.' },
    ringReach: { default: 1.35, min: 0.7, max: 2.3, about: 'How far the floor ring of green light spreads out from the spore.' },
    moteSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each loose glowing spore.' },
  },
  variants: {
    toxic: {
      about: 'An acid-green bloom: a larger spore throwing many fast, wide spores above a tight ring.',
      colors: ['#b9ff2e', '#4d9a1f', '#f2ff9c'],
      params: { motes: 170, spread: 1.5, rise: 1.45, flare: 0.32, ringReach: 1.1, sporeSize: 1.15 },
    },
    mini: {
      about: 'A small quick blip: a little spore that flashes a compact pool and only a few spores.',
      scale: 0.62,
      params: { motes: 26, radius: 0.7, flare: 0.22, ringReach: 0.75, moteSize: 0.75 },
    },
    moonlit: {
      about: 'A cool teal-blue nightlight: a tall pale spore with a wide, slow pool and few rising spores.',
      colors: ['#7fe6ff', '#3c6cff', '#e8fbff'],
      params: { sporeSize: 1.35, radius: 1.55, rise: 0.5, motes: 55, ringReach: 1.9, flare: 0.65, spread: 1.35 },
    },
    cloud: {
      about: 'A dense spore cloud: a broad bright flare that lifts a thick swarm of glowing spores.',
      colors: ['#7cff6b', '#1f8f5a', '#eaffd0'],
      params: { motes: 210, moteSize: 1.35, spread: 1.7, rise: 1.5, ringReach: 1.6 },
    },
  },
  build,
});
