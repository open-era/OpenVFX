import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { burst, glow } from '../../shapes/basic.ts';

const clamp = (v: number) => Math.max(0, Math.min(1, v));

function build(fx: Fx) {
  const { radius, reach, count, turns, width, vibration, frequency, swing, length } = fx.p as Record<
    'radius' | 'reach' | 'count' | 'turns' | 'width' | 'vibration' | 'frequency' | 'swing' | 'length', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.angle();
  const angle = fx.rand.range(-0.28, 0.28);
  const n = Math.round(count);
  const dur = 1.27;
  const appear = keys([0, 0], [0.09, 1.07], [0.16, 1], [0.76, 1], [0.88, 0.88], [1, 0]);
  const size = (u: number) => k * appear(u);
  const buzz = (u: number) => calm ? 0 : TAU * frequency * u;
  const charge = keys([0, 0], [0.1, 1], [0.38, 0.94], [0.65, 0.76], [0.83, 0.48], [0.9, 0]);
  const head = (u: number) => calm ? 1 : ease.outCubic(clamp((u - 0.055) / 0.56));
  const tail = (u: number) => calm ? 0 : clamp((u - 0.59) / 0.34) ** 1.3;
  const band = (u: number) => width * k * charge(u);

  // A ripple travels down the winding rather than rotating the entire drawing back and forth.
  for (let i = 0; i < n; i++) {
    const start = angle + TAU * i / n;
    const path = (s: number, u: number): Vec3 => {
      const wave = 0.84 * Math.sin(phase + 8 * TAU * s - buzz(u) + i)
        + 0.26 * Math.sin(13 * TAU * s + buzz(u) - i);
      const offset = calm ? 0 : vibration * wave * (0.28 + 0.72 * s);
      const rim = calm ? radius : radius * appear(Math.min(u, 0.6));
      const r = k * (rim + reach * s + offset);
      const a = start + TAU * (turns * s - (calm ? 0 : 0.39 * u));
      const zCoil = k * (0.42 * reach * s * Math.sin(a + i * TAU / Math.max(1, n)) + 1.8 * offset);
      return [r * Math.cos(a), r * Math.sin(a), zCoil];
    };
    const strand = { name: 'coils', dur, head, tail, path, segments: 48,
      taper: (s: number) => 0.52 + 0.54 * Math.sin(Math.PI * s) };
    const tint = i % 2 ? 'accent' : 'primary';
    fx.ribbon({ ...strand, width: u => band(u) * (soft ? 2.25 : 1.4), color: 'secondary',
      alpha: soft ? 0.36 : 1, glow: 0.18 });
    fx.ribbon({ ...strand, width: band, color: [tint, 'core', tint, tint, 'secondary', tint], glow: 0.62 });
    const tip = (u: number) => path(head(u), u);
    const spark = (u: number) => band(u) * ((soft ? 1.6 : 2.05) + 0.43 * Math.cos(buzz(u) * 0.5 + i));
    if (soft) fx.shape(glow, { name: 'tips', dur, pos: tip, size: u => spark(u) * 2.1,
      color: tint, color2: 'core', alpha: 0.64, glow: 0.84 });
    fx.shape(burst, { name: 'tips', dur, pos: tip, size: spark, color: tint, color2: 'core',
      p: { spikes: 4, sharp: 2, inner: 0.37, jitter: 0 }, glow: 0.7 });
    const runner = (u: number) => calm ? 0.48 : clamp((u - 0.18) * 1.47);
    fx.ribbon({ name: 'pulse', dur, path, segments: 6, width: u => band(u) * 1.12,
      head: runner, tail: u => Math.max(tail(u), runner(u) - 0.11), taper: s => 0.16 + 0.84 * s,
      color: ['accent', 'core', 'core'], glow: 0.85 });
  }

  // The split hoop and key bows share the same pivot. Only the blades swing beyond the joint.
  const wire = radius * (soft ? 0.28 : 0.31);
  const hoop = (s: number, u: number): Vec3 => {
    const a = TAU * (s * 1.21 + 0.22);
    const r = size(u) * radius * (1 - 0.21 * clamp((s - 0.78) * 5));
    const z = size(u) * radius * 0.28 * (s - 0.5);
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };
  const hoopLine = { name: 'keyring', dur, path: hoop, segments: 30, taper: () => 1 };
  fx.ribbon({ ...hoopLine, width: u => wire * 1.35 * size(u), color: 'secondary', glow: 0 });
  fx.ribbon({ ...hoopLine, width: u => wire * 0.82 * size(u),
    color: ['accent', 'core', 'primary', 'accent', 'core', 'primary', 'accent'], glow: 0.08 });
  for (const side of [-1, 1]) {
    const small = side < 0;
    const blade = length * (small ? 0.67 : 1);
    const bow = radius * (small ? 0.35 : 0.42);
    const point = (x: number, y: number, u: number): Vec3 => {
      const sway = calm ? 0 : swing * (0.18 * Math.sin(buzz(u) + side) + Math.sin(phase + 14 * u)) * (1 - u);
      const a = side * 0.49 + sway;
      const d = y + bow * 0.72;
      const yaw = side * 0.34 + sway * 0.75;
      const z = size(u) * (side * radius * 0.18 + x * Math.sin(yaw) + d * 0.24 * side);
      return [size(u) * (side * 0.39 * radius + x * Math.cos(a) + d * Math.sin(a)),
        size(u) * (-radius * 0.92 + x * Math.sin(a) - d * Math.cos(a)),
        z];
    };
    const eye = (s: number, u: number) => point(bow * Math.cos(TAU * s), bow * Math.sin(TAU * s), u);
    const metal = (path: (s: number, u: number) => Vec3, thickness: number, segments: number) => {
      const edge = { name: 'keys', dur, path, segments, taper: () => 1 };
      fx.ribbon({ ...edge, width: u => size(u) * thickness * 1.35, color: 'secondary', glow: 0 });
      fx.ribbon({ ...edge, width: u => size(u) * thickness, color: small ? ['primary', 'core', 'primary'] : ['accent', 'core', 'accent'], glow: 0 });
    };
    metal(eye, wire * 0.87, 14);
    metal((s, u) => point(0, bow * 0.95 + s * blade, u), wire * 1.1, 2);
    for (const [at, tooth] of [[0.54, 1.56], [0.91, 2.13]] as const) {
      metal((s, u) => point(side * wire * tooth * s, bow * 0.95 + blade * at, u), wire * 0.81, 2);
    }
  }
  fx.sound('chime', { at: 0.08, pitch: 1.16, volume: 0.52 });
  fx.sound('chime', { at: 0.24, pitch: 1.53, volume: 0.29 });
}

export default defineEffect({
  id: 'light.keyring-spirals', title: 'Vibrating keyring spirals', category: 'light',
  use: 'Play at the centre of a keyring when its keys resonate with a nearby lock.',
  find: {
    en: ['keyring emits vibrating light spirals', 'glowing keychain', 'keys radiating quivering coils', 'key ring resonance', 'magic key pickup'],
    zh: ['钥匙圈发出震颤的螺旋光', '发光钥匙串', '钥匙环共鸣', '振动光旋', '拾取魔法钥匙'],
  },
  events: ['pickup.key'], timing: 'once', duration: 1.4, extent: 2.65, extentMax: 3.55,
  kind: 'sweep', objects: ['keyring', 'keys'], elemental: true,
  params: {
    radius: { default: 0.48, min: 0.36, max: 0.61, about: 'Radius of the split keyring in units.' },
    reach: { default: 1.78, min: 1.38, max: 2.45, about: 'Distance the light travels beyond the rim in units.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of light coils leaving the ring.' },
    turns: { default: 1.22, min: 0.81, max: 1.65, about: 'Turns along each coil from rim to tip.' },
    width: { default: 0.135, min: 0.09, max: 0.18, about: 'Thickness of the bright thread in units.' },
    vibration: { default: 0.078, min: 0.025, max: 0.14, about: 'Radial displacement of the travelling ripple.' },
    frequency: { default: 8, min: 4, max: 12, about: 'Number of vibrations during the play.' },
    swing: { default: 0.24, min: 0.08, max: 0.45, about: 'Swing of the keys in radians.' },
    length: { default: 0.79, min: 0.57, max: 1.04, about: 'Length of the larger key blade in units.' },
  },
  variants: {
    locksmith: { about: 'A single broad golden winding signals an ordinary lock.', colors: ['#ffbf38', '#ac5411', '#ffe686'],
      params: { count: 1, width: 0.18, turns: 1.58, vibration: 0.035 }, speed: 0.8 },
    alarm: { about: 'Three quick red coils buzz around the keys as a warning.', colors: ['#ff574c', '#ae225b', '#ffc343'],
      params: { count: 3, turns: 0.95, frequency: 11, swing: 0.42, width: 0.11 }, speed: 1.28 },
    distantLock: { about: 'Long fine blue coils feel for a distant matching lock.', colors: ['#59baff', '#5d4abe', '#6dffec'],
      params: { reach: 2.45, radius: 0.38, width: 0.1, frequency: 5, turns: 1.63 }, speed: 0.86 },
  },
  build, reduced: build,
});
