import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { galleyLeaf, galleyLocker, galleySwing } from '../../shapes/vehicle-galley-doors.ts';

const duration = 2.4;

export default defineEffect({
  id: 'vehicle.galley-doors',
  title: 'Galley doors swing open in sequence',
  category: 'vehicle',
  use: 'Center on the galley cabinet bank when the latches release one by one to reveal the dishes.',
  find: {
    en: ['galley doors swing open sequentially', 'aircraft galley cupboards opening one after another',
      'ship kitchen cabinet doors', 'staggered locker hinges', 'cascade of opening pantry doors'],
    zh: ['厨房柜门依次打开', '飞机餐厨柜门逐个弹开', '船舱橱柜门连续开启', '一排储物柜门依次旋开'],
  },
  events: ['chest.open', 'level.start'],
  timing: 'once', duration, extent: 3.1, extentMax: 4.55,
  kind: 'sweep', objects: ['lockers', 'doors'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of adjacent hinged doors.' },
    width: { default: 1.4, min: 1.1, max: 1.7, about: 'Width of each cabinet bay in units.' },
    height: { default: 2.5, min: 1.8, max: 3.1, about: 'Height of the metal cabinet surround.' },
    stagger: { default: 0.99, min: 0.45, max: 1.13, about: 'Seconds between the first and last latch releases.' },
    swing: { default: 0.52, min: 0.35, max: 0.62, about: 'Seconds each door takes to swing to its stop.' },
    angle: { default: 1.35, min: 0.96, max: 1.45, about: 'Final opening angle of each leaf in radians.' },
    depth: { default: 0.25, min: 0.12, max: 0.3, about: 'Perspective enlargement of the near edge at full swing.' },
    shelf: { default: 0, min: -0.1, max: 0.17, about: 'Shelf elevation as a fraction of the cabinet half-height.' },
  },
  variants: {
    pantry: { about: 'Two tall pantry doors open slowly, with extra space for the plates below.',
      params: { count: 2, height: 3.1, width: 1.68, shelf: 0.15, stagger: 0.69, swing: 0.62 }, speed: 0.82 },
    overhead: { about: 'A low bank of five overhead lockers flicks open in quick succession.',
      params: { count: 5, height: 1.8, width: 1.23, swing: 0.36, stagger: 0.68 }, speed: 1.2 },
    inspection: { about: 'Three brass-trimmed doors stop partway open for a quick inspection.',
      params: { count: 3, angle: 0.98, depth: 0.16, stagger: 1.11 }, colors: ['#76a4ae', '#283754', '#ffbc52'] },
  },
  build(fx) {
    const { count, width, height, stagger, swing, angle, depth, shelf } = fx.p as
      Record<'count' | 'width' | 'height' | 'stagger' | 'swing' | 'angle' | 'depth' | 'shelf', number>;
    const bays = Math.round(count);
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const half = width * 0.5 * scale;
    const tall = height / 1.51 * scale;
    const leave = (u: number) => 1 - ease.inOut(clamp01((u - 0.8) / 0.145));
    for (let i = 0; i < bays; i++) {
      const x = (2 * i + 1 - bays) * half;
      const start = 0.2 + stagger * i / (bays - 1);
      const travel = swing * fx.rand.range(0.93, 1.02);
      const stop = angle * fx.rand.range(0.96, 1.01);
      const open = (t: number) => {
        const phase = clamp01((t - start) / travel);
        const turn = ease.inOut(clamp01(phase * 1.22));
        const settle = Math.sin(Math.PI * clamp01((phase - 0.71) / 0.29));
        return calm ? 0.34 + 0.48 * ease.inOut(phase) : turn + 0.035 * settle;
      };
      const stack = 0.094 * Math.round(fx.rand.range(2, 4));
      const splitLocker = bays <= 4;
      const placeAt = (zFn: number | ((u: number) => number)) => ({
        dur: duration,
        facing: 'upright' as const,
        pos: (u: number): [number, number, number] => [x * leave(u), 0, (typeof zFn === 'function' ? zFn(u) : zFn) * leave(u)],
        size: [(u: number) => 1.16 * half * leave(u), (u: number) => 1.12 * tall * leave(u)] as const,
      });
      // Recess the locker interior well back behind the metal surround while doors swing outward in z.
      if (splitLocker) {
        fx.shape(galleyLocker, {
          ...placeAt(-0.24), name: 'lockers', color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
          p: { shelf, stack, open: u => open(u * duration), part: 1 },
        });
        fx.shape(galleyLocker, {
          ...placeAt(-0.02), name: 'lockers', color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
          p: { shelf, stack, open: u => open(u * duration), part: 2 },
        });
      } else {
        fx.shape(galleyLocker, {
          ...placeAt(-0.08), name: 'lockers', color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
          p: { shelf, stack, open: u => open(u * duration) },
        });
      }
      fx.shape(galleyLeaf, {
        ...placeAt(u => 0.16 * half * Math.sin(stop * open(u * duration))),
        name: 'doors', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { angle: u => stop * open(u * duration), depth, gleam: fx.rand.range(0.36, 0.92),
          latch: u => Math.sin(Math.PI * clamp01((u * duration - start + 0.105) / 0.22)) },
      });
      fx.shape(galleySwing, {
        name: 'sweeps', facing: 'upright', at: start, dur: travel, pos: [x, 0, 0.18 * half], size: [half * 1.45, tall * 1.18],
        color: 'accent', color2: 'core', glow: 0.35,
        p: { angle: u => stop * open(start + u * travel), depth,
          weight: u => (calm ? 0.014 : 0.042) * Math.sin(Math.PI * u) },
      });
      fx.sound('hit', { at: start - 0.065, pitch: 1.48 + i * 0.08, volume: 0.25 });
      fx.sound('sweep', { at: start, pitch: 0.74 / travel, volume: 0.19 });
    }
  },
});
