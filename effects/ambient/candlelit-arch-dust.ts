import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { candleFlame } from '../../shapes/ambient-candles.ts';
import { archBlock, archPier, candleHalo, candlePool, litShaft, waxStub } from '../../shapes/candlelit-arch-dust.ts';

type Params = 'span' | 'pier' | 'dust' | 'grain' | 'drift' | 'flicker' | 'halo' | 'pool' | 'glints';

const PERIOD = 3;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** One builder for the full motion and the reduced-motion (calm) version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, pier, dust, grain, drift, flicker, halo, pool, glints } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Candlelight stays golden in every theme unless a game (or an element) recolours it: then the theme's roles paint it.
  const golden = (part: string): boolean => !fx.look.element && !fx.recoloured(part);

  // Candle flicker: whole harmonics of the period so the loop closes exactly at the seam.
  const fa = TAU * fx.rand.next();
  const fb = TAU * fx.rand.next();
  const fc = TAU * fx.rand.next();
  const amount = flicker * (calm ? 0.22 : 1);
  const flick = (u: number): number => amount * (0.46 * Math.sin(TAU * 3 * u + fa) + 0.32 * Math.sin(TAU * 7 * u + fb) + 0.22 * Math.cos(TAU * 11 * u + fa + fb));
  const warm = (u: number): number => 1 + flick(u);
  const bright = (u: number): number => clamp(0.55 + 0.45 * warm(u), 0.3, 1.5);
  const fl = (u: number): number => flick(u) / Math.max(amount, 0.001);
  const sway = (u: number): number => (calm ? 0.2 : 1) * (0.56 * Math.sin(TAU * 5 * u + fc) + 0.44 * Math.sin(TAU * 9 * u + fa + fc));
  const wag = (u: number): number => (calm ? 0.2 : 1) * (0.5 * Math.sin(TAU * 6 * u + fb + fc) + 0.5 * Math.sin(TAU * 8 * u + fc));

  // Arch geometry: a round crown seated on the floor with two stone piers hugging its feet.
  const R = span;
  const foot = 0.07 * R;
  const topH = foot + R;
  const pierR = 0.22 * pier;
  const waxH = 0.42;
  const wick = waxH + 0.02;
  const flameQ = 0.48;
  const flameY = wick + 0.7 * flameQ;
  const haloY = 0.6;

  const shut = keys([0, 1], [0.45, 1], [0.9, 0]);
  const fadeOut = keys([0, 1], [0.6, 1], [0.95, 0]);
  const softClose = { size: shut, alpha: fadeOut };
  const archClose = { size: keys([0, 1], [0.4, 1], [0.88, 0]) };
  const fieldClose = { size: keys([0, 1], [0.35, 1], [0.9, 0]), alpha: keys([0, 1], [0.6, 1], [0.9, 0]) };

  // 1. The pool of candlelight spilled on the floor.
  const poolW = pool;
  const gPool = golden('pool');
  fx.shape(candlePool, {
    name: 'pool', space: 'ground', pos: [0, 0.02],
    size: [poolW, poolW * 0.5],
    color: gPool ? 'gold' : 'secondary', color2: gPool ? 'gold' : 'accent', color3: gPool ? 'core' : 'primary',
    glow: soft ? 0.22 : 0, p: { flat: flat ? 1 : 0, flare: (u) => 0.9 * fl(u), feather: 0.55, heat: 0.46 },
    close: softClose,
  });

  // 2. Warm lit air under the crown (volumetric box in three.js; the ordinary shape elsewhere).
  const shaftY = topH * 0.48;
  const gShaft = golden('shaft');
  fx.volume({
    name: 'shaft', material: 'fire', fallback: litShaft,
    pos: [0, shaftY], size: [R * 0.55, topH * 0.56], thickness: 0.52,
    density: (u) => (flat ? 0.88 : 0.3 + 0.12 * bright(u)),
    turbulence: 0.5, flow: (u) => 0.22 * (calm ? 0.35 : 1),
    color: gShaft ? 'core' : 'primary', color2: gShaft ? 'gold' : 'accent', color3: gShaft ? 'gold' : 'secondary', glow: soft ? 0.4 : 0,
    p: { flat: flat ? 1 : 0, pulse: (u) => bright(u), core: 0.55 },
    close: softClose,
  });

  // 3-4. The stone piers hugging the foot of the arch.
  const gArch = golden('arch');
  const archRoles = { color: gArch ? 'gold' as const : 'accent' as const, color2: gArch ? 'gold' as const : 'secondary' as const, color3: gArch ? 'core' as const : 'primary' as const };
  const pierFallback = (side: number, x: number) => ({
    name: 'arch', pos: [x, pier * 0.5] as [number, number], size: [pierR * 1.28, pier * 0.5] as [number, number],
    ...archRoles, glow: 0, p: { side, lit: (u: number) => bright(u), taper: 0.04 }, close: archClose,
  });
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'arch', geometry: 'column', pos: [side * span, 0, 0], size: pier, variation: 0, rot: 0, tilt: 0,
      ...archRoles, rim: 0.4, emissive: 0.04,
      fallback: { shape: archPier, spec: pierFallback(side, side * span) }, close: archClose,
    });
  }

  // 5. The round crown: six cut stone voussoirs stood along the semicircle as solid columns.
  const stones = 6;
  const spanA = Math.PI / stones;
  const chord = 2 * R * Math.sin(spanA * 0.5);
  const stoneBase = chord * 1.2;
  for (let i = 0; i < stones; i++) {
    const phi = (i + 0.5) * spanA;
    const jitterS = 1 + 0.07 * (fx.rand.next() - 0.5);
    const L = stoneBase * jitterS;
    const tx = -Math.sin(phi), ty = Math.cos(phi);
    const cx = R * Math.cos(phi), cy = foot + R * Math.sin(phi);
    fx.mesh({
      name: 'arch', geometry: 'column', pos: [cx - tx * L * 0.5, 0, cy - ty * L * 0.5], size: L,
      variation: 0, rot: 0, tilt: -phi,
      ...archRoles, rim: 0.45, emissive: 0.05,
      fallback: {
        shape: archBlock,
        spec: {
          name: 'arch', pos: [cx, cy], rot: phi + Math.PI / 2, size: [L * 0.5, 0.22 * L * 1.15],
          ...archRoles, glow: 0, p: { lit: (u) => bright(u), bias: 0.35 + 0.3 * Math.sin(phi) }, close: archClose,
        },
      },
      close: archClose,
    });
  }

  // 6. The candle stub standing under the arch.
  const gWax = golden('wax');
  const waxRoles = { color: gWax ? 'gold' as const : 'primary' as const, color2: gWax ? 'gold' as const : 'secondary' as const, color3: gWax ? 'core' as const : 'accent' as const };
  fx.mesh({
    name: 'wax', geometry: 'column', pos: [0, 0, 0], size: waxH, variation: 0, rot: 0, tilt: 0,
    ...waxRoles, rim: 0.3, emissive: 0.22,
    fallback: {
      shape: waxStub,
      spec: {
        name: 'wax', pos: [0, waxH * 0.5], size: [0.1, waxH * 0.5], ...waxRoles,
        glow: 0, p: { top: 0.8, lit: (u) => bright(u) }, close: archClose,
      },
    },
    close: archClose,
  });

  // 7. The halo of candle glow around the flame, and the light it throws.
  const haloQ = 0.98 * halo;
  const gHalo = golden('halo');
  fx.shape(candleHalo, {
    name: 'halo', pos: [0, haloY], size: (u) => haloQ * (0.93 + 0.09 * bright(u)),
    color: gHalo ? 'gold' : 'secondary', color2: gHalo ? 'gold' : 'primary', color3: 'core', glow: soft ? 0.55 : 0.15,
    p: { flat: flat ? 1 : 0, power: soft ? 2.1 : 2.5, core: 0.42 },
    alpha: soft ? (u) => 0.42 * bright(u) : 1, close: softClose,
  });
  fx.light({
    name: 'halo', color: gHalo ? 'gold' : 'primary', pos: [0, 0.6], radius: 2.6 * halo,
    intensity: (u) => 0.62 * bright(u) * fx.intensity,
  });

  // 8. The candle flame itself.
  const gFlame = golden('flame');
  fx.shape(candleFlame, {
    name: 'flame', pos: [0, flameY], size: (u) => flameQ * (0.95 + 0.07 * bright(u)),
    color: gFlame ? 'gold' : 'accent', color2: gFlame ? 'gold' : 'primary', color3: 'core', glow: 0.85,
    p: {
      base: -0.7,
      len: (u) => 0.86 * (0.9 + 0.1 * bright(u)),
      wid: (u) => 0.235 * (0.88 + 0.14 * bright(u)),
      lean: (u) => 0.07 * sway(u),
      wag: (u) => 0.14 * wag(u),
      hot: (u) => 0.88 + 0.12 * bright(u),
    },
    close: { size: keys([0, 1], [0.55, 1], [0.95, 0]), p: { len: keys([0, 1], [0.7, 0]), wid: keys([0, 1], [0.5, 0]) } },
  });

  // 9. The golden dust suspended in the volume under the arch (3D box emission, eddies in depth too).
  const dustH = topH * 0.86;
  const dustY = topH * 0.47;
  const dustW = R * 1.5;
  const calmK = calm ? 0.35 : 1;
  const grainK = soft ? 1.55 : 1.3;
  const dSize = grain * grainK;
  const dustRate = Math.max(1, dust * fx.intensity) / 0.875;
  const gDust = golden('dust');
  fx.field({
    name: 'dust', sprite: 'mote', rate: dustRate, life: [0.75, 1.0],
    from: { shape: 'box', at: [0, dustY], w: dustW, h: dustH },
    from3d: { shape: 'box', at: [0, dustY, 0], w: dustW, h: dustH, d: 1.45 },
    dir: Math.PI / 2, spread: TAU, tilt: 0,
    speed: [0.015 * drift * calmK, 0.09 * drift * calmK],
    gravity: -0.055 * (calm ? 0.55 : 1), drag: 0.85, dragZ: 1.1,
    flow: { strength: 0.15 * drift * calmK, scale: 0.48, scroll: 0.75 * drift * calmK, z: 0.14 * drift * calmK },
    size: [0.45 * dSize, dSize],
    sizeOver: keys([0, 0], [0.14, 1], [0.78, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.82], [1, 0]),
    color: gDust ? ['core', 'gold', 'gold', 'gold'] : ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.92 : 0.3,
    close: fieldClose,
  });

  // 10. Brighter twinkling motes clustered in the warm air around the flame.
  const glintR = Math.min(R * 0.55, topH * 0.34);
  const glintY = 0.16 + glintR + 0.05;
  const glintSize = grain * (soft ? 2.0 : 1.45);
  const gGlints = golden('glints');
  fx.field({
    name: 'glints', sprite: 'mote', rate: Math.max(0, glints) * fx.intensity / 0.75, life: [0.5, 1.0],
    from: { shape: 'disc', at: [0, glintY], r: glintR },
    from3d: { shape: 'sphere', at: [0, glintY, 0], r: glintR },
    speed: [0.015 * drift * calmK, 0.08 * drift * calmK],
    gravity: -0.05 * (calm ? 0.55 : 1), drag: 0.9, dragZ: 1.1,
    flow: { strength: 0.18 * drift * calmK, scale: 0.42, scroll: 0.85 * drift * calmK, z: 0.12 * drift * calmK },
    size: [0.45 * glintSize, glintSize],
    sizeOver: keys([0, 0], [0.18, 1], [0.5, 0.72], [0.78, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.44, 0.4], [0.7, 1], [1, 0]),
    color: gGlints ? ['core', 'gold', 'gold'] : ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.42,
    close: fieldClose,
  });

  fx.sound('fire', { loop: true, volume: 0.12 * (calm ? 0.75 : 1), pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.candlelit-arch-dust',
  title: 'Golden candlelight dust under an arch',
  category: 'ambient',
  use: 'Place a small round stone arch with a candle at its foot when warm flickering candlelight should fill the archway with slowly drifting golden dust.',
  find: {
    en: ['dusty golden candlelight under arch', 'candlelit archway dust', 'flickering candle glow dust motes', 'golden dust in candlelight under an arch', 'dusty stone arch candle'],
    zh: ['拱门下金色烛光尘埃', '烛光里的浮尘', '拱门下摇曳的烛光', '金色尘埃烛火'],
  },
  events: ['fire.burn', 'ambient.dust'],
  timing: 'loop', duration: PERIOD, attack: 0, release: 0.7,
  center: [0, 0.75], extent: 1.8, extentMax: 2.35,
  kind: 'motes', objects: ['arch', 'wax'], elemental: true,
  params: {
    span: { default: 1.35, min: 1.1, max: 1.75, about: 'Half-width of the round arch, which also sets the crown radius.' },
    pier: { default: 0.6, min: 0.38, max: 0.7, about: 'Height of the stone piers hugging the foot of the arch.' },
    dust: { default: 300, min: 90, max: 560, about: 'Number of golden dust motes hanging in the air under the arch.' },
    grain: { default: 0.055, min: 0.032, max: 0.08, about: 'Size of the largest drifting motes and twinkles.' },
    drift: { default: 1, min: 0.3, max: 2, about: 'Speed of the slow eddies that carry the dust about.' },
    flicker: { default: 0.62, min: 0.12, max: 0.95, about: 'Depth of the candle flicker in its glow, flame, pool and light.' },
    halo: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the warm halo and the light the candle throws.' },
    pool: { default: 1.55, min: 1.0, max: 2.2, about: 'Half-width of the pool of golden light spilled on the floor.' },
    glints: { default: 38, min: 0, max: 90, about: 'Brighter twinkling motes around the flame; 0 for none.' },
  },
  variants: {
    gilded: {
      about: 'A broad golden arch with a rich warm halo and a thick drift of fine dust.',
      colors: ['#ffcf5e', '#b56a1e', '#fff0b0', '#fffbe6'],
      params: { span: 1.6, pier: 0.68, dust: 440, grain: 0.056, halo: 1.32, pool: 1.95, glints: 58 },
    },
    steady: {
      about: 'A sheltered, calm candle that barely flickers while sparse dust hangs still in its light.',
      params: { flicker: 0.14, drift: 0.42, dust: 150, glints: 14, halo: 0.85, pool: 1.25 }, speed: 0.85,
    },
    draughty: {
      about: 'A draughty archway where the flame gutters and the dust is whipped into quick, wide eddies.',
      params: { flicker: 0.92, drift: 1.9, dust: 360, glints: 74, grain: 0.044 }, speed: 1.15,
    },
    spirit: {
      about: 'A cold blue spirit candle lighting the arch with pale ghostly dust instead of golden warmth.',
      colors: ['#bfe9ff', '#4c6cff', '#e9f8ff', '#ffffff'],
      params: { flicker: 0.72, halo: 1.2, pool: 1.5, glints: 46 }, speed: 0.9,
    },
    votive: {
      about: 'A tiny votive candle under a low narrow arch with only a few motes and a small pool of light.',
      params: { span: 1.12, pier: 0.4, dust: 110, grain: 0.032, halo: 0.66, pool: 1.04, glints: 16 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
