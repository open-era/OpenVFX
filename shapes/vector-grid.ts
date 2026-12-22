// Ground wind-field shapes for wind.vector-grid: a quiver grid of colored arrows whose direction, length and
// speed-band colour follow an evolving smooth wind field (`windVectorGrid`), and a soft glow / tile wash beneath
// the arrows (`windFieldGlow`). All colour comes from c0, c1 and c2; the field advances whole cycles per period
// so the loop closes with no seam.
import { defineShape } from '../core/define.ts';

// Shared analytic wind field: a streamfunction of crossing waves, a steady drift and a drifting vortex, sampled at
// field coordinates q in about -1..1. `tPh` advances in whole turns per layer period.
const WIND_GLSL = `
vec2 windField(vec2 q, float tPh, float ph, float swirl) {
  float wu = 0.41;
  float wv = 0.0;
  float wa = cos(0.05 * q.x + 0.15 * q.y + 4.25 + ph + 2.0 * tPh) * 0.50 * swirl;
  wu += wa * 0.15;
  wv -= wa * 0.05;
  float wb = cos(-1.39 * q.x + 1.70 * q.y + 5.37 + ph + 2.0 * tPh) * 0.36 * swirl;
  wu += wb * 1.70;
  wv += wb * 1.39;
  float wc = cos(1.59 * q.x + 0.91 * q.y + 2.05 + ph + 2.0 * tPh) * 0.43 * swirl;
  wu += wc * 0.91;
  wv -= wc * 1.59;
  vec2 vc = 0.52 * vec2(cos(tPh + 3.12 + ph), sin(tPh + 3.12 + ph));
  vec2 vd = q - vc;
  float vf = exp(-dot(vd, vd) * 2.65) * 0.93 * swirl;
  wu -= vd.y * vf;
  wv += vd.x * vf;
  return vec2(wu, wv);
}
vec3 windBand(float speed, float t1, float t2) {
  float m1 = smoothstep(t1 - 0.06, t1 + 0.06, speed);
  float m2 = smoothstep(t2 - 0.06, t2 + 0.06, speed);
  return mix(mix(c1, c0, m1), c2, m2);
}
`;

/**
 * Ground quiver plot: one arrow per grid cell. Each arrow's direction, length and speed-band colour (calm c1,
 * mid c0, gust c2) come from the analytic wind field at its cell centre. `open` scales the arrows in place so a
 * release shrinks them away cleanly in every theme.
 */
export const windVectorGrid = defineShape({
  name: 'wind-vector-grid',
  about:
    'A ground grid of colored wind arrows whose direction, length and speed-band colour follow an evolving wind field.',
  params: {
    /** Arrows per side of the grid; rounded to a whole number. */
    cells: 6,
    /** Arrow length relative to a cell. */
    arrowLength: 1,
    /** Arrow shaft and head thickness factor. */
    arrowWidth: 1,
    /** Wind strength multiplier. */
    gust: 1,
    /** How much the field curls and swirls around its drifting vortex. */
    swirl: 1,
    /** Whole gust cycles per layer period; keep whole for a seamless loop. */
    evolution: 2,
    /** Per-play phase offset, 0..1, so repeated plays differ. */
    phase: 0,
    /** Scale of the arrows in place, 0 to 1; a release curve shrinks it to 0. */
    open: 1,
  },
  glsl: `${WIND_GLSL}
vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_cells + 0.5));
  float spanG = 0.86;
  vec2 g = (uv / spanG * 0.5 + 0.5) * n;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= n || g.y >= n) return vec4(0.0);
  vec2 ci = floor(g);
  vec2 cf = g - ci - 0.5;
  vec2 center = ((ci + 0.5) / n * 2.0 - 1.0) * spanG;
  float cellUV = 2.0 * spanG / n;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.001) return vec4(0.0);
  float tPh = 6.2831853 * U * p_evolution;
  float ph = 6.2831853 * p_phase;
  vec2 wind = windField(center * (1.05 / spanG), tPh, ph, p_swirl) * max(p_gust, 0.05);
  float speed = length(wind);
  float sn = clamp(speed / 1.45, 0.0, 1.0);
  vec2 dir = wind / max(speed, 0.0001);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = dot(cf, dir);
  float across = dot(cf, perp);
  vec3 body = windBand(speed, 0.55, 1.0);
  float len = min(0.94, 0.84 * p_arrowLength * (0.26 + 0.74 * sn)) * open;
  float swBase = 0.095 * p_arrowWidth * (0.82 + 0.32 * sn) * open;
  float swUV = max(swBase * cellUV, PIXEL * 1.15 * smoothstep(0.0, 0.3, open));
  float swCell = swUV / max(cellUV, 0.0001);
  float hw = 0.5 * swCell;
  float headW = 1.65 * swCell;
  float headL = 0.36 * len;
  float headBase = 0.5 * len - headL;
  vec2 pS = vec2(along - 0.5 * (headBase - 0.5 * len), across);
  vec2 bS = vec2(0.5 * (headBase + 0.5 * len), hw);
  vec2 qS = abs(pS) - bS;
  float dShaft = length(max(qS, 0.0)) + min(max(qS.x, qS.y), 0.0);
  vec2 hp = vec2(along - headBase, across);
  float slope = headL / max(headW, 0.0001);
  float dHead = max((abs(hp.y) * slope + hp.x - headL) / sqrt(1.0 + slope * slope), -hp.x);
  float dLocal = min(dShaft, dHead);
  float dUV = dLocal * cellUV;
  float detailS = clamp(swUV * 0.65, 0.005, 0.08);
  float cov = fillw(dUV, detailS);
  float inkK = max(1.0, 0.12 / max(swUV, 0.002));
  vec3 col = inked(body, dUV * inkK);
  float soft = step(0.2, EDGE);
  float haloR = max(0.22 * cellUV, 0.02);
  float glowA = soft * halo(max(dUV, 0.0), haloR) * (0.18 + 0.5 * sn) * open * 0.75;
  float alpha = max(cov, glowA) * step(0.001, open);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/**
 * Wash beneath the arrows: soft luminous pools under the stronger cells on soft themes, and solid tinted cell
 * tiles with an inked rim on flat themes, matched to the same speed bands as the arrows.
 */
export const windFieldGlow = defineShape({
  name: 'wind-field-glow',
  about:
    'A colored wash under the wind grid: luminous pools on soft themes, tinted cell tiles on flat themes, colored by cell wind speed.',
  params: {
    cells: 6,
    gust: 1,
    swirl: 1,
    evolution: 2,
    phase: 0,
    open: 1,
  },
  glsl: `${WIND_GLSL}
vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_cells + 0.5));
  float spanG = 0.86;
  vec2 g = (uv / spanG * 0.5 + 0.5) * n;
  if (g.x < 0.0 || g.y < 0.0 || g.x >= n || g.y >= n) return vec4(0.0);
  vec2 ci = floor(g);
  vec2 center = ((ci + 0.5) / n * 2.0 - 1.0) * spanG;
  float cellUV = 2.0 * spanG / n;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);
  float tPh = 6.2831853 * U * p_evolution;
  float ph = 6.2831853 * p_phase;
  vec2 wind = windField(center * (1.05 / spanG), tPh, ph, p_swirl) * max(p_gust, 0.05);
  float speed = length(wind);
  float sn = clamp(speed / 1.45, 0.0, 1.0);
  vec3 bc = windBand(speed, 0.55, 1.0);
  float soft = step(0.2, EDGE);
  float rad = 0.4 * cellUV * (0.55 + 0.55 * sn) * open;
  float glowA = halo(length(uv - center), max(rad, 0.0005)) * (0.05 + 0.17 * sn) * open;
  float tileHalf = 0.42 * cellUV * open;
  float ringW = max(0.09 * cellUV * open, PIXEL * 1.15 * smoothstep(0.0, 0.3, open));
  vec2 tq = abs(uv - center) - vec2(tileHalf);
  float dOuter = length(max(tq, 0.0)) + min(max(tq.x, tq.y), 0.0);
  float tileIn = max(tileHalf - ringW, 0.001);
  vec2 iq = abs(uv - center) - vec2(tileIn);
  float dInner = length(max(iq, 0.0)) + min(max(iq.x, iq.y), 0.0);
  float dRing = max(dOuter, -dInner);
  float tileCov = fillw(dRing, clamp(ringW * 0.6, 0.004, 0.05));
  vec3 tileCol = inked(bc, dRing * max(1.0, 0.2 / max(ringW, 0.002)));
  vec3 col = mix(tileCol, bc, soft);
  float alpha = mix(tileCov, glowA, soft) * step(0.02, open);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});
