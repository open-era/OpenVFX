import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { saltCracks, saltCrust, saltCrystals, saltSlab } from '../../shapes/salt-crust-spread.ts';

type Params =
  | 'radius' | 'arms' | 'crackWidth' | 'branches' | 'crustSpread' | 'spreadTime'
  | 'crystals' | 'crystalSize' | 'grit' | 'glints' | 'glintSize' | 'sweep';

const DURATION = 2.8;
/** Seconds the fissures take to race out from the centre. */
const OPEN = 0.55;
/** Seconds before the salt crust starts to spread out from the cracks. */
const START = 0.16;
/** Seconds the crust starts to recede back toward the cracks. */
const HOLD = 2.0;
/** Seconds the crust takes to recede. */
const RECEDE = 0.5;
/** Seconds after the hold that the fissures start to close from their tips inward. */
const CLOSE_LAG = 0.12;
/** Seconds the fissures take to close. */
const CLOSE = 0.58;
/** Seconds the slab starts fading away. */
const SLAB_FADE = 2.32;
/** Seconds the slab takes to fade. */
const SLAB_OUT = 0.42;
/** Seconds the shapes start their final fade, so nothing pops off on the last frame. */
const OUT_FADE = 2.5;
/** Seconds the shapes take to fade out completely. */
const OUT_TIME = 0.24;

function make(fx: Fx<Params>): void {
  const {
    radius, arms, crackWidth, branches, crustSpread, spreadTime,
    crystals, crystalSize, grit, glints, glintSize, sweep,
  } = fx.p;
  const R = radius;
  const n = Math.max(3, Math.round(arms));
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const tOf = (u: number): number => u * DURATION;

  // Shared progress curves: the fissures open, the crust spreads out from them, then the crust recedes
  // into the cracks and the cracks close.
  const reach = (u: number): number => {
    const t = tOf(u);
    const open = ease.outCubic(clamp01(t / OPEN));
    const close = 1 - ease.inOut(clamp01((t - (HOLD + CLOSE_LAG)) / CLOSE));
    return open * close;
  };
  const growOf = (t: number): number => {
    const x = clamp01((t - START) / Math.max(0.05, spreadTime));
    return 0.32 * x + 0.68 * ease.outCubic(x);
  };
  const recOf = (t: number): number => 1 - ease.inOut(clamp01((t - HOLD) / RECEDE));
  const front = (u: number): number => crustSpread * growOf(tOf(u)) * recOf(tOf(u));
  const sweepPos = (u: number): number => clamp01((tOf(u) - 0.5) / 1.45);
  const out = (u: number): number => 1 - ease.inOut(clamp01((tOf(u) - OUT_FADE) / OUT_TIME));

  // ---- 1. The weathered flagstone the fissures and salt sit on, fading cleanly away at the end.
  fx.shape(saltSlab, {
    name: 'slab', space: 'ground', dur: DURATION, size: R,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: (u) => 1 - ease.inOut(clamp01((tOf(u) - SLAB_FADE) / SLAB_OUT)),
    p: { rim: 0.105, grain: grit, patch: 0.86 },
  });

  // ---- 2. The crust of small salt crystals spreading outward from the fissures, with a moving band of glints.
  fx.shape(saltCrust, {
    name: 'crust', space: 'ground', dur: DURATION, size: R,
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.08 : 0.04,
    alpha: out,
    p: {
      arms: n, reach, front, jag: 1, forks: branches, phase, grain: grit,
      sweepPos, glint: sweep, twinkle: 0.5,
    },
  });

  // ---- 3. Dark fissures over the crust, ringed by ragged bright salt crystals so the cracks stay the spine.
  fx.shape(saltCracks, {
    name: 'cracks', space: 'ground', dur: DURATION, size: R,
    color: 'secondary', color2: 'core', color3: 'accent', glow: soft ? 0.12 : 0.04,
    alpha: out,
    p: { arms: n, reach, width: crackWidth, jag: 1, forks: branches, phase, lining: 1 },
  });

  // ---- 4. Chunkier salt crystals sprouting along both lips of each fissure as the crack passes them.
  fx.shape(saltCrystals, {
    name: 'crystals', space: 'ground', dur: DURATION, size: R,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.1 : 0.05,
    alpha: out,
    p: { arms: n, reach, jag: 1, phase, density: crystals, size: crystalSize },
  });

  // ---- 5. Bright glints flashing across the forming crust.
  fx.sprites({
    name: 'glints', space: 'ground', sprite: 'flare', at: 0.5, emit: 1.3,
    count: Math.max(4, Math.round(glints * fx.intensity)), life: [0.32, 0.6],
    from: { shape: 'disc', r: R * 0.66 },
    speed: [0.03, 0.3], drag: 1.8,
    size: [glintSize * 0.55, glintSize * 1.25],
    sizeOver: keys([0, 0.25], [0.28, 1], [0.78, 0.85], [1, 0.12]),
    rot: [0, Math.PI * 2],
    color: ['core', 'accent'],
    alphaOver: keys([0, 0], [0.18, 1], [0.42, 0.2], [0.62, 0.95], [0.82, 0.3], [1, 0]),
    glow: soft ? 1 : 0.35,
  });

  // ---- 6. Loose salt grains hopping outward over the crust as it forms.
  fx.sprites({
    name: 'grains', space: 'ground', sprite: 'shard', at: 0.12, emit: Math.min(1.35, spreadTime + 0.2),
    count: Math.max(6, Math.round(26 * k)), life: [0.34, 0.7],
    from: { shape: 'disc', r: R * 0.5 },
    speed: [0.2, 0.95], drag: 2.4,
    size: [0.032, 0.062], aspect: [1.15, 1.85],
    sizeOver: keys([0, 0.25], [0.16, 1], [0.75, 0.85], [1, 0.2]),
    rot: [0, Math.PI * 2], spin: [-4, 4],
    color: ['accent', 'primary', 'core'],
    alphaOver: keys([0, 0], [0.12, 1], [0.72, 1], [1, 0]),
    glow: soft ? 0.5 : 0.12,
  });

  // ---- 7. A small ground light that follows the crust and goes out with it.
  fx.light({
    name: 'crust', color: 'primary', radius: R * 1.9,
    intensity: (u) => {
      const t = tOf(u);
      const live = 1 - ease.inOut(clamp01((t - SLAB_FADE) / SLAB_OUT));
      return live * (0.22 + 0.78 * growOf(t) * recOf(t));
    },
  });

  // ---- 8. A dry crack and a sparkling shimmer as the salt blooms.
  if (!flat) fx.feel({ at: 0.02, shake: 0.05 });
  fx.sound('charge', { at: 0, pitch: 1.5, volume: 0.32 });
  fx.sound('sparkle', { at: 0.34, pitch: 1.5, volume: 0.5 });
  fx.sound('sparkle', { at: Math.min(1.5, 0.36 + spreadTime * 0.6), pitch: 1.3, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.salt-crust-spread',
  title: 'Salt crust spreading from cracks',
  category: 'earth',
  use: 'Play on cracked ground, stone, salted meat or a worn wall as a crust of small salt crystals blooms outward from the fissures and glints in the light.',
  find: {
    en: [
      'salt crystals spreading from cracks', 'salt crust creeping over cracked ground', 'salt bloom along fissures',
      'brine crystals in cracks', 'cracked salt flat', 'salt efflorescence', 'salt crystals on ham',
    ],
    zh: ['盐晶从裂缝蔓延', '裂缝长出盐晶', '盐壳蔓延', '盐霜裂纹', '盐水结晶', '干裂盐地'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['slab'],
  elemental: true,
  params: {
    radius: { default: 1.7, min: 1.2, max: 2.2, about: 'Half-size of the cracked slab and the crack network.' },
    arms: { default: 6, min: 4, max: 9, about: 'Number of main cracks radiating from the centre.' },
    crackWidth: { default: 0.045, min: 0.02, max: 0.07, about: 'Width of the dark fissures as a share of the slab half-size.' },
    branches: { default: 1, min: 0.3, max: 1.6, about: 'Length of the forks branching off each main crack.' },
    crustSpread: { default: 0.36, min: 0.18, max: 0.52, about: 'How far the salt crust spreads outward from the cracks, as a share of the slab half-size.' },
    spreadTime: { default: 1.05, min: 0.6, max: 1.7, about: 'Seconds the crust takes to spread out to its full width.' },
    crystals: { default: 1, min: 0.5, max: 1.8, about: 'How many chunky salt crystals cluster along the crack lips.' },
    crystalSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of those salt crystals.' },
    grit: { default: 1, min: 0.7, max: 1.5, about: 'Coarseness of the crystal grains in the crust and the slab speckles.' },
    glints: { default: 28, min: 8, max: 56, about: 'Number of bright glints flashing across the crust.' },
    glintSize: { default: 0.09, min: 0.05, max: 0.15, about: 'Size of each glint in units.' },
    sweep: { default: 0.55, min: 0, max: 1, about: 'Brightness of the band of highlights sweeping over the crust; 0 for none.' },
  },
  variants: {
    glintingCrust: {
      about: 'A salt crust over warm cured ham, glinting under a broad sweep of highlights; pick for salt crystals glinting on ham.',
      colors: ['#e08c7e', '#8a3a44', '#ffd9ac', '#fff7ec'],
      params: {
        crustSpread: 0.46, arms: 5, crackWidth: 0.026, branches: 0.7, spreadTime: 1.15,
        crystals: 0.9, crystalSize: 0.95, grit: 1.15, glints: 44, glintSize: 0.11, sweep: 1,
      },
      speed: 0.92,
    },
    rockSalt: {
      about: 'Coarse, chunky rock-salt crystals crowded along wide cracks on a pale grey slab.',
      colors: ['#b8c4cc', '#4b5560', '#f2f7fa', '#ffffff'],
      params: {
        arms: 5, crackWidth: 0.066, branches: 0.6, crustSpread: 0.22, spreadTime: 0.8,
        crystals: 1.6, crystalSize: 1.35, grit: 0.72, glints: 16, glintSize: 0.12, sweep: 0.3,
      },
      speed: 1.15,
    },
    fineDusting: {
      about: 'A quick, delicate salt bloom of tiny grains and many small glints.',
      params: {
        arms: 7, crackWidth: 0.026, branches: 1.4, crustSpread: 0.46, spreadTime: 0.72,
        crystals: 0.7, crystalSize: 0.72, grit: 1.4, glints: 52, glintSize: 0.065, sweep: 0.75,
      },
      speed: 1.2,
    },
    deepFissure: {
      about: 'Few wide, deep cracks on a dark slate slab with salt packed tight along their lips and scarce glints.',
      colors: ['#5f7386', '#1c2836', '#f4e6c8', '#fffaf0'],
      params: {
        radius: 2.0, arms: 4, crackWidth: 0.07, branches: 1.5, crustSpread: 0.2, spreadTime: 1.5,
        crystals: 1.1, crystalSize: 1.15, grit: 0.85, glints: 12, glintSize: 0.07, sweep: 0.25,
      },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx);
  },
});
