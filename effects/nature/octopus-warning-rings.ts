import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { octopusFlare, octopusMantle, octopusWarningRings } from '../../shapes/octopus-warning-rings.ts';

/** Seconds the display takes: a whole number of drawings at 15 and 12 drawings a second. */
const DURATION = 2;

/** Smooth 0..1 ramp, clamped. */
const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'nature.octopus-warning-rings',
  title: 'Octopus warning rings',
  category: 'nature',
  kind: 'rings',
  objects: ['mantle'],
  use: 'A blue-ringed octopus flashes its warning display: neon rings ignite in a wave across the mantle, burst into a flare and fade. Play it on a creature lying on the ground.',
  find: {
    en: ['octopus', 'warning rings', 'blue-ringed octopus', 'blue rings', 'neon blue rings', 'warning flare', 'creature warning', 'species display'],
    zh: ['章鱼', '蓝环章鱼', '警示光环', '霓虹蓝环', '蓝色预警', '光环闪烁'],
  },
  events: ['enemy.alert', 'attack.warning'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.3,
  params: {
    radius: { default: 1.35, min: 0.9, max: 1.8, about: 'Half-size of the octopus mantle in units.' },
    rings: { default: 6, min: 4, max: 8, about: 'Warning rings across the skin; rounded to a whole number.' },
    ringSize: { default: 0.46, min: 0.3, max: 0.54, about: 'Size of each warning ring.' },
    spread: { default: 0.54, min: 0.36, max: 0.62, about: 'How far the ring pattern reaches out from the centre of the mantle.' },
    pulses: { default: 2, min: 1, max: 3, about: 'Ignition waves over the play.' },
    flare: { default: 1, min: 0.4, max: 1.8, about: 'Brightness and size of the central flare and ring glow.' },
    motes: { default: 28, min: 0, max: 52, about: 'Luminous droplets lifting off the skin; 0 for none.' },
    ripple: { default: 0.08, min: 0.04, max: 0.16, about: 'Thickness of the warning ripples spreading off the mantle.' },
    swell: { default: 0.08, min: 0, max: 0.2, about: 'How much the mantle swells as each wave crosses it; 0 for none.' },
  },
  variants: {
    rapid: {
      about: 'A rapid warning blink: tighter rings firing three quick waves in half the time.',
      speed: 1.5,
      params: { pulses: 3, flare: 0.9, ringSize: 0.4, motes: 38 },
    },
    deep: {
      about: 'A deep-sea display: big electric rings over near-black skin, a huge flare and no motes.',
      colors: ['#00e0ff', '#03172e', '#0a3f66', '#e8fbff'],
      glow: 1.35,
      params: { rings: 8, ringSize: 0.5, spread: 0.58, flare: 1.5, motes: 0, swell: 0.14, ripple: 0.14 },
    },
    elder: {
      about: 'A great slow giant: a vast mantle swelling through long, lazily spreading waves.',
      scale: 1.25,
      glow: 1.25,
      params: { radius: 1.7, pulses: 1, ringSize: 0.52, swell: 0.2, flare: 1.3, motes: 34, ripple: 0.16 },
    },
    ember: {
      about: 'The warning turned hot: crimson and gold rings flaring over a scorched mantle.',
      colors: ['#ff3a1f', '#2a0b06', '#b0501a', '#fff0a8'],
      glow: 1.2,
      speed: 1.1,
      params: { rings: 5, ringSize: 0.5, flare: 1.6, pulses: 3, motes: 40, swell: 0.12 },
    },
    mini: {
      about: 'A small quick version for a little creature, with fewer rings and no motes.',
      scale: 0.7,
      params: { radius: 1, rings: 4, ringSize: 0.36, motes: 0, flare: 0.8, pulses: 2, swell: 0.05 },
    },
  },
  build(fx) {
    const { radius, rings, ringSize, spread, pulses, flare, motes, ripple, swell } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const ringCount = Math.max(3, Math.min(8, Math.round(rings)));
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const seed = fx.rand.next();
    // One quad half-size shared by the mantle, the rings and the flare, so their coordinates line up in space.
    const half = R * 1.2;

    // Ignition wave, matching the wave in the ring shape: it rises for 0.16 of a cycle, then falls to 0.58.
    const pulseAt = (u: number, lag: number): number => {
      const raw = u * pulses + 0.08 - lag;
      const cyc = raw - Math.floor(raw);
      const rise = smooth(cyc / 0.16);
      const fall = cyc < 0.2 ? 1 : smooth(1 - (cyc - 0.2) / 0.38);
      return rise * fall;
    };
    const mantFlash = (u: number): number => pulseAt(u, 0.06);
    const flarePower = (u: number): number => 1.1 * flare * pulseAt(u, 0.1);
    const lightPower = (u: number): number => {
      const tail = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
      return (0.15 + 2 * pulseAt(u, 0.1)) * flare * tail;
    };

    // ---- 1. The octopus mantle: the fleshy body the warning runs across, lying on the ground.
    fx.shape(octopusMantle, {
      name: 'mantle',
      space: 'ground',
      size: half,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.15 : 0.06,
      alpha: keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]),
      p: { swell, flash: mantFlash, phase: seed },
    });

    // ---- 2. The warning rings flashing across the skin, igniting in a wave from the centre out.
    fx.shape(octopusWarningRings, {
      name: 'rings',
      space: 'ground',
      size: half,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.55 : 0.1,
      alpha: keys([0, 1], [0.86, 1], [0.98, 0], [1, 0]),
      p: { rings: ringCount, ringSize, spread, pulses, flare, phase: seed, solid: flat ? 1 : 0 },
    });

    // ---- 3. The central flare bursting out of the mantle as each wave leaves the centre.
    fx.shape(octopusFlare, {
      name: 'flare',
      space: 'ground',
      size: half,
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: soft ? 0.85 : 0.16,
      p: { power: flarePower, rays: 10, rayLen: 0.62 },
    });
    fx.light({ name: 'flare', color: 'primary', intensity: lightPower, radius: R * 2.6 });

    // ---- 4. Warning ripples spreading outward across the ground off the mantle.
    for (const [at, dur] of [[0.08, 0.85], [0.58, 0.8]] as const) {
      fx.shape(ring, {
        name: 'ripple',
        space: 'ground',
        at,
        dur,
        size: R * 1.65,
        color: 'primary',
        color2: 'core',
        glow: soft ? 0.55 : 0.12,
        alpha: keys([0, 0], [0.12, 0.9], [0.6, 0.8], [0.92, 0], [1, 0]),
        p: { radius: ramp(0.2, 0.95, ease.outCubic), width: (u) => ripple * (1 - 0.75 * u) * (0.8 + 0.2 * flare), bloom: 0.8 },
      });
    }
    // ---- 5. Luminous droplets lifting off the skin in 3D as the warning flashes.
    fx.field({
      name: 'motes',
      sprite: 'mote',
      at: 0.05,
      emit: 0.42,
      count: Math.round(motes * fx.intensity),
      life: [0.45, 0.85],
      from3d: { shape: 'sphere', r: R * 0.62, at: [0, 0, 0.16] },
      dir: Math.PI / 2,
      spread: 2.4,
      tilt: 0.5,
      speed: [0.6 * R, 1.7 * R],
      gravity: -0.5,
      drag: 1.8,
      dragZ: 1.8,
      size: [0.075 * k, 0.145 * k],
      aspect: [1, 1.5],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fade(0.12, 0.5),
      sizeOver: fall(0.4),
      glow: 0.95,
    });

    fx.sound('shimmer', { at: 0.05, volume: 0.8 });
    fx.sound('sparkle', { at: 0.55, volume: 0.6 });
    fx.feel({ at: 0.2, shake: 0.1, zoom: 0.03 });
  },
});
