import { defineEffect, keys } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/types.ts';

const pi = Math.PI;
const lens = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'light.seahorse-moonrim',
  title: 'Moonlight on a seahorse snout',
  category: 'light',
  use: 'Place at the bridge of a right-facing seahorse nose as a shaft of moonlight crosses the reef.',
  find: {
    en: ['moonlight outlining seahorse nose', 'moonlit seahorse snout', 'underwater rim light', 'silver glint on a sea horse muzzle'],
    zh: ['月光勾勒海马的长吻', '海马鼻尖微光', '水下轮廓光'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.4, extent: 1.78, extentMax: 2.12, center: [0, -0.53],
  kind: 'glow', objects: ['seahorse', 'crest', 'eye'], elemental: true,
  params: {
    length: { default: 1.26, min: 0.89, max: 1.58, about: 'Reach from the bridge to the flared lip.' },
    girth: { default: 0.115, min: 0.085, max: 0.16, about: 'Half thickness of the narrow snout.' },
    tilt: { default: 0.32, min: 0.08, max: 0.61, about: 'Downward angle of the muzzle in radians.' },
    width: { default: 0.071, min: 0.038, max: 0.105, about: 'Width of the luminous rim.' },
    sweep: { default: 0.46, min: 0.3, max: 0.64, about: 'Fraction of the play spent tracing the nose.' },
    points: { default: 4, min: 3, max: 6, about: 'Number of crown spines catching the backlight.' },
    gleam: { default: 0.2, min: 0.11, max: 0.32, about: 'Radius of the star reflected at the lip.' },
  },
  variants: {
    needle: { about: 'A long slim muzzle with a fine line of light almost parallel to the surface.', params: { length: 1.56, girth: 0.087, tilt: 0.1, width: 0.043 } },
    pearl: { about: 'A short round snout catches a broad pearl of light.', params: { length: 0.93, girth: 0.155, gleam: 0.31, width: 0.1, points: 3 }, speed: 0.8 },
    reflection: { about: 'Just the moving reflection for a seahorse already in the scene.', objects: false, params: { sweep: 0.57, tilt: 0.48 } },
  },
  build(fx) {
    const { length, girth, tilt, width, sweep, points, gleam } = fx.p as Record<'length' | 'girth' | 'tilt' | 'width' | 'sweep' | 'points' | 'gleam', number>;
    const duration = 2.2;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * 2 * pi;
    const angle = fx.rand.next() * 0.48 - 0.24;
    const open = (u: number) => smooth(u / 0.16) * smooth((0.96 - u) / 0.26);
    const lit = (u: number) => smooth((u - 0.06) / 0.13) * smooth((0.94 - u) / 0.24);
    const travel = (u: number) => smooth((u - 0.1) / sweep);
    const shimmer = (u: number) => 1 + (fx.reduced ? 0 : 0.13) * Math.sin(phase + 4 * pi * u);
    const place = (x: number, y: number, z: number, u: number): Vec3 => {
      const o = k * open(u);
      return [x * o, y * o, z * o];
    };
    const rawSnout = (s: number, side: number): [number, number] => {
      const x = length * s;
      const edge = Math.min(1, s);
      const r = girth * (0.88 + 0.82 * (1 - edge) ** 5 + 0.45 * edge ** 12);
      const y = side * r - 0.044 * Math.sin(pi * s);
      return [x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt)];
    };
    const snoutZ = (s: number) => 0.1 + 0.18 * s + 0.065 * Math.sin(pi * s);
    const snout = (s: number, side: number, u: number, lift = 0): Vec3 => {
      const [x, y] = rawSnout(s, side);
      return place(x, y, snoutZ(s) + lift, u);
    };
    const oval = (name: string, x: number, y: number, rx: number, ry: number, color: Role, z: number, bulge: number) => {
      fx.ribbon({ dur: duration,name, path: (s, u) => place(x + rx * (2 * s - 1), y, z + bulge * lens(s), u), taper: lens,
        width: u => 2 * ry * k * open(u), color, glow: 0, segments: rx < 0.2 ? 12 : 22 });
    };

    // Dorsal rays grow from behind the body, not across the belly.
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      fx.ribbon({ dur: duration,name: 'crest', color: ['secondary', 'accent'], glow: 0, segments: 10,
        path: (s, u) => place(-0.89 + 0.46 * t - s * (0.38 + 0.24 * Math.sin(pi * t)), -0.32 - 0.64 * t + 0.17 * s * s,
          ((0.5 - t) * 0.38) * (0.55 + 0.45 * s) - 0.05, u),
        width: u => 0.19 * k * open(u), taper: s => (1 - s) ** 0.7 });
    }
    // Ease the lateral bend to a vertical tangent at the start of the curl.
    fx.ribbon({ dur: duration,name: 'seahorse', segments: 48, color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0,
      path: (s, u) => {
        const t = s + (1 - s) * smooth((s - 0.76) / 0.24);
        return place(-0.54 - 0.38 * Math.sin(2 * pi * t) - 0.19 * t, 0.25 - 1.88 * s,
          0.05 + 0.16 * Math.sin(pi * s) - 0.05 * s, u);
      },
      width: u => k * open(u), taper: keys([0, 0.48], [0.22, 0.4], [0.5, 0.71], [0.68, 0.51], [0.86, 0.23], [1, 0.15]) });
    fx.ribbon({ dur: duration,name: 'seahorse', segments: 52, color: ['secondary', 'primary', 'accent'], glow: 0,
      path: (s, u) => {
        const a = pi * (1 + 2.32 * s), r = 0.4 - 0.35 * s;
        return place(-0.33 + r * Math.cos(a), -1.63 + r * Math.sin(a), 0.32 * s + 0.05 * Math.sin(2 * pi * s), u);
      }, width: u => 0.157 * k * open(u), taper: s => 1 - 0.88 * s });
    for (let i = 0; i < Math.round(points); i++) {
      const t = i / (Math.round(points) - 1), a = pi * (0.47 + 0.57 * t);
      const h = 0.19 + 0.14 * Math.sin(pi * t) + fx.rand.next() * 0.09;
      fx.ribbon({ dur: duration,name: 'crest', color: ['secondary', 'primary', 'accent'], segments: 10, glow: 0,
        path: (s, u) => {
          const x = -0.4 + (0.38 + h * s) * Math.cos(a) - 0.12 * s * s;
          const y = 0.19 + (0.36 + h * s) * Math.sin(a);
          const u0 = (0.01 + 0.38 * Math.cos(a)) / 0.52, v0 = (0.01 + 0.36 * Math.sin(a)) / 0.48;
          const base = 0.04 + 0.2 * Math.sqrt(Math.max(0, 1 - u0 * u0 - v0 * v0));
          return place(x, y, base + (0.5 - t) * 0.42 * s, u);
        },
        width: u => 0.23 * k * open(u), taper: s => (1 - s) ** 0.8 });
    }
    oval('seahorse', -0.41, 0.18, 0.52, 0.48, 'secondary', 0.04, 0.24);
    oval('seahorse', -0.39, 0.035, 0.38, 0.28, 'primary', 0.08, 0.24);
    fx.ribbon({ dur: duration,name: 'seahorse', color: ['primary', 'secondary', 'secondary'], glow: 0, segments: 20,
      path: (s, u) => snout(s, 0, u), width: u => 2 * girth * k * open(u),
      taper: s => 0.88 + 0.82 * (1 - s) ** 5 + 0.45 * s ** 12 });
    oval('eye', -0.25, 0.27, 0.153, 0.153, 'accent', 0.285, 0.03);
    oval('eye', -0.232, 0.27, 0.11, 0.116, 'secondary', 0.305, 0.03);
    oval('eye', -0.194, 0.307, 0.046, 0.047, 'core', 0.325, 0.025);

    // The leading caustic runs up the brow, along the tube, then turns over its lip.
    fx.ribbon({ dur: duration,name: 'brow', color: ['secondary', 'accent', 'core'], segments: 26, glow: 0.45,
      path: (s, u) => {
        const a = 1.86 * (1 - s);
        const x = -0.41 + 0.504 * Math.cos(a), y = 0.18 + 0.466 * Math.sin(a);
        const [bx, by] = rawSnout(0, 1);
        const join = smooth((s - 0.73) / 0.27);
        const z0 = 0.09 + 0.04 * Math.sin(pi * s), z1 = snoutZ(0) + 0.075;
        const z = z0 + (z1 - z0) * join + 0.03 * Math.sin(pi * join);
        return place(x + (bx - x) * join, y + (by - y) * join, z, u);
      }, head: u => smooth(u / 0.2), width: u => width * k * lit(u), taper: s => 0.35 * s + lens(s) });
    for (const side of [1, -1]) {
      const top = side === 1;
      fx.ribbon({ dur: duration,name: 'moonlight', segments: 20, path: (s, u) => snout(s, side, u, top ? 0.075 : 0.045),
        head: u => travel(u), taper: s => 0.48 + 0.52 * lens(s),
        width: u => width * k * lit(u) * shimmer(u) * (top ? 2.2 : 1.28),
        color: top ? ['primary', 'accent', 'primary'] : ['secondary', 'accent', 'core'], glow: 0.32 });
    }
    fx.ribbon({ dur: duration,name: 'moonlight', segments: 20, path: (s, u) => snout(s, 1, u, 0.105),
      head: travel, tail: u => smooth((u - 0.66) / 0.26), width: u => width * k * lit(u) * shimmer(u),
      taper: s => 0.62 + 0.38 * lens(s), color: ['accent', 'core', 'core'], glow: 0.83 });
    fx.ribbon({ dur: duration,name: 'moonlight', segments: 18, color: ['core', 'accent', 'primary'],
      path: (s, u) => {
        const ss = 1 + 0.035 * Math.sin(pi * s);
        const [x, y] = rawSnout(ss, Math.cos(pi * s));
        return place(x, y, snoutZ(ss) + 0.07 + 0.035 * Math.sin(pi * s), u);
      },
      head: u => smooth((u - sweep - 0.04) / 0.13), width: u => width * k * lit(u), taper: () => 1, glow: 0.6 });
    for (let i = 0; i < 2; i++) {
      const a = angle + pi * i / 2;
      fx.ribbon({ dur: duration,name: 'glint', segments: 22, color: ['accent', 'core', 'core', 'primary'], glow: 0.9,
        path: (s, u) => {
          const [rx, ry] = rawSnout(travel(u), 1);
          const o = k * open(u);
          const ray = (2 * s - 1) * gleam * k * lit(u) * (0.56 + 0.87 * Math.exp(-(((u - sweep - 0.1) / 0.087) ** 2)));
          const x = rx * o + ray * Math.cos(a), y = ry * o + ray * Math.sin(a);
          const z = (snoutZ(travel(u)) + 0.11) * o + ray * (i ? -0.65 : 0.65);
          return [x, y, z];
        }, width: u => gleam * 0.74 * k * lit(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.65 });
    }
    fx.sound('pop', { at: duration * (sweep + 0.1), pitch: 1.45, volume: 0.11 });
  },
});
