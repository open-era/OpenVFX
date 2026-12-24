import { defineEffect, keys } from '../../core/index.ts';
import { glintStar } from '../../shapes/glint.ts';
const release = keys([0, 1], [0.79, 1], [0.94, 0], [1, 0]);

const duration = 1.08;
const turn = 2 * Math.PI;
const envelope = keys([0, 0], [0.08, 1], [0.61, 1], [0.79, 0.72], [0.94, 0], [1, 0]);
const point = (s: number) => Math.min(1, 0.74 + 6 * s, (1 - s) * 4.8);

export default defineEffect({
  id: 'light.vibrating-blade-edge-glints',
  title: 'Vibrating blade edge glints',
  category: 'light',
  use: 'Centre on a blade pointing along +x as it rings after a parry, with glints blinking in place on the trembling edge.',
  find: {
    en: ['vibrating blade edge glints', 'quivering sword edge', 'blade vibration shimmer', 'ringing steel after parry', 'chattering knife glints'],
    zh: ['刀刃震颤闪光', '剑锋振动', '格挡后刀光', '颤动的刃口反光'],
  },
  events: ['hit.heavy'], elemental: true,
  timing: 'once', duration, extent: 1.85, extentMax: 2.55,
  kind: 'glints', objects: ['bevel', 'edge'],
  params: {
    length: { default: 2.95, min: 1.8, max: 3.9, about: 'Length from the heel to the point in units.' },
    width: { default: 0.21, min: 0.13, max: 0.34, about: 'Width of the polished bevel behind the cutting edge.' },
    amplitude: { default: 0.115, min: 0.045, max: 0.22, about: 'Travel of the tip across its resting position.' },
    cycles: { default: 5.5, min: 2.5, max: 8, about: 'Number of oscillations before the steel settles.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of facets that catch the light along the blade.' },
    radius: { default: 0.47, min: 0.28, max: 0.68, about: 'Reach of the longest points of a glint.' },
    echo: { default: 1, min: 0.45, max: 1.65, about: 'Separation of the fine traces left by the vibrating edge.' },
  },
  variants: {
    scalpel: { about: 'A short fine edge with three quick pinpricks for a small knife.', params: { length: 1.85, width: 0.13, radius: 0.29, count: 3, cycles: 7 }, speed: 1.2 },
    greatsword: { about: 'A long heavy bevel rings slowly after a hard block.', params: { length: 3.84, width: 0.33, cycles: 3, amplitude: 0.19, radius: 0.63 }, speed: 0.82 },
    liveWire: { about: 'Closely spaced electric glints and wide echoes for a powered blade.', params: { count: 7, cycles: 7.5, echo: 1.62 }, colors: ['#5bdeff', '#6549db', '#b1ffda'] },
    warmWire: { about: 'A long thin wire hums with a dense amber shimmer and glowing gold echoes.', params: { length: 3.7, width: 0.13, amplitude: 0.18, cycles: 8, count: 6, radius: 0.38, echo: 1.45 }, colors: ['#ffc46b', '#ff6a1a', '#ffe9b0'], speed: 1.18 },
  },
  build(fx) {
    const { length, width, amplitude, cycles, count, radius, echo } = fx.p as Record<
      'length' | 'width' | 'amplitude' | 'cycles' | 'count' | 'radius' | 'echo', number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.55, 0.55);
    const oscillation = (u: number) => phase + turn * (calm ? 0.65 : cycles) * u;
    const travel = (u: number) => amplitude * (calm ? 0.16 : 1) * (1 - u * u) * envelope(u);

    // The heel is clamped. Flex and twist are a quarter turn apart, so each
    // point describes an ellipse in the plane normal to the length of the blade.
    const edge = (s: number, u: number): [number, number, number] => {
      const a = oscillation(u) - 0.65 * s;
      const d = travel(u) * (0.13 + 0.87 * s);
      return [(s - 0.5) * length, 0.16 * s ** 5 + d * Math.sin(a), d * Math.cos(a)];
    };
    const project = (s: number, u: number, cross = 0): [number, number] => {
      const [x, y, z] = edge(s, u);
      return [x, y + 0.32 * z + cross];
    };
    const bevel = (u: number) => width * envelope(u) * (0.88 + (calm ? 0 : 0.12) * Math.cos(oscillation(u)));
    fx.ribbon({ alpha: release, name: 'bevel', path: (s, u) => project(s, u, 0.5 * point(s) * bevel(u)),
      width: bevel, taper: point, segments: 32, color: ['secondary', 'primary', 'secondary', 'secondary', 'primary'], glow: 0.08 });
    fx.ribbon({ alpha: release, name: 'bevel', path: (s, u) => project(s, u, 0.19 * point(s) * bevel(u)),
      width: u => 0.38 * bevel(u), taper: point, segments: 32, color: ['accent', 'primary', 'accent'], glow: 0.24 });

    // Short, displaced catches of the same edge on either side of its rest position.
    for (const side of [-1, 1]) {
      fx.ribbon({ alpha: release, name: 'echoes', segments: 24, path: (s, u) => {
        const along = side > 0 ? 0.04 + s * 0.71 : 0.29 + s * 0.67;
        const offset = side * travel(u) * echo * (0.73 + 1.35 * along);
        return project(along, u, offset + (side > 0 ? point(along) * bevel(u) : 0));
      }, width: u => (flat ? 0.062 : 0.047) * k * envelope(u) * Math.max(0, 1 - (u / 0.7) ** 3),
      taper: s => Math.sin(2 * Math.PI * s) ** 2, color: side > 0 ? 'secondary' : 'accent', glow: 0.48 });
    }
    fx.ribbon({ alpha: release, name: 'edge', path: (s, u) => project(s, u), segments: 32, taper: s => Math.sqrt(point(s)),
      width: u => (0.042 + width * 0.12) * k * envelope(u), color: ['primary', 'core', 'primary', 'core'], glow: 0.55 });

    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const s = 0.08 + 0.84 * (i + fx.rand.range(0.25, 0.75)) / n;
      const pos = (u: number) => project(s, u);
      const face = fx.rand.range(-0.52, 0.52) + (i % 2 ? Math.PI : 0);
      const reach = radius * k * fx.rand.range(0.78, 1.13);
      const angle = fx.rand.range(-0.34, 0.34);
      // A facet lights on one swing, not as a travelling highlight. Neighbours
      // face opposite ways and a slower beat trades the strongest catch between them.
      const catchLight = (u: number) => {
        const facing = Math.cos(oscillation(u) - 0.65 * s - face);
        const beat = 0.66 + 0.34 * Math.sin(turn * (1.5 * u + s * 1.7));
        return envelope(u) * (calm ? 0.44 + 0.16 * beat : 0.12 + beat * (0.5 + 0.5 * facing) ** 3);
      };
      fx.shape(glintStar, { name: 'glints', pos, size: u => 1.22 * reach * catchLight(u),
        rot: u => angle + (calm ? 0 : 0.16 * Math.sin(oscillation(u))),
        color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.68,
        p: { rays: 4, reach: 0.74, width: flat ? 0.22 : 0.11, hub: flat ? 0.19 : 0.14, pinch: flat ? 0.49 : 0.78, bloom: flat ? 0 : 0.64 } });

      // Three small showers break free near the heel, middle and tip.
      if (!calm && (i === 0 || i === Math.floor(n / 2) || i === n - 1)) {
        const crest = ((face + 0.65 * s - phase) / turn + 1) / cycles;
        const [x, y, z] = edge(s, crest);
        fx.field({ name: 'filings', at: duration * crest, count: Math.round(5 * fx.intensity),
          from3d: { shape: 'sphere', at: [x, y, z], r: 0.025 }, sprite: 'spark', life: [0.13, 0.24],
          speed: [0.85, 2.3], drag: 2.6, size: [0.032, 0.059], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'primary'], glow: 0.6 });
      }
    }
    fx.sound('hit', { pitch: 1.9, volume: 0.22 });
  },
});
