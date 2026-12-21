import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { lockPrism } from '../../shapes/crystal-spark-lock.ts';

export default defineEffect({
  id: 'ice.crystal-spark-lock',
  title: 'Sparks freeze on crystal impact',
  category: 'ice',
  use: 'Place at the centre of a crystal that catches incoming sparks and freezes their trails into spikes.',
  find: {
    en: ['sparks freeze on crystal impact', 'crystal catches sparks', 'embers crystallize on contact', 'spark trails frozen in place', 'ice spike counter'],
    zh: ['火花撞上水晶瞬间冻结', '冰晶凝固火花', '火星接触结冰', '冻结的火花轨迹'],
  },
  events: ['hit.heavy', 'bullet.impact'],
  timing: 'once', duration: 1.18, extent: 2.35, extentMax: 3.15,
  kind: 'spray', objects: ['crystal'], elemental: true,
  params: {
    count: { default: 11, min: 6, max: 17, about: 'Number of sparks caught on the faces of the crystal.' },
    radius: { default: 0.84, min: 0.55, max: 1.1, about: 'Half the height of the target prism in units.' },
    reach: { default: 1.32, min: 0.68, max: 1.78, about: 'Distance travelled by incoming sparks before they stop.' },
    flight: { default: 0.29, min: 0.17, max: 0.42, about: 'Seconds before the first spark hits the crystal.' },
    length: { default: 0.88, min: 0.44, max: 1.18, about: 'Length of the longest frozen trail in units.' },
    width: { default: 0.15, min: 0.095, max: 0.19, about: 'Half-width of a frozen spike at its broadest cut.' },
    hold: { default: 0.33, min: 0.14, max: 0.42, about: 'Seconds the ice stays locked before shrinking away.' },
  },
  variants: {
    needles: { about: 'A dense array of fine needles freezes around a small crystal.', params: { count: 17, width: 0.095, length: 1.17, radius: 0.63 } },
    permafrost: { about: 'A heavy blue prism holds a few broad spikes for a long freeze.', colors: ['#71dcff', '#3153bf', '#a1fffa', '#ffffff'], params: { count: 7, width: 0.17, radius: 1.08, hold: 0.42 }, speed: 0.82 },
    parry: { about: 'A quick close-range catch leaves short violet splinters.', params: { reach: 0.72, length: 0.5, flight: 0.18, hold: 0.15 }, colors: ['#bba4ff', '#6231ba', '#ffbd51'], speed: 1.25 },
  },
  build(fx) {
    const { count, radius, reach, flight, length, width, hold } = fx.p as Record<'count' | 'radius' | 'reach' | 'flight' | 'length' | 'width' | 'hold', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const phase = fx.rand.angle();
    const n = Math.max(4, Math.round(count * k));
    const life = flight + hold + 0.31;
    const close = keys([0, 0.75], [0.09, 1], [(flight + hold + 0.08) / life, 1], [1, 0]);
    fx.shape(lockPrism, {
      name: 'crystal', dur: life, size: u => r * close(u),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { waist: 0.51, gleam: ramp(-1.4, 1.4) },
    });

    // Intersect each ray with both the vertical faces and the pyramidal caps.
    // The spark tip and the foot of its ice spear share this exact contact point.
    const rays = Array.from({ length: n }, (_, i) => {
      const a = phase + (i + fx.rand.range(-0.23, 0.23)) * Math.PI * 2 / n;
      const x = Math.cos(a), y = Math.sin(a);
      const z = fx.rand.range(-0.68, 0.68);
      const surface = r * Math.min(0.51 / Math.max(0.01, Math.abs(x)), 0.94 / (Math.abs(y) + 0.48 * Math.abs(x) / 0.51));
      return { x, y, z, a, surface, hit: flight + (i === 0 ? 0 : fx.rand.range(0, 0.095)),
        travel: reach * k * fx.rand.range(0.72, 1) * (fx.reduced ? 0.25 : 1),
        span: length * k * fx.rand.range(0.58, 1), thick: width * k * fx.rand.range(0.72, 1.12) };
    });
    const hot = fx.recoloured('sparks') ? 'accent' : 'gold';
    // Keep each material together so the renderer can batch all the spark heads,
    // then all the ribbons, without alternating field and ribbon draw calls.
    for (const { x, y, z, a, surface, hit, travel, thick } of rays) {
      const start = surface + travel;
      fx.sprites({ name: 'sparks', count: 1, life: hit, sprite: 'spark',
        from: { shape: 'point', at: [x * start, y * start] },
        flight: { from3d: { shape: 'sphere', at: [x * start, y * start, z * travel], r: 0 }, tilt: -Math.atan(z) },
        dir: a + Math.PI, spread: 0, speed: travel / hit,
        size: thick * 0.78, aspect: 1.6, color: ['core', hot, 'core'], glow: 0.86 });
    }
    for (const [i, ray] of rays.entries()) {
      const { x, y, surface, hit, travel, span, thick } = ray;
      fx.ribbon({ name: 'sparks', dur: hit, segments: 6,
        path: (s, u) => {
          const d = surface + travel * (1 - u) + (1 - s) * span * (0.39 + 0.37 * u);
          return [x * d, y * d];
        },
        width: thick * 1.08, taper: s => s * (1.24 - 0.38 * s),
        color: [hot, hot, 'core'], glow: 0.8 });
      const dur = hold + 0.23;
      const growth = (u: number) => ease.outCubic(Math.min(1, u * dur / 0.11));
      const thaw = (u: number) => ease.smooth(Math.min(1, (1 - u) * dur / 0.2));
      const distance = (s: number, u: number) => surface * close((hit + dur * u) / life)
        + (span * (0.76 + 0.24 * growth(u)) * s - thick * 0.52 * (1 - s)) * thaw(u);
      fx.ribbon({ name: 'ice', at: hit, dur, segments: 10,
        path: (s, u) => {
          const d = distance(s, u);
          return [x * d, y * d];
        },
        width: u => 2 * thick * (0.5 + 0.5 * growth(u)) * thaw(u),
        taper: s => Math.min(0.24 + s * 2.6, (1 - s) / 0.7),
        color: ['secondary', 'secondary', i % 2 ? 'primary' : 'accent', 'core'], glow: 0.18 });
      fx.ribbon({ name: 'ice', at: hit, dur, segments: 8,
        path: (s, u) => {
          const d = distance(s, u);
          const bevel = thick * Math.min(s * 1.4, (1 - s) * 0.6) * thaw(u);
          return [x * d - y * bevel, y * d + x * bevel];
        },
        width: u => thick * 0.8 * thaw(u), taper: s => Math.min(s * 3.2, (1 - s) * 1.4),
        color: ['core', 'accent', 'core'], glow: 0.45 });
    }
    fx.field({ name: 'chips', at: flight, emit: 0.09, count: count * 1.6 * fx.intensity,
      from3d: { shape: 'sphere', r: 0.49 * r }, sprite: 'shard', life: [0.18, 0.37],
      speed: [2.2 * k, 4.6 * k], gravity: 3.6, drag: 3.5, spin: [-5, 5],
      size: [width * 0.42, width * 0.75], sizeOver: u => 1 - u * u, aspect: [1.3, 2.3],
      color: ['core', 'accent', 'primary'], glow: 0.55 });
    fx.light({ name: 'contact', at: flight, dur: 0.18, radius: 2.2 * r, intensity: u => 1 - u, color: 'accent' });
    fx.signal('freeze', flight);
    fx.feel({ shake: 0.07, hitstop: 28, at: flight });
    fx.sound('hit', { at: flight, pitch: 1.42, volume: 0.75 });
  },
});
