import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

export default defineEffect({
  id: 'fire.snaking-steel-ribbon', title: 'Glowing steel ribbon', category: 'fire',
  use: 'Play at the mouth of a rolling mill or the start of a cutting sweep, aimed along the advancing strip.',
  find: {
    en: ['glowing steel ribbon snaking forward', 'serpentine hot metal strip', 'incandescent steel band', 'wavy blade of light', 'red hot steel unrolling'],
    zh: ['发光钢带蛇行前进', '炽热金属带', '钢带蜿蜒伸出', '波浪形刀光', '烧红的钢条'],
  },
  events: ['dash', 'hit.light'], timing: 'once', duration: 1.5, elemental: true,
  center: [2.7, 0], extent: 3.12, extentMax: 4.25, kind: 'sweep', objects: [],
  params: {
    length: { default: 5.4, min: 4.4, max: 6.5, about: 'Forward reach of the leading cut in units.' },
    bend: { default: 0.69, min: 0.34, max: 0.95, about: 'Sideways excursion of each bend in units.' },
    waves: { default: 1.84, min: 1.25, max: 2.45, about: 'Number of complete S bends across the feed.' },
    width: { default: 0.48, min: 0.27, max: 0.65, about: 'Width of the steel when turned face on.' },
    feed: { default: 1.06, min: 0.8, max: 1.23, about: 'Seconds for the leading edge to reach the far end.' },
    roll: { default: 0.46, min: 0.12, max: 0.74, about: 'Fraction of the face hidden as the strip rolls onto its edge.' },
    sparks: { default: 6, min: 2, max: 12, about: 'Hot flecks thrown off at each scrape.' },
  },
  variants: {
    foundry: { about: 'A wide orange billet snakes slowly out of the mill with showers of scale.',
      colors: ['#ff7b29', '#9b3028', '#ffc34b', '#fff4c6'], params: { feed: 1.23, waves: 1.3, width: 0.64, sparks: 11 } },
    razor: { about: 'A narrow cold blade draws tight ripples in a quick slash.',
      colors: ['#b4e2fa', '#36598c', '#55d3ff', '#f4ffff'], params: { bend: 0.42, waves: 2.4, width: 0.28, feed: 0.82 }, speed: 1.22 },
    broadside: { about: 'A polished band makes deep sweeping turns without shedding sparks.',
      params: { bend: 0.95, roll: 0.16, width: 0.57, waves: 1.54 }, parts: { sparks: { off: true } } },
  },
  build(fx) {
    const { length, bend, waves, width, feed, roll, sparks } = fx.p as Record<
      'length' | 'bend' | 'waves' | 'width' | 'feed' | 'roll' | 'sparks', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(-0.27, 0.27);
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const w = width * Math.sqrt(fx.intensity);
    const rate = 2 * Math.PI * waves;
    const rise = (u: number) => clamp01(u * fx.duration / feed);
    const head = (u: number) => calm ? 1 : 1 - (1 - rise(u)) ** 1.38;
    const tail = (u: number) => calm ? 0 : clamp01((u - 0.54) / 0.42) ** 1.68;
    const gauge = keys([0, 0], [0.08, 0.9], [0.18, 1], [0.69, 1], [0.84, 0.75], [0.96, 0], [1, 0]);
    // The moving bends start at the feed point. Ease in the phase offset so the root stays pinned.
    const point = (s: number, u: number, offset: number): Vec2 => {
      const drift = phase - (calm ? 0 : 2.15 * u);
      const a = rate * s + drift * (1 - Math.exp(-6 * s));
      const y = side * bend * Math.sin(a);
      const slope = side * bend * Math.cos(a) * (rate + 6 * drift * Math.exp(-6 * s)) / length;
      const dy = offset / Math.sqrt(1 + slope * slope);
      return [length * s - slope * dy, y + dy];
    };
    const breadth = (q: number) => (1 - roll * Math.sin(2.7 * Math.PI * q + phase) ** 2)
      * Math.min(1, 0.3 + 9 * q, 0.22 + 11 * (1 - q));
    const strip = (q: number, u: number, across: number) => {
      const s = tail(u) + q * (head(u) - tail(u));
      return point(s, u, across * breadth(q) * w * gauge(u));
    };
    const finish = (u: number) => 1 - clamp01((u - 0.85) / 0.095) ** 2;
    const band = { dur: fx.duration, segments: 64, taper: breadth, alpha: finish };
    const weight = (u: number) => w * gauge(u);
    if (!flat) {
      fx.ribbon({ ...band, name: 'hotEdge', path: (q, u) => strip(q, u, -0.1),
        width: u => 1.75 * weight(u), alpha: u => 0.17 * finish(u), color: ['secondary', 'primary', 'accent', 'primary'], glow: 1 });
    }
    fx.ribbon({ ...band, name: 'scale', path: (q, u) => strip(q, u, 0),
      width: weight, color: ['secondary', 'secondary', 'primary', 'secondary', 'secondary'], glow: 0.06 });
    fx.ribbon({ ...band, name: 'steel', path: (q, u) => strip(q, u, 0.065),
      width: u => 0.77 * weight(u), glow: 0.14,
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary', 'core', 'primary', 'secondary', 'primary', 'accent', 'core'] });
    fx.ribbon({ ...band, name: 'hotEdge', path: (q, u) => strip(q, u, -0.29),
      width: u => 0.24 * weight(u), color: ['primary', 'accent', 'core', 'accent', 'primary', 'accent', 'core'], glow: 0.78 });
    fx.ribbon({ ...band, name: 'bevel', path: (q, u) => strip(q, u, 0.355),
      width: u => 0.15 * weight(u), color: ['accent', 'core', 'primary', 'core', 'accent', 'core'], glow: 0.45 });
    // A short white-hot reflection runs with the sheared end, not with the loose scale.
    fx.ribbon({ name: 'tip', dur: fx.duration, segments: 16, alpha: finish,
      path: (q, u) => strip(0.83 + 0.17 * q, u, 0.04), taper: q => Math.sin(Math.PI * q),
      width: u => weight(u) * (flat ? 0.39 : 0.58), color: ['primary', 'core', 'core'], glow: 0.94 });
    for (let i = 0; i < 3; i++) {
      const at = feed * (0.19 + 0.28 * i + fx.rand.range(-0.028, 0.028));
      const u = at / fx.duration;
      const pos = point(head(u), u, 0);
      fx.sprites({ name: 'sparks', at, emit: feed * 0.055, from: { shape: 'point', at: pos }, count: sparks * fx.intensity,
        sprite: 'spark', speed: calm ? [0.3, 0.8] : [2.7, 5.2], dir: Math.PI - Math.sign(pos[1]) * 1.18,
        spread: 1.62, gravity: 5.5, drag: 2.5, life: [0.21, 0.39], size: [0.055, 0.096], aspect: [1.6, 3.5],
        sizeOver: t => 1 - t * t, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.84 });
    }
    fx.sound('whoosh', { volume: 0.52, pitch: 0.84 });
    fx.sound('hit', { at: feed * 0.75, volume: 0.21, pitch: 1.47 });
  },
});
