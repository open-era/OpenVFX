import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { submergedDisc } from '../../shapes/submerged-disc.ts';

type Controls = 'radius' | 'tilt' | 'distortion' | 'bands' | 'rim' | 'reach' | 'current';

function surface(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, tilt, distortion, bands, rim, reach, current } = fx.p as Record<Controls, number>;
    const phase = TAU * fx.rand.next();
    const span = radius * Math.sqrt(fx.intensity) / 0.635;
    const size = [span, span * tilt] as const;
    const close = { size: keys([0, 1], [0.2, 0.94], [0.66, 0.24], [0.84, 0]) };
    // The current accelerates and relaxes over a cycle without changing the loop's end phase.
    const tide = (u: number) => calm ? 0.12 * Math.sin(TAU * u) : TAU * u + current * Math.sin(TAU * u + phase);
    const water = { phase, tide, bands, bend: distortion * (calm ? 0.48 : 1), lip: rim, reach };
    fx.shape(submergedDisc, {
      name: 'disc', space: 'ground', size, close, color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...water, pass: 0 }, glow: 0.14,
    });
    fx.shape(submergedDisc, {
      name: 'reflections', space: 'ground', size, close, color: 'core', color2: 'accent', color3: 'primary',
      p: { ...water, pass: 1 }, glow: 0.48,
    });
    fx.shape(submergedDisc, {
      name: 'ripples', space: 'ground', size, close, color: 'accent', color2: 'secondary', color3: 'primary',
      p: { ...water, pass: 2 }, glow: 0.32,
    });
    fx.sound('rain', { loop: true, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'water.submerged-disc',
  title: 'Rippling underwater disc',
  category: 'water',
  kind: 'lightcast',
  objects: [],
  use: 'Place at the centre of a shallow pool to cast a pale round patch of light on the bottom beneath moving water.',
  find: {
    en: ['rippling pale disc underwater', 'submerged disk of light', 'moonlit pool bottom', 'underwater light ripples', 'wavering circle beneath water'],
    zh: ['水下波动的淡色光盘', '池底光斑', '水波折射', '水下圆形光晕', '水底月光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.6, extent: 1.92, extentMax: 2.76, elemental: true,
  params: {
    radius: { default: 1.22, min: 0.75, max: 1.75, about: 'Radius of the light before water bends its edge.' },
    tilt: { default: 0.81, min: 0.52, max: 1, about: 'Apparent depth of the pool from a low angle to overhead.' },
    distortion: { default: 0.95, min: 0.22, max: 1.48, about: 'How far the crossing currents shear the outline.' },
    bands: { default: 4.2, min: 2, max: 7, about: 'Number of reflected wave crests per half field.' },
    rim: { default: 0.052, min: 0.031, max: 0.075, about: 'Thickness of the bright lip and the two broken wavelets.' },
    reach: { default: 0.235, min: 0.15, max: 0.275, about: 'Spacing of the outer ripples away from the light.' },
    current: { default: 0.42, min: 0.05, max: 0.72, about: 'How much the current quickens and slows during each swell.' },
  },
  variants: {
    moonPool: { about: 'A wide, still pool with silvery moonlight and broad slow reflections.', colors: ['#87bde3', '#435b9e', '#acdeff', '#f2ffff'], speed: 0.55, params: { radius: 1.56, tilt: 0.98, bands: 2.5, distortion: 0.35 } },
    reef: { about: 'A close patch of turquoise light trembling over a shallow reef.', colors: ['#2adbc9', '#15658e', '#abfcca', '#fffee5'], speed: 1.35, params: { radius: 0.94, bands: 6.6, distortion: 1.4, current: 0.68 } },
    lowSun: { about: 'A foreshortened gold reflection for a pool seen from the bank at sunset.', colors: ['#ffb060', '#b45873', '#ffe48b', '#fff9da'], params: { tilt: 0.54, rim: 0.071, reach: 0.27, bands: 3.3 } },
    coralMirror: { about: 'A glowing coral reef mirrored across a still surface in rose, teal and gold.', colors: ['#ff5a5f', '#0a9396', '#ffd447', '#ffb3a7'], speed: 0.8, glow: 1.15, params: { radius: 1.38, tilt: 0.66, distortion: 0.78, bands: 5.4, rim: 0.062, reach: 0.26, current: 0.22 } },
  },
  build: surface(false),
  reduced: surface(true),
});
