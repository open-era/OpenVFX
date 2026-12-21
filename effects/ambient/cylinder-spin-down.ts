import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { openSleeve, sleeveIndex } from '../../shapes/open-sleeve.ts';

const duration = 3.2;
// 3D-first: the sleeve is a thick solid turned ring standing on the floor in space (an extruded annular sleeve
// with its bore open and a narrow split), while the original painted sleeve and index marks stand upright on
// its front face as before. The whole picture is lifted by LIFT and the play's centre carries the same lift,
// so the flat 2D projection and framing are unchanged: flat hosts draw the solid's silhouette squashed by
// sqrt(3/4) and centred by its ground placement, and the ring's outline is solved to sit inside the painted
// ring's opaque body with margins, leaving the see-through bore untouched.
const FLAT = Math.sqrt(0.75);
const LIFT = 1.36;
/** Depth of the sleeve solid in local sleeve-wide units (scaled by r * close). */
const RING_DEPTH = 0.62;
const RING_BEVEL = 0.012;
/** Narrow split of the open sleeve, hidden under the painted opaque body in 2D. */
const RING_SLIT = 0.14;
const RING_SAMPLES = 32;
const RING_PAD_OUT = 0.1;
const RING_PAD_IN = 0.11;
/** Away offset that centres the solid's flat silhouette on the painted face's lifted centre. */
const RING_AWAY = 2 * (LIFT - FLAT * LIFT);
const FACE_EPS = 0.02;

/** Outer radius of the drawn sleeve silhouette in q units: straight sides and elliptical caps. */
function outerRadius(theta: number, h: number, z: number): number {
  const s = Math.abs(Math.sin(theta));
  const c = Math.abs(Math.cos(theta));
  if (c < 1e-9) return h + z;
  if (s <= h * c + 1e-12) return 1 / c;
  const A = s * s + z * z * c * c;
  const B = 2 * h * s;
  const C = h * h - z * z;
  return (B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
}

/** Radius of the see-through bore lens in q units: the overlap of the two bore ellipses. */
function lensRadius(theta: number, h: number, z: number, bore: number): number {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const bx = bore;
  const by = bore * z;
  const A = (c * c) / (bx * bx) + (s * s) / (by * by);
  let best = Infinity;
  for (const y0 of [h, -h]) {
    const B = (-2 * y0 * s) / (by * by);
    const C = (y0 / by) * (y0 / by) - 1;
    const root = (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
    if (root < best) best = root;
  }
  return best;
}

/** A simple C-shaped annular outline: outer boundary, then the bore back, split by a narrow radial gap. */
function sleeveRing(h: number, z: number, bore: number): { kind: 'extrude'; outline: Vec2[]; depth: number; bevel: number } {
  const start = -Math.PI / 2 + RING_SLIT / 2;
  const sweep = Math.PI * 2 - RING_SLIT;
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  for (let i = 0; i < RING_SAMPLES; i += 1) {
    const theta = start + (sweep * i) / (RING_SAMPLES - 1);
    const ro = Math.max(0.02, outerRadius(theta, h, z) - RING_PAD_OUT);
    const ri = lensRadius(theta, h, z, bore) + RING_PAD_IN;
    outer.push([ro * Math.cos(theta), (ro * Math.sin(theta)) / FLAT]);
    inner.push([ri * Math.cos(theta), (ri * Math.sin(theta)) / FLAT]);
  }
  inner.reverse();
  return { kind: 'extrude', outline: [...outer, ...inner], depth: RING_DEPTH, bevel: RING_BEVEL };
}

export default defineEffect({
  id: 'ambient.cylinder-spin-down',
  title: 'Hollow cylinder spinning down',
  category: 'ambient', kind: 'orbit', objects: ['drum', 'indexMarks'],
  use: 'Centre on a hollow machine drum when power cuts out and the sleeve coasts to a stop.',
  find: {
    en: ['hollow cylinder spinning slowing down', 'spinning tube coming to a stop', 'open drum spin down', 'rotating sleeve braking', 'hollow rotor losing speed'],
    zh: ['空心圆柱旋转减速', '转筒缓慢停转', '空心管旋转停止', '套筒制动'],
  },
  events: ['charge.release'], timing: 'once', duration, center: [0, LIFT], extent: 1.86, extentMax: 2.48,
  params: {
    radius: { default: 1.46, min: 0.96, max: 1.94, about: 'Outside radius of the cylinder.' },
    height: { default: 0.29, min: 0.18, max: 0.37, about: 'Projected drum height as a fraction of its diameter.' },
    bore: { default: 0.76, min: 0.62, max: 0.84, about: 'Inside radius as a share of the outside radius.' },
    depth: { default: 0.64, min: 0.5, max: 0.72, about: 'Foreshortening of the circular opening as seen from above.' },
    count: { default: 8, min: 4, max: 12, about: 'Flutes cut around the drum and corresponding marks on its rim.' },
    turns: { default: 2.15, min: 0.68, max: 3.3, about: 'Revolutions before the drum comes to rest.' },
    brake: { default: 0.74, min: 0.52, max: 0.8, about: 'Fraction of the play spent coasting before the brake seats.' },
    sweep: { default: 1.85, min: 0.72, max: 2.7, about: 'Angular length of the initial air streaks in radians.' },
  },
  variants: {
    bushing: { about: 'A small, heavy brass bushing makes a short final turn.',
      colors: ['#d88439', '#623122', '#ffe698'], params: { radius: 1.14, bore: 0.62, count: 5, turns: 0.8, brake: 0.58 } },
    flywheel: { about: 'A shallow steel flywheel runs freely before it stops.',
      colors: ['#91bcd9', '#243553', '#fafaff'], params: { height: 0.18, radius: 1.72, depth: 0.71, turns: 3, count: 12 }, speed: 0.78 },
    turbine: { about: 'A tall, thin-walled housing trails bright green arcs on shutdown.',
      colors: ['#36cdb1', '#194568', '#d8ff65'], params: { height: 0.37, depth: 0.53, bore: 0.83, sweep: 2.7, count: 6 } },
  },
  build(fx) {
    const { radius, height: requestedHeight, bore, depth, count, turns, brake, sweep } = fx.p as Record<
      'radius' | 'height' | 'bore' | 'depth' | 'count' | 'turns' | 'brake' | 'sweep', number>;
    // Leave a sight line through the bore even for a narrow, steep sleeve.
    const height = requestedHeight * Math.min(1, 0.78 * bore * depth / 0.37);
    const r = radius * Math.sqrt(fx.intensity);
    const end = fx.rand.range(-1.04, 1.04);
    const travel = TAU * turns * (fx.reduced ? 0.042 : 1);
    const angle = (u: number) => end - travel * Math.max(0, 1 - u / brake) ** 2;
    const close = keys([0, 1], [0.83, 1], [0.88, 0.88], [0.96, 0], [1, 0]);
    const size = (u: number) => 1.12 * r * close(u);
    const ringSize = (u: number) => r * close(u);
    // The painted face rides just in front of the solid's front face as it scales with the sleeve.
    const cardZ = (u: number) => -RING_AWAY + ringSize(u) * (RING_DEPTH / 2) + FACE_EPS;
    const ring = sleeveRing(height, depth, bore);
    // The painted sleeve and its marks glow over what is behind them, so in the flat view the solid's silhouette
    // takes the neutral ink role (its primary rim only shows at grazing edges in 3D) to leave their colours.
    const shell: 'ink' = 'ink';
    // Over a light backdrop the painted glow lets the light ground through, so the shell stays nearly clear there
    // to leave the painted sleeve's light-background colour as it was.
    const shellAlpha = fx.look.backdrop === 'light' ? 0.04 : 1;
    // Painted first in the frame so the far wake streaks and the glowing painted faces still blend over it in the
    // flat view exactly as they blended over the backdrop.
    fx.mesh({
      name: 'drum', dur: duration, geometry: ring, size: ringSize,
      pos: [0, RING_AWAY, LIFT], variation: 0, count: 1,
      color: shell, color2: shell, color3: 'primary',
      rim: 0.85, emissive: 0, alpha: shellAlpha, fallback: 'none',
    });
    const p = { height, depth, bore, angle, count: Math.round(count) };
    // Split the rotating air streaks at the silhouette so their far halves
    // disappear behind the drum, even when only part of a streak is visible.
    for (const far of [true, false]) {
      if (!far) {
        fx.shape(openSleeve, {
          name: 'drum', dur: duration, facing: 'upright',
          pos: (u: number): [number, number, number] => [0, LIFT, cardZ(u)],
          size, color: 'primary', color2: 'secondary', color3: 'accent', p,
        });
        fx.shape(sleeveIndex, {
          name: 'indexMarks', dur: duration, facing: 'upright',
          pos: (u: number): [number, number, number] => [0, LIFT, cardZ(u) + 0.012],
          size, color: 'accent', color2: 'secondary', color3: 'core', p,
        });
      }
      for (let i = 0; i < 3; i++) {
        const phase = i * TAU / 3;
        const orbit = r * (1.12 + 0.044 * i);
        const reach = sweep * (1 - 0.16 * i) * (fx.reduced ? 0.35 : 1);
        const bearing = (s: number, u: number) => angle(u * brake) + phase - reach * (1 - u) * (1 - s);
        // The sweep is shorter than half a turn, so it can intersect at
        // most one copy of either visible half of the orbit.
        const clip = (u: number, edge: number) => {
          const centre = far ? Math.PI : 0;
          const mid = bearing(0.5, u);
          const nearest = centre + TAU * Math.round((mid - centre) / TAU);
          const t = (nearest + edge * Math.PI / 2 - bearing(0, u)) / Math.max(0.00001, reach * (1 - u));
          return Math.max(0, Math.min(1, t));
        };
        fx.ribbon({
          name: 'wake', dur: duration * brake, segments: 36,
          tail: u => clip(u, -1), head: u => clip(u, 1),
          path: (s, u): [number, number, number] => {
            const a = bearing(s, u);
            const vertical = (i - 1) * height * r * 0.68 - depth * orbit * Math.cos(a);
            return [
              orbit * Math.sin(a),
              vertical + LIFT,
              -RING_AWAY - 0.35 * orbit * Math.cos(a),
            ];
          },
          width: u => r * (0.102 - i * 0.014) * (1 - u * u) * (fx.reduced ? 0.55 : 1),
          taper: s => s ** 0.72, color: ['secondary', 'accent', 'core'], glow: 0.46,
        });
      }
    }
    fx.sound('whoosh', { pitch: 0.7, volume: 0.45 });
    fx.sound('hit', { at: duration * brake, pitch: 1.5, volume: 0.16 });
    fx.signal('stopped', duration * brake);
  },
});
