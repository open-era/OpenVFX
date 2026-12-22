import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const envelope = (u: number) => smooth(u / 0.12) * smooth((0.96 - u) / 0.21);
const release = (u: number) => smooth((0.95 - u) / 0.1);

export default defineEffect({
  id: 'light.urchin-footsteps',
  title: 'Shrimp on a glowing sea urchin',
  category: 'light',
  use: 'Place at the centre of a sea urchin when a shrimp walks over it and each touched spine lights from tip to root.',
  find: {
    en: ['shrimp footsteps light urchin spines', 'bioluminescent sea urchin', 'shrimp walking on glowing quills', 'underwater footfall lights'],
    zh: ['小虾踩亮海胆刺', '发光海胆', '海底足迹', '虾爬过海胆'],
  },
  events: ['footstep'], timing: 'once', duration: 1.8,
  extent: 2.35, extentMax: 2.85, center: [0, 0.48], elemental: true,
  kind: 'glow', objects: ['shell', 'spines', 'shrimp', 'legs'],
  params: {
    steps: { default: 7, min: 4, max: 10, about: 'Number of spines the shrimp steps on.' },
    radius: { default: 1.53, min: 1.2, max: 1.84, about: 'Distance from the shell centre to the tips.' },
    spread: { default: 1.55, min: 1.05, max: 2.05, about: 'Arc crossed by the shrimp in radians.' },
    width: { default: 0.115, min: 0.078, max: 0.16, about: 'Width of the quills at their sockets.' },
    shrimpSize: { default: 1, min: 0.75, max: 1.24, about: 'Size of the shrimp and its reach above the tips.' },
    bead: { default: 0.155, min: 0.09, max: 0.23, about: 'Size of the pearl of light at each contact.' },
    linger: { default: 0.41, min: 0.26, max: 0.52, about: 'Seconds of light left on a spine after a footfall.' },
  },
  variants: {
    tidePool: { about: 'A little coral shrimp takes four quick steps over a squat turquoise urchin.', colors: ['#26ccbf', '#164565', '#ff8565', '#fff1be'], speed: 1.3, params: { radius: 1.23, steps: 4, shrimpSize: 0.8, width: 0.15 } },
    abyss: { about: 'Long indigo needles hold large luminous pearls in deep water.', colors: ['#63dcff', '#433589', '#f6a6ff', '#dcffff'], speed: 0.8, params: { radius: 1.82, linger: 0.52, bead: 0.22, width: 0.085 } },
    scuttle: { about: 'A broad run of closely spaced steps leaves a short trail of pin lights.', params: { steps: 10, spread: 2.02, linger: 0.26, bead: 0.1 }, speed: 1.5 },
  },
  build(fx) {
    const { steps, radius, spread, width, shrimpSize, bead, linger } = fx.p as Record<'steps' | 'radius' | 'spread' | 'width' | 'shrimpSize' | 'bead' | 'linger', number>;
    const n = Math.round(steps);
    const k = Math.sqrt(fx.intensity);
    const arc = fx.reduced ? spread * 0.55 : spread;
    const start = 0.14, travel = 0.54;
    const point = (a: number, r: number) => [k * r * Math.sin(a), k * r * Math.cos(a)] as const;
    const lean = fx.rand.range(-0.055, 0.055);
    const angle = (f: number) => lean + (f - 0.5) * arc;
    const shaft = (a: number, base: number, tip: number, bend: number, zTilt = 0) => (s: number, u: number) => {
      const r = (base + (tip - base) * s) * envelope(u);
      const [x, y] = point(a + bend * (1 - s) * (1 - s), r);
      return [x, y, k * r * zTilt] as const;
    };

    // Short interleaved needles leave a clear path over the crown while filling a 3D sphere of quills around the shell.
    const rest = 24;
    for (let i = 0; i < rest + 2 * n - 3; i++) {
      const back = i < rest;
      const a = back ? angle(1) + (i + 1) * (Math.PI * 2 - arc) / (rest + 1)
        : angle((i - rest + 1) / (2 * (n - 1)));
      const length = radius * (back ? fx.rand.range(0.7, 1.04) : fx.rand.range(0.64, 0.84));
      const zTilt = back ? (i % 2 ? -1 : 1) * (0.28 + 0.56 * Math.abs(Math.sin(i * 2.39996 + lean)))
        : (i % 2 ? 1 : -1) * 0.34;
      fx.ribbon({ alpha: release, name: 'spines', segments: 3, path: shaft(a, radius * 0.29, length, fx.rand.range(-0.12, 0.12), zTilt),
        width: u => k * width * envelope(u), taper: s => 1.15 - s,
        color: i % 3 === 1 ? ['secondary', 'primary'] : 'secondary', glow: 0 });
    }
    for (let i = 0; i < n; i++) {
      const a = angle(i / (n - 1));
      const path = shaft(a, radius * 0.3, radius, fx.rand.range(-0.09, 0.09));
      fx.ribbon({ alpha: release, name: 'spines', path, segments: 4, width: u => width * k * envelope(u),
        taper: s => 1.3 - 1.06 * s, color: ['secondary', 'primary', 'secondary'], glow: 0 });
      const at = (start + travel * i / (n - 1)) * fx.duration;
      // The tip catches first; a band of light drains down the quill into the shell.
      fx.ribbon({ alpha: release, name: 'pulse', at, dur: linger, segments: 4, path: (s, u) => path(s, (at + u * linger) / fx.duration),
        width: u => width * k * 1.65 * smooth(u / 0.12) * smooth((1 - u) / 0.58),
        taper: s => 1.1 - 0.58 * s, tail: u => 1 - smooth(u / 0.51), head: u => 1 - 0.85 * smooth((u - 0.38) / 0.62),
        color: ['accent', 'primary', 'core'], glow: 0.85 });
      const pearl = (u: number) => bead * smooth(u / 0.18) * smooth((1 - u) / 0.82);
      fx.ribbon({ name: 'pearls', at, dur: linger * 0.86, segments: 12, alpha: release,
        path: (s, u) => point(a, radius * envelope((at + u * linger * 0.86) / fx.duration) + (s - 0.5) * 1.7 * pearl(u)),
        width: u => k * 1.5 * pearl(u), taper: s => 2 * Math.sqrt(s * (1 - s)),
        color: ['primary', 'core', 'primary'], glow: 0.9 });
      fx.sound('hit', { at, volume: 0.065, pitch: 1.4 + i * 0.06 });
    }
    fx.shape(disc, { name: 'shell', size: u => k * radius * 0.82 * envelope(u), color: 'secondary', color2: 'primary',
      glow: 0, p: { radius: 0.55, hole: -0.1, bloom: 0 } });
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI * 2 / 15 + lean;
      const len = radius * fx.rand.range(0.5, 0.72);
      const zTilt = (i % 3 === 0 ? -1 : 1) * (0.48 + 0.42 * Math.abs(Math.cos(i * 1.9 + lean)));
      fx.ribbon({ alpha: release, name: 'spines', segments: 4, path: shaft(a, radius * (i % 3 ? 0.27 : 0.12), len, 0.17, zTilt),
        width: u => k * width * envelope(u), taper: s => 1.1 - s, color: ['accent', 'secondary'], glow: 0 });
    }

    // The local x axis follows the tangent. At each integer phase the middle foot touches the tip exactly.
    const progress = (u: number) => clamp((u - start) / travel);
    const phase = (u: number) => progress(u) * (n - 1) * Math.PI;
    const rider = (u: number, x: number, y: number, z = 0) => {
      const a = angle(progress(u));
      const h = shrimpSize * envelope(u);
      const r = radius * envelope(u) + h * y;
      return [k * (r * Math.sin(a) + x * h * Math.cos(a)), k * (r * Math.cos(a) - x * h * Math.sin(a)), k * h * z] as const;
    };
    const size = (u: number) => k * shrimpSize * envelope(u);
    const hop = (u: number) => fx.reduced ? 0 : 0.05 * Math.sin(phase(u)) ** 2;
    for (let i = -1; i <= 1; i++) {
      fx.ribbon({ alpha: release, name: 'legs', segments: 6, width: u => size(u) * 0.067, taper: s => 1 - 0.36 * s,
        path: (s, u) => {
          const step = progress(u) * (n - 1);
          const t = step - Math.floor(step);
          const stride = smooth((t - 0.34) / 0.58) - t;
          const aim = angle((step + stride) / (n - 1));
          const [x, y, z] = rider(u, i * 0.14 + 0.085 * Math.sin(s * Math.PI) + i * s * 0.075,
            (0.34 + hop(u)) * (1 - s) + s * (i ? 0.075 - hop(u) : 0), i * 0.09 * (1 - 0.35 * s));
          if (i !== 0) return [x, y, z];
          const [tx, ty] = point(aim, radius + (fx.reduced ? 0 : 0.105 * Math.sin(Math.PI * (stride + t))));
          const [cx, cy] = point(angle(progress(u)), radius);
          return [x + (tx - cx) * s * s, y + (ty - cy) * s * s, 0];
        }, color: ['accent', 'core'], glow: 0.25 });
    }
    for (const f of [-1, 0, 1]) {
      fx.ribbon({ alpha: release, name: 'shrimp', segments: 5,
        path: (s, u) => rider(u, -0.34 - 0.22 * s, 0.21 + hop(u) + 0.13 * f * s + 0.04 * s * s, 0.18 * f * s),
        width: u => size(u) * 0.09, taper: s => 0.25 + Math.sin(Math.PI * s), color: ['secondary', 'accent'] });
    }
    fx.ribbon({ alpha: release, name: 'shrimp', segments: 24, path: (s, u) => rider(u, -0.39 + 0.81 * s, 0.19 + hop(u) + 0.16 * s + 0.11 * Math.sin(s * Math.PI)),
      width: u => size(u) * 0.29, taper: s => (0.3 + 0.82 * Math.sin(2.65 * s)) * (1 - smooth((s - 0.78) / 0.22)),
      color: ['primary', 'accent', 'accent', 'core'], glow: 0 });
    for (let j = 0; j < 3; j++) {
      fx.ribbon({ alpha: release, name: 'shrimp', segments: 6, width: u => size(u) * 0.039, taper: s => 0.4 + 0.6 * Math.sin(Math.PI * s),
        path: (s, u) => rider(u, -0.29 + 0.12 * j + 0.05 * Math.sin(Math.PI * s),
          0.19 + 0.024 * j + hop(u) + s * (0.12 + 0.06 * j), 0.07 * Math.sin(s * Math.PI)), color: 'secondary', glow: 0 });
    }
    for (const f of [1, -1]) {
      fx.ribbon({ alpha: release, name: 'shrimp', segments: 10,
        path: (s, u) => rider(u, 0.26 + 0.48 * s, 0.39 + hop(u) + 0.16 * f * s + 0.13 * Math.sin(s * Math.PI), 0.26 * f * s),
        width: u => size(u) * 0.045, taper: s => 1 - 0.6 * s, color: 'accent' });
    }
    fx.ribbon({ name: 'shrimp', segments: 12, alpha: release, width: u => size(u) * 0.14,
      path: (s, u) => rider(u, 0.224 + (s - 0.5) * 0.14, 0.438 + hop(u), 0.06),
      taper: s => 2 * Math.sqrt(s * (1 - s)), color: ['core', 'secondary', 'secondary', 'core'], glow: 0 });
  },
});
