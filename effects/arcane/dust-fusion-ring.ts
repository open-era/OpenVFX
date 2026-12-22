import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

const turn = 2 * Math.PI;
const TILT = 0.28;

export default defineEffect({
  id: 'arcane.dust-fusion-ring',
  title: 'Dust fusion ring',
  category: 'arcane',
  use: 'Play at the centre of a spell as loose dust gathers and fuses into a luminous ring.',
  find: {
    en: ['blue white ring fusing dust', 'dust fusion ring', 'particles coalescing into a halo', 'magic circle gathering powder'],
    zh: ['蓝白光环融合尘埃', '微尘凝成光圈', '粒子汇聚成环', '魔法聚尘环'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once', duration: 1.25, extent: 2.15, extentMax: 3.15,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.13, min: 0.8, max: 1.55, about: 'Radius of the finished ring.' },
    width: { default: 0.15, min: 0.085, max: 0.24, about: 'Thickness of the fused rim.' },
    count: { default: 144, min: 65, max: 240, about: 'Number of grains drawn into the rim.' },
    grain: { default: 0.058, min: 0.04, max: 0.085, about: 'Size of the larger dust grains.' },
    reach: { default: 0.86, min: 0.4, max: 1.32, about: 'Distance the outermost dust travels to the ring.' },
    curl: { default: 1.15, min: 0.2, max: 2.3, about: 'Angle in radians through which the dust winds as it gathers.' },
    gather: { default: 0.61, min: 0.44, max: 0.75, about: 'Seconds until the arcs join and glint.' },
    joins: { default: 5, min: 3, max: 8, about: 'Number of arcs welded together by the dust.' },
  },
  variants: {
    blueWhite: { about: 'Ice-blue dust seals into a broad white-hot ring for a frost cast.',
      colors: ['#249bff', '#154bdb', '#b4edff', '#ffffff'], params: { width: 0.21, count: 200, joins: 4 } },
    quickSeal: { about: 'A small three-piece seal snaps together for a quick cast.',
      speed: 1.35, params: { radius: 0.82, reach: 0.45, count: 83, joins: 3, gather: 0.45 } },
    stardust: { about: 'A wide orbit of gold powder winds slowly into a fine many-pointed halo.',
      colors: ['#ffbd49', '#ce512b', '#ffe97c', '#fff8ea'], params: { radius: 1.42, width: 0.095, curl: 2.15, joins: 8, gather: 0.74 } },
  },
  build(fx) {
    const { radius, width, count, grain, reach, curl, gather, joins } = fx.p as Record<
      'radius' | 'width' | 'count' | 'grain' | 'reach' | 'curl' | 'gather' | 'joins', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const w = width * k;
    const start = fx.rand.angle();
    const n = Math.round(joins);
    const span = turn / n;
    const motion = fx.reduced ? 0.18 : 1;
    const flat = fx.look.solid > 0;

    // Each shell has its own capture distance. Only loose grains move with the wind.
    const shells = 14;
    const grit = grain * k * (flat ? 1 : 1.85);
    for (let j = 0; j < shells; j++) {
      const inner = j < 5;
      const step = (inner ? j : j - 5) + fx.rand.next();
      const offset = inner ? -r * (0.1 + step * 0.13) : k * reach * (0.1 + step * 0.1);
      const source = r + offset * motion;
      const at = fx.rand.next() * gather * 0.14;
      const life = gather - at + fx.rand.next() * 0.1;
      fx.sprites({
        name: 'dust', sprite: 'mote', at, from: { shape: 'ring', r: source },
        depthOffset: (p) => p.y * TILT * motion + (p.r[1] * 2 - 1) * (0.24 * w + 0.85 * Math.abs(offset) * motion),
        count: count * fx.intensity / shells, life, speed: 0,
        orbit: (inner ? -1 : 1) * motion * curl * (0.55 + 0.034 * j) / life,
        pull: { to: [0, 0], over: ramp(0, source > 0 ? (source - r) / source : 0, ease.inOut) },
        size: [grit * 0.46, grit], sizeOver: keys([0, 0.15], [0.18, 1], [0.77, 0.86], [1, 0]),
        color: [j % 2 ? 'secondary' : 'primary', j % 3 ? 'accent' : 'primary', 'core'], glow: 0.8,
      });
    }

    // Build each sector from the previous seam, then unthread it in the same direction.
    const at = gather * 0.19;
    const dur = 1.13 - at;
    const lock = (gather - at) / dur;
    for (let i = 0; i < n; i++) {
      const a = start + i * span;
      const lag = fx.rand.next() * 0.12;
      for (let band = 0; band < 3; band++) {
        const offset = band === 0 ? 0.16 : band === 1 ? -0.1 : -0.24;
        const thick = band === 0 ? 1.42 : band === 1 ? 0.87 : 0.48;
        const zBand = band === 0 ? -0.16 * w : band === 1 ? 0.02 * w : 0.2 * w;
        const zFunnel = band === 0 ? 0.46 : band === 1 ? -0.4 : 0.26;
        fx.ribbon({
          name: band === 2 ? 'filament' : 'rim', at, dur, segments: Math.ceil(84 / n),
          path: (s, u): Vec3 => {
            const angle = a + span * s;
            const loose = 1 - Math.min(1, u / lock);
            const distance = r + w * offset + motion * loose * loose * (1 - s) * (band === 0 ? 0.32 : -0.18) * k;
            const x = Math.cos(angle) * distance;
            const y = Math.sin(angle) * distance;
            const z = y * TILT * motion + zBand + motion * loose * loose * (1 - s) * zFunnel * k;
            return [x, y, z];
          },
          head: keys([0, 0], [lag, 0.03], [lock * 0.75, 0.78], [lock, 1], [1, 1]),
          tail: keys([0, 0], [lock + 0.12, 0], [0.92, motion], [1, motion]),
          width: keys([0, 0], [lock * 0.56, 0.58 * w * thick], [lock, 1.1 * w * thick], [lock + 0.12, 0.83 * w * thick], [0.86, 0.47 * w * thick], [0.95, 0], [1, 0]),
          taper: s => 0.82 + 0.18 * Math.sin(Math.PI * s),
          color: band === 0 ? 'secondary' : band === 1 ? 'primary' : 'accent',
          glow: band === 0 ? 0.24 : 0.85,
        });
      }
      const x = r * Math.cos(a), y = r * Math.sin(a);
      const size = w * (1.65 + fx.rand.next() * 0.95);
      for (let axis = 0; axis < 2; axis++) {
        const heading = a + axis * Math.PI / 2;
        const length = size * (axis ? 0.52 : 1);
        fx.ribbon({
          name: 'glints', at: gather - 0.09, dur: 0.23, segments: 8,
          path: (s, u): Vec3 => {
            const d = (2 * s - 1) * length * (1 - u * u);
            const gx = x + d * Math.cos(heading);
            const gy = y + d * Math.sin(heading);
            const gz = gy * TILT * motion + (axis ? 0.14 * w : -0.06 * w) + Math.sin(Math.PI * s) * (axis ? 0.2 : 0.08) * w * motion;
            return [gx, gy, gz];
          },
          width: keys([0, 0], [0.28, w * 0.85], [1, 0]), taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
          color: ['accent', 'core', 'accent'], glow: 1,
        });
      }
    }
    fx.sprites({
      name: 'embers', at: gather, from: { shape: 'ring', r }, sprite: 'flare', count: count * 0.13 * fx.intensity,
      depthOffset: (p) => p.y * TILT * motion + (p.r[1] * 2 - 1) * (0.28 + 0.48 * motion) * k,
      speed: [0.2 * k * motion, 1.45 * k * motion], drag: 3, life: [0.19, 0.44],
      size: [grain * k, grain * k * (flat ? 1.5 : 2.3)], sizeOver: ramp(1, 0, ease.out),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });
    fx.sound('shield', { at: gather, volume: 0.54 });
  },
});
