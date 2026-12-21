import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { landingPool, pleatedLamp } from '../../shapes/paper-lantern-landing.ts';

type Param = 'count' | 'size' | 'span' | 'height' | 'drift' | 'descent' | 'pool' | 'pleats';

function landing(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, size, span, height, drift, descent, pool, pleats } = fx.p;
    const { gravity, wind, solid } = fx.look;
    const flat = solid > 0;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const breeze = Math.tanh(wind / 20) * (calm ? 0.08 : 0.55);
    const fall = Math.sqrt(Math.abs(gravity)) * Math.sign(gravity);
    const envelope = keys([0, 0], [0.09, 1], [0.8, 1], [0.9, 0.82], [0.985, 0]);

    // Two staggered rows: the far row touches down first, behind the lower lamps.
    for (let j = 0; j < n; j++) {
      const back = j < Math.floor(n / 2);
      const i = back ? 2 * j + 1 : 2 * (j - Math.floor(n / 2));
      const lane = 2 * i / (n - 1) - 1;
      const phase = fx.rand.range(0, TAU);
      const base = back ? 0.68 : 0.05 * Math.abs(lane);
      const spacing = 2 * span / (n - 1);
      const r = size * Math.min(1, 0.58 + 0.45 * spacing) * (back ? 0.74 : 1) * fx.rand.range(0.94, 1.05) * k;
      const drop = height * (calm ? 0.25 : 1) * fx.rand.range(0.8, 1.04);
      const at = 0.085 * ((3 * i + 1) % 5);
      const dur = fx.duration - 0.16 - at;
      const touch = descent * (back ? 0.84 : 1) * fx.rand.range(0.94, 1.025);
      const progress = (u: number) => Math.max(-1, Math.min(1, fall * u / touch));
      const air = (u: number) => {
        const t = progress(u);
        const a = Math.abs(t);
        return 1 - t * (1 + a * (1 - a));
      };
      const x = (u: number) => lane * span + breeze * Math.min(1, u / touch) ** 2
        + drift * (calm ? 0.12 : 1) * air(u) * Math.sin(phase + 8.8 * u);
      const width = (u: number) => r * envelope(u);
      const squash = (u: number) => Math.max(0, 1 - Math.abs(progress(u) - 1) * 14)
        * Math.max(0, 1 - Math.abs(u - touch / Math.max(0.01, fall)) * 14);
      const tall = (u: number) => width(u) * (1 - (calm ? 0 : 0.12) * squash(u));
      const y = (u: number) => base + drop * air(u) + 0.89 * tall(u);
      const pos = (u: number): [number, number] => [x(u), y(u)];
      const tilt = (u: number) => (calm ? 0.018 : 0.18) * Math.cos(phase + 8.8 * u) * air(u);
      const heat = (u: number) => 0.86 + (calm ? 0 : 0.11 * Math.sin(phase + u * 22));
      const spread = (u: number) => envelope(u) * Math.max(0, 1 - 1.52 * air(u));
      const field = (u: number) => spread(u) > 0 ? r * pool : 0;
      const floorPos = (u: number): [number, number] => [x(u), base];
      const wave = (u: number) => Math.min(1, Math.max(0, (u - touch / Math.max(0.01, fall)) / 0.18));
      fx.shape(landingPool, {
        name: 'pools', at, dur, space: 'ground', pos: floorPos,
        size: [u => 1.6 * field(u), u => 0.35 * field(u)], color: 'secondary', color2: 'accent',
        color3: 'primary', glow: 0.34, p: { wave, spread },
      });
      fx.shape(flat ? disc : glow, {
        name: 'radiance', at, dur, pos, rot: tilt,
        size: u => width(u) * (flat ? 1.23 : 2.04), color: 'accent', color2: 'primary',
        glow: 0.64, alpha: flat ? 1 : u => heat(u) * envelope(u),
        p: flat ? { radius: 0.68, hole: -0.5 } : { power: 2.4 },
      });
      fx.shape(pleatedLamp, {
        name: 'paper', at, dur, pos, rot: tilt, size: [u => 1.3 * width(u), u => 1.3 * tall(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { pleats: Math.round(pleats), heat },
      });
    }
    fx.sound('sparkle', { at: 0.14, pitch: 0.76, volume: 0.24 });
    fx.sound('sparkle', { at: descent * (fx.duration - 0.44) * 0.88, pitch: 1.13, volume: 0.32 });
  };
}

export default defineEffect({
  id: 'light.paper-lantern-landing',
  title: 'Paper lantern landing',
  category: 'light',
  use: 'Place at the centre of a checkpoint clearing to let floating paper lanterns settle gently into pools of light.',
  find: {
    en: ['floating paper lights landing slowly', 'paper lanterns drifting down', 'sky lanterns settling on the ground', 'descending wish lights'],
    zh: ['纸灯缓缓落地', '孔明灯飘落', '许愿灯降落', '纸灯笼轻轻落下'],
  },
  events: ['checkpoint', 'victory'],
  kind: 'glow', objects: ['paper'], elemental: true,
  timing: 'once', duration: 4.8,
  center: [0, 1.45], extent: 2.95, extentMax: 4.2,
  params: {
    count: { default: 5, min: 2, max: 5, about: 'Number of lanterns in the two rows.' },
    size: { default: 0.54, min: 0.34, max: 0.61, about: 'Half-height of the paper shades in units.' },
    span: { default: 1.84, min: 1.38, max: 2.24, about: 'Distance from the centre to the outer landing spots.' },
    height: { default: 2.45, min: 1.35, max: 3.18, about: 'Height from which the paper lights drift down.' },
    drift: { default: 0.32, min: 0.06, max: 0.53, about: 'Sideways swing of a shade before it comes to rest.' },
    descent: { default: 0.68, min: 0.48, max: 0.76, about: 'Fraction of each flight before the front row touches down.' },
    pool: { default: 1.32, min: 0.9, max: 1.76, about: 'Width of the pool of light relative to its lantern.' },
    pleats: { default: 5, min: 3, max: 9, about: 'Number of horizontal folds across the paper.' },
  },
  variants: {
    vigil: { about: 'Two large amber lanterns drift down together for a quiet vigil.', colors: ['#ff983e', '#bd382d', '#ffda74'], speed: 0.8, params: { count: 2, size: 0.61, span: 1.38, drift: 0.1 } },
    snowfall: { about: 'A high flight of small icy lights sways in the night air.', colors: ['#77dfff', '#455ad0', '#befff1'], params: { count: 5, height: 3.1, drift: 0.49, size: 0.36, span: 2.18 } },
    garden: { about: 'Three low rose lights settle early and linger over broad pools.', colors: ['#ff7691', '#a22b76', '#ffcc78'], params: { count: 3, height: 1.5, descent: 0.5, pool: 1.72, pleats: 3 } },
    painted: { about: 'Two large softly backlit painted shades glow cream and teal as they drift down slowly.', colors: ['#2f9aa6', '#ffdca0', '#fff5cf'], speed: 0.72, glow: 1.35, saturation: 1.08, params: { count: 2, size: 0.61, span: 1.46, height: 1.9, drift: 0.08, descent: 0.58, pool: 1.66, pleats: 7 } },
  },
  build: landing(false), reduced: landing(true),
});
