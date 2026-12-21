import { defineShape } from '../core/define.ts';

/** A woven panel stretched between two fixed side rails, bowing like a hammock as weight drops on it. */
export const wovenSeat = defineShape({
  name: 'woven-seat',
  about: 'A woven bench seat seen from above, its strands sagging between two fixed side rails.',
  params: { sag: 0, strain: 0, edge: 0.9, weave: 5, open: 0.42, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * (SIZE.x / max(SIZE.y, 1e-4)), uv.y);
  float edge = p_edge;
  float halfW = 0.86 * edge;
  float dp = 0.404 * edge;
  float ax = abs(p.x);
  float bx = clamp(ax / max(halfW, 1e-4), 0.0, 1.0);
  float bow = cos(bx * 1.5707963);
  // Screen point mapped back to the flat surface coordinate (depth); the panel edge dips with the bow.
  float v = p.y + p_sag * bow;
  float dPanel = max(ax - halfW, abs(v) - dp);
  // Fixed side rails: straight pill bars along the depth, pinned at the rim and never bowing.
  vec2 rq = abs(vec2(ax - 0.93 * edge, p.y)) - vec2(0.07 * edge - 0.035, dp - 0.035);
  float dRail = length(max(rq, 0.0)) + min(max(rq.x, rq.y), 0.0) - 0.035;
  float isRail = step(halfW, ax);
  float dSeat = min(dPanel, dRail);

  // Plain weave on the flat weave coordinates: warp runs along depth, weft across the width.
  float n = max(2.0, floor(p_weave + 0.5));
  float ux = (p.x / (2.0 * halfW) + 0.5 + p_phase) * (2.0 * n);
  float uy = (v / (2.0 * dp) + 0.5 + p_phase * 0.37) * n;
  float cx = floor(ux + 0.5);
  float cy = floor(uy + 0.5);
  float fx = ux - cx;
  float fy = uy - cy;
  float w = mix(0.37, 0.23, clamp(p_open, 0.0, 1.0));
  float warpA = fillw(abs(fx) - w, 0.34);
  float weftA = fillw(abs(fy) - w, 0.34);
  float inWarp = fillw(abs(fx) - w * 0.94, 0.34);
  float inWeft = fillw(abs(fy) - w * 0.94, 0.34);
  float over = step(mod(cx + cy, 2.0), 0.5);
  float warpVis = warpA * mix(1.0 - inWeft, 1.0, over);
  float weftVis = weftA * mix(1.0, 1.0 - inWarp, over);
  float wd = abs(fx) / max(w, 1e-4);
  float fd = abs(fy) / max(w, 1e-4);
  float warpH = sqrt(max(0.0, 1.0 - wd * wd));
  float weftH = sqrt(max(0.0, 1.0 - fd * fd));

  float sgn = clamp(p_sag, -1.2, 1.2);
  float bowlShade = clamp(1.0 - 0.2 * sgn * bow, 0.62, 1.28);
  vec3 gap = c1 * 0.38;
  vec3 warpCol = mix(c1 * 0.62, c0, 0.32 + 0.68 * warpH);
  vec3 weftCol = mix(c1 * 0.78, c0, 0.18 + 0.62 * weftH);
  warpCol = mix(warpCol, c2, 0.46 * smoothstep(0.46, 0.96, warpH));
  weftCol = mix(weftCol, c2, 0.34 * smoothstep(0.46, 0.96, weftH));
  vec3 panelCol = mix(gap, warpCol, warpVis);
  panelCol = mix(panelCol, weftCol, weftVis);
  float strain = clamp(p_strain, 0.0, 1.0);
  panelCol = mix(panelCol, c2, 0.4 * strain * (0.25 + 0.75 * bow));
  panelCol = mix(panelCol, c0, 0.25 * strain * warpH * weftVis);
  panelCol *= bowlShade;

  // Turned side rail: lit shoulder, accent nose, faint grain and caps.
  float rt = clamp((ax - halfW) / max(edge - halfW, 1e-4), 0.0, 1.0);
  vec3 railCol = mix(c1 * 0.72, c0, smoothstep(0.0, 0.42, rt));
  railCol = mix(railCol, c2, 0.78 * smoothstep(0.46, 0.92, rt));
  railCol *= 0.76 + 0.24 * smoothstep(0.0, 0.16, rt) * (1.0 - smoothstep(0.84, 1.0, rt));
  float grain = vnoise(vec2(p.y * 12.0, ax * 4.0 + 3.0));
  railCol *= 0.9 + 0.2 * grain;
  float cap = smoothstep(dp * 0.78, dp, abs(p.y));
  railCol *= 1.0 - 0.32 * cap;

  vec3 col = mix(panelCol, railCol, isRail);
  col = inked(col, dSeat);
  return vec4(col, fillw(dSeat, 0.25));
}`,
});

/** A plump piped cushion with pinched corners and a covered button. */
export const seatCushion = defineShape({
  name: 'seat-cushion',
  about: 'A rounded seat pad with a piped seam, a raised crown and a covered button.',
  params: { squash: 0, puff: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sy = 1.0 + p_squash;
  float sx = 1.0 - 0.42 * p_squash;
  vec2 q = uv / vec2(sx, sy);
  vec2 a = abs(q);
  float puff = clamp(p_puff, 0.5, 1.4);
  float pinch = mix(0.045, 0.085, puff);
  vec2 b = a - vec2(0.71, 0.63) - pinch * (1.0 - smoothstep(vec2(0.12), vec2(0.74), a.yx));
  b -= 0.05 * smoothstep(vec2(0.55), vec2(0.84), a.yx);
  vec2 bq = b + 0.13;
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.13;

  float e = length(q / vec2(0.80, 0.72));
  float crown = max(0.0, 1.0 - e * e);
  float rimShade = smoothstep(-0.12, 0.0, d);
  vec3 col = mix(c1, c0, clamp(0.3 + 0.62 * crown * puff + 0.2 * (q.y - 0.4 * q.x), 0.0, 1.0));
  col *= mix(1.0, 0.64, rimShade);
  float hi = pow(clamp(crown, 0.0, 1.0), 2.5) * smoothstep(-0.5, 0.55, q.y - 0.3 * q.x);
  col = mix(col, c2, 0.38 * hi);
  float seam = fillw(abs(d + 0.105) - 0.05, 0.15);
  col = mix(col, c2, 0.92 * seam);
  vec2 c = q - vec2(0.0, 0.02);
  float cr = length(c * vec2(1.0, 1.06));
  float gathers = exp(-17.0 * abs(abs(c.x) - abs(c.y))) * (1.0 - smoothstep(0.03, 0.44, cr));
  col = mix(col, c1, 0.3 * gathers * (1.0 - seam));
  col = mix(col, c2, fillw(cr - 0.105, 0.13));
  col = mix(col, c1, fillw(cr - 0.05, 0.11) * 0.75);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** A plain turned support leg, the non-mesh fallback of the seat's frame. */
export const seatLeg = defineShape({
  name: 'seat-leg',
  about: 'A turned support leg for a low woven seat.',
  params: { taper: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float w = mix(0.62, 0.34 + 0.22 * clamp(p_taper, 0.0, 1.0), smoothstep(-0.9, 0.5, y));
  w += 0.16 * (1.0 - smoothstep(-1.0, -0.74, y));
  w += 0.09 * exp(-26.0 * (y - 0.02) * (y - 0.02));
  float d = abs(uv.x) - w;
  vec3 col = mix(c1, c0, smoothstep(-w, w * 0.45, uv.x));
  col = mix(col, c2, 0.55 * smoothstep(w * 0.5, w * 0.9, uv.x));
  col *= 1.0 - 0.32 * (1.0 - smoothstep(-1.0, -0.84, y));
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
