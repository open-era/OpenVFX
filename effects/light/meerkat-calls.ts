import { defineEffect, ease } from '../../core/index.ts';
import { meerkat } from '../../shapes/meerkat-calls.ts';

const duration = 2.25;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export default defineEffect({
  id: 'light.meerkat-calls', title: 'Meerkat calls', category: 'light',
  use: 'Place at the feet of a lookout group when the sentries spot danger and pass the alarm along.',
  find: {
    en: ['light arcs above calling meerkats', 'meerkat sentries sounding the alarm', 'animal calls and replies', 'glowing sound waves over a meerkat group'],
    zh: ['狐獴鸣叫时头顶的弧光', '猫鼬群发出警报', '狐獴哨兵互相呼应', '动物叫声光波'],
  },
  events: ['enemy.alert'], timing: 'once', duration, elemental: true,
  kind: 'rings', objects: ['meerkats'], extent: 1.87, extentMax: 2.25, center: [0, 1.39],
  params: {
    spacing: { default: 1.02, min: 0.86, max: 1.24, about: 'Distance between the three lookouts.' },
    stature: { default: 1, min: 0.8, max: 1.13, about: 'Size of the sentries and height of their calls.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of luminous arcs in each call.' },
    span: { default: 0.49, min: 0.33, max: 0.6, about: 'Half width of each fully opened sound wave.' },
    rise: { default: 0.56, min: 0.32, max: 0.76, about: 'Distance the front of a call travels above the head.' },
    width: { default: 0.082, min: 0.052, max: 0.108, about: 'Thickness of the luminous crests.' },
    interval: { default: 0.36, min: 0.21, max: 0.47, about: 'Seconds before the next lookout answers.' },
  },
  variants: {
    savanna: { about: 'Golden lookouts pass a pair of slow, wide calls across the grassland.', colors: ['#df9032', '#733c26', '#ffedaa'], params: { count: 2, spacing: 1.19, span: 0.59, interval: 0.46 }, speed: 0.83 },
    chorus: { about: 'A close group answers in quick succession with four high, thin green waves.', colors: ['#40dfa9', '#124567', '#d9ff86'], params: { spacing: 0.89, count: 4, width: 0.061, interval: 0.21, rise: 0.74 } },
    warning: { about: 'Short bold crimson calls mark an urgent warning above smaller scouts.', colors: ['#ff5436', '#8e2147', '#ffce57'], params: { stature: 0.81, span: 0.36, width: 0.106, rise: 0.35 }, speed: 1.28 },
  },
  build(fx) {
    const { spacing, stature, count, span, rise, width, interval } = fx.p as Record<
      'spacing' | 'stature' | 'count' | 'span' | 'rise' | 'width' | 'interval', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const bands = Math.round(count);
    const first = fx.rand.next() < 0.5 ? -1 : 1;
    for (let i = 0; i < 3; ++i) {
      const side = (1 - i) * first;
      const face = side === 0 ? first : -side;
      const x = side * spacing;
      const h = stature * (side === 0 ? 1.03 : i === 0 ? 0.87 : 0.77) * fx.rand.range(0.975, 1.025);
      const tilt = fx.rand.range(-0.1, 0.15);
      const at = 0.21 + interval * i;
      const call = (u: number) => {
        const t = (u * duration - at + 0.06) / 0.46;
        return ease.outCubic(clamp(Math.min(t * 3.8, (1 - t) * 1.6)));
      };
      // Keep the feet planted through the entrance, the lifted chin and the exit.
      const size = (u: number) => h * ease.outCubic(clamp(Math.min((duration * u - i * 0.028) / 0.2,
        (duration * (1 - u) - 0.13 - 0.07 * (2 - i)) / 0.44)));
      fx.shape(meerkat, {
        name: 'meerkats', dur: duration, size, pos: u => [x, 0.88 * size(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { face, glance: tilt, call: u => call(u) * (calm ? 0.4 : 1), lean: u => 0.013 + (calm ? 0 : 0.054 * call(u)) },
      });
      const cx = x + face * h * 0.055;
      const fan = (spacing - 0.11 * stature) * (0.32 + 0.17 * (span - 0.33) / 0.27);
      const cy = 1.72 * h;
      // Outer crest leaves first. The next crests follow from the same point, like a ripple train.
      for (let j = 0; j < bands; ++j) {
        const lead = 1 - j / (bands - 1);
        const travel = (u: number) => calm ? 0.58 : 1 - (1 - u) ** 2;
        const path = (s: number, u: number): [number, number] => {
          const a = (2 * s - 1) * 1.08;
          const r = fan * (0.42 + 0.34 * travel(u) + 0.34 * lead);
          return [cx + Math.sin(a) * r, cy + 0.15 + rise * (0.56 * travel(u) + 0.61 * lead) - r * 0.64 * (1 - Math.cos(a))];
        };
        const crest = (u: number) => width * k * Math.min(1, (rise + 0.12) / (0.19 * (bands - 1)))
          * ease.outCubic(clamp(u * 5)) * clamp((1 - u) * 2.1);
        const taper = (s: number) => 0.18 + 0.82 * Math.sin(s * Math.PI) ** 0.46;
        const wave = { name: 'calls', at: at + j * 0.17 / (bands - 1), dur: 0.62, segments: 16, path, taper };
        fx.ribbon({ ...wave, width: u => crest(u) * 1.54, color: 'secondary', glow: 0 });
        fx.ribbon({
          ...wave, width: crest,
          color: j % 2 ? ['primary', 'accent', 'primary'] : ['primary', 'core', 'primary'], glow: 0.72,
        });
      }
      // A pair of short, flared ticks brackets the first syllable.
      for (const sign of [-1, 1]) {
        fx.ribbon({
          name: 'accents', at, dur: 0.43, segments: 2,
          path: (s, u) => {
            const d = 0.48 + 0.47 * s + (calm ? 0.12 : 0.31 * ease.outCubic(u));
            return [cx + sign * fan * d, cy - 0.045 + 0.19 * d];
          },
          taper: s => 1 - 0.87 * s, width: u => k * width * 1.32 * Math.sin(Math.PI * Math.sqrt(u)),
          color: ['accent', 'core'], glow: 0.53,
        });
      }
      fx.sound('hit', { at, pitch: 1.46 / h, volume: 0.23 });
    }
  },
});
