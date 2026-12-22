import { defineEffect } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { ratingSocket, ratingSocketStar } from '../../shapes/rating-socket.ts';

// 3D-first: every socket is a solid ring standing upright in space, extruded in depth from a star-band
// outline (a simple polygon opened by a hairline slit on its left side, so it has real thickness and no
// hole). Its flat 2D silhouette is squeezed to hug the opaque core of the painted rim band, so a flat 2D
// host draws the painted face over it and sees the original drawing. The painted shader layer stands
// upright just in front of the solid as its lit face, at z depth: one combined shape paints the recess
// band and the rim together (recess under rim), keeping one solid and one face per socket so the effect
// stays inside its draw-item budget at the largest count. The row stays on its play point exactly as
// drawn in 2D; depth goes into z only.
const SIN36 = 0.58778525;
const COS36 = 0.80901699;
/** Outline up-axis stretch so the flat host's √3/2 footprint squash lands the solid inside its band. */
const FLAT_UP = 2 / Math.sqrt(3);
/** Distance inside each painted band's soft edge kept by the solid outline. */
const EDGE_MARGIN = 0.06;
/** Half-opening of the hairline slit that turns a ring into a simple polygon. */
const SLIT = 0.016;
/** Depth of the solid star band, in outline units. */
const RIM_DEPTH = 0.3;
/** Gap in effect units keeping each painted face just in front of its solid. */
const FACE_GAP = 0.02;

function starPoly(tip: number, valley: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 10; k += 1) {
    const a = ((18 + 36 * k) * Math.PI) / 180;
    const r = k % 2 === 0 ? tip : valley;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
}

function cutAtY(a: [number, number], b: [number, number], y: number): [number, number] {
  const t = (y - a[1]) / (b[1] - a[1]);
  return [a[0] + t * (b[0] - a[0]), y];
}

/**
 * The solid rim band: the painted rim's star-band outline inset by the edge margin, opened by a thin
 * slit on its left side and extruded in depth. Coordinates are the painted shape's uv units with the up
 * axis stretched so the flat host's squash matches.
 */
function bandSolid(band: number, notch: number, rim: number, depth: number): MeshSpec['geometry'] {
  const ax = SIN36 * notch;
  const ay = COS36 * notch - 1;
  const armLen = Math.hypot(ax, ay);
  const tipShift = armLen / ax;
  const valleyShift = armLen / SIN36;
  const inner0 = 0.87 - rim;
  const outer = band === 1 ? 0.87 : inner0 + 0.04;
  const inner = band === 1 ? inner0 : inner0 - 0.15;
  // Keep the outline inside the band's soft edge at any notch and rim, shrinking less only if the
  // band is too narrow to hold the full margin without crossing itself.
  const delta = Math.min(EDGE_MARGIN - 0.024, 0.42 * (outer - inner) * (ax / armLen));
  const outerTip = outer - delta * tipShift;
  const outerValley = outer * notch - delta * valleyShift;
  const innerTip = inner + delta * tipShift;
  const innerValley = inner * notch + delta * valleyShift;
  const o = starPoly(outerTip, outerValley);
  const i = starPoly(innerTip, innerValley);
  const o4 = o[4]!, o5 = o[5]!, i4 = i[4]!, i5 = i[5]!;
  const oa = cutAtY(o4, o5, SLIT);
  const ob = cutAtY(o4, o5, -SLIT);
  const ia = cutAtY(i4, i5, SLIT);
  const ib = cutAtY(i4, i5, -SLIT);
  const outerArc = [ob, o[5]!, o[6]!, o[7]!, o[8]!, o[9]!, o[0]!, o[1]!, o[2]!, o[3]!, o4, oa];
  const innerArc = [ia, i4, i[3]!, i[2]!, i[1]!, i[0]!, i[9]!, i[8]!, i[7]!, i[6]!, i5, ib];
  const outline: [number, number][] = [...outerArc, ...innerArc].map(([u, v]) => [u, v * FLAT_UP]);
  return { kind: 'extrude', outline, depth };
}

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'reward.rating-sockets-dim',
  title: 'Empty rating stars dim',
  category: 'reward',
  use: 'Center this on the unearned stars of a results panel to dim their empty sockets one after another.',
  find: {
    en: ['darkening empty rating sockets', 'unearned stars dim', 'hollow star outlines going dark', 'zero star result', 'missed rating slots'],
    zh: ['空星槽依次变暗', '未获得的星星', '空心星级暗淡', '零星评价', '结算星级熄灭'],
  },
  events: ['level.complete'],
  timing: 'once', duration: 1.6, extent: 2.2, extentMax: 5.1,
  kind: 'hud', objects: [],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of empty stars left in the rating.' },
    radius: { default: 0.74, min: 0.48, max: 0.95, about: 'Half-size of each socket in effect units.' },
    spacing: { default: 1.94, min: 1.8, max: 2.25, about: 'Center spacing in socket radii.' },
    rim: { default: 0.26, min: 0.16, max: 0.35, about: 'Width of the polished outer band.' },
    notch: { default: 0.51, min: 0.41, max: 0.63, about: 'Inner point radius as a share of the star tips.' },
    stagger: { default: 0.28, min: 0.05, max: 0.4, about: 'Share of the play between the first and last cutoff.' },
    sweep: { default: 0.21, min: 0.12, max: 0.3, about: 'Share of the play spent dimming one socket.' },
    depth: { default: 0.76, min: 0.45, max: 0.9, about: 'Fraction of rim brightness lost after the sweep.' },
  },
  variants: {
    lastMiss: { about: 'One large pointed socket dims slowly for the last missed star.', params: { count: 1, radius: 0.95, notch: 0.42, sweep: 0.3 } },
    shutout: { about: 'Five narrow rims go nearly black in a fast cascade for a score of zero.', params: { count: 5, radius: 0.54, rim: 0.18, depth: 0.9, sweep: 0.12, stagger: 0.39 } },
    softFail: { about: 'Two chunky sockets dim together and keep a soft colored edge.', params: { count: 2, notch: 0.62, rim: 0.34, stagger: 0.05, depth: 0.52 }, parts: { glint: { off: true } } },
    oneByOne: { about: 'Three stars snap off one by one from left to right for a clear sequential countdown.', params: { count: 3, radius: 0.7, spacing: 2.1, rim: 0.2, stagger: 0.4, sweep: 0.12, depth: 0.9 }, parts: { glint: { off: true } } },
  },
  build(fx) {
    const { count, radius, spacing, rim, notch, stagger, sweep, depth } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'rim' | 'notch' | 'stagger' | 'sweep' | 'depth', number>;
    const n = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const solid = bandSolid(1, notch, rim, RIM_DEPTH);
    const offRecess = fx.partOff('recess');
    const offRim = fx.partOff('rim');
    const offGlint = fx.partOff('glint');
    // Plain play: one combined star face named recess, one solid named rim, one glint. With a part
    // switched off, keep the matching original layer and no stray solid so the 2D drawing stays exact.
    const showStar = !offRecess && !offRim;
    const showRim = offRecess && !offRim;
    const showRecess = offRim && !offRecess;
    const showSolid = !offRecess && !offRim;
    const slope = fx.rand.range(0.18, 0.54);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * r * spacing;
      const start = 0.14 + stagger * i / Math.max(1, n - 1);
      const progress = (u: number) => Math.min(1, Math.max(0, u));
      const shade = (u: number) => progress((u - start) / sweep);
      const size = (u: number) => r * smooth(u / 0.1) * (1 - smooth((u - 0.84) / 0.12));
      const slant = slope + fx.rand.range(-0.08, 0.08);
      const p = { notch, rim, depth, shade, slant };
      const rimZ = (u: number) => (size(u) * RIM_DEPTH) / 2 + FACE_GAP;
      const glintZ = (r * RIM_DEPTH) / 2 + FACE_GAP + 0.02;
      if (showSolid) {
        fx.mesh({
          name: 'rim', dur: fx.duration, geometry: solid, size, pos: [x, 0, 0],
          variation: 0, rot: 0, tilt: 0, color: 'primary', color2: 'secondary', color3: 'accent',
          rim: 0.55, emissive: 0.08, fallback: 'none',
        });
      }
      if (showStar) {
        fx.shape(ratingSocketStar, {
          name: 'recess', pos: (u: number): [number, number, number] => [x, 0, rimZ(u)], facing: 'upright',
          size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p,
        });
      } else if (showRim) {
        fx.shape(ratingSocket, {
          name: 'rim', pos: (u: number): [number, number, number] => [x, 0, rimZ(u)], facing: 'upright',
          size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, band: 1 },
        });
      } else if (showRecess) {
        fx.shape(ratingSocket, {
          name: 'recess', pos: (u: number): [number, number, number] => [x, 0, rimZ(u)], facing: 'upright',
          size, color: 'secondary', color2: 'primary', glow: 0, p: { ...p, band: 0 },
        });
      }
      if (!offGlint) {
        fx.shape(ratingSocket, {
          name: 'glint', pos: [x, 0, glintZ], facing: 'upright', at: start * 1.6, dur: sweep * 1.6, size: r,
          color: 'accent', color2: 'core', glow: 0.45, p: { ...p, shade: progress, band: 2 },
        });
      }
      fx.sound('pop', { at: (start + sweep * 0.53) * 1.6, pitch: 0.92 - 0.1 * i, volume: 0.32 });
    }
  },
});
