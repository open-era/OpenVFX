import { defineShape } from '../core/define.ts';

// Shared signed-distance helpers for the shutter front, the hanging sign and its cast shadow.
const SD = `float sdRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdPeer(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
`;

// The fixed louver layout shared by the shutter front and the shadow clipped onto it.
// uv is -1..1 over the shutter panel: side stiles past 0.93, top rail past 0.925, bottom rail below -0.92,
// and the inner field holds the fixed slats with open gaps between them.
const LAYOUT = `float shutterSolid(vec2 uv, float slats, float gap) {
  float N = max(floor(slats + 0.5), 1.0);
  float G = clamp(gap, 0.05, 0.6);
  float dSide = 0.93 - abs(uv.x);
  float dTop = 0.925 - uv.y;
  float dBot = uv.y + 0.92;
  float dFrame = min(dSide, min(dTop, dBot));
  float dIn = max(abs(uv.x) - 0.93, max(-0.92 - uv.y, uv.y - 0.925));
  float per = 1.845 / N;
  float t = (uv.y + 0.92) / per;
  float g = fract(t + 1.0);
  float dSlat = max((g - (1.0 - G)) * per, dIn);
  return min(dFrame, dSlat);
}
`;

/** Front of the closed louvered shutter: fixed horizontal slats in a timber frame, open gaps between slats. */
export const shutterFace = defineShape({
  name: 'shutter-face',
  about: 'Front of a closed louvered shutter: fixed horizontal slats in a timber frame with open gaps between them.',
  params: { slats: 7, gap: 0.3 },
  glsl: `${SD}
vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  float N = max(floor(p_slats + 0.5), 1.0);
  float G = clamp(p_gap, 0.05, 0.6);
  float ax = abs(uv.x);
  float dFrame = min(0.93 - ax, min(0.925 - uv.y, uv.y + 0.92));
  float dIn = max(ax - 0.93, max(-0.92 - uv.y, uv.y - 0.925));
  float per = 1.845 / N;
  float t = (uv.y + 0.92) / per;
  float g = fract(t + 1.0);
  float dSlat = max((g - (1.0 - G)) * per, dIn);
  float dSolid = min(dFrame, dSlat);
  float cov = mix(fillw(dSolid, 0.4), step(dSolid, 0.0), hard);
  float inFrame = step(dFrame, 0.0) * step(dFrame, dSlat);
  float sl = clamp(g / max(1.0 - G, 0.05), 0.0, 1.0);
  // Each louver slat: lit upper face, deeper underside, a thin highlight along the top lip.
  vec3 slatCol = mix(c1, c0, smoothstep(0.0, 0.55, sl));
  slatCol = mix(slatCol, c2, 0.32 * smoothstep(0.78, 1.0, sl) * (1.0 - 0.45 * hard));
  slatCol *= 1.0 - 0.17 * (1.0 - smoothstep(0.0, 0.35, sl));
  // Timber frame with a bevelled inner edge.
  vec3 frameCol = mix(c1, c0, 0.5 + 0.5 * smoothstep(0.93, 1.0, ax));
  frameCol = mix(frameCol, c2, 0.3 * smoothstep(0.92, 0.96, ax) * (1.0 - smoothstep(0.96, 1.0, ax)));
  frameCol = mix(frameCol, c1, 0.25 * smoothstep(0.0, 0.05, max(uv.y - 0.95, -0.95 - uv.y)));
  vec3 col = mix(slatCol, frameCol, inFrame);
  col = mix(col, c1, 0.18 * smoothstep(0.0, 0.22, g) * step(g, 1.0 - G) * (1.0 - inFrame));
  col = inked(col, dSolid * 1.7);
  return vec4(col, cov);
}`,
});

/** The hanging timber sign: a chamfered board with a metal emblem, hung on a rod with an eye ring at the pivot. */
export const shopSign = defineShape({
  name: 'shop-sign',
  about: 'A hanging timber sign board with a metal emblem and border, hung on a rod from an eye ring.',
  params: { qw: 0.96, qh: 0.62, bw: 0.45, bh: 0.324, rod: 0.34, angle: 0, pivotCy: 0.45 },
  glsl: `${SD}
vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  vec2 p = vec2(uv.x * p_qw, uv.y * p_qh);
  // The quad is centred on the sign's bounding box; turn it about the pivot at p_pivotCy above the centre.
  vec2 r = vec2(p.x, p.y - p_pivotCy);
  float cs = cos(p_angle), sn = sin(p_angle);
  vec2 sp = vec2(r.x * cs + r.y * sn, -r.x * sn + r.y * cs);
  float dRod = sdPeer(vec2(sp.x, sp.y + p_rod * 0.5), vec2(0.028, p_rod * 0.5));
  float dEye = abs(length(sp) - 0.058) - 0.019;
  vec2 bc = vec2(0.0, -(p_rod + p_bh));
  float dBrd = sdRound(sp - bc, vec2(p_bw, p_bh), 0.07);
  float dKnob = length(sp - vec2(0.0, -p_rod + 0.015)) - 0.052;
  float d = min(min(dRod, dBrd), min(dEye, dKnob));
  float cov = mix(fillw(d, 0.4), step(d, 0.0), hard);
  // The timber board: face, inset border, and the metal medallion.
  vec3 boardCol = c0;
  vec3 metal = c1;
  float dBorder = abs(sdRound(sp - bc, vec2(p_bw - 0.075, p_bh - 0.075), 0.04)) - 0.012;
  boardCol = mix(boardCol, metal, fillw(dBorder, 0.12) * 0.85 * step(dBrd, -0.012));
  float eDisc = length(sp - bc) - p_bh * 0.48;
  boardCol = mix(boardCol, c2, fillw(eDisc, 0.3));
  boardCol = mix(boardCol, metal, fillw(abs(eDisc + 0.038) - 0.011, 0.12));
  vec3 col = mix(metal, boardCol, fillw(dBrd, 0.4));
  col = inked(col, d * 1.5);
  return vec4(col, cov);
}`,
});

/** The hanging sign's cast shadow, swinging across the fixed shutter slats and clipped to solid material. */
export const signShadow = defineShape({
  name: 'sign-shadow',
  about: 'The cast shadow of a swinging hanging sign sliding and turning across fixed louvered shutter slats.',
  params: { slats: 7, gap: 0.3, angle: 0, cast: 1.2, soft: 0.06, pivQ: 0.918, rodQ: 0.309, bwQ: 0.409, bhQ: 0.295, leanX: 0.16, leanY: -0.48 },
  glsl: `${SD}
${LAYOUT}
float sdLink(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  float dSolid = shutterSolid(uv, p_slats, p_gap);
  float mask = mix(fillw(dSolid, 0.4), step(dSolid, 0.0), hard);
  float cs = cos(p_angle), sn = sin(p_angle);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 l = (q - vec2(0.0, p_pivQ)) / max(p_cast, 0.5);
  vec2 sp = vec2(l.x * cs + l.y * sn, -l.x * sn + l.y * cs) - vec2(p_leanX, p_leanY);
  float dBrd = sdRound(sp - vec2(0.0, -(p_rodQ + p_bhQ)), vec2(p_bwQ, p_bhQ), 0.06);
  float dRod = sdLink(sp, vec2(0.0, 0.0), vec2(0.0, -p_rodQ), 0.028);
  float dEye = length(sp) - 0.072;
  float d = min(min(dBrd, dRod), dEye);
  float sw = max(p_soft, 0.004);
  float aSoft = 1.0 - smoothstep(-sw, sw, d);
  float aHard = step(d, 0.0);
  float shapeA = mix(aSoft, aHard, hard);
  float strength = mix(0.86, 1.0, hard);
  return vec4(c0, mask * shapeA * strength);
}`,
});

/** The sign's softer shade on the pavement before the shutter base, sliding with the swing. */
export const floorShade = defineShape({
  name: 'floor-shade',
  about: 'The soft cast shade of the shutters and the swinging sign on the pavement at their base.',
  params: { shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  float ax = abs(uv.x);
  float sideSoft = 1.0 - smoothstep(0.70, 1.0, ax);
  float sideHard = 1.0 - step(0.90, ax);
  // A flat lens of shade under the sill, sliding a little with the sign's swing.
  vec2 c = vec2((uv.x - p_shift * 0.26) / 0.80, (uv.y - 0.18) / 0.66);
  float rr = length(c);
  float softA = (1.0 - smoothstep(0.35, 1.05, rr)) * 0.46 * sideSoft;
  float core = 1.0 - smoothstep(0.0, 0.55, length(vec2((uv.x - p_shift * 0.26) / 0.86, (uv.y - 0.55) / 0.34)));
  softA = clamp(softA + core * 0.18 * sideSoft, 0.0, 1.0);
  float hardA = step(rr, 0.86) * sideHard;
  return vec4(c0, mix(softA, hardA, hard));
}`,
});
