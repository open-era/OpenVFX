import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { pusherTin } from '../../shapes/drum-can-pusher.ts';

const duration = 2.4;
const progress = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'tech.drum-can-pusher',
  title: 'Spinning drum pushing cans',
  category: 'tech', kind: 'orbit', objects: ['drum', 'ribs', 'cans', 'tabs'],
  use: 'Place at the foot of a rotary feeder to sweep a row of cans around the drum and out to the right.',
  find: {
    en: ['spinning drum pushing cans', 'rotary can feeder', 'roller pushing tins', 'bottling line can transfer', 'can sorting wheel'],
    zh: ['旋转滚筒推动易拉罐', '罐头输送', '分罐转轮', '灌装线推罐'],
  },
  events: ['hit.heavy'], timing: 'once', duration,
  extent: 2.05, extentMax: 2.75, center: [0.46, 0.78],
  params: {
    radius: { default: 0.52, min: 0.42, max: 0.62, about: 'Radius of the driving drum.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of cans in the feed.' },
    tin: { default: 0.24, min: 0.19, max: 0.29, about: 'Radius of each tall can.' },
    ribs: { default: 6, min: 4, max: 8, about: 'Number of raised vertical rollers on the drum.' },
    reach: { default: 1.92, min: 1.19, max: 2.53, about: 'Distance the leading can slides past the tangent point.' },
    drive: { default: 0.67, min: 0.51, max: 0.75, about: 'Fraction of the play spent advancing the line.' },
    sparks: { default: 12, min: 6, max: 21, about: 'Flecks thrown off by each departing can.' },
  },
  variants: {
    brass: { about: 'A large brass wheel nudges a pair of wide cans a short distance.',
      colors: ['#e7a24e', '#703444', '#fff5b5'], params: { radius: 0.61, count: 2, tin: 0.29, reach: 1.25, ribs: 4 } },
    express: { about: 'A fast blue feeder sends four narrow tins down a long chute.',
      colors: ['#49b0f4', '#233686', '#c0ff90'], speed: 1.25, params: { drive: 0.53, count: 4, tin: 0.2, reach: 2.48, ribs: 8 } },
    quiet: { about: 'A small slow drum feeds tins without the shower of sparks.',
      speed: 0.75, params: { radius: 0.42, drive: 0.75, ribs: 5, reach: 1.45 }, parts: { sparks: { off: true } } },
  },
  build(fx) {
    const { radius, count, tin, ribs, reach, drive, sparks } = fx.p as Record<
      'radius' | 'count' | 'tin' | 'ribs' | 'reach' | 'drive' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k, t = tin * k, n = Math.round(count);
    const orbit = r * 1.1 + t;
    const gap = 2 * Math.asin(1.13 * t / orbit);
    const phase = fx.rand.angle();
    const start = fx.rand.range(0.23, 0.46);
    const travel = start + reach * k / orbit;
    const show = keys([0, 0], [0.1, 1], [0.82, 1], [0.96, 0], [1, 0]);
    const sweep = (u: number) => travel * ease.smooth(progress((u - 0.09) / drive));
    const spin = (u: number) => phase + sweep(u) * orbit / r * (fx.reduced ? 0.22 : 1);
    const trim = (u: number) => progress((show(u) - 0.94) / 0.06);
    const height = (u: number) => r * show(u) / 0.22;
    for (const side of [0, Math.PI]) {
      fx.ribbon({ name: 'sweep', space: 'ground', dur: duration * 0.96, segments: 22, head: 1, tail: u => ease.smooth(progress((u - 0.8) / 0.16)),
        path: (s, u) => {
          const a = spin(u) + side + s * 2.15;
          return [1.34 * orbit * Math.cos(a), 1.34 * orbit * Math.sin(a)];
        },
        width: u => 0.085 * k * show(u), taper: s => Math.sin(s * Math.PI) ** 0.6,
        color: ['secondary', 'primary', 'accent'], glow: 0.24 });
    }
    fx.mesh({ name: 'drum', geometry: 'column', size: height, rot: spin,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.04,
      fallback: { shape: pusherTin, spec: { size: [u => 1.12 * r * show(u), u => 2.62 * r * show(u)],
        pos: u => [0, height(u) * 0.433], color: 'secondary', color2: 'primary', color3: 'accent', p: { phase: spin } } } });
    fx.mesh({ name: 'ribs', geometry: 'column', count: Math.round(ribs), variation: 0,
      pos: [0, 0, 0.53 * r / 0.22], radius: u => 0.82 * r * show(u), rot: spin,
      size: u => 0.37 * height(u) * progress((show(u) - 0.58) / 0.42),
      color: 'accent', color2: 'secondary', color3: 'primary', emissive: 0.08, fallback: 'none' });
    fx.mesh({ name: 'drum', geometry: 'ring3', pos: [0, 0, r / 0.22], rot: spin,
      size: u => r * trim(u), color: 'accent', color2: 'secondary', color3: 'core', fallback: 'none' });

    // Carry cans on the drum circumference, then preserve tangential velocity along +x.
    for (let i = n - 1; i >= 0; i--) {
      const lag = start + gap * i;
      const angle = (u: number) => {
        const advance = sweep(u);
        const coast = Math.max(0, advance - start - gap * (n - 1));
        return advance - lag - (fx.reduced ? 0.85 * coast : 0);
      };
      const bearing = (u: number) => Math.atan(Math.max(0, angle(u))) + Math.min(0, angle(u)) - TAU / 4;
      const distance = (u: number) => orbit * Math.hypot(1, Math.max(0, angle(u)));
      const x = (u: number) => distance(u) * Math.cos(bearing(u));
      const y = (u: number) => distance(u) * Math.sin(bearing(u));
      const canHeight = (u: number) => t * show(u) / 0.22;
      const label = i % 2 ? 'primary' : 'accent';
      fx.mesh({ name: 'cans', geometry: 'column', rot: bearing, radius: distance, size: canHeight,
        color: label, color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.05,
        fallback: { shape: pusherTin, spec: { size: [u => 1.12 * t * show(u), u => 2.62 * t * show(u)],
          pos: u => [x(u), 0.5 * y(u) + 0.433 * canHeight(u)], color: label, color2: 'secondary', color3: 'core', p: { phase: angle } } } });
      fx.mesh({ name: 'tabs', geometry: 'column', rot: bearing, radius: u => distance(u) - 0.38 * t, pos: [0, 0, t / 0.22],
        size: u => 0.89 * t * trim(u), tilt: 1.49, color: 'core', color2: 'primary', color3: 'accent', emissive: 0.3, fallback: 'none' });
      if (lag < travel) {
        const release = 0.5 - Math.sin(Math.asin(1 - 2 * lag / travel) / 3);
        const at = duration * (0.09 + drive * release);
        fx.field({ name: 'sparks', at, sprite: 'spark', count: sparks * fx.intensity, emit: 0.06,
          from3d: { shape: 'sphere', at: [0, t * 1.75, -r], r: t * 0.4 },
          dir: 0.42, spread: 1.5, speed: [1.7 * k, 3.8 * k], drag: 3, gravity: 6 * k, life: [0.14, 0.32],
          size: [0.036 * k, 0.067 * k], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.54 });
        fx.sound('hit', { at, pitch: 1.12 + i * 0.13, volume: 0.29 });
      }
    }
    fx.sound('whoosh', { at: 0.15, pitch: 0.68, volume: 0.32 });
  },
});
