import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'shield.spark-trail-dome',
  title: 'Spark trail dome',
  category: 'shield',
  use: 'Play at the centre of a protected area when sparks trace a hemispherical shield from its rim to its crown.',
  find: {
    en: ['purple spark trails outline dome', 'spark trail dome', 'sparks tracing a hemisphere', 'glittering shield canopy', 'rising barrier outline', 'half dome of light'],
    zh: ['紫色火花拖尾勾勒穹顶', '火花穹顶', '半球护盾轮廓', '星光屏障', '弧形光迹'],
  },
  events: ['spell.cast', 'shield.hit'],
  timing: 'once', duration: 1.8, elemental: true,
  center: [0, 0.75], extent: 2.48, extentMax: 3.35,
  kind: 'sweep', objects: [],
  params: {
    radius: { default: 2, min: 1.35, max: 2.65, about: 'Radius of the circular footprint in units.' },
    height: { default: 1, min: 0.74, max: 1.18, about: 'Height of the crown in footprint radii.' },
    depth: { default: 0.22, min: 0.12, max: 0.34, about: 'Apparent depth of the rim as a fraction of its radius.' },
    ribs: { default: 5, min: 2, max: 8, about: 'Number of sparks climbing the near face between the two edges.' },
    climb: { default: 0.82, min: 0.56, max: 1.04, about: 'Seconds for the leading pair to reach the crown.' },
    trail: { default: 0.48, min: 0.24, max: 0.78, about: 'Fraction of each arc covered by the bright taper behind a spark.' },
    width: { default: 0.15, min: 0.095, max: 0.21, about: 'Width of a bright trail at its leading end in units.' },
    glint: { default: 0.19, min: 0.12, max: 0.28, about: 'Size of the travelling stars in units.' },
    sparks: { default: 9, min: 3, max: 15, about: 'Number of small sparks shed along each rising trail.' },
  },
  variants: {
    purple: { about: 'Long violet spark trails outline a purple dome with lilac tips.',
      colors: ['#ae53ff', '#7324dc', '#e099ff', '#fff1ff'], params: { trail: 0.7, ribs: 6, glint: 0.23 } },
    sanctuary: { about: 'A broad, low golden refuge closes slowly over a group.',
      colors: ['#ffc452', '#cf6419', '#ffe88a', '#fff8da'], params: { radius: 2.55, height: 0.76, climb: 1.02, ribs: 8, width: 0.108 } },
    snap: { about: 'A compact guard flashes into place with three short, heavy streaks across its face.',
      speed: 1.25, params: { radius: 1.45, ribs: 3, trail: 0.27, width: 0.19, climb: 0.59, sparks: 3 } },
  },
  build(fx) {
    const { radius, height, depth, ribs, climb, trail, width, glint, sparks } = fx.p as Record<
      'radius' | 'height' | 'depth' | 'ribs' | 'climb' | 'trail' | 'width' | 'glint' | 'sparks', number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const weight = Math.sqrt(fx.intensity) * (flat ? 1.18 : 1);
    const line = width * weight;
    const rise = radius * height;
    const count = Math.round(ribs);
    const seal = 0.11 + climb;
    const end = 1.69;
    const hold = keys([0, 0], [0.08, 1], [0.75, 1], [0.97, 0]);

    // The front and rear lips share their endpoints with the two silhouette arcs.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'rim', dur: end, segments: 44,
        path: s => [radius * Math.cos(Math.PI * s), side * radius * depth * Math.sin(Math.PI * s)],
        width: u => line * (side < 0 ? 0.82 : 0.45) * hold(u), taper: () => 1,
        color: side < 0 ? ['primary', 'accent', 'primary'] : 'secondary', glow: 0.48 });
    }

    // Keep the ribbons, the star quads and the shed sparks in consecutive batches.
    const stars: Array<() => void> = [];
    const flecks: Array<() => void> = [];
    for (let i = 0; i <= count + 1; i++) {
      const edge = i === 0 || i === count + 1;
      const longitude = Math.PI * (i + (edge ? 0 : (fx.rand.next() - 0.5) * 0.32)) / (count + 1);
      const x = radius * Math.cos(longitude);
      const y = -radius * depth * Math.sin(longitude);
      const point = (t: number): [number, number] => {
        const a = Math.PI * 0.5 * t;
        return [x * Math.cos(a), rise * Math.sin(a) + y * Math.cos(a)];
      };
      const at = edge ? 0.11 : 0.16 + 0.26 * fx.rand.next();
      const dur = edge ? climb : climb * (0.78 + 0.2 * fx.rand.next());
      const progress = (u: number) => 1.35 * u - 0.35 * u * u;
      const span = end - at;
      const stroke = line * (edge ? 1.24 : 0.76);
      const star = glint * weight * (edge ? 1.25 : 0.7 + 0.35 * fx.rand.next());
      // The outer pair leaves a continuous silhouette as the inner comets burn out.
      if (edge) fx.ribbon({ name: 'outline', at, dur: span, segments: 24,
        path: point, head: u => calm ? 1 : progress(Math.min(1, u * span / dur)),
        tail: u => calm ? 0 : ease.in(Math.max(0, (u - 0.76) / 0.24)),
        width: u => stroke * 0.67 * hold(u), taper: s => 1 - 0.38 * s,
        color: ['secondary', 'primary', 'accent'], glow: 0.46 });
      const head = (u: number) => calm ? 0.58 + 0.28 * Math.sin(longitude) : progress(u);
      const envelope = fade(0.09, 0.18);
      fx.ribbon({ name: 'trails', at, dur, segments: 18,
        path: (s, u) => point(head(u) - Math.min(head(u), trail) * (1 - s)),
        width: u => stroke * envelope(u),
        taper: s => edge ? 0.08 + 0.92 * s : 0.09 + 0.83 * s + star / stroke * Math.max(0, 1 - Math.abs(18 * s - 17)),
        color: ['secondary', 'primary', 'accent', 'core'], glow: 0.85 });
      if (edge) stars.push(() => fx.shape(burst, { name: 'stars', at, dur, pos: u => point(head(u)), size: u => star * envelope(u),
        color: 'accent', color2: 'core', p: { spikes: 4, sharp: 1.9, inner: 0.24, jitter: 0.1 }, glow: 0.86 }));
      // Cast off flecks from sampled positions on the very same path, not from a sphere.
      for (let j = 0; j < 3; j++) {
        const u = (j + 0.32 + 0.46 * fx.rand.next()) / 3;
        flecks.push(() => fx.sprites({ name: 'sparks', at: at + dur * u, from: { shape: 'point', at: point(head(u)) },
          sprite: 'spark', count: sparks * fx.intensity / 3, life: [0.17, 0.32],
          speed: calm ? 0 : [0.7, 2.1], dir: longitude * 2, spread: 6.28, drag: 3, gravity: calm ? 0 : 1.6,
          size: [glint * 0.26, glint * 0.46], aspect: [1.1, 2.1], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'primary'], glow: 0.82 }));
      }
    }
    for (const draw of flecks) draw();
    for (const draw of stars) draw();
    // A single snap of light marks where the outer paths meet.
    const flare = keys([0, 0], [0.18, 1], [0.42, 0.66], [1, 0]);
    fx.shape(burst, { name: 'crown', at: seal - 0.08, dur: 0.45, pos: [0, rise],
      size: u => glint * weight * (calm ? 1.2 : 2.55) * flare(u),
      color: 'accent', color2: 'core', p: { spikes: 6, sharp: 1.6, inner: 0.26, jitter: 0.16 }, glow: 0.85 });
    fx.sound('shield');
    fx.sound('pop', { at: seal, volume: 0.35 });
  },
});
