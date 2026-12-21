import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { condensationBands, condensationBeads, condensationHaze } from '../../shapes/condensation-wobble.ts';

type Params = 'wobble' | 'bands' | 'bandWidth' | 'beads' | 'beadSize' | 'drips' | 'glints' | 'wobbleRate';

/** Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
const RELEASE = 0.5;

/** Clean solid closing curve over the release: everything has shrunk shut and gone by e = 0.72. */
function closeShut(e: number): number {
  if (e >= 0.72) return 0;
  return 1 - ease.inOut(e / 0.72);
}

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { wobble, bands, bandWidth, beads, beadSize, drips, glints, wobbleRate } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const wob = wobble * (calm ? 0.35 : 1);
  const rate = Math.round(wobbleRate);
  const bandCount = Math.round(bands);
  const beadCells = Math.round(beads);
  const dripRate = drips * (calm ? 0.4 : 1) * fx.intensity;
  const glintRate = glints * (calm ? 0.4 : 1) * fx.intensity;
  const close = { size: closeShut, alpha: closeShut };

  // 1. Soft pink light pool diffused through the condensation mist, with its scene light.
  fx.shape(condensationHaze, {
    name: 'pinkGlow',
    pos: [0, 0],
    size: [2.2 * k, 2.1 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.95 : 0.2,
    p: { radius: 0.64, wobble: wob * 0.7, glow: soft ? 0.88 : 1 },
    close,
  });
  fx.light({
    name: 'pinkGlow',
    pos: [0, 0],
    color: 'primary',
    radius: 2.6 * k,
    intensity: (u) => (0.55 + 0.16 * Math.sin(u * Math.PI * 2 * rate + 0.6)) * (calm ? 0.7 : 1),
    close: { alpha: closeShut },
  });

  // 2. Wobbling bands of refracted pink light crossing the condensation.
  fx.shape(condensationBands, {
    name: 'wobbleLight',
    pos: [0, 0],
    size: [2.12 * k, 1.95 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.95 : 0.25,
    p: { bands: bandCount, thickness: bandWidth, wobble: wob, rate, glow: 0.9 },
    close,
  });

  // 3. The beaded condensation surface the light wobbles on: jittered beads ...
  fx.shape(condensationBeads, {
    name: 'condensation',
    pos: [0, 0],
    size: [2.2 * k, 2.05 * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.85 : 0.15,
    p: { beads: beadCells, beadSize, wobble: wob, rate, glow: 0.8 },
    close,
  });
  // ... and droplets sliding slowly down the glass under real gravity.
  fx.sprites({
    name: 'condensation',
    sprite: 'mote',
    rate: dripRate,
    life: 1,
    from: { shape: 'box', w: 3.0, h: 2.3 },
    speed: 0,
    gravity: 1.6,
    drag: 3.5,
    size: [0.055, 0.095],
    aspect: [1.0, 1.35],
    rot: 'velocity',
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.16, 0.36),
    glow: 0.85,
    close,
  });

  // 4. Twinkling pink glints on the bead crowns.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glintRate,
    life: 1,
    from: { shape: 'box', w: 3.1, h: 2.7 },
    speed: 0,
    size: [0.075, 0.16],
    aspect: [1.0, 1.12],
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.18, 0.34),
    glow: 1,
    close,
  });

  fx.sound('shimmer', { loop: true, volume: 0.34 });
  fx.sound('drip', { at: 0.75, volume: 0.2 });
}

export default defineEffect({
  id: 'light.condensation-wobble',
  title: 'Pink light on condensation',
  category: 'light',
  use: 'A wobbling pool of pink light trembles through beaded condensation on a pane, with gleaming beads and slow running droplets. Place it over a fogged window or cold glass and stop it when the mist clears.',
  find: {
    en: [
      'pink light wobble on condensation',
      'pink light on condensation',
      'condensation light wobble',
      'wobbling light on beaded glass',
      'pink glow condensation',
      'fogged glass light wobble',
      'wet window shimmer',
      'condensation droplets glow',
    ],
    zh: ['粉光冷凝晃动', '冷凝水珠粉光', '玻璃冷凝水光', '水雾粉光晃动', '凝结水珠灯光'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.2,
  elemental: true,
  kind: 'shimmer',
  objects: ['condensation'],
  params: {
    wobble: { default: 0.9, min: 0.2, max: 1.6, about: 'How strongly the refracted light bands and beads ripple and waver across the glass.' },
    bands: { default: 4, min: 2, max: 7, about: 'How many wavy pink light bands cross the condensation; rounded to a whole number.' },
    bandWidth: { default: 0.8, min: 0.3, max: 1.2, about: 'Thickness of each wavy light band from thin luminous lines to broad ribbons.' },
    beads: { default: 7, min: 4, max: 11, about: 'How many bead cells of condensation span the glass; rounded to a whole number.' },
    beadSize: { default: 0.62, min: 0.28, max: 0.9, about: 'Size of each condensation bead inside its cell, from tiny specks to fat drops.' },
    drips: { default: 10, min: 3, max: 24, about: 'Sliding condensation droplets released down the glass per second.' },
    glints: { default: 14, min: 4, max: 28, about: 'Twinkling pink glints sparking on the bead crowns per second.' },
    wobbleRate: { default: 1, min: 1, max: 3, about: 'How many wobble cycles the light completes each period; rounded to a whole number.' },
  },
  variants: {
    roseMist: {
      about: 'Blush-pink light rippling slowly through dense, fat rose condensation beads.',
      colors: ['#ff4fa8', '#7a1d52', '#ffe2f0'],
      params: { wobble: 0.55, bandWidth: 0.95, beads: 9, beadSize: 0.68, glints: 18 },
    },
    icyGlass: {
      about: 'Cool silver-blue light wavering across a cold, heavily beaded pane.',
      colors: ['#58c8ff', '#1c4a86', '#e6fbff'],
      params: { wobble: 0.5, bands: 5, bandWidth: 0.55, beads: 8, drips: 18, glints: 16 },
    },
    rapidMagenta: {
      about: 'Restless magenta light fluttering in quick narrow bands across the glass.',
      colors: ['#ff2f8f', '#5a1038', '#ffd0e8'],
      params: { wobble: 1.35, bands: 6, bandWidth: 0.45, wobbleRate: 3, glints: 22, drips: 14 },
    },
    heavyRun: {
      about: 'Thick warm light over fat beads with many heavy running droplets and few glints.',
      colors: ['#ff9a4d', '#6b2a12', '#ffe9c4'],
      params: { wobble: 0.9, bands: 3, bandWidth: 1.1, beads: 5, beadSize: 0.85, drips: 24, glints: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
