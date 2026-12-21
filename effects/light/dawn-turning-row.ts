import { defineEffect, type Fx, type Vec2 } from '../../core/index.ts';
import { dawnRow } from '../../shapes/dawn-turning-row.ts';

/** Local height the artwork (cards and floor row) is lifted to, with the same centre, so the deep view is centred
 * over the lit floor while the 2D projection stays where it was. */
const LIFT = 3.2;
const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'light.dawn-turning-row',
  title: 'Dawn light on a turning row',
  category: 'light',
  use: 'Place at the middle of a curved solar array as the first light of day turns the mirrors towards the sun in sequence.',
  find: {
    en: ['dawn light sweeping turning row', 'sunrise across turning mirrors', 'first light on pivoting solar panels', 'morning sun sweeping a curved row of reflectors'],
    zh: ['晨光扫过转动的一排镜面', '日出时依次转向的太阳能板', '弧形反光镜阵列', '清晨阳光掠过镜面'],
  },
  events: ['level.start'],
  timing: 'once', duration: 3.6, extent: 3.2, extentMax: 4, center: [0, LIFT],
  kind: 'sweep', objects: ['panels'],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of independently turning reflectors.' },
    span: { default: 3.2, min: 2.4, max: 4, about: 'Half span of the sweep including its spill.' },
    bend: { default: 0.25, min: 0.05, max: 0.39, about: 'How far the two ends of the row curve into the distance.' },
    height: { default: 0.22, min: 0.15, max: 0.29, about: 'Half height of a mirror relative to the span.' },
    turn: { default: 1.17, min: 0.54, max: 1.41, about: 'Starting angle of each mirror from face on, in radians.' },
    breadth: { default: 0.32, min: 0.19, max: 0.52, about: 'Reach of the sunbeam to either side of the brightest mirror.' },
    crossing: { default: 0.66, min: 0.44, max: 0.74, about: 'Share of the play spent crossing the row.' },
    sun: { default: 0.22, min: 0.14, max: 0.31, about: 'Radius of the rising sun relative to the span.' },
  },
  variants: {
    solstice: { about: 'A large amber sun bathes four wide mirrors in slow afternoon light.',
      colors: ['#ee8542', '#663358', '#ffc180', '#fff4ce'], speed: 0.78, params: { count: 4, sun: 0.31, breadth: 0.51, height: 0.27 } },
    frost: { about: 'A narrow cold glint races along a nearly straight rank of tall mirrors.',
      colors: ['#69d7ef', '#273978', '#b9eaff'], params: { count: 8, bend: 0.06, breadth: 0.21, crossing: 0.47, height: 0.28 } },
    valley: { about: 'Low reflectors turn sharply around a deep curve below a small distant sun.',
      params: { bend: 0.39, height: 0.15, turn: 1.4, sun: 0.14, count: 5 }, parts: { rays: { off: true } } },
  },
  build(fx: Fx) {
    const { count, span, bend, height, turn, breadth, crossing, sun } = fx.p as Record<
      'count' | 'span' | 'bend' | 'height' | 'turn' | 'breadth' | 'crossing' | 'sun', number>;
    const calm = fx.reduced === true;
    const offset = 0.19 * Math.sin(fx.rand.angle());
    const progress = (u: number) => clamp((u - 0.105) / crossing);
    const open = (u: number) => {
      const v = Math.min(clamp(u / 0.16), clamp((0.975 - u) / 0.18));
      return v * v * (3 - 2 * v);
    };
    const p = {
      count: Math.round(count), bend, height, sun, offset, open,
      turn: turn * (calm ? 0.24 : 1), breadth: breadth * (calm ? 1.75 : 1),
      front: (u: number) => (progress(u) - 0.5) * (calm ? 0.38 : 2.12),
      rise: (u: number) => calm ? 0.71 : Math.min(1, 1.45 * u),
    };
    const layerStyle = { size: span * Math.sqrt(fx.intensity), alpha: (u: number) => Math.min(1, 2 * open(u)), pos: [0, LIFT] as Vec2 };
    fx.shape(dawnRow, { name: 'rays', ...layerStyle, color: 'gold', color2: 'accent', color3: 'primary', glow: 0.52, p: { ...p, layer: 0 } });
    fx.shape(dawnRow, { name: 'sun', ...layerStyle, color: 'gold', color2: 'accent', color3: 'core', glow: 0.28, p: { ...p, layer: 1 } });

    // ---- Solid 3D row of turning mirrors -------------------------------------------------------------
    // Each mirror is an extruded slab with its own pivot stand and foot, standing on the floor in a row that
    // bows back into depth. The row is placed so the flat 2D projection (ground foreshortening) matches the
    // original drawing, and the yaw around the vertical pivot turns the faces from edge-on to face-on as the
    // light front reaches each mirror.
    const n = Math.round(count);
    const size = span * Math.sqrt(fx.intensity);
    const pitch = (1.76 / n) * size;
    const halfW = 0.44 * pitch;
    const footHalf = 0.29 * pitch;
    const footTop = 0.046 * size;
    const legHalf = 0.024 * size;
    const depth = 0.06 * size;
    const bevel = 0.012 * size;
    const turnAt = turn * (calm ? 0.24 : 1);
    for (let i = 0; i < n; i += 1) {
      const xuv = (i + 0.5) * (1.76 / n) - 0.88;
      const x = xuv * size;
      const yC = (-0.32 + bend * (xuv * xuv * 1.55 - 0.32)) * size;
      const tall = height * (1 - 0.18 * xuv * xuv) * size;
      const pBot = 0.183 * size;
      const pTop = pBot + 2 * tall;
      const chamfer = Math.min(0.14 * halfW, 0.3 * tall);
      const outline: Vec2[] = [
        [-footHalf, 0], [footHalf, 0],
        [0.86 * footHalf, footTop], [legHalf, footTop],
        [legHalf, pBot], [halfW, pBot],
        [halfW, pTop - chamfer], [halfW - chamfer, pTop],
        [-halfW + chamfer, pTop], [-halfW, pTop - chamfer],
        [-halfW, pBot], [-legHalf, pBot],
        [-legHalf, footTop], [-0.86 * footHalf, footTop],
      ];
      const base2d = yC - tall - 0.183 * size;
      const away = 2 * (LIFT + base2d);
      const yawAt = (u: number): number => {
        const lag = p.front(u) - xuv;
        return turnAt * (1 - 1.34 * smooth(-0.4, 0.18, lag));
      };
      fx.mesh({
        name: 'panels', count: 1, variation: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
        geometry: { kind: 'extrude', outline, depth, bevel },
        pos: [x, away, 0], rot: yawAt, size: (u: number) => open(u),
        alpha: layerStyle.alpha,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.7, emissive: 0.34,
        fallback: 'none',
      });
    }

    fx.shape(dawnRow, { name: 'reflection', ...layerStyle, color: 'gold', color2: 'accent', color3: 'core', glow: 0.42, p: { ...p, layer: 3 } });
    fx.shape(dawnRow, { name: 'glints', ...layerStyle, color: 'core', color2: 'gold', glow: 0.65, p: { ...p, layer: 4 } });
    fx.sound('sweep', { at: 0.36, volume: 0.22, pitch: 0.82 });
  },
});
