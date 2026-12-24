import { defineEffect, ease } from '../../core/index.ts';
import { stairSpill } from '../../shapes/stair-spill.ts';

const SQRT3_2 = Math.sqrt(3) / 2;
const MARGIN = 0.07;
const TOP = 0.47;
const BASE = 0;

/**
 * Side profile of the staircase in the shape's drawing coordinates, lifted upright.
 * Its flat projection sits inside the opaque top half of the painted stair art, so the
 * 2D host never sees the solid, while the floor view stands it on the ground.
 */
function stairOutline(count: number, run: number, tread: number): [number, number][] {
  const depthOf = (b: number): number => {
    const row = Math.min(count - 1e-6, Math.max(0, ((0.54 - b) / 1.26) * count));
    const k = Math.floor(row);
    return (k + Math.min(1, (row - k) / tread)) / count;
  };
  const halfOf = (b: number) => 0.4 + 0.14 * depthOf(b);
  const centerOf = (b: number) => run * (depthOf(b) - 0.5);
  const leftOf = (b: number) => centerOf(b) - halfOf(b);
  const rightOf = (b: number) => centerOf(b) + halfOf(b);
  const a0 = leftOf(BASE) + MARGIN;
  const n = Math.max(2, Math.round(count));
  const stepH = (TOP - BASE) / n;
  let stepW = (rightOf(BASE) - MARGIN - a0) / n;
  for (let i = 0; i < n; i++) stepW = Math.min(stepW, (rightOf(TOP - i * stepH) - MARGIN - a0) / (i + 1));
  stepW *= 0.92;
  const points: [number, number][] = [[a0, BASE], [a0, TOP]];
  for (let i = 0; i < n; i++) {
    const x = a0 + (i + 1) * stepW;
    const b = TOP - i * stepH;
    points.push([x, b], [x, b - stepH]);
  }
  return points.map(([x, b]) => [x, b / SQRT3_2] as [number, number]);
}

export default defineEffect({
  id: 'light.stair-spill', title: 'Light spilling down stairs', category: 'light',
  use: 'Place at the middle of a stairway when a door opens above it and light pours down to the landing.',
  find: {
    en: ['green light spilling down stairs', 'light pouring down a staircase', 'doorway light washing over steps', 'descending stairwell glow'],
    zh: ['绿光沿楼梯倾泻而下', '门缝透光照亮台阶', '楼梯间流动的光带'],
  },
  events: ['scene.change', 'checkpoint'], timing: 'once', duration: 2.6,
  extent: 2.5, extentMax: 2.5, elemental: true, kind: 'lightcast', objects: ['steps', 'stairs'],
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Number of steps between the doorway and landing.' },
    run: { default: 0.68, min: 0.32, max: 0.8, about: 'Horizontal run of the flight in scene radii.' },
    tread: { default: 0.46, min: 0.32, max: 0.64, about: 'Share of each step seen from above rather than in front.' },
    gap: { default: 0.11, min: 0.05, max: 0.19, about: 'Half-width of the opening at the head of the stairs.' },
    spread: { default: 0.37, min: 0.16, max: 0.46, about: 'Extra half-width of the beam as it reaches the bottom.' },
    travel: { default: 0.44, min: 0.23, max: 0.56, about: 'Fraction of the play taken to flood the flight.' },
    feather: { default: 0.1, min: 0.035, max: 0.17, about: 'Width of the penumbra on either side of the light.' },
  },
  variants: {
    green: { about: 'A wide green wash pours from a cellar door and spreads across the landing.', colors: ['#31e672', '#0c6550', '#a1ff72', '#eaffd2'], params: { spread: 0.45, gap: 0.15, travel: 0.49 } },
    moonbeam: { about: 'A narrow blue shaft crosses a steep flight of shallow treads.', colors: ['#69bfff', '#373687', '#92ebff'], params: { count: 9, tread: 0.34, run: 0.4, spread: 0.18, gap: 0.06 } },
    moonwet: {
      about: 'Cold moonlight runs down dark wet stone, with bright silver glints catching the lip of every tread.',
      colors: ['#8fd6ff', '#16325c', '#eefaff', '#ffffff'],
      saturation: 0.85, brightness: 1.06, glow: 1.35,
      params: { count: 7, tread: 0.42, run: 0.52, spread: 0.3, gap: 0.08, travel: 0.4, feather: 0.065 },
      parts: {
        stairs: { brightness: 1.06 },
        spill: { opacity: 0.76, brightness: 0.88 },
        bounce: { opacity: 0.82 },
        reflections: { glow: 2.3, brightness: 1.55 },
      },
    },
    sunrise: { about: 'A warm fan of light quickly fills four broad steps.', colors: ['#ffad43', '#992f37', '#ffe486'], params: { count: 4, travel: 0.25, tread: 0.61, run: 0.78, feather: 0.16 } },
    moonTiers: {
      about: 'Cold moonlight traces the bright rim of every wide receding step while the wash stays faint.',
      colors: ['#a8d8ff', '#1b335f', '#f4fcff', '#ffffff'],
      saturation: 0.82, brightness: 1.04, glow: 1.25,
      params: { count: 9, run: 0.8, tread: 0.6, gap: 0.17, spread: 0.44, travel: 0.26, feather: 0.04 },
      parts: {
        stairs: { opacity: 0.8, brightness: 0.55 },
        spill: { opacity: 0.35, brightness: 0.7 },
        bounce: { opacity: 0.35 },
        reflections: { glow: 2.8, brightness: 1.7 },
        doorlight: { glow: 0.75, brightness: 0.9 },
      },
    },
  },
  build(fx) {
    const { count, run, tread, gap, spread, travel, feather } = fx.p as Record<'count' | 'run' | 'tread' | 'gap' | 'spread' | 'travel' | 'feather', number>;
    const phase = fx.rand.angle();
    const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));
    const size = (u: number) => 2.5 * Math.sqrt(fx.intensity) * smooth(Math.min(u / 0.11, (0.935 - u) / 0.16));
    const p = {
      count: Math.round(count), run, tread, gap, spread, feather,
      phase: (u: number) => phase + (fx.reduced ? 0 : 5 * u),
      reach: (u: number) => fx.reduced ? 1.15 : 0.035 + 1.17 * smooth((u - 0.05) / travel),
      opening: (u: number) => smooth(Math.min(u / 0.21, (0.9 - u) / 0.26)),
    };
    // The solid flight stands on the floor in space; the 2D host draws its silhouette under the opaque stair art, so
    // it is projected inside the painted top steps and never seen there.
    fx.mesh({
      name: 'steps', size, color: 'dark', color2: 'secondary', color3: 'accent',
      rim: 0.4, emissive: 0.08, fallback: 'none',
      geometry: { kind: 'extrude', outline: stairOutline(Math.round(count), run, tread), depth: 1.15 },
    });
    // The painted layers keep their exact 2D placement. In the floor view the stone painting is hidden under the
    // floor and the glowing doorway floats in front of the solid, while the lights wash the real steps.
    const hidden = { space: 'ground' as const, pos: [0, 0, -4] as const };
    fx.shape(stairSpill, { ...hidden, name: 'stairs', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, part: 0 } });
    fx.shape(stairSpill, { ...hidden, name: 'spill', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.34, p: { ...p, part: 1 } });
    fx.shape(stairSpill, { ...hidden, name: 'bounce', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.22, p: { ...p, part: 1.75 } });
    fx.shape(stairSpill, { ...hidden, name: 'reflections', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.64, p: { ...p, part: 2 } });
    fx.shape(stairSpill, {
      name: 'doorlight', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.58,
      facing: 'upright', pos: [0, 0, 1.3], p: { ...p, part: 3 },
    });
    fx.light({ name: 'doorGlow', color: 'primary', intensity: (u: number) => 3.5 * p.opening(u), radius: 3.6, pos: [-1, 2] });
    fx.light({
      name: 'midGlow', color: 'accent', radius: 3, pos: [-0.35, 2.25],
      intensity: (u: number) => 2.4 * p.opening(u) * smooth((u - 0.06) / Math.max(0.06, travel * 0.7)),
    });
    fx.light({
      name: 'landingGlow', color: 'core', radius: 3.2, pos: [0.35, 2.15],
      intensity: (u: number) => 3.5 * p.opening(u) * smooth((u - 0.08) / Math.max(0.06, travel)),
    });
    fx.sound('chime', { at: 0.12, pitch: 0.8, volume: 0.22 });
  },
});
