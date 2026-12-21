import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'beam.hot-burst-to-blue-beam',
  title: 'Hot burst to blue beam',
  category: 'beam',
  use: 'Place at a cannon muzzle when an explosive flash breaks open into a blue beam along the firing direction.',
  find: {
    en: ['hot burst to blue beam', 'fiery blast into blue laser', 'explosive beam ignition', 'plasma cannon muzzle burst', 'gold flash then blue ray'],
    zh: ['爆燃转蓝色光束', '火焰爆发后射出蓝色激光', '等离子炮口闪光', '能量炮发射'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.96, center: [1.5, 0], extent: 3.25, extentMax: 4.45,
  kind: 'lightcast', objects: [], elemental: true,
  params: {
    radius: { default: 1.48, min: 0.9, max: 2, about: 'Reach of the hot starburst at the muzzle.' },
    points: { default: 9, min: 5, max: 15, about: 'Number of teeth on the opening blast.' },
    sparks: { default: 23, min: 8, max: 42, about: 'Number of burning fragments ejected by the blast.' },
    ignition: { default: 0.16, min: 0.1, max: 0.26, about: 'Seconds of open flame before the beam breaks through.' },
    length: { default: 4.5, min: 3.2, max: 5.7, about: 'Distance from the muzzle to the point of the ray.' },
    width: { default: 0.57, min: 0.32, max: 0.9, about: 'Full thickness of the blue jacket around the beam.' },
    flare: { default: 0.48, min: 0.22, max: 0.78, about: 'Distance the two trailing fins peel away from the ray.' },
  },
  variants: {
    blueBeam: { about: 'Keep a fiery orange blast and a cobalt beam even in warm palettes.',
      colors: { bad: '#ff4819', gold: '#ffbe32', primary: '#169cff', secondary: '#2345e8', accent: '#68eaff', core: '#edffff' },
      params: { width: 0.7, flare: 0.61, points: 11 } },
    needle: { about: 'A small snap of flame fires a long, thin sniper shot.', speed: 1.25,
      params: { radius: 0.95, points: 6, sparks: 11, width: 0.33, length: 5.6, flare: 0.24 } },
    broadside: { about: 'A heavy cannon throws a dense shower of fragments around a short, thick blast.',
      params: { radius: 1.92, points: 13, sparks: 40, ignition: 0.23, length: 3.65, width: 0.88, flare: 0.75 } },
    ultraviolet: { about: 'A lingering violet lance cuts through a pink flare for an arcane weapon.',
      colors: ['#af60ff', '#4b29c9', '#ff629b', '#fff4fe'], speed: 0.8, params: { points: 5, ignition: 0.25, flare: 0.69 } },
  },
  build(fx) {
    const { radius, points, sparks, ignition, length, width, flare } = fx.p as
      Record<'radius' | 'points' | 'sparks' | 'ignition' | 'length' | 'width' | 'flare', number>;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const turn = fx.rand.angle();
    const r = radius * k * (calm ? 0.78 : 1);
    const hot = fx.recoloured('blast');
    const burn = ignition + 0.2;
    const open = keys([0, 0.45], [0.17, 1], [0.42, 0.94], [0.76, 0.46], [1, 0]);
    fx.shape(burst, {
      name: 'blast', dur: burn, size: u => r * open(u), rot: turn,
      color: hot ? 'secondary' : 'bad', color2: hot ? 'accent' : 'gold', glow: 0.43,
      p: { spikes: Math.round(points), sharp: 1.45, inner: ramp(0.37, 0.09), jitter: 0.37 },
    });
    fx.shape(burst, {
      name: 'blast', dur: burn * 0.86, size: u => 0.76 * r * open(u), rot: turn + 0.32,
      color: hot ? 'accent' : 'gold', color2: 'core', glow: 0.68,
      p: { spikes: Math.round(points) + 2, sharp: 2.1, inner: ramp(0.32, 0.12), jitter: 0.44 },
    });
    fx.sprites({
      name: 'cinders', sprite: 'spark', count: sparks * fx.intensity, emit: 0.065, life: [0.24, 0.5],
      from: { shape: 'ring', r: 0.14 * r }, speed: [2.4 * r, 5.7 * r], drag: 5.5, gravity: 3.8,
      size: [0.046, 0.086], aspect: [1.4, 3.2], sizeOver: fall(0.18, ease.in), glow: 0.78,
      color: fx.recoloured('cinders') ? ['core', 'accent', 'secondary'] : ['core', 'gold', 'bad'],
    });

    // A circular front folds edge-on and slides down the barrel as the ray escapes.
    const at = ignition;
    const dur = fx.duration - at - 0.06;
    const w = width * k;
    const phase = fx.rand.next() * TAU;
    const power = keys([0, 0.16], [0.12, 1.12], [0.31, 0.9], [0.62, 0.8], [0.81, 0.48], [1, 0]);
    const head = (u: number) => ease.out(clamp01(u / (calm ? 0.34 : 0.21)));
    const tail = (u: number) => ease.in(clamp01((u - 0.7) / 0.3));
    fx.shape(ring, {
      name: 'collar', at, dur: dur * 0.72, pos: u => [0.45 * length * ease.in(u), 0],
      size: [u => r * (0.72 - 0.48 * ease.outCubic(u)), u => r * (1.12 - 0.57 * u)],
      color: 'secondary', color2: 'primary', glow: 0.5,
      p: { radius: ramp(0.265, 0.66, ease.outCubic), width: ramp(0.143, 0, ease.in) },
    });
    const taper = (s: number) => (0.82 + 0.24 * (1 - s)) * Math.min(1, (1 - s) * 8, 0.3 + s * 10);
    fx.ribbon({
      name: 'jacket', at, dur, head, tail, path: s => [s * length, 0], taper,
      width: u => w * power(u), color: ['secondary', 'primary', 'secondary'], glow: 0.32,
    });
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'fins', at, dur, head, tail,
        path: (s, u) => {
          const ripple = calm ? 0 : Math.sin(phase + s * 13 - u * 10) * 0.12;
          const lift = Math.sin(Math.PI * s) * (1 - s) ** 2 * (1 + ripple);
          return [s * length, side * power(u) * (w * 0.29 + flare * k * lift)];
        },
        width: u => w * 0.28 * power(u), taper: s => Math.sin(Math.PI * s) ** 0.7,
        color: ['secondary', 'primary', 'accent'], glow: 0.52,
      });
    }
    fx.ribbon({
      name: 'ray', at, dur, head, tail, path: s => [s * length, 0], taper,
      width: u => w * 0.42 * power(u), color: ['primary', 'core', 'primary'], glow: 0.85,
    });
    fx.feel({ shake: 0.16, hitstop: 24 });
    fx.sound('hit', { pitch: 0.74 });
    fx.sound('hit', { at, pitch: 1.7, volume: 0.48 });
  },
});
