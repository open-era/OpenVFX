import { defineEffect } from '../../core/index.ts';

const pi = Math.PI;
const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => unit(t) ** 2 * (3 - 2 * unit(t));

export default defineEffect({
  id: 'energy.linked-spark-swap',
  title: 'Linked spark swap',
  category: 'energy',
  use: 'Play midway between two linked targets when they exchange positions, with the endpoints along the local x axis.',
  find: {
    en: ['linked sparks switch places', 'two tethered sparks swap ends', 'paired lights exchange positions', 'spark swap', 'linked teleport'],
    zh: ['相连的火花互换位置', '双星换位', '两点交换', '火花连线', '链接传送'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.25, elemental: true,
  extent: 2.25, extentMax: 3.15,
  kind: 'orbit', objects: [],
  params: {
    reach: { default: 1.48, min: 0.95, max: 2.1, about: 'Distance from the midpoint to each landing site.' },
    arc: { default: 0.83, min: 0.52, max: 1.38, about: 'Height of each passing arc above or below the axis.' },
    radius: { default: 0.53, min: 0.35, max: 0.72, about: 'Length of the longest ray on each spark.' },
    width: { default: 0.088, min: 0.052, max: 0.15, about: 'Width of the luminous tether.' },
    twist: { default: 0.11, min: 0.035, max: 0.2, about: 'Sideways bow of the twisting strand around the tether.' },
    rays: { default: 4, min: 3, max: 6, about: 'Pairs of alternating long and short rays on the leading spark.' },
    travel: { default: 0.62, min: 0.42, max: 0.78, about: 'Seconds spent trading endpoints before the sparks settle.' },
    socket: { default: 0.37, min: 0.26, max: 0.5, about: 'Radius of the split rings marking the two destinations.' },
  },
  variants: {
    quick: { about: 'A compact, quick handoff for adjacent targets.', speed: 1.3, params: { reach: 1, arc: 0.55, radius: 0.39, travel: 0.46, rays: 3 } },
    eclipse: { about: 'A slow, nearly circular exchange with a fine silver thread.', colors: ['#ffb636', '#aac2ef', '#9173ff'], params: { reach: 1.35, arc: 1.35, travel: 0.78, width: 0.055 }, speed: 0.78 },
    surge: { about: 'A broad, tightly charged link for a forceful long-range swap.', params: { reach: 2, radius: 0.69, rays: 6, width: 0.14, twist: 0.18 }, colors: ['#13ffda', '#4476ff', '#ff599e'] },
  },
  build(fx) {
    const { reach, arc, radius, width, twist, rays, travel, socket } = fx.p as Record<
      'reach' | 'arc' | 'radius' | 'width' | 'twist' | 'rays' | 'travel' | 'socket', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * pi);
    const tilt = fx.rand.range(-0.19, 0.19);
    const calm = fx.reduced;
    const start = 0.2;
    const land = start + travel;
    const progress = (u: number) => unit((1.25 * u - start) / travel);
    const angle = (u: number) => pi * (0.42 * progress(u) + 0.58 * smooth(progress(u)));
    const open = (u: number) => smooth(u / 0.095) * smooth((0.97 - u) / 0.17);
    const fade = (u: number) => smooth((0.96 - u) / 0.08);
    const arrival = (u: number) => Math.exp(-(((1.25 * u - land) / 0.088) ** 2));
    // Opposite points on the same ellipse keep the line attached even at the vertical pass.
    const x = (u: number) => calm ? (progress(u) < 0.5 ? -reach : reach) : -reach * Math.cos(angle(u));
    const y = (u: number) => calm ? 0 : arc * Math.sin(angle(u));
    const z = (u: number) => calm ? 0 : reach * 0.58 * Math.sin(angle(u));
    const swap = (u: number) => calm ? smooth(Math.abs(progress(u) - 0.5) / 0.24) : 1;
    const cord = (s: number, u: number, offset: number): [number, number, number] => {
      const a = calm ? 0 : angle(u);
      const span = smooth((0.9 - u) / 0.11);
      const env = span * offset * Math.sin(pi * s);
      const helix = 4 * pi * s + phase + 2 * a;
      const bow = env * Math.sin(helix);
      const d = (1 - 2 * s) * span;
      return [d * (calm ? -reach : x(u)) + bow * Math.sin(a), d * y(u) + bow * Math.cos(a), d * z(u) + env * Math.cos(helix)];
    };
    fx.ribbon({ alpha: fade, name: 'tether', path: (s, u) => cord(s, u, 0),
      width: u => k * width * open(u) * (1 + 0.36 * arrival(u)),
      color: ['primary', 'secondary', 'secondary', 'accent'], glow: 0.55 });
    fx.ribbon({ alpha: fade, name: 'strand', path: (s, u) => cord(s, u, twist),
      width: u => k * width * 0.43 * open(u), color: ['accent', 'core', 'primary'], glow: 0.85 });

    for (const side of [1, -1]) {
      const role = side === 1 ? 'primary' : 'accent';
      const name = side === 1 ? 'northSpark' : 'southSpark';
      // A pair of broken circles stays behind as a reference for the exchanged colours.
      for (const half of [0, pi]) {
        fx.ribbon({ alpha: fade, name: 'sockets',
          path: (s, u) => {
            const a = half + pi * (0.13 + 0.74 * s) + (calm ? 0 : side * angle(u) * 0.5);
            const r = (0.72 * socket + 0.42 * radius) * (1 + 0.32 * arrival(u));
            // Tilt each broken socket ring out of the XY plane so the pair opens toward each other in 3D.
            return [side * reach + r * Math.cos(a), r * Math.sin(a), side * r * 0.62 * Math.cos(a)];
          },
          width: u => socket * k * (0.26 + 0.085 * arrival(u)) * smooth(u / 0.1) * smooth((0.91 - u) / 0.14),
          taper: s => 0.52 + 0.48 * Math.sin(pi * s), color: 'secondary', glow: 0.45 });
      }
      const count = Math.round(rays) - (side === 1 ? 0 : 1);
      const size = (u: number) => radius * k * open(u) * swap(u) * (1 + 0.22 * arrival(u) + 0.05 * Math.sin(phase + 12 * u + side));
      for (let i = 0; i < count; i++) {
        const base = pi * i / count + tilt + (side === 1 ? 0 : pi / 6);
        const length = i % 2 === 0 ? 1 : 0.57;
        fx.ribbon({ name, alpha: fade, segments: 12,
          path: (s, u) => {
            const a = base + (calm ? 0 : side * angle(u));
            const r = (2 * s - 1) * length * size(u);
            const zTilt = Math.sin(base * 2 + side) * 0.52;
            return [side * x(u) + Math.cos(a) * r, side * y(u) + Math.sin(a) * r, side * z(u) + zTilt * r];
          },
          width: u => 0.48 * size(u) * length, taper: s => (1 - Math.abs(2 * s - 1)) ** 1.65,
          color: role, glow: 0.65 });
      }
      for (const a of [tilt, tilt + pi / 2]) {
        fx.ribbon({ alpha: fade, name: 'hearts',
          path: (s, u) => {
            const r = (2 * s - 1) * 0.44 * size(u);
            const zFlare = (a === tilt ? 1 : -1) * 0.38;
            return [side * x(u) + r * Math.cos(a), side * y(u) + r * Math.sin(a), side * z(u) + r * zFlare];
          }, width: u => 0.22 * size(u), taper: s => 1 - Math.abs(2 * s - 1), color: 'core', glow: 0.9 });
      }
    }
    fx.signal('swap', land);
    fx.sound('hit', { at: land, pitch: 1.6, volume: 0.36 });
  },
});
