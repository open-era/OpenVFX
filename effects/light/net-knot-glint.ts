import { bump, defineEffect, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'light.net-knot-glint',
  title: 'Travelling highlight along net knots',
  category: 'light',
  use: 'Play at the centre of a hanging net to show a catch or reveal a tripwire as light runs through its knots.',
  find: {
    en: ['travelling highlight along net knots', 'glint running across fishing net', 'sparkle along knotted mesh', 'rope net shimmer'],
    zh: ['沿网结移动的高光', '渔网闪光', '绳网亮光流动', '网结依次闪亮'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.6, extent: 2.35, extentMax: 3.05,
  kind: 'pathpulse', objects: ['cords', 'knots'], elemental: true,
  params: {
    span: { default: 1.8, min: 1.25, max: 2.25, about: 'Half the distance between the two hanging ends.' },
    height: { default: 1.08, min: 0.72, max: 1.42, about: 'Half the drop of the mesh from top cord to bottom cord.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of full diamond openings across the net.' },
    sag: { default: 0.44, min: 0.08, max: 0.83, about: 'Drop and depth of the loose centre between the supports.' },
    thread: { default: 0.055, min: 0.032, max: 0.074, about: 'Thickness of the crossing cords.' },
    knot: { default: 0.085, min: 0.056, max: 0.115, about: 'Length of each binding on a crossing.' },
    travel: { default: 0.66, min: 0.44, max: 0.74, about: 'Fraction of the play spent crossing the net.' },
    wake: { default: 1.65, min: 0.75, max: 3, about: 'Length of the lit thread behind the glint, in knot spacings.' },
    flare: { default: 0.36, min: 0.22, max: 0.5, about: 'Reach of the rays where light catches a knot.' },
  },
  variants: {
    trawl: { about: 'A heavy, slack trawl with large knots catches a slow golden glint.', params: { count: 3, sag: 0.8, thread: 0.051, knot: 0.11, travel: 0.74 }, colors: ['#b37744', '#634032', '#ffcb57', '#fff5c1'] },
    gossamer: { about: 'A taut fine mesh carries a thin, fast silver spark.', params: { count: 6, thread: 0.032, sag: 0.1, knot: 0.06, wake: 0.83, travel: 0.48 }, colors: ['#85b6e5', '#4b639b', '#affffe'] },
    beacon: { about: 'A broad pink flare leaves a long luminous thread on a narrow hanging net.', params: { height: 1.39, span: 1.32, flare: 0.5, wake: 3 }, colors: ['#da508d', '#742e82', '#ff9954'] },
    goldSpray: { about: 'Thick rope knots burst with bright golden sparks as a fast gold glint runs along the mesh.', params: { count: 3, sag: 0.3, thread: 0.072, knot: 0.115, travel: 0.44, wake: 0.75, flare: 0.5 }, intensity: 3, particleSize: 2, glow: 1.5, colors: ['#a66824', '#5e3414', '#ffbe2e', '#fff4ba'], parts: { knots: { size: 1.4, colors: ['#b5762b', '#ffcf45', '#fff3b8'], glow: 1.5 }, flecks: { size: 1.3, colors: ['#fff7c9', '#ffcf35', '#ff9d18'], glow: 1.6 }, glint: { size: 0.52 }, litThread: { opacity: 0.5 } } },
    teamFlash: { about: 'A fast electric-blue flash sweeps the net and lights every knot in team colour.', params: { count: 5, thread: 0.064, knot: 0.105, travel: 0.44, wake: 3, flare: 0.5 }, intensity: 1.6, glow: 1.4, particleSize: 1.4, colors: ['#1e6bff', '#0d2a80', '#57c4ff', '#d9f2ff'], parts: { knots: { size: 1.5, colors: ['#1e6bff', '#57c4ff', '#e6f6ff'], glow: 1.8 }, flecks: { size: 1.4, colors: ['#57c4ff', '#e6f6ff', '#1e6bff'], glow: 1.6 }, glint: { size: 0.95, glow: 1.2 }, litThread: { opacity: 1 }, cords: { glow: 0.35 } } },
  },
  build(fx) {
    const { span, height, count, sag, thread, knot, travel, wake, flare } = fx.p as Record<
      'span' | 'height' | 'count' | 'sag' | 'thread' | 'knot' | 'travel' | 'wake' | 'flare', number>;
    const n = Math.round(count) * 2;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const weight = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.105, 0.105);
    const phase = fx.rand.angle();
    const dur = fx.duration * 0.93;
    const start = 0.095;
    const release = start + travel;
    const hem = keys([0, 0], [0.1, 1], [release, 1], [release + 0.08, 0.64], [release + (flat ? 0.135 : 0.16), 0]);
    const gauge = thread * (flat ? 1.17 : 1) * Math.sqrt(weight);
    // A sling bows away from its supports. Project that same surface for the planar ribbons.
    const point = (i: number, j: number) => {
      const x = 2 * i / n - 1;
      const slack = (1 - x * x) * sag;
      const z = slack * (0.78 - 0.11 * j) + 0.045 * Math.sin(phase + i * 1.6 + j);
      const perspective = 1 / (1 + z * 0.16);
      return [span * x * perspective, (height * j / 3 + tilt * x + sag * 0.47 - slack) * perspective, z] as const;
    };
    const xy = (i: number, j: number) => {
      const [x, y] = point(i, j);
      return [x, y] as const;
    };
    const full = () => 1;
    // Each diagonal is a continuous cord between two selvedges, not a separate line per cell.
    for (const d of [-1, 1]) {
      for (let b = -3 - (d > 0 ? n : 0); b <= 3 + (d < 0 ? n : 0); b += 2) {
        const a = Math.max(0, -3 - d * b), end = Math.min(n, 3 - d * b);
        if (end > a) fx.ribbon({ dur, name: 'cords', segments: 2 * (end - a), taper: full,
          path: s => { const i = a + (end - a) * s; return xy(i, b + d * i); },
          width: u => gauge * hem(u), color: d > 0 ? 'secondary' : ['secondary', 'primary', 'secondary'],
          alpha: flat ? 1 : 0.92, glow: 0.12 });
      }
      fx.ribbon({ dur, name: 'cords', segments: 6, taper: full, path: s => xy(d > 0 ? n : 0, 6 * s - 3),
        width: u => gauge * hem(u), color: ['secondary', 'primary', 'secondary'], glow: 0.1 });
      fx.ribbon({ dur, name: 'cords', segments: n * 2, taper: full, path: s => xy(n * s, 3 * d),
        width: u => gauge * 1.6 * hem(u), color: ['primary', 'secondary', 'primary'], glow: 0.12 });
    }
    for (let i = 0; i <= n; i++) {
      for (let j = -3 + i % 2; j <= 3; j += 2) {
        const [x, y] = xy(i, j);
        const r = knot * fx.rand.range(0.87, 1.13);
        const hand = (i + j + 3) % 4 === 0 ? 1 : -1;
        fx.ribbon({ dur, name: 'knots', segments: 4, path: s => [x + hand * (s - 0.5) * r * 1.52, y + (s - 0.5) * r],
          taper: s => 0.64 + 0.48 * Math.sin(Math.PI * s), width: u => r * 1.32 * hem(u),
          color: ['secondary', 'accent', 'primary'], glow: 0.18 });
      }
    }
    // Follow a zigzag of actual crossings. Reduced motion illuminates only the middle binding.
    const row = (i: number) => 1 - Math.abs(i % 4 - 2);
    const route = (t: number) => {
      const i = Math.min(n - 1, Math.floor(t));
      return xy(t, row(i) + (t - i) * (row(i + 1) - row(i)));
    };
    const head = (u: number) => calm ? n / 2 : n * clamp((u - start) / travel);
    const shine = keys([0, 0], [start, 1], [release, 1], [release + 0.12, 0]);
    const gleam = (u: number) => shine(u) * (calm ? 0.72 : 0.66 + 0.34 * Math.cos(Math.PI * head(u)) ** 2);
    const radius = flare * weight;
    const pos = (u: number) => route(head(u));
    for (let i = 0; i < n; i++) {
      fx.ribbon({ dur, name: 'litThread', segments: 4, path: s => route(i + s),
        head: u => clamp(head(u) - i), tail: u => clamp(head(u) - i - wake),
        taper: full, width: u => gauge * 2.55 * shine(u) * clamp(1 - (head(u) - i - 1) / wake),
        color: ['accent', 'core'], glow: 0.8 });
    }
    if (!flat) fx.shape(glow, { dur, name: 'glint', pos, size: u => radius * 1.85 * gleam(u),
      color: 'primary', color2: 'accent', alpha: 0.8, glow: 1 });
    fx.shape(disc, { dur, name: 'glint', pos, size: u => radius * 0.76 * gleam(u),
      color: 'accent', color2: 'core', p: { hole: -0.1, radius: 0.56, bloom: 0 }, glow: 0.65 });
    for (const axis of [0, Math.PI / 2]) {
      const angle = tilt + axis + 0.16;
      const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
      fx.ribbon({ dur, name: 'glint', segments: 8, path: (s, u) => {
        const [x, y] = pos(u), reach = (2 * s - 1) * gleam(u) * (axis ? 1.44 : 1.13);
        return [x + reach * dx, y + reach * dy];
      }, taper: s => (1 - Math.abs(2 * s - 1)) ** 1.45, width: u => radius * 0.52 * gleam(u),
      color: ['primary', 'core', 'core', 'primary'], glow: 0.85 });
    }
    for (let i = calm ? n / 2 : 0; i <= (calm ? n / 2 : n); i++) {
      const at = (start + travel * i / n) * dur;
      const [x, y, z] = point(i, row(i));
      fx.sprites({ name: 'flecks', at, sprite: 'mote', count: (calm ? 2 : 4) * fx.intensity,
        from: { shape: 'disc', at: [x, y], r: knot * 0.5 }, flight: { from3d: { shape: 'sphere', at: [x, y, z], r: knot * 0.5 } },
        life: [0.13, 0.23], speed: calm ? 0.4 : [1.1, 2.4], drag: 3, gravity: 2.5,
        size: [flare * 0.1, flare * 0.2], sizeOver: bump(0.16), color: ['core', 'accent', 'primary'], glow: 0.9 });
    }
    fx.sound('sparkle', { at: start * dur, volume: 0.24, pitch: 1.12 });
  },
});
