import { defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Params = 'count' | 'travel' | 'radius' | 'width' | 'depth' | 'cadence' | 'chop';

function wake(fx: Fx<Params>, calm: boolean) {
  const { radius, width, depth, cadence, chop } = fx.p;
  const n = Math.round(fx.p.count);
  const k = Math.sqrt(fx.intensity);
  const travel = fx.p.travel * (calm ? 0.74 : 1);
  const flat = fx.look.solid > 0;
  const life = 2.1 - cadence;
  const weight = width * k * (fx.look.theme.pixel ? 1.24 : 1);
  const fadeWave = fade(0.12, 0.46);
  const envelope = (u: number) => fadeWave(flat ? Math.min(1, u / 0.94) : u);
  const open = Math.min(1, travel / 3);
  const phase = fx.rand.next() * TAU;
  const spread = (u: number) => radius * (calm ? 0.56 + 0.36 * u : 0.18 + 0.82 * (0.4 * u + 0.6 * ease.out(u)));
  const washLife = fade(0.28, 0.5);

  // The dragged surface stretches between the successive outer tips.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wash', dur: 2.1, space: 'ground', segments: 16,
      head: (u) => Math.min(1, u * 2.1 / cadence),
      tail: (u) => Math.max(0, (u * 2.1 - life) / cadence),
      path: (s, u) => {
        const age = Math.max(0, Math.min(1, (u * 2.1 - s * cadence) / life));
        return [travel * (s - 0.5), side * (spread(age) * 0.88 + chop * Math.sin(19 * s + phase + side * u))];
      },
      width: (u) => weight * 1.6 * open * washLife(u),
      taper: (s) => Math.sin(Math.PI * s) ** 0.6,
      color: ['secondary', 'primary', 'accent'], alpha: flat ? 1 : 0.73, glow: 0.26,
    });
  }

  // Every passing waterline leaves a widening arc at a fixed point on the surface.
  // As the run shortens the two tips join, giving concentric rings at zero travel.
  for (let i = 0; i < n; i++) {
    const fraction = i / (n - 1);
    const at = cadence * fraction;
    const x = travel * (fraction - 0.5);
    const wave = phase + i * 1.65;
    const span = Math.PI * (1 - 0.43 * open);
    const point = (angle: number, u: number, offset: number): Vec2 => {
      const r = spread(u) + offset + chop * (calm ? 0.4 : 1) *
        (Math.sin(4 * angle + wave + u * 3) + 0.35 * Math.sin(7 * angle - wave - u * 5));
      return [x + r * depth * Math.cos(angle), r * Math.sin(angle)];
    };
    const crest = (s: number, u: number) => point((s * 2 - 1) * span, u, 0);
    const taper = (s: number) => 1 - open + open * Math.sin(Math.PI * s) ** 0.35 *
      (1 - 0.85 * Math.exp(-55 * (s - 0.5 + 0.08 * Math.sin(wave)) ** 2) + 0.12 * Math.sin(s * 30 + wave));
    const body = (u: number) => weight * envelope(u) * (1.12 - 0.43 * u);
    const alpha = (u: number) => flat ? 1 : envelope(u);
    fx.ribbon({
      name: 'trough', at, dur: life, space: 'ground', segments: 20,
      path: (s, u) => point((s * 2 - 1) * span, u, -0.68 * body(u)),
      width: (u) => body(u) * 1.35, taper, color: 'secondary',
      alpha: (u) => flat ? 1 : 0.56 * alpha(u), glow: 0.08,
    });
    fx.ribbon({
      name: 'crests', at, dur: life, space: 'ground', segments: 20,
      path: crest, width: body, taper, color: 'primary', alpha, glow: 0.38,
    });
    for (const side of [-1, 1]) {
      const start = side * (0.9 + 0.2 * fx.rand.next());
      const arc = 0.46 + 0.62 * fx.rand.next();
      fx.ribbon({
        name: 'reflections', at, dur: life, space: 'ground', segments: 5,
        path: (s, u) => point(start + side * ((s - 0.5) * arc + (calm ? 0 : u * 0.25)), u, 0.4 * body(u)),
        width: (u) => body(u) * 0.85, taper: (s) => Math.sin(Math.PI * s) ** 0.55,
        color: ['accent', 'core', 'accent'], alpha, glow: 0.56,
      });
    }
  }
  fx.sound('whoosh', { volume: 0.26, pitch: 0.72 });
  fx.sound('rain', { at: 0.11, volume: 0.26, pitch: 1.18 });
}

export default defineEffect({
  id: 'water.fading-wake',
  title: 'Fading Water Trail',
  category: 'water',
  use: 'Place at the midpoint of a swimmer’s glide to leave a broad wake that spreads and fades behind them.',
  find: {
    en: ['fading wide water trail', 'swimmer wake', 'boat wake', 'water dash trail', 'spreading wake', 'trailing ripples'],
    zh: ['渐隐水迹', '宽阔水波', '游泳尾流', '船尾波', '水面涟漪'],
  },
  events: ['dash', 'water.splash'],
  timing: 'once',
  duration: 2.2,
  extent: 3.25,
  extentMax: 4.95,
  kind: 'reflect',
  objects: [],
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of wave crests left by the crossing.' },
    travel: { default: 4.2, min: 0, max: 5.4, about: 'Length of the glide in units, with 0 for concentric rings and no trailing wash.' },
    radius: { default: 1.55, min: 0.95, max: 2.15, about: 'Distance each wave spreads to either side.' },
    width: { default: 0.2, min: 0.1, max: 0.28, about: 'Thickness of the raised waterline.' },
    depth: { default: 0.72, min: 0.45, max: 1.05, about: 'Forward reach of a wave relative to its radius.' },
    cadence: { default: 0.84, min: 0.56, max: 1.17, about: 'Seconds between the first and last wave.' },
    chop: { default: 0.05, min: 0, max: 0.085, about: 'Height of the smaller ripples, with 0 for a smooth surface.' },
  },
  variants: {
    slowRings: {
      about: 'Broad, slow rings spread from a single point on a still pond.',
      params: { travel: 0, count: 5, depth: 1, radius: 2.15, chop: 0.012, cadence: 0.94, width: 0.16 },
      speed: 0.5, volume: 0.42,
    },
    racing: {
      about: 'A fast narrow train of silver ripples follows a darting fish.',
      speed: 1.7, colors: ['#79cfff', '#2261ba', '#e1fbff'],
      params: { travel: 5.4, count: 8, depth: 0.55, radius: 0.98, width: 0.1 },
    },
    lagoon: {
      about: 'Three large rolling turquoise waves follow a lazy paddle across a lagoon.',
      colors: ['#17e8bf', '#037c91', '#ebfff5'], speed: 0.83,
      params: { radius: 1.95, count: 3, width: 0.21, chop: 0.075 },
    },
    luminousDart: {
      about: 'A darting fish leaves bright glowing cyan trails that linger on the water.',
      colors: ['#5cffd9', '#069b9b', '#f4fffb'], glow: 2.2, speed: 1.35, intensity: 1.15,
      params: { travel: 5.2, count: 7, radius: 0.98, width: 0.13, depth: 0.48, cadence: 0.56, chop: 0.02 },
    },
    podWakes: {
      about: 'Wide, closely spaced wake arcs overlap across the water like a pod of dolphins gliding together.',
      colors: ['#5fc9ff', '#0a5a96', '#f2ffff'], glow: 1.4, speed: 1.05,
      params: { travel: 4.2, count: 8, radius: 1.85, width: 0.14, depth: 0.9, cadence: 0.72, chop: 0.085 },
    },
  },
  build(fx) { wake(fx, false); },
  reduced(fx) { wake(fx, true); },
});
