import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { swingingPail } from '../../shapes/swinging-pail.ts';

const duration = 3.25;
const open = keys([0, 0], [0.045, 1], [0.74, 1], [0.87, 0], [1, 0]);

export default defineEffect({
  id: 'water.swinging-bucket-spill', category: 'water', title: 'Swinging bucket spill',
  use: 'Play at floor level below a swinging pail to leave a pair of wet streaks as water sloshes over the rim.',
  find: {
    en: ['swinging bucket leaves wet streaks', 'sloshing pail', 'pendulum water trail', 'bucket spilling on the floor'],
    zh: ['水桶摇晃留下水痕', '吊桶洒水', '水桶摆动', '地面湿痕'],
  },
  events: ['water.splash'], kind: 'drops', objects: ['pail', 'cord'], elemental: true,
  timing: 'once', duration, center: [0, 1.14], extent: 2.23, extentMax: 2.86,
  params: {
    swing: { default: 1.32, min: 0.76, max: 1.68, about: 'Sideways reach of the pendulum in units.' },
    bucket: { default: 0.66, min: 0.47, max: 0.8, about: 'Size of the pail and its handle.' },
    beat: { default: 0.98, min: 0.81, max: 1.09, about: 'Seconds for the pail to cross from side to side.' },
    count: { default: 17, min: 9, max: 24, about: 'Number of little spills along each crossing.' },
    width: { default: 0.23, min: 0.12, max: 0.36, about: 'Width of each wet track on the floor.' },
    drift: { default: 0.33, min: 0.16, max: 0.52, about: 'Depth of the curved wash on each side of the floor.' },
    tilt: { default: 0.55, min: 0.28, max: 0.75, about: 'Maximum tip of the pail in radians.' },
  },
  variants: {
    leaky: { about: 'A small, nearly upright pail leaks a thin trickle.', params: { bucket: 0.48, count: 10, width: 0.12, tilt: 0.3 } },
    full: { about: 'A brimming bucket kicks out two broad, deep swaths.', params: { bucket: 0.8, tilt: 0.74, count: 24, width: 0.36, drift: 0.49 } },
    hurried: { about: 'A quick wide swing tosses water far to either side.', speed: 1.22, params: { beat: 0.81, swing: 1.68, drift: 0.19 } },
  },
  build(fx) {
    const { swing, bucket, beat, count, width, drift, tilt } = fx.p as Record<'swing' | 'bucket' | 'beat' | 'count' | 'width' | 'drift' | 'tilt', number>;
    const calm = fx.reduced;
    const reach = swing * (calm ? 0.38 : 1);
    const angle = tilt * (calm ? 0.48 : 1);
    const phase = fx.rand.range(0, Math.PI * 2);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const wet = width * Math.pow(fx.intensity, 0.22);
    const knots = Math.round(count);
    const pivot = 2.96;
    // The handle stays on the cord; the pail tips back against the direction of motion.
    const pose = (t: number) => {
      const cycle = Math.max(0, (t - 0.13) / beat);
      const a = Math.PI * cycle;
      const decay = 1 - 0.085 * Math.min(2, cycle) - 0.65 * ease.outCubic(clamp01((cycle - 2) * 1.3));
      const x = -side * reach * Math.cos(a) * decay;
      const y = pivot - Math.sqrt(1.94 ** 2 - x * x);
      const rot = side * angle * Math.sin(a - 0.27) * decay;
      return { x, y, rot };
    };
    const position = (u: number): [number, number] => {
      const { x, y } = pose(duration * u);
      return [x, y];
    };
    const n = Math.pow(fx.intensity, 0.15) / Math.sqrt(fx.look.chunk);
    for (let pass = 0; pass < 2; pass++) {
      const dir = side * (1 - pass * 2);
      const begin = 0.13 + beat * (pass + 0.09);
      const span = beat * 0.82;
      const drop = (s: number) => {
        const at = begin + s * span;
        const { x, y, rot } = pose(at);
        const lip = -dir * 0.68 * bucket;
        const px = x + lip * Math.cos(rot) - 0.29 * bucket * Math.sin(rot);
        const py = y + lip * Math.sin(rot) + 0.29 * bucket * Math.cos(rot);
        const fall = Math.sqrt(2 * py / 19);
        const dx = dir * (0.18 + 0.35 * Math.sin(Math.PI * s));
        const z = (pass ? -1 : 1) * drift * (0.26 + 0.74 * Math.sin(Math.PI * s)) + 0.03 * Math.sin(phase + s * 15);
        return { at, px, py, fall, dx, z, land: px + dx };
      };
      const start = begin + drop(0).fall;
      const remain = duration - start;
      const path = (s: number, shift: number): [number, number] => {
        const { land, z } = drop(s);
        return [land, z + wet * shift];
      };
      // Invert the landing clock: at the high ends of the swing, water takes longer to fall.
      const arrivals = Array.from({ length: 25 }, (_, i) => {
        const { at, fall } = drop(i / 24);
        return at + fall;
      });
      const head = (u: number) => {
        const t = start + u * remain;
        const i = arrivals.findIndex(hit => hit > t);
        if (i < 0) return 1;
        if (!i) return 0;
        const previous = arrivals[i - 1]!;
        return (i - 1 + (t - previous) / (arrivals[i]! - previous)) / 24;
      };
      const dry = (u: number) => clamp01((start + u * remain - 2.36 - pass * 0.17) / 0.59);
      const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.29) *
        (0.88 + 0.15 * Math.cos(s * 21 + phase) + 0.09 * Math.sin(s * 42));
      const track = { name: 'wetStreaks', space: 'ground' as const, at: start, dur: remain, segments: 38, head, tail: dry, taper };
      fx.ribbon({ ...track, path: s => path(s, 0), width: u => wet * (1 - dry(u)), color: 'secondary' });
      fx.ribbon({ ...track, path: s => path(s, 0.07), width: u => wet * 0.67 * (1 - dry(u)), color: 'primary' });
      fx.ribbon({ ...track, path: s => path(s, 0.2), width: u => wet * 0.19 * (1 - dry(u)),
        taper: s => taper(s) * (0.55 + 0.45 * Math.sin(phase + 26 * s)), color: 'core' });
      for (let i = 0; i < knots; i++) {
        const s = (i + fx.rand.range(0.1, 0.85)) / knots;
        const { at, px, py, fall, dx, z, land } = drop(s);
        const r = n * fx.rand.range(0.055, 0.086);
        const hit = at + fall;
        const speed = Math.hypot(dx, z) / fall;
        fx.sprites({ name: 'spill', at, count: 2 * fx.intensity, sprite: 'mote', life: fall, emit: 0.024,
          from: { shape: 'point', at: [px, py] }, flight: { from3d: { shape: 'sphere', at: [px, py, 0], r: 0.024 }, tilt: Math.atan2(z, Math.abs(dx)) },
          dir: dir > 0 ? 0 : Math.PI, spread: 0.12, speed: [0.88 * speed, speed], gravity: 19,
          size: [0.68 * r, r], sizeOver: keys([0, 0.62], [0.26, 1], [0.96, 0.95], [1, 0]),
          aspect: 1.24, rot: 'velocity', velocityStretch: 0.28, color: ['primary', 'core', 'primary'], glow: 0.18 });
        // Four distinct contacts per pass, even when a dense pour fills the gaps.
        const stride = Math.ceil(knots / 4);
        if (i % stride === 1) {
          const size = wet * fx.rand.range(0.54, 0.86);
          fx.shape(ring, { name: 'splashes', space: 'ground', at: hit, dur: 0.25, pos: [land, z],
            size: u => size * (0.5 + ease.outCubic(u)), color: 'core', p: { radius: 0.54, width: u => 0.18 * (1 - u) } });
          fx.field({ name: 'splashes', at: hit, sprite: 'mote', count: 3 * fx.intensity,
            from3d: { shape: 'sphere', r: 0.03, at: [land, 0.02, z] }, dir: Math.PI * 0.5,
            spread: 1.5, tilt: fx.rand.range(-0.6, 0.6), life: [0.1, 0.19], speed: [1.2, 2], gravity: 16,
            size: [0.035, 0.056], sizeOver: u => 1 - u * u, color: ['core', 'primary'] });
        } else if (i % stride === 0) {
          const size = wet * fx.rand.range(0.23, 0.47);
          const offset = wet * fx.rand.range(0.57, 1.16) * (i % 2 ? 1 : -1);
          fx.ribbon({ name: 'wetStreaks', at: hit, dur: 0.55, space: 'ground', segments: 7,
            path: v => [land + dir * size * (2.8 * v - 1), z + offset * (0.9 + v * 0.2)],
            width: u => size * 1.28 * Math.min(1, u * 8, (1 - u) * 2.6),
            taper: v => Math.sqrt(4 * v * (1 - v)) * (0.6 + 0.7 * v), color: 'accent' });
        }
      }
      fx.sound('pop', { at: start, volume: 0.26, pitch: 0.92 + pass * 0.26 });
    }
    fx.ribbon({ name: 'cord', dur: duration, segments: 3, taper: () => 1, width: u => 0.075 * open(u),
      path: (s, u) => {
        const { x, y, rot } = pose(duration * u);
        const h = 0.89 * bucket * open(u);
        return [(x - h * Math.sin(rot)) * s, pivot + (y + h * Math.cos(rot) - pivot) * s];
      }, color: ['secondary', 'accent'] });
    fx.shape(swingingPail, { name: 'pail', dur: duration, pos: position, size: u => bucket * open(u),
      rot: u => pose(duration * u).rot, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { slosh: u => -0.52 * pose(duration * u).rot } });
  },
});
