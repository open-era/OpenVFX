import { defineEffect, bump } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/** Flat floor hosts foreshorten height by cos 30°; scale the solids up so the 2D view keeps the drawn size. */
const H = 1 / Math.sqrt(0.75);
const up = (pts: readonly (readonly [number, number])[]): [number, number][] => pts.map(([x, y]) => [x, y * H]);

/** Half-width of the straw fan at height y from its toe, matching the drawn fan's flare. */
function fanEdge(fan: number, y: number): number {
  const t = Math.max(0, Math.min(1, y / 0.61));
  return fan + (0.118 - fan) * t * (1.26 - 0.26 * t);
}

/** Straw fan cut from its outline: split fibres along the toe, flaring up to the binding tie. */
function fanOutline(fan: number): [number, number][] {
  const toe = (v: number): number => {
    const fibre = ((v + 1) * 5.5) % 1;
    const gap = 1 - smooth(Math.min(fibre, 1 - fibre) / 0.12);
    return Math.max(0, 0.065 * v * v + 0.048 * v + 0.082 * gap + 0.014 * Math.sin(31 * v));
  };
  const pts: [number, number][] = [];
  for (const y of [0.61, 0.52, 0.36, 0.2]) pts.push([fanEdge(fan, y), y * H]);
  for (let k = 11; k >= 0; k -= 1) {
    if (k < 11) {
      const v = -1 + (2 * k + 1) / 11;
      const y = toe(v);
      pts.push([v * fanEdge(fan, y), y * H]);
    }
    const b = -1 + (2 * k) / 11;
    const yb = toe(b);
    pts.push([b * fanEdge(fan, yb), yb * H]);
  }
  for (const y of [0.2, 0.36, 0.52, 0.61]) pts.push([-fanEdge(fan, y), y * H]);
  return pts;
}

/** Turned lacquered handle shaft (profile: radius, height above the floor). */
const HANDLE_SOLID = {
  kind: 'lathe' as const,
  profile: up([
    [0.062, 0.45], [0.068, 0.62], [0.064, 0.96], [0.059, 1.28], [0.062, 1.505],
  ]),
  segments: 10,
};

/** Collar ring and rounded head knob of the handle. */
const HEAD_SOLID = {
  kind: 'lathe' as const,
  profile: up([
    [0.078, 1.505], [0.078, 1.555], [0.056, 1.57], [0.086, 1.6],
    [0.098, 1.65], [0.088, 1.7], [0.046, 1.728], [0, 1.735],
  ]),
  segments: 10,
};

export default defineEffect({
  id: 'light.broom-clean-streak',
  title: 'Broom sweeping a glowing clean streak',
  category: 'light',
  use: 'Play at the middle of a patch of floor when a broom sweeps it clean from left to right.',
  find: {
    en: ['broom leaves glowing clean streak', 'sweep floor sparkling clean', 'magic broom trail', 'shiny stripe behind bristles'],
    zh: ['扫帚扫出发光的干净痕迹', '扫地闪光', '魔法扫把拖尾', '扫过的地面闪闪发亮'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.48, extent: 2.48, extentMax: 3.28, center: [0, 0.76],
  kind: 'sweep', objects: ['broom'], elemental: true,
  params: {
    length: { default: 3.1, min: 2.1, max: 4.25, about: 'Distance covered by the broom across the floor.' },
    width: { default: 0.52, min: 0.31, max: 0.75, about: 'Width of the bright cleaned lane and spread of the bristles.' },
    bend: { default: 0.42, min: 0.1, max: 0.7, about: 'Height of the ends of the sweep above its middle.' },
    sweep: { default: 0.72, min: 0.46, max: 0.92, about: 'Seconds spent pushing the broom along the floor.' },
    brush: { default: 0.92, min: 0.65, max: 1.12, about: 'Size of the broom from the tips to the grip.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of glints that travel down the newly polished strip.' },
    sparkle: { default: 0.31, min: 0.19, max: 0.41, about: 'Reach of each four-point reflection.' },
  },
  variants: {
    whisk: { about: 'A quick flick of a little hand broom for a small spill.', speed: 1.25, params: { brush: 0.68, width: 0.33, length: 2.2, bend: 0.18, count: 3 } },
    ballroom: { about: 'A long curved pass leaves a wide lane of champagne light.', colors: ['#ffcf69', '#b35325', '#fff2af'], params: { bend: 0.66, width: 0.72, length: 4, sweep: 0.9, brush: 1.1 } },
    stardust: { about: 'Large icy stars twinkle in a violet trail after a magical sweep.', colors: ['#a082ff', '#5630ac', '#61f6ff'], params: { count: 9, sparkle: 0.35, sweep: 0.52, bend: 0.53 } },
  },
  build(fx) {
    const { length, width, bend, sweep, brush, count, sparkle } = fx.p as Record<
      'length' | 'width' | 'bend' | 'sweep' | 'brush' | 'count' | 'sparkle', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const travel = (s: number) => (s - 0.5) * length * k * (calm ? 0.6 : 1);
    const floor = (s: number) => bend * k * (2 * s - 1) ** 2;
    const phase = (t: number) => smooth((t - 0.085) / sweep);
    const end = 1.4;
    const head = (u: number) => phase(u * end);
    const tail = (u: number) => smooth((u * end - 0.48 - sweep * 0.64) / (0.92 - sweep * 0.64));
    const weight = (u: number) => k * width * (1 - smooth((u - 0.7) / 0.28));
    const edge = (s: number) => 0.38 + 0.62 * smooth(s / 0.16) * smooth((1 - s) / 0.12);
    // The clean lane lies on the floor: x runs along the sweep, y is its bowed depth across the floor,
    // z lifts each glowing band a little off the floor so the stacked gloss has real height as well.
    const track = (s: number, lift: number): [number, number, number] => [travel(s), floor(s), lift];
    const lane = { dur: end, head, tail, taper: edge, segments: 30, space: 'ground' as const };
    fx.ribbon({ ...lane, name: 'polish', width: u => weight(u) * 1.17, path: s => track(s, 0.012), color: 'secondary', glow: 0.12 });
    fx.ribbon({ ...lane, name: 'polish', width: weight, path: s => track(s, 0.02), color: ['accent', 'primary', 'secondary', 'secondary', 'primary', 'accent'], glow: 0.45 });
    fx.ribbon({ ...lane, name: 'shine', width: u => weight(u) * 0.46, path: s => track(s, 0.03), color: ['primary', 'core', 'core', 'accent'], glow: 0.84 });
    // Each tine lays a separate hairline just outside the polished centre.
    for (const sign of [-1, 1]) {
      const offset = sign * fx.rand.range(0.74, 0.86);
      const skip = sign < 0 ? 0.06 : 0.22;
      fx.ribbon({ ...lane, name: 'filaments', color: ['secondary', 'accent', 'core'], glow: 0.62,
        tail: u => Math.min(head(u), tail(u) + skip), width: u => weight(u) * 0.12,
        path: (s, u): [number, number, number] => [travel(s), floor(s) + offset * weight(u) * edge(s), 0.021] });
    }
    const stars = Math.max(2, Math.round(count * k * (calm ? 0.55 : 1)));
    const pulse = bump(0.38);
    for (let i = 0; i < stars; i++) {
      const step = (i + fx.rand.range(0.32, 0.68)) / stars;
      const s = smooth(0.11 + 0.78 * step);
      const at = 0.19 + sweep * (0.11 + 0.78 * step) + step * 0.095;
      const r = sparkle * k * fx.rand.range(0.75, 1.23);
      const pos: [number, number, number] = [travel(s), floor(s) + (i % 2 ? 1 : -1) * width * k * fx.rand.range(0.63, 0.97), 0.042];
      fx.shape(burst, { name: 'glints', at, dur: 0.34, space: 'ground', pos, size: u => r * pulse(u),
        rot: fx.rand.range(-0.18, 0.18), color: 'core', color2: 'accent', glow: 0.88,
        p: { spikes: 4, inner: 0.28, sharp: 1.5, jitter: 0 } });
    }
    const dur = sweep + 0.33;
    const mark = (u: number) => phase(u * dur);
    const size = (u: number) => k * brush * smooth(u * dur / 0.11) * (1 - smooth((u * dur - sweep - 0.105) / 0.225));
    if (fx.look.edge > 0.2) {
      fx.shape(glow, { name: 'shine', dur, space: 'ground',
        pos: (u: number): [number, number, number] => [travel(mark(u)), floor(mark(u)), 0.036],
        size: u => size(u) * width * 1.5,
        color: 'primary', color2: 'core', glow: 0.92, alpha: 0.64 });
    }
    // The broom itself is a solid prop: a turned handle, its lacquer inlay and collar, and a cut straw
    // fan bound by two straps. It rides the curved floor lane on its toe, leaning with the stroke.
    const lean = fx.rand.range(0.44, 0.59);
    const fan = 0.36 + width * 0.48;
    const leanOf = (m: number) => lean - 0.86 * m;
    const flexOf = (m: number) => 0.035 + (calm ? 0 : 0.15 * Math.sin(Math.PI * m));
    const tieW = fanEdge(fan, 0.46) + 0.012;
    const FAN_SOLID = { kind: 'extrude' as const, outline: fanOutline(fan), depth: 0.2, bevel: 0.02 };
    const TIE_SOLID = { kind: 'extrude' as const, outline: up([[-tieW, 0.385], [tieW, 0.385], [tieW, 0.535], [-tieW, 0.535]]), depth: 0.23, bevel: 0.02 };
    const STRAP_SOLID = { kind: 'extrude' as const, outline: up([[-tieW, 0.443], [tieW, 0.443], [tieW, 0.477], [-tieW, 0.477]]), depth: 0.245, bevel: 0.01 };
    const INLAY_SOLID = { kind: 'extrude' as const, outline: up([[-0.043, 0.62], [-0.003, 0.62], [-0.003, 1.48], [-0.043, 1.48]]), depth: 0.15, bevel: 0.006 };
    // A far anchor turns the ground-space polar placement into an exact curved path across the floor.
    const FAR = 60;
    const place = (u: number): [number, number] => [travel(mark(u)), floor(mark(u))];
    const turn = (u: number) => { const [x, y] = place(u); return Math.atan2(y, FAR + x); };
    const reach = (u: number) => { const [x, y] = place(u); return Math.hypot(FAR + x, y); };
    const lean3d = (u: number) => {
      const m = mark(u);
      return Math.asin(Math.max(-0.8, Math.min(0.8, 0.866 * (leanOf(m) * 0.5 + flexOf(m) / 1.7))));
    };
    const broomSpec = {
      name: 'broom', dur, count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0,
      size, pos: [-FAR, 0, 0.03] as const, rot: turn, radius: reach, tilt: lean3d,
      rim: 0.55, emissive: 0.06, fallback: 'none' as const,
    };
    fx.mesh({ ...broomSpec, geometry: HANDLE_SOLID, color: 'secondary', color2: 'accent', color3: 'primary' });
    fx.mesh({ ...broomSpec, geometry: INLAY_SOLID, color: 'primary', color2: 'core', color3: 'accent' });
    fx.mesh({ ...broomSpec, geometry: HEAD_SOLID, color: 'primary', color2: 'secondary', color3: 'core' });
    fx.mesh({ ...broomSpec, geometry: FAN_SOLID, color: 'accent', color2: 'secondary', color3: 'primary' });
    fx.mesh({ ...broomSpec, geometry: TIE_SOLID, color: 'secondary', color2: 'accent', color3: 'primary' });
    fx.mesh({ ...broomSpec, geometry: STRAP_SOLID, color: 'primary', color2: 'accent', color3: 'core' });
    fx.sound('whoosh', { at: 0.085, volume: 0.52 });
  },
});
