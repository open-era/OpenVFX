import { defineEffect, keys } from '../../core/index.ts';
import { chladniSand } from '../../shapes/chladni-sand.ts';

export default defineEffect({
  id: 'earth.chladni-sand',
  title: 'Vibrating sand patterns',
  category: 'earth',
  use: 'Play at the centre of a resonating surface to gather scattered sand into geometric lines when a note sounds.',
  find: {
    en: ['vibrating sand forming geometric lines', 'Chladni plate', 'cymatics', 'sand grains gathering along nodal lines', 'standing wave sand pattern', 'sound resonance in powder'],
    zh: ['振动的沙粒形成几何线条', '克拉尼图形', '沙粒在驻波波节聚集', '声波振动沙画', '共振沙纹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.6,
  extent: 2.35, extentMax: 3.15,
  kind: 'wave', objects: [],
  params: {
    radius: { default: 2.18, min: 1.4, max: 2.95, about: 'Half the span of the vibrating surface.' },
    mode: { default: 2, min: 2, max: 4, about: 'Standing wave harmonic, rounded to a whole number.' },
    width: { default: 0.035, min: 0.023, max: 0.057, about: 'Half-width of a sand ridge relative to the surface radius.' },
    grain: { default: 0.019, min: 0.013, max: 0.032, about: 'Coarseness of the sand relative to surface radius.' },
    gather: { default: 1.24, min: 0.72, max: 1.75, about: 'Seconds for loose sand to collect along the nodes.' },
    frequency: { default: 6, min: 3, max: 9, about: 'Visible tremors per second before the sand settles.' },
    count: { default: 330, min: 90, max: 650, about: 'Number of grains shaken off the surface.' },
  },
  variants: {
    salt: { about: 'White crystals form fine interlocking loops on a higher note.', params: { mode: 3, grain: 0.014, width: 0.026, frequency: 8 }, colors: ['#e2fbff', '#5287ae', '#92cdda'] },
    dune: { about: 'A slow bass note raises thick ridges in coarse desert sand.', params: { frequency: 3, gather: 1.7, width: 0.054, grain: 0.031, count: 540 }, colors: ['#ffc35c', '#a35324', '#ffecaf'] },
    filings: { about: 'Fine metal filings snap into a tight lattice with few airborne specks.', params: { mode: 4, gather: 0.74, grain: 0.016, width: 0.023, count: 110 }, colors: ['#74b4de', '#50547e', '#ffb974'] },
  },
  build(fx) {
    const { radius, mode, width, grain, gather, frequency, count } = fx.p as Record<
      'radius' | 'mode' | 'width' | 'grain' | 'gather' | 'frequency' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.range(1, 15);
    const calm = fx.reduced;
    const cover = keys([0, 0], [0.07, 1], [0.76, 1], [0.95, 0], [1, 0]);
    const bed = {
      space: 'ground' as const, size: r / 0.92, dur: 2.6, glow: 0,
      alpha: keys([0, 0], [0.04, 1], [0.87, 1], [0.96, 0], [1, 0]),
    };
    const pattern = {
      mode: Math.round(mode), width: width * Math.sqrt(2 / Math.round(mode)), grain, seed, cover,
      settle: (u: number) => {
        const t = Math.min(1, u * 2.6 / gather);
        return (calm ? 0.5 : 0) + (calm ? 0.5 : 1) * t * t * (3 - 2 * t);
      },
      phase: (u: number) => calm ? 0 : u * 2.6 * frequency * 2 * Math.PI,
    };
    fx.shape(chladniSand, { ...bed, name: 'looseSand', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...pattern, loose: 1 } });
    fx.shape(chladniSand, { ...bed, name: 'ridges', color: 'primary', color2: 'secondary', color3: 'accent', p: pattern });
    // Each patch has a broad footprint in projection and a shallow launch
    // region just above it. Neighbouring patches settle at different times.
    for (let i = 0; i < 9; i++) {
      const x = (i % 3 - 1) * 0.63 * r;
      const y = (Math.floor(i / 3) - 1) * 0.63 * r;
      fx.sprites({
        name: 'hoppingGrains', space: 'ground', sprite: 'mote', at: 0.04,
        count: Math.round(count * fx.intensity / 9), emit: gather * fx.rand.range(0.75, 1), life: [0.13, 0.22],
        from: { shape: 'box', w: 0.62 * r, h: 0.62 * r, at: [x, y] },
        flight: { from3d: { shape: 'sphere', r: 0.105 * r, at: [x, y, 0.105 * r] }, tilt: 0.84, dragZ: 9 },
        dir: 0, spread: 2 * Math.PI, speed: (calm ? 0.08 : 0.49) * r, drag: 5,
        size: [0.59 * grain * r, 1.25 * grain * r], sizeOver: keys([0, 0], [0.24, 1], [0.65, 0.9], [1, 0]),
        color: ['secondary', 'accent', 'primary'], glow: 0.08,
      });
    }
    fx.sound('hit', { pitch: 0.65 + mode * 0.12, volume: 0.32 });
  },
});
