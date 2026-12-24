import { clamp01, defineEffect } from '../../core/index.ts';
import { sandRider } from '../../shapes/sand-rider.ts';

const smooth = (t: number) => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};

export default defineEffect({
  id: 'earth.sand-figure-slide',
  title: 'Sand figure sliding downhill',
  category: 'earth',
  use: 'Place at the midpoint of a dune as a sand figure skids down to the right, throwing a wake of loose grains uphill.',
  find: {
    en: ['sand figure sliding downhill', 'sand golem sliding down a dune', 'sandman skidding down a slope', 'sand sculpture surfing downhill'],
    zh: ['沙人滑下沙丘', '沙子人形下坡滑行', '沙偶滑坡', '沙人滑沙扬尘'],
  },
  events: ['dash'],
  elemental: true,
  timing: 'once', duration: 1.8,
  extent: 3.25, extentMax: 4.2, center: [0, 0.53],
  kind: 'trail', objects: ['dune', 'figure'],
  params: {
    run: { default: 3.9, min: 2.6, max: 5.2, about: 'Distance the feet slide along the dune.' },
    slope: { default: 0.49, min: 0.25, max: 0.72, about: 'Downhill angle in radians.' },
    size: { default: 1.06, min: 0.75, max: 1.32, about: 'Size of the sand figure and its stance.' },
    thickness: { default: 0.84, min: 0.38, max: 1.15, about: 'Depth of the dune below its crest.' },
    acceleration: { default: 1.55, min: 1, max: 2.2, about: 'How late in the slide the figure gathers speed.' },
    count: { default: 9, min: 4, max: 16, about: 'Grains thrown off at each point of contact.' },
    spray: { default: 2.5, min: 1.3, max: 3.6, about: 'Launch speed of the sand kicked back from the heel.' },
    grit: { default: 1, min: 0.65, max: 1.55, about: 'Coarseness of the packed sand and the flying grains.' },
  },
  variants: {
    sandstone: { about: 'A heavy ochre figure cuts a deep track into a sunlit bank.', colors: ['#efba65', '#934124', '#ffda8c'], params: { size: 1.3, thickness: 0.74, grit: 1.4 }, speed: 0.84 },
    plunge: { about: 'A steep, fast drop throws a high plume of sand.', params: { slope: 0.71, run: 4.9, count: 15, spray: 3.5 }, speed: 1.22 },
    drift: { about: 'A little sand figure glides gently down a shallow drift.', params: { size: 0.78, run: 3.1, slope: 0.27, spray: 1.4, count: 5, acceleration: 1.1 }, speed: 0.88 },
    tinklingSlide: { about: 'A plain band of bright glittering dune grains spills down the slope with no figure above them.', colors: ['#fff7d6', '#e6b45c', '#ffffff'], glow: 0.9, speed: 1.1, params: { run: 4.4, slope: 0.44, size: 0.82, thickness: 0.72, acceleration: 1.6, count: 16, spray: 2.2, grit: 1.2 }, parts: { figure: { off: true }, grains: { size: 2.3, density: 2, glow: 1 } } },
  },
  build(fx) {
    const { run, slope, size, thickness, acceleration, count, spray, grit } = fx.p as Record<
      'run' | 'slope' | 'size' | 'thickness' | 'acceleration' | 'count' | 'spray' | 'grit', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 6.28);
    const c = Math.cos(slope), s = Math.sin(slope);
    const point = (x: number, y: number): [number, number] => [x * c + y * s, y * c - x * s];
    const half = run / 2 + size * 1.07;
    const progress = (u: number) => Math.pow(clamp01((u - 0.055) / 0.765), calm ? 1 : acceleration);
    const track = (u: number) => run * (progress(u) - 0.5) * (calm ? 0.32 : 1);
    const weight = (u: number) => smooth(u / 0.11) * smooth((0.94 - u) / 0.125);
    const body = (u: number) => size * weight(u);
    const bank = (u: number) => smooth(u / 0.09) * smooth((0.945 - u) / 0.145);
    const trim = {
      tail: (u: number) => 0.84 * smooth((u - 0.79) / 0.155),
      head: (u: number) => 1 - 0.16 * smooth((u - 0.86) / 0.085),
    };
    const profile = (v: number) => Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.44) *
      (0.94 + 0.055 * Math.sin(19 * v + phase) + 0.035 * Math.sin(33 * v));

    // The upper edge stays on the same rail as the soles, even as the bank recedes.
    fx.ribbon({ name: 'dune', ...trim, dur: fx.duration, segments: 48,
      path: (v, u) => point((2 * v - 1) * half, -0.49 * thickness * profile(v) * bank(u)),
      width: u => thickness * bank(u), taper: profile, color: ['accent', 'secondary', 'primary'], glow: 0 });
    fx.ribbon({ name: 'dune', ...trim, dur: fx.duration, segments: 40,
      path: v => point((2 * v - 1) * half, 0), taper: v => Math.pow(Math.sin(Math.PI * v), 0.35),
      width: u => 0.09 * bank(u), color: ['primary', 'core', 'accent'], glow: 0.05 });
    for (let i = 0; i < 3; i++) {
      const start = fx.rand.range(-0.93, -0.55) + i * 0.39;
      const length = fx.rand.range(0.44, 0.82);
      fx.ribbon({ name: 'dune', dur: fx.duration, segments: 16, tail: u => smooth((u - 0.75) / 0.08),
        path: (v, u) => point((start + v * length) * half, -thickness * (0.18 + i * 0.14 + 0.06 * Math.sin(v * 5 + phase)) * bank(u)),
        width: u => thickness * 0.085 * bank(u) * smooth((0.83 - u) / 0.08), taper: v => Math.sin(Math.PI * v), color: i === 1 ? 'primary' : 'accent', glow: 0 });
    }

    fx.ribbon({ name: 'furrow', dur: fx.duration, segments: 24, tail: u => smooth((u - 0.815) / 0.12),
      path: (v, u) => point(track(u) + size * (0.69 - (1 - v) * (1.15 + 0.95 * progress(u))), 0.045),
      width: u => 0.19 * body(u), taper: v => Math.sin(Math.PI * v) ** 0.6,
      color: ['secondary', 'accent', 'secondary'], glow: 0 });
    fx.shape(sandRider, { name: 'figure', dur: fx.duration, size: body, rot: -slope,
      pos: u => point(track(u), 0.765 * body(u)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { grain: grit, bend: u => 0.095 * smooth((u - 0.66) / 0.14) + (calm ? 0 : 0.045 * Math.sin(15 * u + phase)),
        balance: u => (calm ? 0.02 : 0.105) * Math.sin(10 * u + phase) } });

    // Sample the moving contact in time; only loose grains travel under external forces.
    for (let i = 0; i < 12; i++) {
      const u = 0.105 + 0.061 * i;
      const kick = spray * (calm ? 0.42 : 1.06 + 0.68 * progress(u));
      const r = Math.sqrt(grit) * fx.rand.range(0.85, 1.12);
      fx.sprites({ name: 'grains', at: u * fx.duration, emit: 0.065, count: count * fx.intensity,
        from: { shape: 'disc', at: point(track(u) - 0.26 * body(u), 0.105), r: 0.085 * size },
        dir: Math.PI - slope - 0.57, spread: 0.95, speed: [0.48 * kick, kick], drag: 1.2, gravity: 8.5,
        life: [0.18, 0.31], size: [0.052 * r, 0.112 * r], sizeOver: t => 1 - t * t,
        sprite: 'shard', color: ['core', 'accent', 'primary'], glow: 0.08 });
    }
    fx.sound('hit', { at: 0.16, pitch: 0.75, volume: 0.17 });
    fx.sound('hit', { at: 1.41, pitch: 0.6, volume: 0.29 });
    fx.feel({ at: 1.41, shake: 0.055 });
  },
});
