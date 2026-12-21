import { defineEffect } from '../../core/index.ts';
import { coachWindows } from '../../shapes/bus-window-passengers.ts';

// 3D-first: the night bus is a solid body standing in space. Its painted side panel is a vertical card in the
// scene, and behind it a lofted rounded body gives the coach real thickness, a crowned roof and a rounded end
// face; the cabin, riders and glass glare sit at small depths behind/proud of the exterior so the layers read
// at different distances. The 2D view is the front projection of the same design: the solid's flat silhouette is
// inset inside the painted hull so it stays hidden in 2D, and the whole row is raised to the host's floor anchor
// with a matching centre so the sheet keeps its exact framing.

/** Height in effect units that stands the row above the host's floor anchor. */
const LIFT = 1.6;

/** Painted hull read from the coach shape: half extents and corner radii in shape units. */
const HULL_W = 0.88036;
const HULL_H = 0.83525;
const CORNER_W = 0.21429;
const CORNER_H = 0.17283;

/**
 * Solid bus body lofted along depth [right, away, up]. The cross-section follows the painted hull's rounded
 * rectangle inset by a margin, lofted from the panel plane back with a slight crown and taper; all faces are
 * wound outward.
 */
function busBody(W: number, H: number, bays: number, lift: number) {
  const A = W * HULL_W;
  const B = H * HULL_H;
  const rx = CORNER_W * W / bays;
  const ry = CORNER_H * H;
  const m = 0.1;
  const ha0 = A - m;
  const r1 = Math.max(0.015, rx - m), r2 = Math.max(0.015, ry - m);
  // A flat 2D host draws a solid's silhouette squashed to cos(30 degrees) about the effect origin, so the body's
  // bottom is lifted enough that its 2D projection stays inside the painted hull at every parameter value.
  const bot = Math.max(lift - B + m, (lift - B + 0.095) / Math.sqrt(0.75), 0.02);
  const ht0 = B - m, hb0 = Math.max(0.05, lift - bot);
  const depth = 0.36 * W;
  const k = 5;
  const section = (wx: number, wt: number, wb: number): [number, number][] => {
    const ha = ha0 * wx, ht = ht0 * wt, hb = -hb0 * wb;
    const cr1 = Math.min(r1, ha * 0.95), cr2 = Math.min(r2, (ht - hb) * 0.45);
    const sa = (cx: number, cz: number, a0: number, a1: number): [number, number][] => {
      const pts: [number, number][] = [];
      for (let j = 0; j <= k; j += 1) {
        const ang = a0 + (a1 - a0) * j / k;
        pts.push([cx + cr1 * Math.cos(ang), cz + cr2 * Math.sin(ang)]);
      }
      return pts;
    };
    return [
      ...sa(ha - cr1, ht - cr2, 0, Math.PI / 2),
      ...sa(-ha + cr1, ht - cr2, Math.PI / 2, Math.PI),
      ...sa(-ha + cr1, hb + cr2, Math.PI, Math.PI * 1.5),
      ...sa(ha - cr1, hb + cr2, Math.PI * 1.5, Math.PI * 2),
    ];
  };
  const stations = [0, 0.16, 0.38, 0.62, 0.84, 1];
  const rings = stations.map((t): [number, number, number][] => {
    const bulge = Math.sin(Math.PI * t);
    const wx = 0.985 + 0.015 * bulge - 0.04 * t * t;
    const wt = 0.985 + 0.015 * bulge - 0.045 * t * t;
    const wb = 0.99 + 0.01 * bulge - 0.02 * t * t;
    const y = depth * t;
    return section(wx, wt, wb).map(([x, z]) => [x, y, z] as [number, number, number]);
  });
  const K = rings[0]?.length ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const ring of rings) for (const p of ring) positions.push(p[0], p[1], p[2]);
  const at = (r: number, j: number): number => r * K + ((j % K) + K) % K;
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let j = 0; j < K; j += 1) {
      indices.push(at(r, j), at(r + 1, j), at(r + 1, j + 1));
      indices.push(at(r, j), at(r + 1, j + 1), at(r, j + 1));
    }
  }
  for (let j = 1; j < K - 1; j += 1) indices.push(at(0, 0), at(0, j), at(0, j + 1));
  const lastR = rings.length - 1;
  for (let j = 1; j < K - 1; j += 1) indices.push(at(lastR, 0), at(lastR, j + 1), at(lastR, j));
  return { kind: 'custom' as const, positions, indices };
}

export default defineEffect({
  id: 'vehicle.bus-window-passengers',
  title: 'Riders in flickering bus windows',
  category: 'vehicle',
  use: 'Center on the side of a night bus to reveal seated riders as pools of streetlight pass from window to window.',
  find: {
    en: ['passenger silhouettes flickering bus windows', 'backlit commuters on a night bus', 'seated figures behind coach glass', 'flickering transit cabin lights'],
    zh: ['公交车窗里闪烁的乘客剪影', '夜班巴士乘客侧影', '车厢灯光忽明忽暗', '客车窗后坐着的人影'],
  },
  events: ['objective'],
  timing: 'loop', duration: 4, release: 0.45,
  extent: 3.6, extentMax: 4.6,
  center: [0, LIFT],
  kind: 'lamprow', objects: ['bodywork'],
  params: {
    span: { default: 3.6, min: 2.6, max: 4.6, about: 'Half length of the row of windows in world units.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of passenger windows across the bus.' },
    height: { default: 1, min: 0.8, max: 1.23, about: 'Height of the cabin relative to the width of each bay.' },
    stature: { default: 1, min: 0.76, max: 1.12, about: 'Seated height of the riders above the sill.' },
    sway: { default: 0.11, min: 0.02, max: 0.23, about: 'Distance the riders lean with the suspension in pane half-widths.' },
    passes: { default: 3, min: 1, max: 5, about: 'Number of pools of streetlight crossing the bus per loop.' },
    flicker: { default: 0.87, min: 0.25, max: 1, about: 'Depth of the dips in cabin light between street lamps.' },
    glint: { default: 0.12, min: 0.045, max: 0.26, about: 'Width of the passing reflections on the glass.' },
  },
  variants: {
    lastBus: { about: 'Three tall amber panes with a slow roll under widely spaced lamps.', colors: ['#ffa33d', '#643666', '#ff734e', '#fff5bd'], params: { count: 3, passes: 1, height: 1.14, sway: 0.19 } },
    express: { about: 'A long commuter coach with six low windows and brisk streaks of light.', params: { count: 6, span: 4.5, height: 0.88, passes: 5, glint: 0.2 } },
    dusk: { about: 'Soft lilac cabin lights barely dip as smaller riders sway in their seats.', colors: ['#ad86ff', '#402967', '#f67497', '#ffd9b0'], params: { stature: 0.79, flicker: 0.35, sway: 0.21, glint: 0.06 } },
  },
  build(fx) {
    const { span, count, height, stature, sway, passes, flicker, glint } = fx.p as Record<
      'span' | 'count' | 'height' | 'stature' | 'sway' | 'passes' | 'flicker' | 'glint', number>;
    const bays = Math.round(count);
    const radius = 1.12 * span * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1);
    const calm = fx.reduced;
    const halfH = radius * height * 1.24 / bays;
    const frame = {
      size: [radius, halfH] as const, dur: fx.duration, glow: 0,
      close: { size: (u: number) => Math.max(0, 1 - 1.22 * u) ** 2 },
    };
    const p = {
      bays, stature, glint, seed: fx.rand.range(0, 9),
      sway: sway * (calm ? 0.12 : 1), flicker: flicker * (calm ? 0.16 : 1),
      travel: (u: number) => phase + (calm ? 0.04 * Math.sin(2 * Math.PI * u) : Math.round(passes) * u),
      roll: (u: number) => 2 * Math.PI * (phase + u * (calm ? 1 : 2)),
    };
    // Solid bus body behind the painted side panel; its flat silhouette sits inside the painted hull.
    fx.mesh({
      name: 'bodywork', dur: fx.duration, size: 1, pos: [0, 0, LIFT],
      close: { size: (u: number) => Math.max(0, 1 - 2.7 * u) ** 2 },
      color: 'secondary', color2: 'accent', color3: 'primary', variation: 0, rim: 0.42, emissive: 0.1,
      geometry: busBody(radius, halfH, bays, LIFT), fallback: 'none',
    });

    fx.shape(coachWindows, { ...frame, name: 'bodywork', facing: 'upright', pos: [0, LIFT, 0], color: 'secondary', color2: 'accent', color3: 'primary', p: { ...p, layer: 0 } });
    fx.shape(coachWindows, { ...frame, name: 'cabin', facing: 'upright', pos: [0, LIFT, -0.03], color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(coachWindows, { ...frame, name: 'passengers', facing: 'upright', pos: [0, LIFT, -0.015], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...p, layer: 2, tone: fx.recoloured('passengers', true) ? 0.8 : 0.09 } });
    fx.shape(coachWindows, { ...frame, name: 'reflections', facing: 'upright', pos: [0, LIFT, 0.02], color: 'core', color2: 'primary', color3: 'accent', glow: 0.08, p: { ...p, layer: 3 } });
    fx.sound('sweep', { volume: 0.12, pitch: 0.68 });
  },
});
