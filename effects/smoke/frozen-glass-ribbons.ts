import { defineEffect } from '../../core/index.ts';

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

export default defineEffect({
  id: 'smoke.frozen-glass-ribbons',
  title: 'Frozen glassy smoke ribbons',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  use: 'Place at a frost impact to curl the escaping vapour into glass ribbons that freeze in place and shed ice dust.',
  find: {
    en: ['frozen glassy smoke ribbons', 'crystal smoke', 'frosted vapour curls', 'ice silk', 'glass wisps', 'freezing mist strands'],
    zh: ['冰冻玻璃烟带', '水晶烟雾', '凝结的寒气', '冰丝飘带', '琉璃烟缕', '冰雾卷曲'],
  },
  events: ['hit.heavy'],
  elemental: true,
  timing: 'once',
  duration: 2.1,
  center: [0, 1.55],
  extent: 1.95,
  extentMax: 2.65,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of separate curling sheets of vapour.' },
    height: { default: 3.2, min: 2.5, max: 3.95, about: 'Height reached by the longest wisp.' },
    width: { default: 0.45, min: 0.24, max: 0.64, about: 'Width of a glass face as it turns broadside.' },
    curl: { default: 0.66, min: 0.35, max: 0.88, about: 'Sideways sweep of the folds in the smoke.' },
    twists: { default: 1.23, min: 0.82, max: 1.56, about: 'Number of bends made by the rising vapour in full turns.' },
    freeze: { default: 0.48, min: 0.33, max: 0.62, about: 'Fraction of the play before the glass sets and holds still.' },
    frost: { default: 22, min: 6, max: 48, about: 'Number of ice flecks shed as the edges freeze.' },
  },
  variants: {
    needleIce: { about: 'Two narrow twists snap into ice above a small cold vent.', scale: 0.78, speed: 1.28, params: { count: 2, curl: 0.36, width: 0.26, freeze: 0.34 } },
    glacier: { about: 'Slow wide blue folds harden into a bank of glacial glass.', colors: ['#83e3ff', '#2864ba', '#a4fff7'], speed: 0.73, params: { width: 0.61, twists: 0.87, frost: 41 } },
    amethyst: { about: 'Many fine purple wisps twist tightly over an enchanted fissure.', colors: ['#b2a3ff', '#6841b8', '#ffbafb'], params: { count: 5, width: 0.3, twists: 1.52, curl: 0.81 } },
    redVent: { about: 'Hot red vapour from a vent quickly frosts into pale icy ribbons.', colors: ['#ff3030', '#b32214', '#4fd6ff', '#d6f8ff'], speed: 1.12, params: { freeze: 0.33, frost: 48, curl: 0.58 } },
  },
  build(fx) {
    const { count, height, width, curl, twists, freeze, frost } = fx.p;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const lock = (u: number) => 1 - Math.pow(1 - Math.min(1, u / freeze), 3);
    const thaw = (u: number) => smooth((u - 0.67) / 0.25);

    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const phase = 1.12 * lane - 0.64 + 0.12 * i;
      const reach = height * (1 - 0.23 * Math.abs(lane) + 0.06 * lane);
      const breadth = width * (1 - 0.19 * Math.abs(lane));
      const turn = (s: number) => s * twists * 2 * Math.PI * (1 + 0.14 * lane) + phase + 0.35 * Math.sin(s * 5 + phase);
      const taper = (s: number) => Math.sin(Math.PI * s) ** 0.57 * (0.19 + 0.81 * Math.abs(Math.cos(turn(s) - 0.55)));
      const envelope = (u: number) => smooth(u / 0.17) * (1 - thaw(u));
      const head = (u: number) => 0.04 + 0.96 * lock(u);
      const tail = thaw;
      // The sheets are helical bands in space: the centreline coils around the rising axis (x and z
      // in quadrature), the lanes spread at their own angles, and the hems swing through the depth
      // as each band turns edge-on. The 2D view is the x/y projection of the same paths.
      const path = (side: number) => (s: number, u: number): [number, number, number] => {
        const a = turn(s) + 0.69 * (1 - lock(u));
        const flare = smooth(s / 0.54);
        const ring = 0.12 + 0.82 * flare;
        const bend = Math.sin(a) + 0.17 * Math.sin(2 * a + 0.6);
        const coil = Math.cos(a) + 0.17 * Math.cos(2 * a + 0.6);
        const laneX = lane * (0.11 + s * 0.63);
        const x = curl * (ring * bend + laneX);
        const y = reach * s + 0.11 * flare * Math.sin(a + 1.3);
        const th = turn(s) - 0.55;
        const swing = Math.sin(Math.PI * s) ** 0.57;
        const edge = breadth * side * taper(s) * envelope(u) * Math.tanh(8 * Math.cos(th));
        const slope = 0.95 * Math.cos(a) * flare;
        const dx = edge / Math.sqrt(1 + slope * slope);
        const z = curl * (ring * coil + laneX * 0.85)
          + breadth * side * swing * envelope(u) * 0.8 * Math.sin(th);
        return [k * (x + dx), k * (y - slope * dx), k * z];
      };
      const band = { head, tail, taper };
      fx.ribbon({ ...band, name: 'vapour', path: path(0), width: u => k * breadth * envelope(u),
        color: ['secondary', 'primary', 'accent', 'secondary', 'primary'], alpha: flat ? 1 : 0.54, glow: 0.08 });
      fx.ribbon({ ...band, name: 'facets', path: path(-0.28), width: u => k * breadth * 0.36 * envelope(u),
        color: ['primary', 'secondary', 'primary', 'accent', 'secondary'], alpha: flat ? 1 : 0.82, glow: 0.1 });
      // A broad reflection narrows to a silver rim as the freezing front passes.
      const polish = (u: number) => smooth((u - 0.055 - 0.024 * i) / (freeze * 0.9));
      fx.ribbon({ ...band, name: 'glassEdge', path: path(0.39),
        head: u => Math.min(head(u), polish(u)),
        width: u => k * breadth * (0.19 + 0.15 * Math.sin(Math.PI * polish(u))) * envelope(u),
        color: ['accent', 'core', 'primary', 'core', 'accent'], glow: 0.52 });
    }
    fx.sprites({ name: 'hoarfrost', sprite: 'shard', at: freeze * 0.58, emit: 0.52,
      count: frost * fx.intensity, from: { shape: 'disc', r: 0.29 * k },
      life: [0.58, 0.97], dir: Math.PI / 2, spread: 0.76, speed: [1.7, 3.2], gravity: -3.4, drag: 1.35,
      depthOffset: p => (p.r[3] - 0.5) * 0.85 * k * (0.4 + 0.6 * p.u),
      size: [0.032, 0.068], aspect: [1.35, 2.1], spin: [-2.8, 2.8],
      sizeOver: u => smooth(u / 0.22) * (1 - smooth((u - 0.34) / 0.6)),
      color: ['core', 'accent', 'primary'], glow: 0.55 });
    fx.sound('whoosh', { volume: 0.26 });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: freeze * 2.1, volume: 0.34 });
  },
});
