import { defineShape } from '../core/index.ts';

/** Centre and half-size of the quad the rod shape is drawn in, in effect units. */
export const ROD_CENTER: readonly [number, number] = [-0.30, 0.37];
export const ROD_QUAD = 1.50;
/** Butt of the rod in effect units, and the initial tangent angle of the curved spine in radians. */
const BUTT: readonly [number, number] = [-1.60, -0.92];
const A0 = 0.98;
/** Length of the rod along its curved spine, in effect units and in the shape's quad units. */
const ROD_LENGTH = 3.45;
const SPAN_UV = ROD_LENGTH / ROD_QUAD;
const BUTT_UV: readonly [number, number] = [(BUTT[0] - ROD_CENTER[0]) / ROD_QUAD, (BUTT[1] - ROD_CENTER[1]) / ROD_QUAD];

/** The rod tip's position in effect units for a given total bend angle `turn` (radians). */
export function rodTip(turn: number): [number, number] {
  const k = Math.max(turn, 0.001) / SPAN_UV;
  const a1 = A0 - turn;
  const ux = BUTT_UV[0] + (Math.sin(A0) - Math.sin(a1)) / k;
  const uy = BUTT_UV[1] + (Math.cos(a1) - Math.cos(A0)) / k;
  return [ROD_CENTER[0] + ux * ROD_QUAD, ROD_CENTER[1] + uy * ROD_QUAD];
}

/** Half-size in effect units of the quad the bell shape is drawn in. */
export const BELL_QUAD = 0.78;

export const fishingRod = defineShape({
  name: 'fishing-rod',
  about: 'A curved fishing rod with a wrapped grip, a small reel under the butt and three line guides.',
  params: { turn: 0.45 },
  glsl: `vec2 rodPoint(float s) {
  float k = max(p_turn, 0.001) / 2.3;
  float a = 0.98 - p_turn * s;
  return vec2(-0.8667, -0.86) + vec2(sin(0.98) - sin(a), cos(a) - cos(0.98)) / k;
}
vec4 shape(vec2 uv) {
  float k = max(p_turn, 0.001) / 2.3;
  float rad = 1.0 / k;
  vec2 mid = vec2(-0.8667, -0.86) + vec2(sin(0.98), -cos(0.98)) / k;
  vec2 v = uv - mid;
  float rr = length(v);
  float ang = atan(v.y, v.x);
  float aTop = 0.98 + 1.5707963;
  float aLow = aTop - p_turn;
  float sArc = clamp((aTop - ang) / max(p_turn, 0.001), 0.0, 1.0);
  float hw = mix(0.0565, 0.0168, pow(sArc, 0.85));
  hw = mix(hw, 0.0735, 1.0 - smoothstep(0.12, 0.17, sArc));
  vec2 but = vec2(-0.8667, -0.86);
  vec2 tip = rodPoint(1.0);
  float dArc = abs(rr - rad) - hw;
  float dRod = ang < aLow ? length(uv - tip) - 0.0168 : (ang > aTop ? length(uv - but) - 0.0735 : dArc);
  // Shade across the rod: brighter on the upper side, darker toward the reel, with a bright spine highlight.
  float across = clamp((rr - rad) / max(hw, 0.001), -1.0, 1.0);
  float lit = smoothstep(-1.0, 0.45, across);
  vec3 paint = mix(c1, c0, lit);
  float glint = 1.0 - smoothstep(0.0, 0.34, abs(across - 0.46));
  paint = mix(paint, c2, 0.72 * glint);
  // Cord-wrapped grip near the butt, then a slender ferrule band.
  float grip = 1.0 - smoothstep(0.125, 0.175, sArc);
  float wrap = step(0.5, fract(sArc * 33.0 + 0.12));
  paint = mix(paint, mix(c1, c0, 0.22 + 0.78 * wrap), 0.88 * grip);
  paint = mix(paint, c2, 0.9 * (1.0 - smoothstep(0.0, 0.012, abs(sArc - 0.19))));
  // The reel under the butt: stalk, round spool, accent rim, hub and crank knob.
  float angR = 0.98 - p_turn * 0.17;
  vec2 down = vec2(sin(angR), -cos(angR));
  vec2 onRod = rodPoint(0.17);
  vec2 reelC = onRod + down * 0.145;
  vec2 dReel = uv - reelC;
  float reel = length(dReel) - 0.120;
  float stalk = length(uv - (onRod + down * 0.060)) - 0.045;
  float ringR = abs(length(dReel) - 0.080) - 0.013;
  float hub = length(dReel) - 0.042;
  float knob = length(uv - reelC - vec2(0.100, -0.072)) - 0.037;
  paint = mix(paint, c1, fillw(min(reel, stalk), 0.14));
  paint = mix(paint, c2, 0.86 * fillw(ringR, 0.05));
  paint = mix(paint, c0, fillw(hub, 0.05));
  paint = mix(paint, c2, 0.95 * fillw(knob, 0.05));
  // Three line guides standing on the upper side of the rod.
  float guide = 0.0;
  for (int i = 0; i < 3; i++) {
    float gs = 0.43 + 0.19 * float(i);
    float ga = 0.98 - p_turn * gs;
    vec2 up = vec2(-sin(ga), cos(ga));
    vec2 gp = rodPoint(gs) + up * 0.089;
    float gd = length(uv - gp) - 0.077;
    float gr = stroke(length(uv - gp) - 0.077, 0.0245);
    guide = max(guide, gr);
    paint = mix(paint, c2, 0.9 * gr);
    dRod = min(dRod, abs(gd) - 0.0245);
  }
  // Tiny bright tip bead where the cord hangs.
  float tipDot = length(uv - tip) - 0.040;
  paint = mix(paint, c2, fillw(tipDot, 0.05));
  float dAll = min(min(dRod, min(reel, stalk)), min(knob, tipDot));
  // Flat inked themes get a thin outline scaled to the rod's own girth instead of a quad-wide ink band.
  if (uStyle.z > 0.0) {
    float inkW = min(0.017, hw * 0.48);
    float rim = 1.0 - smoothstep(inkW * 0.55, inkW * 1.35, -dAll);
    paint = mix(paint, INK, rim * clamp(uStyle.z * 6.0, 0.0, 1.0));
  }
  return vec4(paint, max(fillw(dAll, 0.14), guide));
}`,
});

export const fishingBell = defineShape({
  name: 'fishing-bell',
  about: 'A small flared fishing bell with a suspension eye, engraved band, dark mouth and a swinging clapper.',
  params: { clapper: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float ty = clamp((0.48 - y) / 1.20, 0.0, 1.0);
  float prof = mix(0.30, 0.80, pow(ty, 1.30));
  prof += 0.05 * smoothstep(0.80, 1.0, ty);
  float body = max(abs(uv.x) - prof, max(y - 0.48, -0.72 - y));
  // Round the flared lip's corners and the shoulders.
  vec2 cq = vec2(max(abs(uv.x) - 0.68, 0.0), max(-0.58 - y, 0.0));
  body = max(body, length(cq) - 0.18);
  vec2 sq = vec2(max(abs(uv.x) - 0.14, 0.0), max(y - 0.36, 0.0));
  body = max(body, length(sq) - 0.16);
  // Crown and suspension eye.
  float crown = length(vec2(max(abs(uv.x) - 0.065, 0.0), max(abs(y - 0.57) - 0.075, 0.0))) - 0.045;
  float eye = length(uv - vec2(0.0, 0.78)) - 0.105;
  float shell = min(min(body, crown), eye);
  // Clapper hanging from the crown inside the mouth.
  vec2 pivot = vec2(0.0, 0.16);
  vec2 dirC = vec2(sin(p_clapper), -cos(p_clapper));
  vec2 ballC = pivot + dirC * 0.80;
  vec2 rel = uv - pivot;
  float along = clamp(dot(rel, dirC), 0.0, 0.80);
  float stem = length(rel - dirC * along) - 0.028;
  float ball = length(uv - ballC) - 0.105;
  // Bell metal: lit from the left, shaded toward the right and down into the mouth.
  float side = clamp(uv.x / max(prof, 0.12), -1.0, 1.0);
  float lit = 1.0 - smoothstep(-0.50, 0.85, side);
  vec3 paint = mix(c1, c0, 0.14 + 0.86 * lit);
  paint = mix(paint, c1, 0.55 * (1.0 - smoothstep(-0.72, -0.18, y)) * (0.30 + 0.70 * smoothstep(-0.35, 0.80, side)));
  float spec = 1.0 - smoothstep(0.0, 0.16, abs(side + 0.46 + 0.08 * y));
  paint = mix(paint, c2, 0.68 * spec * (1.0 - smoothstep(0.20, 0.46, y)) * smoothstep(-0.46, -0.20, y));
  paint = mix(paint, c1, 0.34 * smoothstep(0.24, 0.46, y));
  // Engraved waist line and a bright rolled band at the lip.
  float band = abs(y + 0.10 + 0.10 * uv.x * uv.x) - 0.024;
  paint = mix(paint, c2, 0.70 * fillw(band, 0.08));
  float rim = 1.0 - smoothstep(0.032, 0.078, abs(y + 0.615 + 0.09 * uv.x * uv.x));
  paint = mix(paint, c2, 0.88 * rim);
  float groove = abs(y + 0.535 + 0.085 * uv.x * uv.x) - 0.018;
  paint = mix(paint, c1 * 0.55, 0.7 * fillw(groove, 0.07));
  // Dark mouth opening and the eye's hole.
  float mouth = (length(vec2(uv.x / 0.72, (y + 0.665) / 0.070)) - 1.0) * 0.070;
  paint = mix(paint, c1 * 0.30, fillw(mouth, 0.14));
  float eyeHole = length(uv - vec2(0.0, 0.78)) - 0.044;
  paint = mix(paint, c1 * 0.36, fillw(eyeHole, 0.08));
  // Clapper over the dark mouth, with a bright highlight on its ball.
  paint = mix(paint, c1 * 0.50, fillw(stem, 0.06));
  vec3 bead = mix(c1, c2, 0.25 + 0.75 * (1.0 - smoothstep(0.0, 0.12, length(uv - ballC - vec2(-0.03, 0.03)))));
  bead = mix(bead, c0, 0.6 * (1.0 - smoothstep(0.0, 0.07, abs(length(uv - ballC) - 0.065))));
  paint = mix(paint, bead, fillw(ball, 0.11));
  float d = min(min(shell, ball), stem);
  return vec4(inked(paint, d), fillw(d, 0.72));
}`,
});

export const bellChime = defineShape({
  name: 'bell-chime',
  about: 'A short curved sound arc on each side of a ringing bell, rippling outward.',
  params: { spread: 0, width: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y + 0.16);
  vec2 c = vec2(0.36, 0.0);
  float rad = 0.36 + 0.14 * p_spread;
  float ang = atan(q.y, q.x - c.x);
  float mask = EDGE > 0.2 ? (1.0 - smoothstep(0.52, 0.72, abs(ang))) : step(abs(ang), 0.60);
  float band = abs(length(q - c) - rad) - 0.062 * p_width;
  float a = fillw(band, 0.16) * mask;
  vec3 paint = mix(c0, c1, clamp(p_spread * 0.75 + 0.15, 0.0, 1.0));
  return vec4(paint, a);
}`,
});
