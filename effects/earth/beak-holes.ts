import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { peckClods, peckLip } from '../../shapes/earth-beak-holes.ts';

// Short probes to either side of a feeding spot, not a walking cadence.
const probes = [
  [-0.19, 0.1], [-0.68, 0.44], [-0.54, -0.38], [0.23, -0.16],
  [0.18, 0.51], [0.74, 0.21], [0.59, -0.53], [-0.08, -0.67], [0.77, 0.74],
] as const;

export default defineEffect({
  id: 'earth.beak-holes', title: 'Beak holes fading in mud', category: 'earth',
  use: 'Place on wet ground where a feeding bird leaves small pointed holes that slowly fill with silt.',
  find: {
    en: ['beak holes fading in mud', 'bird peck marks', 'bill punctures filling in', 'soft mud dimples', 'shorebird feeding traces'],
    zh: ['泥地上的鸟喙孔渐渐消失', '鸟啄泥痕', '滩涂啄食小孔', '泥浆回填'],
  },
  events: ['hit.light'], kind: 'deform', objects: [], elemental: true,
  timing: 'once', duration: 2.4, extent: 1.32, extentMax: 1.8,
  params: {
    count: { default: 7, min: 3, max: 9, about: 'Number of individual beak probes.' },
    spread: { default: 1, min: 0.78, max: 1.36, about: 'Distance between feeding spots.' },
    radius: { default: 0.32, min: 0.23, max: 0.41, about: 'Half size of the disturbed mud around a puncture.' },
    opening: { default: 0.66, min: 0.46, max: 0.81, about: 'Width of the bill mark relative to its mud bank.' },
    bank: { default: 0.71, min: 0.61, max: 0.81, about: 'Thickness of the pushed up silt around each mark.' },
    crumbs: { default: 0.12, min: 0.07, max: 0.17, about: 'Size of the two clods behind each hole.' },
    cadence: { default: 0.68, min: 0.28, max: 0.94, about: 'Seconds between the first and last peck.' },
    hold: { default: 0.32, min: 0.14, max: 0.54, about: 'Fraction of each impression’s life before the mud flows back.' },
  },
  variants: {
    mudflat: { about: 'A broad scattering of fine holes in wet brown silt.', colors: ['#b38a61', '#513328', '#856046'], params: { count: 9, spread: 1.28, radius: 0.25, cadence: 0.91 } },
    deepProbes: { about: 'Three deep, wide pecks that remain open in heavy clay.', colors: ['#c77646', '#552d27', '#9d4f31'], params: { count: 3, radius: 0.41, opening: 0.81, hold: 0.54, crumbs: 0.16 } },
    quickSeep: { about: 'Pale silty water closes quickly over a tight burst of tiny marks.', speed: 1.45, colors: ['#ccbd97', '#405762', '#769493'], params: { spread: 0.8, cadence: 0.32, hold: 0.16, radius: 0.26, opening: 0.51 } },
    rainPits: {
      about: 'A quick shower of raindrops opens scattered dark pits across a floating green algae mat.',
      colors: ['#8ed85c', '#0b301e', '#42a238'],
      parts: { clods: { off: true } },
      params: { count: 9, spread: 0.8, radius: 0.41, opening: 0.52, bank: 0.69, cadence: 0.28, hold: 0.48 },
    },
  },
  build(fx) {
    const { count, spread, radius, opening, bank, crumbs, cadence, hold } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'opening' | 'bank' | 'crumbs' | 'cadence' | 'hold', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.38, 0.38);
    for (let i = 0; i < n; i++) {
      const [x, y] = probes[i]!;
      const pos = [(x + fx.rand.range(-0.065, 0.065)) * spread * k,
        (y + fx.rand.range(-0.06, 0.06)) * spread * k] as const;
      const at = cadence * i / (n - 1);
      const dur = (2.32 - cadence) * fx.rand.range(0.91, 1);
      const rot = tilt + 0.46 * y + fx.rand.range(-0.32, 0.32);
      const size = radius * fx.rand.range(0.88, 1.11) * k;
      const seal = (u: number) => ease.inOut(clamp01((u - hold) / (0.96 - hold)));
      const press = (u: number) => ease.outCubic(clamp01(u / 0.084));
      const rim = (u: number) => size * press(u) * (1 - seal(u));
      const base = { space: 'ground', pos, rot, at, dur, glow: 0 } as const;
      const deep = i % 2 === 0;
      fx.shape(peckLip, {
        ...base, name: deep ? 'deepHoles' : 'shallowHoles', size: rim,
        color: 'primary', color2: 'accent', color3: 'secondary', alpha: fall(hold),
        p: { grain: fx.rand.range(1, 16), bank, settle: seal,
          opening: deep ? opening : opening * 0.78, taper: fx.rand.range(0.67, 0.98) },
      });
      if (deep) fx.shape(peckClods, {
        ...base, name: 'clods', size: u => size * 1.13 * (1 - seal(u)),
        color: 'primary', color2: 'secondary', alpha: fall(hold),
        p: { reach: u => 0.38 + 0.29 * press(u), radius: u => crumbs * press(u) * (1 - seal(u)) },
      });
      fx.sound('hit', { at, volume: 0.12, pitch: fx.rand.range(1.15, 1.46) });
    }
  },
});
