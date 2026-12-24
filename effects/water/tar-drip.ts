import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { pitchPool, pitchBead, pitchDent, pitchSpire } from '../../shapes/water-tar-drip.ts';

function pour(calm: boolean) {
  return function build(fx: Fx) {
    const { count, radius, height, bead, spread, flight, rebound, gloss } = fx.p as Record<
      'count' | 'radius' | 'height' | 'bead' | 'spread' | 'flight' | 'rebound' | 'gloss', number>;
    const k = Math.sqrt(fx.intensity);
    const width = radius * k;
    const n = Math.max(1, Math.round(count * k * (calm ? 0.65 : 1)));
    const phase = fx.rand.angle();
    const pool = keys([0, 0.52], [0.12, 1], [0.72, 1], [0.83, 0.88], [0.94, 0.26], [0.98, 0]);
    const tone = (part: string) => fx.recoloured(part) ? 0.92 : 0.16;
    fx.shape(pitchPool, {
      name: 'pool', space: 'ground', dur: fx.duration,
      size: [u => width * pool(u), u => width * 0.34 * pool(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { phase: u => phase + 0.25 * Math.sin(9 * u), shine: gloss, tone: tone('pool') },
    });

    for (let i = 0; i < n; i++) {
      const at = n === 1 ? 0.15 : i * 0.81 / (n - 1);
      const x = width * spread * Math.sin(phase + i * 2.4);
      const h = height * k * fx.rand.range(0.83, 1) * (calm ? 0.53 : 1);
      const r = bead * k * fx.rand.range(0.84, 1.13);
      const lean = fx.rand.range(-0.28, 0.28);
      // The same trajectory sets the point and time where the surface gives way.
      const g = fx.look.gravity;
      const travel = flight * fx.rand.range(0.91, 1.04);
      const time = g > 0 ? travel / Math.sqrt(g) : Infinity;
      const dur = Math.min(time, 0.64);
      const drift = 0.5 * fx.look.wind * dur * dur;
      const endX = x + drift;
      const lands = time <= dur && Math.abs(endX) < width * 0.78;
      const swell = keys([0, 0], [0.18, 0.94], [0.42, 1], [0.88, 0.93], [1, lands ? 0.8 : 0]);
      fx.shape(pitchBead, {
        name: 'drops', at, dur,
        pos: u => [x + drift * u * u, h * (1 - g * (u * dur / travel) ** 2)],
        size: [u => r * swell(u), u => r * swell(u) * (1.16 + 0.58 * u)],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { pull: u => 0.28 + 0.64 * u, tone: tone('drops') },
      });
      if (lands) {
        const hit = at + dur;
        const reach = Math.min(3.15 * r, width * 0.83 - Math.abs(endX));
        const fold = (u: number) => reach * (0.28 + 0.72 * ease.outCubic(u));
        fx.shape(pitchDent, {
          name: 'folds', space: 'ground', pos: [endX, 0], at: Math.max(0, hit - 0.025), dur: 0.54,
          size: [fold, u => 0.35 * fold(u)], color: 'secondary', color2: 'primary', color3: 'accent',
          glow: 0, alpha: u => 1 - u ** 3, p: { age: u => u, tone: tone('folds') },
        });
        const rise = keys([0, 0], [0.15, 0.44], [0.35, 1], [0.52, 0.79], [0.78, 0.22], [1, 0]);
        const tip = (u: number) => r * rebound * rise(u) * (calm ? 0.47 : 1);
        fx.shape(pitchSpire, {
          name: 'rebound', at: hit + 0.016, dur: 0.42, pos: u => [endX, 0.68 * tip(u)],
          size: [u => 2.23 * r * (1 - u * u), u => 1.35 * tip(u)], color: 'secondary', color2: 'primary', color3: 'core',
          p: { lean, tone: tone('rebound') }, glow: 0,
        });
        fx.sound('pop', { at: hit, volume: 0.38, pitch: 0.59 + 0.16 * bead * k / r });
      }
    }
  };
}

export default defineEffect({
  id: 'water.tar-drip',
  title: 'Drops falling into tar',
  category: 'water',
  use: 'Place at the surface of a tar pit where thick drops sink, drawing up sticky peaks as the slick closes.',
  find: {
    en: ['droplets falling into tar', 'pitch dripping into a pool', 'thick oil drops', 'viscous black goo plop', 'sticky tar pit ripples'],
    zh: ['液滴落入焦油', '沥青滴落', '黏稠油滴', '黑色油池涟漪', '黏液滴落'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.32,
  center: [0, 1.02], extent: 2.05, extentMax: 2.58,
  kind: 'drops', objects: [],
  params: {
    count: { default: 4, min: 2, max: 7, about: 'Number of drops in the sequence.' },
    radius: { default: 1.94, min: 1.42, max: 2.46, about: 'Half-width of the receiving slick.' },
    height: { default: 2.36, min: 1.32, max: 2.96, about: 'Release height above the surface.' },
    bead: { default: 0.29, min: 0.19, max: 0.37, about: 'Radius of the falling beads and their displaced tar.' },
    spread: { default: 0.38, min: 0.08, max: 0.54, about: 'Fraction of the pool radius across which drops land.' },
    flight: { default: 0.49, min: 0.33, max: 0.59, about: 'Seconds of free fall under normal gravity.' },
    rebound: { default: 1.35, min: 0.62, max: 1.95, about: 'Height of the sticky return peak in drop radii.' },
    gloss: { default: 0.78, min: 0.32, max: 1, about: 'Strength of the slick’s broken reflections.' },
  },
  variants: {
    heavyPitch: { about: 'Two slow, fat globs pull tall threads out of a narrow tar pit.',
      speed: 0.8, params: { count: 2, bead: 0.34, spread: 0.17, radius: 1.62, rebound: 1.94 } },
    oilLeak: { about: 'Fine drops rain quickly along a wide, iridescent oil stain.',
      colors: ['#638da8', '#161127', '#ba8ee5'], params: { count: 7, bead: 0.19, radius: 2.36, spread: 0.53, flight: 0.35 } },
    hotCaramel: { about: 'Warm syrup falls from a low spout in a close stream.',
      colors: ['#ee8d31', '#672013', '#ffe3a4'], params: { height: 1.45, count: 5, spread: 0.09, rebound: 0.78, gloss: 1 } },
    hotSpill: { about: 'Slow, mirror-glossy hot tar spreads wide across the ground in a thin sheet under a few heavy drops.',
      speed: 0.5, colors: ['#b8551a', '#160b05', '#ffd596'],
      params: { radius: 2.46, height: 2.2, count: 3, bead: 0.3, spread: 0.42, flight: 0.52, rebound: 1.3, gloss: 1 } },
    muddy: { about: 'Thick brown mud drops splat slowly into a murky earth-brown pool with dull wet rims.',
      speed: 0.88, colors: ['#8a6a45', '#3a2c1e', '#b89b72', '#dcc8a4'],
      params: { count: 5, radius: 2.12, height: 2.05, bead: 0.33, spread: 0.38, flight: 0.5, rebound: 1.25, gloss: 0.35 } },
    ignite: { about: 'Burning oil beads fall fast and flare into tall yellow-white flames over a dark ember slick.',
      speed: 1.15, colors: ['#ffb42a', '#5c1303', '#ffe45c', '#fffbe8'],
      params: { count: 6, radius: 2.12, height: 2.9, bead: 0.25, spread: 0.35, flight: 0.35, rebound: 1.95, gloss: 0.9 },
      parts: {
        drops: { colors: { primary: '#ffc229', secondary: '#8a1e05', accent: '#ffe45c', core: '#fffbe8' } },
        rebound: { colors: { primary: '#ffe15a', secondary: '#7a1c05', accent: '#fff3b0', core: '#ffffff' } },
        pool: { colors: { primary: '#7a1c05', secondary: '#240602', accent: '#ff9a1f', core: '#ffe9a8' } },
        folds: { colors: { primary: '#ff8a14', secondary: '#3a0a03', accent: '#ffe45c', core: '#fff7d0' } },
      } },
  },
  build: pour(false), reduced: pour(true),
});
