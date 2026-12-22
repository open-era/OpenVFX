import { defineShape } from '../core/index.ts';

// Shared layout of the steel framework, in units of the frame's height (0 at the floor, 1 at the top).
// The solid geometry built in the effect file and the elevation shader used for the cast shadow read these
// same numbers, so the shadow on the floor is the projection of the frame standing in the scene.
export const BEAM_LAYOUT = {
  postX: 0.34,
  postHalf: 0.03,
  postDepth: 0.045,
  baseHalfW: 0.085,
  baseHalfH: 0.015,
  baseDepth: 0.075,
  rungBottom: 0.145,
  rungTop: 0.775,
  rungHalfW: 0.325,
  rungHalfT: 0.016,
  rungDepth: 0.034,
  girderY: 0.905,
  girderHalfW: 0.44,
  girderHalfT: 0.022,
  girderDepth: 0.05,
  braceHalf: 0.012,
  braceDepth: 0.02,
  braceStartX: 0.3,
  braceEndX: -0.31,
  braceLow: 0.06,
  braceHigh: 0.86,
  braceBack: 0.055,
  rungMin: 3,
  rungMax: 7,
} as const;

/** Heights of the cross rungs, bottom to top, as fractions of the framework height. */
export function rungHeights(count: number): number[] {
  const n = Math.max(2, Math.round(count));
  return Array.from({ length: n }, (_, i) => BEAM_LAYOUT.rungBottom + (BEAM_LAYOUT.rungTop - BEAM_LAYOUT.rungBottom) * (i / (n - 1)));
}

// Shared GLSL: the projected elevation of the steel framework and the climbing figure in normalized
// figure coordinates (hip at the origin, x right, y up, about 1.3 units from boot to raised hand).
// Keep these numbers equal to BEAM_LAYOUT above.
const COMMON = `
float beamBox(vec2 q, vec2 c, vec2 h) {
  vec2 d = abs(q - c) - h;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
float beamSeg(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
  return length(q - a - t * v) - r;
}
float beamCyc(float x) {
  float u = fract(x);
  return smoothstep(0.04, 0.46, u) * (1.0 - smoothstep(0.56, 0.96, u));
}
float beamLift(float x) {
  float u = fract(x);
  return smoothstep(0.50, 0.94, u);
}
float beamArc(float x) {
  float u = clamp((fract(x) - 0.50) / 0.44, 0.0, 1.0);
  return 4.0 * u * (1.0 - u);
}
float beamFrame(vec2 q, float n) {
  float d = beamBox(q, vec2(-0.34, 0.5), vec2(0.03, 0.5));
  d = min(d, beamBox(q, vec2(0.34, 0.5), vec2(0.03, 0.5)));
  d = min(d, beamBox(q, vec2(-0.34, 0.015), vec2(0.085, 0.015)));
  d = min(d, beamBox(q, vec2(0.34, 0.015), vec2(0.085, 0.015)));
  d = min(d, beamBox(q, vec2(0.0, 0.905), vec2(0.44, 0.022)));
  for (int i = 0; i < 7; i++) {
    if (float(i) < n) {
      float y = 0.145 + 0.63 * float(i) / max(n - 1.0, 1.0);
      d = min(d, beamBox(q, vec2(0.0, y), vec2(0.325, 0.016)));
    }
  }
  d = min(d, beamSeg(q, vec2(-0.3, 0.06), vec2(0.31, 0.86), 0.012));
  d = min(d, beamSeg(q, vec2(0.3, 0.06), vec2(-0.31, 0.86), 0.012));
  return d;
}
float beamArm(vec2 q, vec2 a, vec2 b, float side) {
  vec2 v = b - a;
  float d = min(length(v), 0.4);
  float bend = sqrt(max(0.0004, 0.0441 - 0.25 * d * d));
  vec2 mid = a + v * 0.5;
  vec2 nrm = normalize(vec2(-v.y, v.x) * side + vec2(0.00001, 0.00001));
  vec2 elbow = mid + nrm * bend;
  return min(beamSeg(q, a, elbow, 0.048), beamSeg(q, elbow, b, 0.037));
}
float beamLeg(vec2 q, vec2 root, vec2 foot, float side) {
  vec2 ankle = foot + vec2(0.0, 0.045);
  vec2 span = ankle - root;
  float d = length(span);
  float bend = sqrt(max(0.0004, 0.1296 - 0.25 * d * d));
  vec2 nrm = normalize(vec2(-span.y, span.x) + vec2(0.00001, 0.00001));
  vec2 knee = root + span * 0.5 + nrm * bend * side;
  float thigh = beamSeg(q, root, knee, 0.066);
  float shin = beamSeg(q, knee, ankle, 0.047);
  float boot = beamSeg(q, ankle + vec2(-0.025, -0.01), ankle + vec2(0.06, -0.022), 0.039);
  return min(boot, min(thigh, shin));
}
vec2 beamPose(vec2 q, float stride, float step, float sw, float reach) {
  float t = stride;
  float hipX = sw * sin(3.14159 * t);
  vec2 hip = vec2(hipX, 0.0);
  float lean = 0.024 * sin(3.14159 * t + 0.6);
  vec2 shoulder = hip + vec2(lean, 0.3);
  vec2 head = shoulder + vec2(0.012, 0.13);
  float coat = beamSeg(q, hip + vec2(0.0, 0.02), shoulder + vec2(0.0, -0.02), 0.108);
  coat = min(coat, beamSeg(q, shoulder + vec2(-0.105, -0.01), shoulder + vec2(0.105, -0.01), 0.056));
  float pack = beamSeg(q, shoulder + vec2(0.0, -0.03), hip + vec2(0.0, 0.17), 0.116);
  float body = min(coat, pack);
  float skull = length((q - head) * vec2(1.0, 0.9)) - 0.075;
  skull = min(skull, beamSeg(q, shoulder + vec2(0.01, 0.02), head + vec2(0.0, -0.04), 0.04));
  skull = min(skull, beamSeg(q, head + vec2(-0.05, 0.032), head + vec2(0.065, 0.03), 0.044));
  body = min(body, skull);
  float hL = beamCyc(t);
  float hR = beamCyc(t + 0.5);
  vec2 shL = shoulder + vec2(-0.115, -0.015);
  vec2 shR = shoulder + vec2(0.115, -0.015);
  vec2 handL = vec2(shoulder.x - 0.17 - 0.035 * hL, shoulder.y + 0.02 + 0.36 * reach * hL);
  vec2 handR = vec2(shoulder.x + 0.16 + 0.035 * hR, shoulder.y + 0.02 + 0.35 * reach * hR);
  body = min(body, min(beamArm(q, shL, handL, 1.0), beamArm(q, shR, handR, -1.0)));
  float xL = t + 0.5;
  float xR = t;
  float yL = -0.42 - step * fract(xL) + step * beamLift(xL);
  float yR = -0.42 - step * fract(xR) + step * beamLift(xR);
  vec2 footL = hip + vec2(-0.145 + 0.045 * beamArc(xL), yL);
  vec2 footR = hip + vec2(0.145 - 0.045 * beamArc(xR), yR);
  body = min(body, min(beamLeg(q, hip + vec2(-0.075, -0.015), footL, -1.0), beamLeg(q, hip + vec2(0.075, -0.015), footR, 1.0)));
  float cloth = beamSeg(q, hip + vec2(-0.108, 0.03), hip + vec2(0.108, 0.03), 0.024);
  cloth = min(cloth, length(q - hip - vec2(0.135, -0.025)) - 0.04);
  return vec2(body, cloth);
}
`;

/** The climber silhouette: a hooded figure with a pack and harness, seen from behind as it climbs the frame. */
export const beamClimber = defineShape({
  name: 'steel-beam-climber',
  about: 'A hooded climber seen from behind, reaching hand over hand and stepping up a steel frame.',
  params: { stride: 0, step: 0.34, sway: 0.025, reach: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.18;
  vec2 d2 = beamPose(q, p_stride, p_step, p_sway, p_reach);
  float dB = d2.x;
  float dC = d2.y;
  float d = min(dB, dC);
  float dUv = d * 0.8475;
  vec3 col = mix(c0 * 0.40, c1 * 0.92, 1.0 - smoothstep(-0.034, -0.006, dB));
  float cloth = 1.0 - smoothstep(-0.005, 0.008, dC);
  col = mix(col, c2 * 0.95, cloth);
  float rim = 1.0 - smoothstep(-0.052, -0.012, dB);
  col = mix(col, c2, rim * 0.68 * (1.0 - cloth));
  return vec4(inked(col, dUv * 4.5), fillw(dUv, 0.085));
}`,
});

/** The raking cast shadow on the floor: the steel framework and the climbing figures, projected by the low light. */
export const beamCast = defineShape({
  name: 'steel-beam-cast',
  about: 'Long diagonal shadow of a steel frame and its climbing figure stretched across the floor by a low light.',
  params: {
    height: 2.75, rungs: 5, length: 1, angle: 0.78, sweep: 0, stride: 0, step: 0.34, sway: 0.025,
    scale: 1.32, hip: 0.95, lane: 0, stride2: -1, originX: 1, originY: 1, reveal: 1,
  },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 g = uv * SIZE + vec2(p_originX, p_originY);
  float ang = p_angle + p_sweep;
  vec2 dir = p_length * vec2(cos(ang), sin(ang));
  float h = g.y / max(dir.y, 0.05);
  float lat = g.x - h * dir.x;
  float dF = (beamFrame(vec2(lat, h) / max(p_height, 0.05), p_rungs) - 0.022) * p_height;
  vec2 d2 = beamPose(vec2(lat + p_lane, h - p_hip) / max(p_scale, 0.05), p_stride, p_step, p_sway, 1.0);
  float dC = (min(d2.x, d2.y) - 0.024) * p_scale;
  if (p_stride2 > -0.5) {
    vec2 d3 = beamPose(vec2(lat - p_lane, h - p_hip) / max(p_scale, 0.05), p_stride2, p_step, p_sway, 1.0);
    dC = min(dC, (min(d3.x, d3.y) - 0.024) * p_scale);
  }
  float d = min(dF, dC);
  float hi = p_height * 0.995;
  float top = p_reveal * p_height;
  float mask = smoothstep(-0.06, 0.08, h) * (1.0 - smoothstep(hi - 0.04, hi + 0.06, h));
  mask *= (1.0 - smoothstep(top - 0.10, top + 0.05, h)) * smoothstep(0.0, 0.04, p_reveal);
  float dUv = d / 0.7;
  float cov = fillw(dUv, 0.3) * mask;
  vec3 col = mix(c1 * 0.9, c0, 1.0 - smoothstep(-0.16, -0.01, d));
  return vec4(col, cov);
}`,
});

/** The pool of low light on the floor that the raking shadow falls out of; its oval is turned inside the quad. */
export const beamPool = defineShape({
  name: 'steel-beam-pool',
  about: 'A soft oval of low light on the floor beneath a steel frame, stretched along the light.',
  params: { ax: 1, ay: 0.65, angle: 0.78, soft: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float c = cos(p_angle);
  float s = sin(p_angle);
  vec2 e = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  float r = length(e / vec2(max(p_ax, 0.05), max(p_ay, 0.05)));
  float d = (r - 0.86) * min(p_ax, p_ay) * 0.5;
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.15, 0.86, r));
  return vec4(col, fillw(d, p_soft));
}`,
});
