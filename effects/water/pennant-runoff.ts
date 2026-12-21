import { defineEffect } from '../../core/index.ts';
import { pennant, pennantBead } from '../../shapes/pennant-runoff.ts';

export default defineEffect({
  id: 'water.pennant-runoff',
  title: 'Sparkling runoff on pennants',
  category: 'water',
  use: 'Place at the centre of a string of bunting after rain to send glistening drops down each flag and off its point.',
  find: {
    en: ['sparkling droplets streak down pennants', 'rain dripping off triangular flags', 'wet festival bunting', 'glittering beads on flag tips'],
    zh: ['闪亮水滴沿三角旗滑落', '彩旗尖滴水', '雨后挂旗上的水珠'],
  },
  events: ['water.splash'], elemental: true, kind: 'drops', objects: ['cord', 'pennants'],
  timing: 'once', duration: 2.65, extent: 2.48, extentMax: 2.95,
  params: {
    spacing: { default: 1.48, min: 1.18, max: 1.78, about: 'Distance between neighbouring flags, including their gap.' },
    length: { default: 1.86, min: 1.32, max: 2.26, about: 'Length of cloth from sleeve to point.' },
    sag: { default: 0.46, min: 0.12, max: 0.68, about: 'Dip of the supporting cord at the middle.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of beads that gather on each flag.' },
    radius: { default: 0.115, min: 0.079, max: 0.145, about: 'Radius of the leading raindrops.' },
    slide: { default: 0.98, min: 0.67, max: 1.18, about: 'Slide time relative to the spacing of successive drops.' },
    trail: { default: 0.46, min: 0.22, max: 0.76, about: 'Fraction of the flag that holds a wet streak behind a bead.' },
    glint: { default: 0.88, min: 0.38, max: 1, about: 'Reach of the star reflected in a drop.' },
  },
  variants: {
    drizzle: { about: 'A few fine, slow drops creep down short flags.', params: { count: 2, length: 1.38, radius: 0.081, slide: 1.16, trail: 0.24 } },
    downpour: { about: 'Thick rivulets race along tall, closely spaced pennants.', params: { count: 4, length: 2.22, spacing: 1.27, slide: 0.72, trail: 0.75, radius: 0.118 } },
    gala: { about: 'Long bright glints catch on widely strung, jewel-coloured bunting.', colors: ['#1a9cbb', '#4736a1', '#e84061', '#fff4c0'], params: { spacing: 1.76, sag: 0.65, radius: 0.125, glint: 1 } },
  },
  build(fx) {
    const { spacing, length, sag, count, radius, slide, trail, glint } = fx.p as Record<
      'spacing' | 'length' | 'sag' | 'count' | 'radius' | 'slide' | 'trail' | 'glint', number>;
    const calm = fx.reduced;
    const span = 1.6 * spacing;
    const cord = (x: number) => 1.31 - sag * (1 - (x / span) ** 2);
    const clamp = (x: number) => Math.max(0, Math.min(1, x));
    const unfold = (u: number) => Math.min(1, u * 10, (0.905 - u) * 9);
    const n = Math.max(1, Math.min(5, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.6 : 1))));
    fx.ribbon({ name: 'cord', dur: 2.45, segments: 48, taper: () => 1, color: ['accent', 'primary', 'accent'],
      path: s => {
        const x = (2 * s - 1) * span;
        const sleeve = Math.max(-1, Math.min(1, Math.round(x / spacing))) * spacing;
        return [x, cord(sleeve) + 2 * sag * sleeve * (x - sleeve) / (span * span)];
      },
      width: u => 0.078 * clamp(Math.min(u * 16, (0.978 - u) * 15)), glow: 0.05 });

    for (let i = -1; i <= 1; i++) {
      const x = spacing * i;
      const top = cord(x);
      const w = spacing * 0.56;
      const h = length * (i === 0 ? 1.06 : 0.96);
      const slope = 2 * sag * x / (span * span);
      const lean = fx.rand.range(-0.12, 0.12);
      const phase = fx.rand.range(0, 6.28);
      // The sleeve lies along the tangent of the line. Every runnel ends at the same seam.
      fx.shape(pennant, { name: 'pennants', pos: [x, top - h / 2], size: [w, h / 1.56],
        color: i === 0 ? 'accent' : 'secondary', color2: i === 0 ? 'secondary' : 'primary', color3: 'primary',
        p: { slope: slope * w * 1.56 / h, lean, phase, open: u => clamp(unfold(u)) },
        alpha: u => unfold(u) > 0.005 ? 1 : 0, glow: 0 });

      for (let j = 0; j < n; j++) {
        const lane = ((j + 0.5) / n - 0.5) * 1.13 + fx.rand.range(-0.06, 0.06);
        const interval = 1.79 / n;
        const at = 0.23 + (1 - i) * 0.052 + interval * j + fx.rand.range(0, 0.028);
        const dur = slide * interval * fx.rand.range(0.74, 0.79);
        const r = radius * fx.rand.range(0.81, 1.12) * (j === 0 ? 1.07 : 0.86);
        const start = calm ? 0.43 : fx.rand.range(0.095, 0.21);
        const catchAt = fx.rand.range(0.31, 0.65);
        const progress = (u: number) => start + (1 - start) * clamp(u / 0.91) ** 1.7;
        const onCloth = (t: number): [number, number] => {
          const dx = w * (lean * t + (1 - t) * (lane + 0.044 * Math.sin(10 * t + phase)));
          return [x + dx, top + slope * dx - h * t];
        };
        const shine = (u: number) => Math.max(0, 1 - Math.abs(u - catchAt) * 6, 1 - Math.abs(u - 0.91) * 10);
        fx.ribbon({ name: 'streaks', at, dur, segments: 10, color: i === 0 ? ['primary', 'secondary', 'core'] : ['primary', 'accent', 'accent'],
          path: (s, u) => onCloth(progress(u) - (1 - s) * Math.min(trail, progress(u) - start)),
          taper: s => 0.18 + 0.82 * s, width: u => r * 0.83 * clamp((1 - u) * 7), glow: 0.18 });
        fx.shape(pennantBead, { name: 'beads', at, dur, pos: u => onCloth(progress(u)),
          size: u => r * 3.1 * clamp(Math.min(u * 7, (1 - u) * 14)),
          color: i === 0 ? 'secondary' : 'accent', color2: 'primary', color3: 'core', glow: 0.12,
          p: { elongation: u => 1 + 0.58 * u, glint: u => glint * (calm ? 0.43 : 0.23 + 0.77 * shine(u)) } });
        const [tx, ty] = onCloth(1);
        const release = at + 0.94 * dur;
        fx.field({ name: 'drips', at: release, count: 2 * fx.intensity, life: [0.26, 0.43], sprite: 'mote',
          from3d: { shape: 'sphere', at: [tx, ty, 0.04], r: r * 0.34 }, speed: [0.13, 0.52], gravity: calm ? 2 : 8.5,
          size: [r * 0.38, r * (0.92 - 0.31 * fx.look.solid)], sizeOver: u => 1 - u * u, aspect: 1.44, rot: Math.PI / 2,
          color: ['core', 'primary', 'accent'], glow: 0.36 });
        if (j === 0) fx.sound('pop', { at: release, volume: 0.1, pitch: 1.48 - 0.15 * i });
      }
    }
  },
});
