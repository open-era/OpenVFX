import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { streetSpectrum } from '../../shapes/street-spectrum.ts';

type Controls = 'width' | 'length' | 'perspective' | 'waves' | 'spread' | 'curl' | 'speed' | 'dashes';

function street(fx: Fx<Controls>, calm: boolean) {
  const { width, length, perspective, waves, spread, curl, speed, dashes } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const p = {
    perspective, waves, spread, curl, dashes,
    travel: (u: number) => phase + (calm ? 0 : u * Math.round(speed)),
    sway: (u: number) => TAU * (phase + (calm ? 0 : u)),
  };
  const size = [width * k, length * k] as const;
  // Keep every stripe in place as the reduced-motion road clears from the near end.
  const close = calm
    ? { p: { visible: keys([0, 1], [0.78, 0]) } }
    : { size: keys([0, 1], [0.22, 0.68], [0.52, 0.12], [0.7, 0]) };
  fx.shape(streetSpectrum, {
    name: 'asphalt', space: 'ground', size, close, color: 'secondary', color2: 'primary', glow: 0,
    p: { ...p, pass: 0 },
  });
  // A low wake stays on the road. Successively narrower slices of the same curved
  // front rise toward the lip; flat hosts project them back onto the same stripe.
  const rise = length * k * spread / waves * (calm ? 0.16 : 0.32);
  for (let level = 0; level < 4; level++) {
    fx.shape(streetSpectrum, {
      name: 'ripples', space: 'ground', pos: [0, 0, rise * level / 4], size, close,
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: 0.1, p: { ...p, pass: 1, ridge: level / 4 },
    });
  }
  // The broken glints and leading rim ride the raised lip; the echo trails on the road.
  for (const lip of [0, 1]) {
    fx.shape(streetSpectrum, {
      name: 'crests', space: 'ground', pos: [0, 0, rise * lip], size, close,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.45, p: { ...p, pass: 2, ridge: lip },
    });
  }
  fx.shape(streetSpectrum, {
    name: 'markings', space: 'ground', size, close, color: 'core', color2: 'secondary', color3: 'primary',
    glow: 0, p: { ...p, pass: 3 },
  });
  fx.sound('portal', { loop: true, volume: 0.23 });
}

export default defineEffect({
  id: 'ambient.street-spectrum',
  title: 'Street colour ripples',
  category: 'ambient',
  use: 'Place at the middle of a street in a racing scene to send waves of bright colour from the distance toward the viewer.',
  find: {
    en: ['bright hues rippling down street', 'neon road waves', 'rainbow light across asphalt', 'colour pulses down a highway'],
    zh: ['街道彩色光波', '霓虹公路', '路面彩虹涟漪'],
  },
  events: ['buff.speed'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 3.2,
  extentMax: 4.3,
  kind: 'sweep',
  objects: ['asphalt', 'markings'],
  params: {
    width: { default: 3.1, min: 2.1, max: 4.3, about: 'Half the street width at the foreground, including room for the curbs.' },
    length: { default: 3.2, min: 2.3, max: 4.3, about: 'Half the height of the receding road.' },
    perspective: { default: 0.26, min: 0.15, max: 0.65, about: 'Width of the far end relative to the near end.' },
    waves: { default: 3.2, min: 2, max: 5, about: 'Number of ripple fronts along the street.' },
    spread: { default: 0.69, min: 0.38, max: 0.88, about: 'Fraction of each wave covered by colour.' },
    curl: { default: 0.34, min: 0.08, max: 0.62, about: 'How far each wave bows forward between the curbs.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole wave intervals travelled in one loop, rounded to the nearest integer.' },
    dashes: { default: 7, min: 4, max: 11, about: 'Number of centre line markings along the road.' },
  },
  variants: {
    boulevard: {
      about: 'Wide, slow swells of sunset colour wash over a broad avenue.',
      colors: ['#ff783a', '#7f226e', '#ffd858'], params: { width: 4, waves: 2, speed: 1, spread: 0.85 },
    },
    overdrive: {
      about: 'Closely spaced electric blue pulses race toward the foreground.',
      colors: ['#298fff', '#30209e', '#64ffdc'], params: { speed: 4, spread: 0.47, waves: 5, perspective: 0.17 },
    },
    lightCarpet: {
      about: 'Deeply curved pink and violet waves run along a narrow unmarked strip.',
      colors: ['#ff38a4', '#48239e', '#9a70ff'], params: { width: 2.25, curl: 0.59, perspective: 0.54 },
      parts: { markings: { off: true } },
    },
    tighteningBands: {
      about: 'Wavy turquoise and violet light bands crowd the far edge and draw together on release.',
      colors: ['#15bfdc', '#46209e', '#9761ff'],
      params: { width: 4.2, length: 2.4, perspective: 0.65, waves: 5, spread: 0.53, curl: 0.61, speed: 1 },
      parts: { asphalt: { off: true }, markings: { off: true } },
    },
    sunGlare: {
      about: 'Blinding pale gold glare sweeps broadly across a sunlit street.',
      colors: ['#fff5bd', '#f0bf5e', '#ffffff'],
      glow: 1.8,
      params: { width: 4.0, length: 3.15, perspective: 0.42, waves: 2, spread: 0.88, curl: 0.08, speed: 1 },
      parts: { ripples: { blend: 'add' }, crests: { blend: 'add' }, markings: { off: true } },
    },
  },
  build: fx => street(fx, false),
  reduced: fx => street(fx, true),
});
