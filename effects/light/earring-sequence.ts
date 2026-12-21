import { defineEffect, ease } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { earWire, jewelFlare, pearCut } from '../../shapes/earring-sequence.ts';

function phase(t: number, start: number, length: number) {
  return ease.smooth(Math.max(0, Math.min(1, (t - start) / length)));
}

export default defineEffect({
  id: 'light.earring-sequence',
  title: 'Earrings lighting up in sequence',
  category: 'light',
  use: 'Center on a jewelry reward or dressing-room display to light each dangling earring in turn.',
  find: {
    en: ['earrings lighting up in sequence', 'drop earrings glowing one by one', 'sparkling gemstone earrings', 'jewelry light chase'],
    zh: ['耳环依次亮起', '耳坠逐个发光', '宝石耳饰闪光', '珠宝点亮特效'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once', duration: 2.6, extent: 2.85, extentMax: 3.85,
  kind: 'lamprow', objects: ['hooks', 'stones'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of earrings, rounded to the nearest whole piece.' },
    spacing: { default: 1.26, min: 1.12, max: 1.55, about: 'Distance between earring centers before fitting the row.' },
    drop: { default: 0.84, min: 0.61, max: 1, about: 'Length of the hanging crystal from the wire eye to its center.' },
    width: { default: 0.8, min: 0.58, max: 0.94, about: 'Width of each faceted drop in earring units.' },
    gauge: { default: 0.077, min: 0.055, max: 0.1, about: 'Thickness of the hook wire and its neck bead.' },
    sequence: { default: 1.26, min: 0.78, max: 1.51, about: 'Seconds from lighting the first stone to lighting the last.' },
    glint: { default: 0.47, min: 0.29, max: 0.65, about: 'Reach of the star reflection on each newly lit stone.' },
    bloom: { default: 0.94, min: 0.68, max: 1.22, about: 'Radius of the pool of light behind each drop.' },
  },
  variants: {
    rubyPair: {
      about: 'A large pair of ruby earrings lights up slowly on fine gold wires.',
      colors: ['#ed2354', '#730f52', '#ffc858', '#fff2cc'], params: { count: 2, width: 0.94, gauge: 0.055, sequence: 0.98 },
    },
    iceDrops: {
      about: 'Five long narrow crystals catch a quick sweep of icy light.',
      colors: ['#63e5ff', '#28539a', '#bd94ff', '#f5fffa'], params: { count: 5, width: 0.6, drop: 1, sequence: 0.88, glint: 0.61 },
    },
    jade: {
      about: 'Three short jade drops with heavy copper hooks glow without star reflections.',
      colors: ['#34d399', '#065755', '#f79259', '#daffee'], params: { count: 3, drop: 0.64, gauge: 0.088, spacing: 1.38 },
      parts: { glints: { off: true } },
    },
    cookieSprinkles: {
      about: 'Five pink candy sprinkles sparkle one by one from left to right.',
      colors: ['#ff6191', '#ff70a4', '#ff90ad', '#fffce5'], scale: 0.74, speed: 1.28,
      params: { count: 5, spacing: 1.12, width: 0.94, drop: 0.61, sequence: 1.13, glint: 0.47, bloom: 0.88 },
      parts: { hooks: { off: true }, stones: { size: 0.89 } },
    },
  },
  build(fx) {
    const { count, spacing, drop, width, gauge, sequence, glint, bloom } = fx.p as Record<
      'count' | 'spacing' | 'drop' | 'width' | 'gauge' | 'sequence' | 'glint' | 'bloom', number>;
    const n = Math.round(count);
    const unit = Math.sqrt(fx.intensity) * (4 / n) ** 0.55;
    const dur = fx.duration;
    const calm = fx.reduced;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing * unit;
      const at = 0.26 + i * sequence / (n - 1);
      const cut = fx.rand.range(-0.075, 0.075);
      const twist = fx.rand.range(-0.3, 0.3);
      const side = i < n / 2 ? -1 : 1;
      const size = (u: number) => unit * phase(u * dur, 0.025 * i, 0.22) * (1 - phase(u * dur, 2.045 + 0.02 * i, 0.31));
      const lit = (u: number) => phase(u * dur, at, calm ? 0.32 : 0.14);
      const pass = (u: number) => phase(u * dur, at, calm ? 0.56 : 0.4);
      const shine = (u: number) => {
        const t = pass(u);
        return 4 * t * (1 - t);
      };
      const y = (u: number) => (0.095 - drop * 0.84) * size(u);
      fx.shape(glow, {
        name: 'halos', dur, pos: u => [x, y(u)], size: u => size(u) * bloom * Math.sqrt(shine(u)),
        color: 'primary', color2: 'accent', alpha: u => 0.44 + (calm ? 0.1 : 0.42) * shine(u), glow: 0.88,
        p: { radius: 0.98, power: 1.55 },
      });
      fx.shape(earWire, {
        name: 'hooks', dur, pos: u => [x, 0.68 * size(u)], size: u => 0.78 * size(u),
        color: 'accent', color2: 'primary', color3: 'core', p: { gauge, lit },
      });
      fx.shape(pearCut, {
        name: 'stones', dur, pos: u => [x, y(u)], size: [u => width * size(u), u => drop * size(u)],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { cut, lit, sweep: u => calm ? -1 : 2 * pass(u) - 1 },
      });
      fx.shape(jewelFlare, {
        name: 'glints', dur, pos: u => [x + side * 0.42 * width * size(u), y(u) + drop * 0.24 * size(u)],
        size: u => size(u) * glint * Math.sqrt(shine(u)) * (calm ? 0.42 : 1.15), rot: u => twist + (calm ? 0 : 0.37 * pass(u)),
        color: 'core', color2: 'secondary', glow: 0.36,
      });
      fx.sound('hit', { at, pitch: 1.35 + i * 0.15, volume: 0.095 });
    }
  },
});
