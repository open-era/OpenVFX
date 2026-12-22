import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';

type Param = 'radius' | 'depth' | 'reach' | 'bend' | 'width' | 'hold' | 'forks' | 'charge';
const TAU = Math.PI * 2;

function draw(fx: Fx<Param>, calm: boolean) {
  const { radius, depth, reach, bend, width, hold, forks, charge } = fx.p as Record<Param, number>;
  const weight = Math.sqrt(fx.intensity) * (fx.look.edge > 0.2 ? 1.55 : 1.42);
  const glass = keys([0, 0.36], [0.09, 1], [0.67, 1], [0.82, 0.8], [0.96, 0]);
  const jarScale = (u: number) => (calm ? 1 : 0.84 + 0.16 * glass(u));
  const jarRibbon = (segments: number, thickness: number, color: 'primary' | 'accent' | 'secondary' | 'core', path: (s: number, u: number) => Vec3) => {
    fx.ribbon({ name: 'jar', dur: 0.78, segments, color, glow: 0.12, width: u => thickness * weight * glass(u), taper: () => 1, path });
  };
  const jarProfile = (points: Vec2[], thickness: number, color: 'primary' | 'accent' | 'secondary' | 'core', yaw = 0, zOff = 0) => {
    const n = points.length - 1;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    jarRibbon(n * 2, thickness, color, (s, u) => {
      const i = Math.min(n - 1, Math.floor(s * n));
      const a = points[i]!, b = points[i + 1]!, t = s * n - i;
      const sc = jarScale(u);
      const px = (a[0] + t * (b[0] - a[0])) * radius * sc;
      const py = (a[1] + t * (b[1] - a[1])) * depth * sc;
      return [px * cy, py, px * sy + zOff * radius * sc];
    });
  };
  const jarRing = (yFrac: number, rFrac: number, thickness: number, color: 'primary' | 'accent' | 'secondary' | 'core') => {
    jarRibbon(24, thickness, color, (s, u) => {
      const a = s * TAU;
      const sc = jarScale(u);
      const r = rFrac * radius * sc;
      return [Math.cos(a) * r, yFrac * depth * sc, Math.sin(a) * r];
    });
  };
  // The mouth is the play anchor. Crossed angled profiles and three rings form a 3D hollow glass vessel.
  const silhouette: Vec2[] = [[-0.65, 0], [-0.65, -0.15], [-0.93, -0.25], [-1, -0.34], [-1, -0.86], [-0.93, -0.95],
    [-0.74, -1], [0.74, -1], [0.93, -0.95], [1, -0.86], [1, -0.34], [0.93, -0.25], [0.65, -0.15], [0.65, 0]];
  jarProfile(silhouette, 0.115, 'primary', 0);
  jarProfile(silhouette, 0.072, 'primary', Math.PI / 4);
  jarProfile(silhouette, 0.072, 'primary', -Math.PI / 4);
  jarRing(0, 0.72, 0.095, 'accent');
  jarRing(-0.34, 0.99, 0.055, 'secondary');
  jarRing(-0.92, 0.86, 0.072, 'secondary');
  jarProfile([[-0.74, -0.39], [-0.74, -0.69]], 0.054, 'core', 0, 0.58);

  // A 3D helical filament coils and contracts up the middle of the jar into the foot of the stroke.
  const drawUp = keys([0, 0], [0.15, 0.08], [0.48, 0.76], [1, 1]);
  fx.ribbon({
    name: 'coil', dur: 0.58, segments: 24, color: ['secondary', 'accent', 'primary'], glow: 0.5,
    path: (s, u): Vec3 => {
      const lift = calm ? 0 : drawUp(u);
      const r = radius * charge * (1 - s * s) * (1 - lift);
      return [r * Math.sin(5 * Math.PI * s), -depth * 0.76 * (1 - s) * (1 - lift), r * Math.cos(5 * Math.PI * s) * 0.9];
    },
    width: u => weight * 0.115 * keysCoil(u), taper: s => 0.55 + 0.45 * s,
  });

  const phase = fx.rand.next() * TAU;
  const kinks = [0, -0.16, 0.47, 0.05, 0.94, 0.51, 1.11, 0.76, 1.46];
  const strike = (s: number, u: number): Vec3 => {
    const t = s * 8, i = Math.min(7, Math.floor(t));
    const x = kinks[i]! + (kinks[i + 1]! - kinks[i]!) * (t - i);
    const twitch = calm ? 0 : 0.24 * Math.sin(phase + 19 * s + 15 * u) * Math.sin(Math.PI * s);
    const z = bend * (0.48 * Math.sin(phase + 9 * s + (calm ? 0 : 10 * u)) + 0.22 * (s - 0.3)) * Math.sin(Math.PI * s * 0.92);
    return [bend * (x + twitch), reach * s, z];
  };
  const pulse = calm ? keys([0, 0.38], [0.23, 0.84], [0.76, 0.74], [1, 0])
    : keys([0, 0.24], [0.12, 1.22], [0.43, 0.68], [0.63, 1], [0.86, 0.49], [1, 0]);
  const head = keys([0, 0.06], [0.09, 0.71], [0.19, 1], [0.8, 1], [1, 0.54]);
  const bolt = { at: 0.06, dur: hold, segments: 24, path: strike, head, taper: (s: number) => 1 - 0.58 * s };
  fx.ribbon({ ...bolt, name: 'arc', color: ['primary', 'secondary', 'primary'], glow: 0.52,
    width: u => width * weight * pulse(u) });
  fx.ribbon({ ...bolt, name: 'arc', color: 'core', glow: 0.85,
    width: u => width * weight * pulse(u) * 0.36 });

  for (let j = 0; j < Math.round(forks); j++) {
    const root = [0.375, 0.5, 0.875, 0.25][j]!;
    const side = j % 2 === 0 ? -1 : 1;
    const zSide = j < 2 ? side : -side;
    const span = (0.72 + 0.36 * fx.rand.next()) * (j < 2 ? 1 : 0.62);
    fx.ribbon({
      name: 'forks', at: bolt.at, dur: hold, segments: 8, color: ['primary', 'accent'], glow: 0.66,
      width: u => width * weight * 0.71 * pulse(u) * Math.min(1, Math.max(0, (head(u) - root) * 5)),
      taper: s => 1 - 0.8 * s,
      path: (s, u): Vec3 => {
        const [x, y, z] = strike(root, u);
        const kink = Math.sin(2 * Math.PI * s) * 0.14;
        return [
          x + side * span * bend * (s + kink),
          y + span * reach * ((j === 2 ? 0.13 : 0.21) * s - 0.065 * Math.sin(3 * Math.PI * s)),
          z + zSide * span * bend * 0.55 * (s + Math.cos(2 * Math.PI * s) * 0.14),
        ];
      },
    });
  }
  fx.sound('zap', { at: 0.06 });
  fx.feel({ shake: calm ? 0 : 0.08, at: 0.09 });
}

const keysCoil = keys([0, 0.4], [0.17, 1.22], [0.62, 0.8], [0.92, 0]);

export default defineEffect({
  id: 'lightning.jar-discharge', title: 'Electric arc from a jar', category: 'lightning',
  use: 'Place the mouth of a charged glass jar at the origin to send a forked bolt up and to the right.',
  find: {
    en: ['blue electric arc from jar', 'leyden jar discharge', 'lightning escaping a glass jar', 'bottled electricity', 'capacitor zap'],
    zh: ['罐口蓝色电弧', '莱顿瓶放电', '玻璃罐冒闪电', '瓶中电流'],
  },
  events: ['spell.cast'], timing: 'once', duration: 0.82, extent: 1.95, extentMax: 2.52, center: [0.37, 0.46],
  elemental: true, kind: 'branch', objects: ['jar'],
  params: {
    radius: { default: 0.78, min: 0.53, max: 1.02, about: 'Half the width of the glass body.' },
    depth: { default: 1.28, min: 1, max: 1.65, about: 'Distance from the lip to the glass base.' },
    reach: { default: 2.14, min: 1.45, max: 2.8, about: 'Height the bolt reaches above the opening.' },
    bend: { default: 1.03, min: 0.61, max: 1.35, about: 'Sideways throw of the stroke and its branches.' },
    width: { default: 0.18, min: 0.11, max: 0.26, about: 'Thickness of the electric channel at the mouth.' },
    hold: { default: 0.51, min: 0.34, max: 0.62, about: 'Seconds until the channel pinches shut.' },
    forks: { default: 3, min: 1, max: 4, about: 'Number of secondary streamers along the arc.' },
    charge: { default: 0.55, min: 0.26, max: 0.76, about: 'Width of the coiled charge relative to the jar radius.' },
  },
  variants: {
    blue: { about: 'A cobalt discharge with four bright forks for a fully charged jar.', colors: ['#148bff', '#234cff', '#53eaff', '#e5ffff'], params: { forks: 4, width: 0.21, reach: 2.46 } },
    static: { about: 'A quick short spark from a squat jar for a weak static shock.', speed: 1.25, params: { forks: 1, reach: 1.48, bend: 0.7, depth: 1.02, hold: 0.36 } },
    overload: { about: 'A wide violet bolt writhes above a tall vessel during a slow overload.', colors: ['#a26aff', '#642df2', '#ff8cea'], speed: 0.8, params: { bend: 1.29, depth: 1.56, width: 0.25, charge: 0.73, hold: 0.61 } },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
