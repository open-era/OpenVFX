// Shapes for shadow.piano-lid-cast: a boarded stage floor, a grand piano with a propped-open lid and its long soft
// cast shadow across the floor.
import { defineShape } from '../core/index.ts';

const HELPERS = `
float sdRoundBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 d = abs(p - c) - h + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
float sminS(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

/** A warm boarded stage floor: staggered planks, worn lacquer and a low lamp wash from the upper left. */
export const stageFloor = defineShape({
  name: 'piano-stage-floor',
  about: 'A boarded stage floor with staggered planks, worn seams and a low warm lamp wash.',
  params: { boards: 8, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float E = max(min(SIZE.x, SIZE.y), 1e-4);
  float seed = floor(PLAY * 97.0) + 3.0;
  // rounded stage plate with a chipped rim
  float bx = SIZE.x * 0.985, by = SIZE.y * 0.985;
  vec2 bp = abs(q) - vec2(bx, by) + vec2(0.26, 0.26);
  float dPlate = length(max(bp, vec2(0.0))) + min(max(bp.x, bp.y), 0.0) - 0.26;
  dPlate += 0.018 * (vnoise(q * 1.9 + seed) - 0.5);
  // staggered boards running along x
  float rowH = 2.0 * by / max(p_boards, 1.0);
  float ry = (q.y + by) / rowH;
  float row = floor(ry);
  float fy = fract(ry);
  float seamY = min(fy, 1.0 - fy) * rowH;
  float rowId = hash21(vec2(row, seed + 4.0));
  float jx = q.x + by * 0.7 + rowId * 2.9;
  float jointX = (0.5 - abs(fract(jx / 2.9) - 0.5)) * 2.9;
  float seam = min(seamY, jointX);
  float groove = fillw((seam - 0.016) / E, 0.08);
  float bevel = fillw((seam - 0.052) / E, 0.08) * (1.0 - groove);
  // wood grain and worn lacquer
  float g1 = vnoise(vec2(q.x * 0.34 + seed, q.y * 8.5) * p_grain);
  float g2 = vnoise(vec2(q.x * 0.95 + seed * 2.0, q.y * 24.0 + row * 4.7) * p_grain);
  float wash = clamp(0.52 - 0.30 * q.x / E + 0.30 * q.y / E, 0.0, 1.0);
  vec3 base = mix(c1, c0, 0.42 + 0.28 * wash + 0.16 * g1);
  base *= 0.88 + 0.14 * rowId + 0.10 * g2;
  base = mix(base, mix(c2, c0, 0.45), 0.20 * wash);
  float scuff = smoothstep(0.62, 0.86, vnoise(q * vec2(0.9, 1.5) + seed * 3.7));
  base = mix(base, mix(c0, c2, 0.50), scuff * 0.16);
  // seams and worn bevels
  base = mix(base, mix(c1, c0, 0.15) * 0.40, groove * 0.78);
  base = mix(base, mix(c0, c2, 0.55), bevel * 0.26);
  // darker rounded rim
  float rim = fillw((abs(dPlate + 0.055) - 0.035) / E, 0.09);
  base = mix(base, mix(c1, c0, 0.28) * 0.52, rim * 0.45);
  return vec4(base, fillw(dPlate / E, 0.6));
}`,
});

/** A grand piano in three-quarter profile: lacquered wing case, keyboard, music desk, three tapered legs and pedals. */
export const grandPiano = defineShape({
  name: 'grand-piano-shell',
  about: 'A grand piano in profile with a curved lacquered case, banded keys, a music desk and three tapered legs.',
  params: { sheen: 0.45, grain: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float gy = -0.86;
  // legs with brass casters
  float dLegs = min(sdTaper(p, vec2(-0.78, -0.32), vec2(-0.80, gy + 0.03), 0.060, 0.042),
    min(sdTaper(p, vec2(-0.16, -0.34), vec2(-0.15, gy + 0.03), 0.056, 0.040),
        sdTaper(p, vec2(0.62, -0.30), vec2(0.66, gy + 0.03), 0.054, 0.038)));
  float dCast = min(min(length(p - vec2(-0.80, gy + 0.01)) - 0.044, length(p - vec2(-0.15, gy + 0.01)) - 0.042),
    length(p - vec2(0.66, gy + 0.01)) - 0.040);
  // pedal lyre
  float dLyre = min(sdTaper(p, vec2(-0.56, -0.33), vec2(-0.58, -0.62), 0.020, 0.024),
    sdTaper(p, vec2(-0.44, -0.33), vec2(-0.43, -0.62), 0.020, 0.024));
  dLyre = min(dLyre, sdRoundBox(p, vec2(-0.505, -0.64), vec2(0.115, 0.044), 0.03));
  // wing case and tail
  float dCase = min(sdRoundBox(p, vec2(-0.05, -0.20), vec2(0.85, 0.16), 0.12),
    sdRoundBox(p, vec2(0.66, -0.22), vec2(0.22, 0.115), 0.105));
  // keyboard shelf and cheeks
  float dKeyBed = sdRoundBox(p, vec2(-0.845, -0.23), vec2(0.14, 0.10), 0.045);
  float dCheek = min(sdRoundBox(p, vec2(-0.95, -0.17), vec2(0.036, 0.112), 0.03),
    sdRoundBox(p, vec2(-0.675, -0.15), vec2(0.044, 0.132), 0.032));
  // music desk
  vec2 mdp = p - vec2(-0.47, 0.025);
  mdp.x -= mdp.y * 0.16;
  float dDesk = sdRoundBox(mdp, vec2(0.0), vec2(0.115, 0.10), 0.022);
  float dBody = sminS(dCase, min(dKeyBed, dCheek), 0.045);
  float dSolid = min(dBody, min(min(dLegs, dCast), min(dLyre, dDesk)));
  // paint: dark lacquer body with bright accent glints, so it stands off the lit boards
  vec3 paint = mix(c1, c0, 0.20) * 0.50;
  // lacquered wing case
  float lit = clamp((p.y + 0.36) / 0.34, 0.0, 1.0);
  vec3 caseCol = mix(c1, c0, 0.15 + 0.55 * lit) * (0.46 + 0.24 * lit);
  caseCol = mix(caseCol, c2, 0.10 * vnoise(vec2(p.x * 8.0, p.y * 22.0) * p_grain));
  float glint = smoothstep(-0.105, -0.05, p.y) * (1.0 - smoothstep(-0.05, -0.018, p.y));
  caseCol = mix(caseCol, mix(c2, c0, 0.25), 0.50 * glint * p_sheen);
  float sideSheen = (1.0 - smoothstep(0.02, 0.26, abs(p.y + 0.20 - 0.03 * sin(p.x * 3.2))));
  caseCol = mix(caseCol, mix(c2, c0, 0.35), 0.30 * sideSheen * p_sheen);
  paint = mix(paint, caseCol, fillw(dCase, 0.2));
  // keyboard block
  paint = mix(paint, mix(c1, c0, 0.26) * 0.55, fillw(dKeyBed, 0.12));
  paint = mix(paint, mix(c1, c0, 0.36) * 0.62, fillw(dCheek, 0.10));
  // key strip
  float dStrip = sdRoundBox(p, vec2(-0.842, -0.172), vec2(0.108, 0.022), 0.008);
  float mStrip = fillw(dStrip, 0.06);
  if (mStrip > 0.002) {
    float kT = (p.x + 0.951) / 0.0181;
    float kd = abs(fract(kT) - 0.5);
    float kIdx = mod(floor(kT), 7.0);
    float sharp = ((kIdx < 0.5) || (abs(kIdx - 1.0) < 0.5) || (abs(kIdx - 3.0) < 0.5) ||
      (abs(kIdx - 4.0) < 0.5) || (abs(kIdx - 5.0) < 0.5)) ? 1.0 : 0.0;
    float keyBody = 1.0 - smoothstep(0.32, 0.42, kd);
    float blackKey = (1.0 - smoothstep(0.17, 0.25, kd)) * sharp * step(-0.174, p.y);
    vec3 keyCol = mix(mix(c2, c0, 0.30), mix(c1, c0, 0.12) * 0.46, 1.0 - keyBody);
    keyCol = mix(keyCol, mix(c1, c0, 0.10) * 0.34, blackKey);
    paint = mix(paint, keyCol, mStrip);
  }
  // music desk
  paint = mix(paint, mix(c1, c0, 0.25) * 0.55, fillw(dDesk, 0.14));
  paint = mix(paint, mix(c2, c0, 0.20), 0.58 * fillw(mdp.y - 0.075, 0.06) * p_sheen);
  // legs, lyre and brass casters
  paint = mix(paint, mix(c1, c0, 0.18) * 0.50, fillw(dLegs, 0.10));
  paint = mix(paint, mix(c1, c0, 0.30) * 0.62, fillw(dLyre, 0.09));
  paint = mix(paint, mix(c2, c0, 0.30), fillw(dCast, 0.08));
  return vec4(inked(paint, dSolid), fillw(dSolid, 0.35));
}`,
});

/** The big propped-open grand piano lid with its curved sail profile, lacquer rim and prop stick. */
export const proppedLid = defineShape({
  name: 'grand-piano-lid',
  about: 'A broad curved grand piano lid raised on its prop stick, with a lacquer rim and travelling sheen.',
  params: { open: 0.72, sheen: 0.5 },
  glsl: `${HELPERS}
float lidBase(float t) { return -0.84 + 0.07 * t; }
float lidHeight(float t, float open) {
  float openH = 0.32 + 0.68 * open;
  float prof = sin(3.14159265 * clamp(0.06 + 0.80 * t, 0.0, 1.0));
  float tail = 1.0 - 0.10 * t * t * t;
  return 1.75 * openH * (0.30 + 0.70 * pow(max(prof, 0.0), 0.9)) * tail;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float t = clamp((p.x + 0.90) / 1.78, 0.0, 1.0);
  float yb = lidBase(t);
  float h = lidHeight(t, p_open);
  float yTop = yb + h;
  float dLid = max(max(yb - p.y, p.y - yTop), max(-0.91 - p.x, p.x - 0.90));
  // soften the top rim into a rounded lip
  float lipD = yTop - p.y;
  // surface shading: lamp from the upper left
  float shade = clamp(0.28 + 0.52 * (p.y - yb) / max(h, 0.08) - 0.16 * p.x, 0.0, 1.0);
  vec3 darkF = mix(c1, c2, 0.62);
  vec3 lightF = mix(c2, c0, 0.22);
  vec3 paint = mix(darkF, lightF, shade) * (0.62 + 0.30 * shade);
  // curved sheen streak following the top rim
  float sheenBand = fillw(abs(lipD - 0.085) - 0.020, 0.06);
  paint = mix(paint, mix(c0, c2, 0.45), 0.62 * sheenBand * smoothstep(0.10, 0.34, h) * p_sheen);
  // darker underside near the hinge
  float under = (1.0 - smoothstep(0.0, 0.11, p.y - yb));
  paint = mix(paint, mix(c1, c0, 0.14) * 0.50, under * 0.50);
  // lacquer streaks across the leaf
  float streak = smoothstep(0.50, 0.94, vnoise(vec2(p.x * 2.1, p.y * 6.5)));
  paint = mix(paint, mix(c0, c2, 0.45), 0.24 * streak * p_sheen);
  // prop stick from the case rim up to the underside of the lid
  float tt = clamp((0.20 + 0.90) / 1.78, 0.0, 1.0);
  float stickTop = lidBase(tt) + lidHeight(tt, p_open) * 0.80;
  float dStick = sdTaper(p, vec2(-0.14, -0.72), vec2(0.20, stickTop), 0.024, 0.017);
  float dFoot = sdRoundBox(p, vec2(-0.14, -0.735), vec2(0.065, 0.032), 0.02);
  float dProp = min(dStick, dFoot);
  paint = mix(paint, mix(c1, c0, 0.12) * 0.46, fillw(dProp - 0.012, 0.06) * 0.9);
  paint = mix(paint, mix(c2, c0, 0.25), fillw(dProp, 0.06));
  // thin darker rim shadow along the very top edge
  paint = mix(paint, mix(c1, c0, 0.18) * 0.52, 0.40 * (1.0 - smoothstep(0.005, 0.035, lipD)));
  return vec4(inked(paint, dLid), fillw(dLid, 0.35));
}`,
});

// The cast silhouette in the shadow layer's own floor frame: s runs from the piano footprint out along the light ray,
// v is across it. The body is the keyboard block and wing case; the blade is the propped lid stretched long, broad
// and skewed away from the ray, with its curved rim tapering to the far tip.
const CAST = `
const float CAST_PI = 3.14159265;
float castDist(vec2 sp, float len, float spread, float open, float reach) {
  float s = sp.x;
  float v = sp.y;
  float dKey = sdRoundBox(sp, vec2(0.32, -0.02), vec2(0.32, 0.34), 0.13);
  float dCase = sdRoundBox(sp, vec2(1.08, 0.0), vec2(0.68, 0.46), 0.20);
  float dBody = sminS(dKey, dCase, 0.26);
  float dBlade = 1e4;
  if (reach > 0.015) {
    float s0 = 1.0;
    float sT = s0 + max(len - s0, 0.05) * reach;
    float bl = max(sT - s0, 1e-3);
    float u = clamp((s - s0) / bl, 0.0, 1.0);
    float prof = sqrt(max(0.0, sin(CAST_PI * clamp(0.08 + 0.90 * u, 0.0, 1.0))));
    float spine = -0.34 + (0.58 * spread + 0.16 * open) * u;
    float W = 1.40 * spread * (0.72 + 0.34 * open) * prof;
    float wv = v - spine;
    dBlade = max(max(-wv, wv - W), max(s0 - s, s - sT));
  }
  return sminS(dBody, dBlade, 0.18);
}
`;

/** The deep umbra of the grand piano and its broad angled lid shadow, long across the stage floor. */
export const lidCastShadow = defineShape({
  name: 'piano-lid-cast-shadow',
  about: 'The long deep umbra of a grand piano and its broad angled open lid across the floor.',
  params: { len: 4.4, spread: 1, open: 0.72, soft: 0.55, reach: 1, vc: 0.35, tone: 0.42, back: 0.6, sxd: 2.8, sy: 1.3 },
  glsl: `${HELPERS}${CAST}
vec4 shape(vec2 uv) {
  // The silhouette is drawn in fixed design coordinates over the quad, so scaling the layer's size zooms it cleanly.
  vec2 sp = vec2(p_sxd * (1.0 + uv.x) - p_back, p_vc + uv.y * p_sy);
  float E = max(min(p_sxd, p_sy), 1e-4);
  float d = castDist(sp, p_len, p_spread, p_open, p_reach);
  if (d > 2.5) return vec4(0.0);
  float deep = clamp(-d / 0.42, 0.0, 1.0);
  vec3 core = mix(c0, c1, 0.34) * p_tone;
  vec3 rim = mix(c1, c2, 0.34) * (p_tone + 0.18);
  vec3 col = mix(rim, core, deep * 0.78 + 0.10);
  float cov = fillw(d / E, 0.7);
  if (EDGE < 0.2) return vec4(col, cov);
  return vec4(col, cov * 0.90);
}`,
});

/** The diffuse penumbra hugging the long lid shadow, widening and softening toward the far tip. */
export const lidCastPenumbra = defineShape({
  name: 'piano-lid-cast-penumbra',
  about: 'A soft diffuse penumbra around the long piano lid shadow, widening toward its far end.',
  params: { len: 4.4, spread: 1, open: 0.72, soft: 0.55, reach: 1, vc: 0.35, tone: 0.42, back: 0.6, sxd: 2.8, sy: 1.3 },
  glsl: `${HELPERS}${CAST}
vec4 shape(vec2 uv) {
  vec2 sp = vec2(p_sxd * (1.0 + uv.x) - p_back, p_vc + uv.y * p_sy);
  float E = max(min(p_sxd, p_sy), 1e-4);
  float d = castDist(sp, p_len, p_spread, p_open, p_reach);
  float dist = clamp(sp.x / max(p_len, 1.0), 0.0, 1.0);
  vec3 fringe = mix(mix(c0, c1, 0.24), c2, 0.34) * (p_tone + 0.34);
  vec3 inner = mix(mix(c0, c1, 0.44), c2, 0.18) * (p_tone + 0.14);
  if (EDGE < 0.2) {
    float g2 = p_soft * (0.10 + 0.24 * dist) + 0.035;
    float dp2 = d - g2;
    if (dp2 > 1.5) return vec4(0.0);
    float tone = clamp(-dp2 / max(g2, 0.02), 0.0, 1.0);
    return vec4(mix(fringe, inner, tone), fillw(dp2 / E, 0.7));
  }
  float grow = p_soft * (0.10 + 0.34 * dist) + 0.04;
  float dp = d - grow;
  if (dp > 1.5) return vec4(0.0);
  float tone = clamp(-dp / grow, 0.0, 1.0);
  vec3 col = mix(fringe, inner, tone);
  float a = 0.68 * (1.0 - smoothstep(-0.90 * grow, 0.85 * grow, dp));
  return vec4(col, clamp(a, 0.0, 0.82));
}`,
});
