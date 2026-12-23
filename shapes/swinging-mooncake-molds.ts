// Shapes for shadow.swinging-mooncake-molds: a sunlit plaster wall, the carved face of a mooncake
// mold (the flat-host stand-in for the 3D mold solids), the swinging cast shadow with its cord,
// and the warm pool of light on the floor under the rack.
import { defineShape } from '../core/define.ts';

/** Shared carved pattern: rings, a flower of petals, centre boss and rim notches. Returns 0..1 groove mask. */
const GROOVE = `float mcGroove(float q, float edgeR, float turnA, float petals, float lobes) {
  float w = max(0.026, 0.65 * PIXEL);
  float g1 = 1.0 - smoothstep(0.0, w, abs(q - 0.82) * edgeR);
  float g2 = 1.0 - smoothstep(0.0, w, abs(q - 0.61) * edgeR);
  float g3 = 1.0 - smoothstep(0.0, w, abs(q - 0.19) * edgeR);
  float sec = 6.2831853 / max(petals, 1.0);
  float la = mod(turnA, sec) - sec * 0.5;
  float s = clamp(abs(la) / (sec * 0.5), 0.0, 1.0);
  float qe = 0.24 + 0.32 * sqrt(max(1.0 - s * s, 0.0));
  float gp = (1.0 - smoothstep(0.0, w, abs(q - qe) * edgeR)) * step(0.22, q);
  return clamp(g1 + g2 + g3 + gp, 0.0, 1.0);
}`;

/**
 * The receiving wall: a warm plaster patch lit from the upper left with soft mottling and a faint
 * slanting beam. c0 sunlit plaster, c1 shaded plaster, c2 warm beam highlight.
 */
export const mooncakeWall = defineShape({
  name: 'mooncake-wall',
  about: 'A sunlit warm plaster wall patch with soft mottling and a slanting beam. c0 lit wall, c1 shade, c2 beam glow.',
  params: { plaster: 1, tilt: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.95, 0.95);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.045;
  float n1 = vnoise(uv * vec2(3.1, 4.3) + vec2(1.7, 2.9) + PLAY * 4.0);
  float n2 = vnoise(uv * vec2(9.0, 11.0) - vec2(3.1, 1.4));
  float grain = 0.88 + 0.14 * n1 + 0.06 * n2;
  float sweep = -uv.x * 0.55 + uv.y * 0.60;
  float light = clamp(0.42 + 0.55 * (-uv.x * 0.45 + uv.y * 0.55), 0.0, 1.0);
  float beam = smoothstep(-1.02, -0.34, sweep) * (1.0 - smoothstep(0.06, 0.64, sweep));
  vec3 col = mix(c1, c0, 0.22 + 0.78 * light);
  col = mix(col, c2, 0.34 * beam * p_plaster);
  col *= grain;
  // A faint plaster joint line low on the wall and a cool shaded base.
  col *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.012, abs(uv.y + 0.55))) * p_tilt;
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A carved mooncake mold face seen head-on: fluted round edge, concentric grooves, a ring of
 * petals and a raised centre boss, lit from the upper left. c0 lit metal, c1 shade, c2 rim highlight.
 */
export const mooncakeMold = defineShape({
  name: 'mooncake-mold',
  about: 'A carved round mooncake mold face with fluted edge, rings, petals and rim highlight. c0 lit, c1 shade, c2 lip.',
  params: { edge: 0.86, lobes: 10, petals: 8, turn: 0, carve: 0.6 },
  glsl: `${GROOVE}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float turnA = ang - p_turn;
  float edgeR = max(p_edge, 0.2) * (1.0 + 0.05 * cos(p_lobes * turnA));
  float d = r - edgeR;
  float q = r / max(edgeR, 1e-4);
  float grooves = mcGroove(q, edgeR, turnA, p_petals, p_lobes) * p_carve;
  float lit = clamp(0.5 + 0.5 * (uv.x * -0.60 + uv.y * 0.78) / max(p_edge, 0.2), 0.0, 1.0);
  vec3 base = mix(c1, c0, lit);
  float flute = 0.5 + 0.5 * cos(p_lobes * turnA);
  base *= 0.86 + 0.20 * flute * smoothstep(0.70, 0.94, q);
  vec3 cut = mix(base, c1 * 0.40, 0.85);
  vec3 col = mix(base, cut, grooves * 0.9);
  float lip = 1.0 - smoothstep(0.0, 0.085, edgeR - r);
  col = mix(col, c2, 0.5 * lip);
  return vec4(inked(col, d), fillw(d, 0.4));
}`,
});

/**
 * The upright timber rack seen head on (the flat-host stand-in for the 3D rack solid): a top beam,
 * two posts on wide feet and three small peg knobs where the cords hang. c0 lit wood, c1 shade, c2 peg.
 */
export const mooncakeRack = defineShape({
  name: 'mooncake-rack',
  about: 'A timber rack standing on the floor: top beam, two posts, wide feet and three peg knobs. c0 wood, c1 shade, c2 pegs.',
  params: { grain: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float wx = uv.x * 1.26;
  float wy = uv.y * 1.10 + 1.09;
  float dBeam = max(abs(wx) - 1.16, abs(wy - 2.10) - 0.08);
  float dPosts = max(abs(abs(wx) - 1.02) - 0.065, abs(wy - 1.01) - 1.01);
  float dFeet = max(abs(abs(wx) - 1.02) - 0.235, abs(wy - 0.045) - 0.045);
  float dPegs = min(length(vec2(wx + 0.78, wy - 2.10)), min(length(vec2(wx, wy - 2.10)), length(vec2(wx - 0.78, wy - 2.10)))) - 0.058;
  float d = min(min(dBeam, dPosts), min(dFeet, dPegs));
  float duv = d / 1.10;
  float n = vnoise(vec2(wx * 3.0 + wy * 0.8, wy * 12.0) + PLAY * 5.0);
  float g = 0.5 + 0.5 * sin(wx * 5.0 + wy * 2.0 + n * 6.0);
  vec3 wood = mix(c1, c0, clamp(0.45 + 0.45 * (wy - 1.0) * 0.4 + 0.25 * (-wx) * 0.4, 0.0, 1.0));
  wood *= 0.86 + 0.10 * g * p_grain + 0.08 * (1.0 - p_grain);
  float topEdge = (1.0 - smoothstep(0.0, 0.05, abs(wy - 2.18))) + (1.0 - smoothstep(0.0, 0.035, abs(wx))) * 0.0;
  wood = mix(wood, c2, 0.22 * topEdge);
  vec3 peg = mix(c1, c2, 0.65);
  vec3 col = mix(wood, peg, fillw(dPegs / 1.10, 0.12));
  return vec4(inked(col, duv), fillw(duv, 0.55));
}`,
});

/**
 * The cast shadow of one carved mold and its cord on the wall. The quad is centred between the peg
 * shadow and the boot shadow and turned along the cord, so uv.y is the cord direction: the disc sits
 * at (0, -p_cy) and the cord runs down from (0, +p_cy). c0 deep tint, c1 body tint, c2 edge tint.
 */
export const mooncakeShadow = defineShape({
  name: 'mooncake-shadow',
  about: 'A carved mooncake mold cast shadow with its swinging cord shadow. c0 deep tint, c1 body, c2 rim.',
  params: { cy: 0.42, r: 0.42, lobes: 10, petals: 8, turn: 0, carve: 0.6, soft: 0.55, depth: 0.75, cordW: 0.03 },
  glsl: `${GROOVE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 dq = q - vec2(0.0, -p_cy);
  float r = length(dq);
  float ang = atan(dq.y, dq.x);
  float turnA = ang - p_turn;
  float edgeR = max(p_r, 0.04) * (1.0 + 0.05 * cos(p_lobes * turnA)) * (1.0 - 0.045 * (1.0 - p_soft));
  float dd = r - edgeR;
  float qn = r / max(edgeR, 1e-4);
  float grooves = mcGroove(qn, edgeR, turnA, p_petals, p_lobes) * p_carve;
  // Cord shadow: vertical segment from the peg down through the disc centre.
  float y0 = -p_cy, y1 = p_cy;
  float yy = clamp(q.y, y0, y1);
  float h = clamp((q.y - y0) / max(y1 - y0, 1e-4), 0.0, 1.0);
  float dCord = length(vec2(q.x, q.y - yy)) - p_cordW * (0.70 + 0.30 * h);
  float d = min(dd, dCord);
  float cov = fillw(d, 0.45);
  float dark = clamp(1.36 - 0.66 * p_depth, 0.4, 1.3);
  vec3 body = (c0 * 0.36 + c1 * 0.12) * dark;
  vec3 deep = (c0 * 0.15 + c1 * 0.05) * dark;
  vec3 col = mix(body, deep, grooves * 0.9);
  vec3 rim = (c0 * 0.54 + c1 * 0.18 + c2 * 0.08) * dark;
  col = mix(col, rim, 0.30 * (1.0 - smoothstep(0.0, 0.075, edgeR - r)));
  // Cord shadow a touch softer than the disc.
  col = mix(col, mix(rim, body, 0.5), 0.28 * (1.0 - (1.0 - smoothstep(-0.03, 0.0, dd))));
  float pen = EDGE * p_soft * (0.34 + 0.36 * p_soft) * halo(max(d, 0.0), 0.026 + 0.052 * p_soft);
  return vec4(col, max(cov, pen));
}`,
});

/**
 * The warm sunlit pool on the wooden floor under the rack, with the rack's soft contact shadow.
 * c0 lit floor, c1 shaded floor, c2 sun tint.
 */
export const mooncakeFloor = defineShape({
  name: 'mooncake-floor',
  about: 'A sunlit floor pool with plank seams and the rack contact shadow. c0 lit floor, c1 shade, c2 tint.',
  params: { shadow: 0.82, shift: 0.12, lift: 1, rack: -0.295, postL: -0.759, postR: 0.168 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv * vec2(0.94, 1.04)) - 0.84;
  float cov = fill(d);
  float n = vnoise(uv * vec2(4.5, 8.0) + PLAY * 3.0);
  float grain = 0.9 + 0.12 * n;
  float plank = abs(fract(uv.y * 7.0 + 0.5) - 0.5);
  float seam = smoothstep(0.43, 0.5, plank) * 0.22;
  vec3 col = mix(c1, c0, clamp(0.20 + 0.50 * (0.40 - 0.5 * uv.x + 0.24 * uv.y), 0.0, 1.0));
  col = mix(col, c2, 0.14 * p_lift);
  col *= grain;
  col = mix(col, c1 * 0.55, seam);
  // Softer contact shadow of the rack cast to the right: a wide pool and the two feet.
  vec2 q1 = (uv - vec2(p_rack + p_shift, 0.03)) / vec2(0.60, 0.30);
  vec2 q2 = (uv - vec2(p_postL + p_shift, 0.01)) / vec2(0.085, 0.13);
  vec2 q3 = (uv - vec2(p_postR + p_shift, 0.01)) / vec2(0.085, 0.13);
  float shD = min(length(q1) - 1.0, min(length(q2) - 1.0, length(q3) - 1.0));
  float sh = clamp(1.0 - shD * 2.4, 0.0, 1.0) * p_shadow;
  vec3 darkTone = c1 * 0.26 + c0 * 0.08;
  col = mix(col, darkTone, sh * 0.82);
  return vec4(inked(col, d), cov);
}`,
});
