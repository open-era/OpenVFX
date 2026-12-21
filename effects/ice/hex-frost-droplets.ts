import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dropletCluster, frostSpires, hexFrostFloor } from '../../shapes/hex-frost-droplets.ts';

type Params =
  | 'droplets'
  | 'dropSize'
  | 'reach'
  | 'hexSize'
  | 'frostTime'
  | 'crystals'
  | 'crystalHeight'
  | 'chips'
  | 'motes';

const DURATION = 2.35;
const SPREAD_START = 0.22;
const HOLD = 0.24;
const MELT = 0.5;

export default defineEffect({
  id: 'ice.hex-frost-droplets',
  title: 'Hexagonal frost over droplets',
  category: 'ice',
  use: 'Play on a cold floor or wet pane beaded with water when hexagonal frost should creep out and swallow the droplets.',
  find: {
    en: ['hexagonal frost spreading over droplets', 'frost creeping over water drops', 'hex ice crystal lattice on wet ground', 'riming droplet cluster', 'honeycomb frost bloom'],
    zh: ['六角霜花蔓延水滴', '水滴结霜成六角晶格', '冰晶六边形覆盖水珠', '霜冻爬过水珠'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.0,
  kind: 'creep',
  objects: [],
  params: {
    droplets: { default: 4, min: 2, max: 5, about: 'Number of water droplets the frost spreads across.' },
    dropSize: { default: 0.15, min: 0.1, max: 0.22, about: 'Radius of each water bead in units.' },
    reach: { default: 1.75, min: 1.2, max: 2.45, about: 'Distance the hexagonal frost spreads to.' },
    hexSize: { default: 0.32, min: 0.2, max: 0.46, about: 'Size of each hexagonal frost cell.' },
    frostTime: { default: 1.1, min: 0.55, max: 1.25, about: 'Seconds for the frost front to cross the floor.' },
    crystals: { default: 7, min: 3, max: 8, about: 'Number of ice spires standing up out of the frost.' },
    crystalHeight: { default: 0.38, min: 0.2, max: 0.58, about: 'Height of the standing ice spires.' },
    chips: { default: 26, min: 10, max: 44, about: 'Ice chips thrown off as the droplets freeze.' },
    motes: { default: 70, min: 24, max: 130, about: 'Cold sparkles drifting up over the frost.' },
  },
  variants: {
    deepFreeze: {
      about: 'A broad, slow lattice of thick hex plates climbs over fat droplets and tall spires.',
      params: { droplets: 3, dropSize: 0.2, reach: 2.35, hexSize: 0.42, frostTime: 1.25, crystals: 8, crystalHeight: 0.56, chips: 14, motes: 40 },
      speed: 0.85,
    },
    rimeDust: {
      about: 'Small droplets vanish under a fine fast rime while a dense cloud of cold motes lifts away.',
      colors: ['#dff6ff', '#7ec8f0', '#ffffff'],
      params: { droplets: 5, dropSize: 0.11, reach: 1.4, hexSize: 0.2, frostTime: 0.6, crystals: 4, crystalHeight: 0.24, chips: 40, motes: 125 },
      speed: 1.15,
    },
    glacier: {
      about: 'Two huge beads are buried in glassy blue frost that raises a ring of tall crystal spires.',
      colors: ['#bfe9ff', '#3b7fd4', '#f4fbff'],
      glow: 0.35,
      params: { droplets: 2, dropSize: 0.22, reach: 2.15, hexSize: 0.38, frostTime: 1.2, crystals: 8, crystalHeight: 0.58, chips: 18, motes: 50 },
      parts: { mist: { off: true } },
      speed: 0.9,
    },
    sleet: {
      about: 'A quick bright burst of ice chips skitters across a small sparkling frost.',
      colors: ['#eaf8ff', '#ff8fd0', '#fff3b8'],
      params: { droplets: 4, dropSize: 0.13, reach: 1.5, hexSize: 0.27, frostTime: 0.55, crystals: 5, crystalHeight: 0.28, chips: 44, motes: 100 },
      speed: 1.2,
    },
  },
  build(fx) {
    const { droplets, dropSize, reach, hexSize, frostTime, crystals, crystalHeight, chips, motes } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const count = Math.max(2, Math.min(5, Math.round(droplets)));
    const spreadEnd = SPREAD_START + frostTime;
    const meltStart = spreadEnd + HOLD;
    const meltEnd = meltStart + MELT;
    const quad = (reach + hexSize) * 1.02 * k;
    const cellFrac = (hexSize * k) / quad;
    const frontMax = (reach * k) / quad;
    const phase = fx.rand.next();
    const ring = 0.42 * reach * k;
    const dropStart = SPREAD_START + 0.2 * frostTime;
    const dropEnd = dropStart + 0.46;

    const spread = (u: number): number => {
      const t = u * DURATION;
      if (t <= SPREAD_START) return 0;
      if (t >= spreadEnd) return 1;
      const x = (t - SPREAD_START) / frostTime;
      return 0.4 * x + 0.6 * ease.out(x);
    };
    const melt = (u: number): number => clamp01((u * DURATION - meltStart) / MELT);
    const dropGrow = (u: number): number => {
      const t = u * DURATION;
      if (t >= dropEnd) return 0;
      const rise = clamp01(t / 0.14);
      const pop = ease.out(rise) * (1 + 0.1 * Math.sin(rise * Math.PI));
      const sink = 1 - ease.in(clamp01((t - dropStart) / 0.46));
      return pop * sink;
    };
    const dropFade = (u: number): number => clamp01((dropEnd - u * DURATION) / 0.16);
    const spireGrow = (u: number): number => {
      const rise = clamp01((spread(u) - 0.22) / 0.36);
      const fallen = 1 - ease.in(clamp01((u * DURATION - meltStart) / MELT));
      return ease.out(rise) * fallen;
    };

    // 1. Plump water droplets standing on the cold floor, swelling in and swallowed as the frost reaches them.
    const dropTotal = (ring * 1.16 + dropSize * k * 1.28) / 0.92;
    fx.mesh({
      name: 'droplets', geometry: 'dome', count, pos: [0, 0, 0],
      radius: ring, size: (u) => dropSize * k * dropGrow(u),
      variation: 0.42, alpha: dropFade,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.16,
      fallback: {
        shape: dropletCluster,
        spec: {
          name: 'droplets', space: 'ground', size: (u) => dropTotal * dropGrow(u),
          color: 'primary', color2: 'secondary', color3: 'core', alpha: dropFade, glow: 0.2,
          p: { count, ring: ring / dropTotal, bead: (dropSize * k) / dropTotal, phase },
        },
      },
    });

    // 2. Hexagonal frost lattice creeping outward across the floor over the droplets, then sublimating.
    fx.shape(hexFrostFloor, {
      name: 'frost', space: 'ground', dur: DURATION, size: quad,
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.34,
      alpha: (u) => clamp01((meltEnd - u * DURATION) / 0.16),
      p: {
        front: (u) => frontMax * spread(u),
        cell: cellFrac,
        thick: 0.11,
        melt,
        rim: flat ? 0.35 : 1,
      },
    });

    // 3. Standing ice spires rising from the frost front, tipping inward to vanish as the frost sublimates.
    fx.mesh({
      name: 'spires', geometry: 'spikes', count: Math.round(crystals * fx.intensity),
      pos: [0, 0, 0], radius: (u) => ring * (0.72 + 0.56 * spread(u)),
      size: (u) => crystalHeight * k * spireGrow(u), variation: 0.6,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.85, emissive: 0.34,
      fallback: {
        shape: frostSpires,
        spec: {
          size: reach * k * 1.06,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
          p: {
            count: Math.round(crystals),
            ring: (u) => (ring * (0.72 + 0.56 * spread(u))) / (reach * k * 1.06),
            grow: spireGrow,
            salt: phase,
          },
        },
      },
    });

    // 4. Ice chips shed by the freezing droplets, thrown out in space under real gravity.
    fx.field({
      name: 'chips', sprite: 'shard', count: Math.round(chips * fx.intensity),
      at: SPREAD_START, emit: Math.min(0.7, frostTime * 0.55), life: [0.26, 0.52],
      from3d: { shape: 'sphere', at: [0, 0.07, 0], r: ring * 0.8 },
      speed: [1.1 * k, 2.9 * k], gravity: 5.5, drag: 1.3,
      size: [0.032 * k, 0.07 * k], aspect: [1.3, 2.4], spin: [-5, 5],
      color: ['core', 'accent', 'primary'], sizeOver: (u) => 1 - 0.7 * u * u, alphaOver: (u) => Math.min(1, u * 10) * (1 - u * u), glow: 0.72,
    });

    // 5. Cold motes lifting off the frozen floor and drifting up in the air.
    fx.field({
      name: 'mist', sprite: 'mote', count: Math.round(motes * fx.intensity),
      at: SPREAD_START, emit: Math.min(1.1, frostTime * 0.8), life: [0.65, 1.25],
      from3d: { shape: 'box', at: [0, 0.03, 0], w: reach * k * 1.35, h: 0.06, d: reach * k * 1.35 },
      speed: [0.12 * k, 0.48 * k], gravity: -0.32, drag: 0.9,
      flow: { strength: 0.22, z: 0.34, scale: 0.65, scroll: 1.1 },
      size: [0.03 * k, 0.075 * k], color: ['accent', 'core', 'primary'],
      sizeOver: (u) => 1 - 0.45 * u, alphaOver: (u) => Math.min(1, u * 6) * (1 - u * u), glow: 0.62,
    });

    fx.sound('drip', { volume: 0.22, pitch: 1.25 });
    fx.sound('hiss', { at: SPREAD_START, volume: 0.25, pitch: 1.45 });
    fx.sound('sparkle', { at: Math.max(0.3, meltStart - 0.05), volume: 0.3, pitch: 1.2 });
  },
});
