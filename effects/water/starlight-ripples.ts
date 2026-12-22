import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'radius' | 'depth' | 'count' | 'spread' | 'swell' | 'shine' | 'speed' | 'thickness';
const turn = 2 * Math.PI;
const tip = (s: number) => Math.sin(Math.PI * s) ** 0.7;
const ray = (s: number) => (1 - Math.abs(2 * s - 1)) ** 2.3;

function reflection(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { radius, depth, count, spread, swell, shine, speed, thickness } = fx.p as Record<Params, number>;
    const R = radius * Math.sqrt(fx.intensity);
    const width = R * thickness * (fx.look.theme.pixel > 0 ? 1.18 : fx.look.solid > 0 ? 1.13 : 1);
    const phase = fx.rand.next() * turn;
    const cycles = calm ? 1 : Math.round(speed);
    const motion = calm ? 0.13 : 1;
    const shared = {
      space: 'ground' as const,
      segments: 8,
      close: {
        size: keys([0, 1], [0.32, 0.72], [0.8, 0]),
        alpha: keys([0, 1], [0.38, 1], [0.78, 0]),
      },
    };

    // Leave gaps along the sides of the ellipses where a low wave turns away from the light.
    for (let i = 0; i < 3; i++) {
      const offset = phase + i * turn / 3;
      const flow = (u: number) => offset + turn * cycles * u;
      for (let j = 0; j < 4; j++) {
        const start = j * turn / 4 + 0.07 + fx.rand.next() * 0.33;
        const arc = 0.81 + fx.rand.next() * 0.56;
        fx.ribbon({
          ...shared, name: 'ripples', segments: 12, color: ['secondary', 'primary', 'secondary'], glow: 0.24,
          width: u => width * (1.27 - 0.12 * i + motion * 0.34 * Math.sin(flow(u) + j)), taper: tip,
          path: (s, u) => {
            const a = start + arc * s + 0.16 * motion * Math.cos(flow(u));
            const r = 0.41 + i * 0.244 + swell * (motion * 0.62 * Math.sin(flow(u)) + 0.23 * Math.cos(5 * a + flow(u)));
            return [R * r * Math.cos(a), R * depth * r * Math.sin(a)];
          },
        });
      }
    }

    // A chain of short mirrors: the facing slope widens while the far side breaks into flecks.
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const z = (i + 0.5) / n;
      const y = 0.78 - 1.57 * z;
      const x = spread * (fx.rand.next() - 0.5) * (0.49 + z * (1 - 0.32 * z ** 3));
      const span = (0.094 + fx.rand.next() * 0.158) * (0.67 + z * 0.5);
      const bias = phase + 2.4 * fx.rand.next() + 10 * z;
      const tide = (u: number) => turn * cycles * u + bias;
      const gleam = (u: number) => 0.69 + motion * 0.31 * Math.cos(tide(u));
      const cx = (u: number) => x + swell * motion * Math.sin(tide(u));
      const cy = (u: number) => y + swell * motion * 0.57 * Math.cos(tide(u));
      fx.ribbon({
        ...shared, name: 'facets', color: ['primary', 'accent', 'primary'], glow: 0.72,
        width: u => width * (1.25 + z) * gleam(u), taper: tip,
        path: (s, u) => [R * (cx(u) + (2 * s - 1) * span * gleam(u)),
          R * depth * (cy(u) + swell * 0.24 * Math.sin(6 * s - 3) * Math.cos(tide(u)))],
      });
      if (i % 3 === 1) {
        // Keep the two rays anchored to the same luminous facet.
        const length = shine * (0.8 + fx.rand.next() * 0.38);
        const flare = (u: number) => length * (0.36 + 0.64 * gleam(u) ** 2);
        for (const vertical of [false, true]) {
          fx.ribbon({
            ...shared, name: 'stars', glow: 0.92, color: ['accent', 'core', 'accent'], taper: ray,
            width: u => R * flare(u) * 0.56,
            path: (s, u) => {
              const d = (2 * s - 1) * flare(u);
              return [R * (cx(u) + (vertical ? 0 : d * 0.85)), R * (depth * cy(u) + (vertical ? d : 0))];
            },
          });
        }
      }
    }
    fx.sound('whoosh', { volume: 0.06, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'water.starlight-ripples',
  title: 'Starlight on ripples',
  category: 'water',
  use: 'Place on a night lake where passing ripples break the reflection of stars into flickering points and slivers.',
  find: {
    en: ['starlight breaking on water ripples', 'stars reflected in a lake', 'twinkling water surface', 'broken trail of light on waves', 'star glints on a pond'],
    zh: ['星光在水波上碎开', '湖面星光倒影', '水面波光粼粼', '夜晚水面闪烁的星光'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.5, extentMax: 3.4,
  kind: 'reflect', objects: [],
  params: {
    radius: { default: 2.5, min: 1.4, max: 3.4, about: 'Half width of the rippling patch in world units.' },
    depth: { default: 0.56, min: 0.34, max: 0.78, about: 'Front to back depth of the water relative to its width.' },
    count: { default: 13, min: 7, max: 18, about: 'Number of broken lengths of light across the ripples.' },
    spread: { default: 0.62, min: 0.18, max: 0.92, about: 'Sideways scatter of the reflected stars along the trail.' },
    swell: { default: 0.077, min: 0.025, max: 0.115, about: 'Distance the wave crests displace the glints as they roll.' },
    shine: { default: 0.214, min: 0.1, max: 0.25, about: 'Reach of each star point relative to the patch radius.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole wave cycles in each three-second loop.' },
    thickness: { default: 0.038, min: 0.02, max: 0.051, about: 'Width of the illuminated edges of each ripple.' },
  },
  variants: {
    polarNight: {
      about: 'A narrow silver trail shivers slowly over deep blue water.',
      colors: ['#548fd2', '#33488f', '#92e9ff', '#f1fbff'],
      params: { spread: 0.2, speed: 1, depth: 0.75, shine: 0.23, swell: 0.04 },
    },
    fireOpal: {
      about: 'Gold points scatter across quick violet waves in a shallow bay.',
      colors: ['#e98392', '#744aa6', '#ffbb54', '#fff4be'],
      params: { depth: 0.4, speed: 3, spread: 0.91, count: 17, thickness: 0.037 },
    },
    stillPond: {
      about: 'A few large stars hang over the faintest movement of a small pond.',
      colors: ['#3aaaad', '#386ea2', '#8bdcc5', '#fffbe0'],
      speed: 0.65, params: { count: 8, shine: 0.25, swell: 0.026, thickness: 0.042, depth: 0.63 },
    },
    tremblingDrop: {
      about: 'A small shaken bead of starlight trembles fast and flares like a droplet catching a star.',
      colors: ['#8fc7ff', '#24306e', '#e4f4ff', '#ffffff'],
      brightness: 1.15, glow: 1.6,
      parts: { ripples: { off: true } },
      params: { radius: 3, depth: 0.42, count: 8, spread: 0.2, swell: 0.115, shine: 0.25, speed: 4, thickness: 0.051 },
    },
  },
  build: reflection(false),
  reduced: reflection(true),
});
