import { defineShape } from '../core/index.ts';

// A twin headlight cone lying on the road. uv.x runs from the lamp (left, -1) to the far end (+1);
// uv.y is across the beam. The mouth is narrow at the lamp and the beam opens into a bright pool.
export const headlightBeam = defineShape({
  name: 'headlight-beam',
  about: 'A widening cone of headlight cast across the road, with a hot pool at its far end and dust drifting through it.',
  params: { mouth: 0.085, open: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float w = mix(p_mouth, 0.95, pow(t, 0.7));
  float ay = abs(uv.y) / max(w, 0.001);
  float across = 1.0 - smoothstep(0.30, 1.0, ay);
  float core = exp(-ay * ay * 3.4);
  float along = smoothstep(0.0, 0.075, t) * (1.0 - smoothstep(0.80, 1.0, t));
  float q = (t - 0.76) / 0.23;
  float pool = 0.55 + 0.62 * exp(-q * q);
  float grain = vnoise(vec2(t * 13.0 - p_phase * 0.8, uv.y * 8.0 + p_phase * 0.5));
  float crisp = step(EDGE, 0.2);
  float beams = mix(0.80 + 0.42 * grain, 1.0, crisp);
  float l = along * across * (0.16 + 0.84 * core) * pool * beams * p_open;
  float lampQ = (t - 0.10) / 0.045;
  float lamp = exp(-lampQ * lampQ) * exp(-ay * ay * 12.0);
  l += 0.55 * lamp * p_open;
  float body = clamp(core * across * 1.3, 0.0, 1.0);
  vec3 tint = mix(c1, c0, pow(body, 1.8));
  tint = mix(tint, c2, clamp((core * pool * beams - 0.66) * 2.4 + lamp, 0.0, 1.0));
  float a = clamp(l, 0.0, 1.0);
  // Flat themes paint the cone in crisp blocks rather than a see-through wash.
  a = mix(a, smoothstep(0.44, 0.50, a), crisp);
  return vec4(tint, a);
}`,
});

// The creature: a lean, long-tailed quadruped in profile facing +x. p_stretch blends a low compact
// crouch (0) into a stretched bounding leap (1); p_phase swings the paired legs and p_tail sweeps the tail.
export const headlightCreature = defineShape({
  name: 'headlight-creature',
  about: 'A lean long-tailed creature in profile: crouched while watching, then stretched out in a bounding leap.',
  params: { stretch: 0, phase: 0, tail: 0 },
  glsl: `float hlcOval(vec2 v, vec2 c, vec2 r) {
  return (length((v - c) / r) - 1.0) * min(r.x, r.y);
}
float hlcBand(vec2 v, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float h = clamp(dot(v - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(v - a - ab * h) - mix(ra, rb, h);
}
float hlcLeg(vec2 v, vec2 hip, vec2 k0, vec2 p0, vec2 k1, vec2 p1, float t, float r0, float r1, float r2) {
  vec2 knee = mix(k0, k1, t);
  vec2 paw = mix(p0, p1, t);
  float d = hlcBand(v, hip, knee, r0, r1);
  d = min(d, hlcBand(v, knee, paw, r1, r2));
  d = min(d, hlcOval(v, paw + vec2(0.035, -0.02), vec2(r2 * 1.5, r2 * 0.95)));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 v = uv;
  float t = clamp(p_stretch, 0.0, 1.0);
  float sw = sin(p_phase);
  float sw2 = sin(p_phase + 3.14159265);
  vec2 fHip = vec2(0.22, 0.05);
  float fNear = hlcLeg(v, fHip,
    vec2(0.27 + 0.02 * sw, -0.37), vec2(0.33 + 0.03 * sw, -0.80),
    vec2(0.56 + 0.06 * sw, -0.10 + 0.04 * sw2), vec2(0.86 + 0.07 * sw, -0.30 + 0.07 * sw2),
    t, 0.135, 0.080, 0.058);
  float fFar = hlcLeg(v, fHip + vec2(-0.02, 0.02),
    vec2(0.20 - 0.02 * sw2, -0.37), vec2(0.26 - 0.03 * sw2, -0.80),
    vec2(0.49 - 0.06 * sw2, -0.06 - 0.04 * sw), vec2(0.78 - 0.07 * sw2, -0.24 - 0.07 * sw),
    t, 0.120, 0.070, 0.052);
  vec2 hHip = vec2(-0.32, 0.07);
  float hNear = hlcLeg(v, hHip,
    vec2(-0.25 - 0.02 * sw2, -0.38), vec2(-0.32 - 0.03 * sw2, -0.80),
    vec2(-0.60 + 0.05 * sw2, -0.22 + 0.04 * sw), vec2(-0.86 + 0.06 * sw2, -0.40 - 0.06 * sw),
    t, 0.165, 0.088, 0.060);
  float hFar = hlcLeg(v, hHip + vec2(-0.02, 0.02),
    vec2(-0.28 + 0.02 * sw, -0.38), vec2(-0.35 + 0.03 * sw, -0.80),
    vec2(-0.66 - 0.05 * sw, -0.18 - 0.04 * sw2), vec2(-0.90 - 0.06 * sw, -0.34 + 0.06 * sw2),
    t, 0.145, 0.078, 0.055);
  float body = hlcOval(v, mix(vec2(-0.04, 0.01), vec2(0.01, 0.11), t), mix(vec2(0.40, 0.25), vec2(0.44, 0.17), t));
  body = min(body, hlcOval(v, mix(vec2(-0.33, 0.06), vec2(-0.34, 0.11), t), mix(vec2(0.22, 0.23), vec2(0.21, 0.19), t)));
  body = min(body, hlcOval(v, mix(vec2(0.21, 0.03), vec2(0.24, 0.13), t), mix(vec2(0.20, 0.23), vec2(0.19, 0.19), t)));
  vec2 head = mix(vec2(0.54, 0.26), vec2(0.63, 0.46), t);
  body = min(body, hlcBand(v, mix(vec2(0.32, 0.08), vec2(0.36, 0.25), t), head, 0.15, 0.10));
  float skull = hlcOval(v, head, vec2(0.19, 0.15));
  float muzzle = hlcBand(v, head + vec2(0.06, -0.01), head + vec2(mix(0.22, 0.27, t), -0.11), 0.088, 0.040);
  float ears = hlcBand(v, head + vec2(-0.06, 0.09), head + vec2(-0.02 + 0.03 * t, 0.32), 0.064, 0.007);
  ears = min(ears, hlcBand(v, head + vec2(0.07, 0.09), head + vec2(0.15, 0.31), 0.056, 0.006));
  float s = p_tail;
  vec2 t0 = vec2(-0.50, mix(0.06, 0.11, t));
  vec2 t1 = vec2(mix(-0.71, -0.75, t) + 0.03 * s, mix(0.12, 0.24, t) + 0.08 * s);
  vec2 t2 = vec2(mix(-0.88, -0.93, t) + 0.05 * s, mix(0.09, 0.34, t) + 0.16 * s);
  float tail = hlcBand(v, t0, t1, 0.075, 0.086);
  tail = min(tail, hlcBand(v, t1, t2, 0.086, 0.020));
  float nearD = min(min(fNear, hNear), min(body, tail));
  nearD = min(nearD, min(min(skull, ears), muzzle));
  float farD = min(fFar, hFar);
  float d = min(nearD, farD);
  // The whole body sits in shade (c1); the headlights catch its back and left side in c0,
  // and a rim of c2 runs down the contour that faces the lamps.
  vec3 paint = c1;
  float lit = clamp(0.35 + 1.55 * v.y - 0.35 * v.x, 0.0, 1.0);
  paint = mix(paint, mix(c1, c0, lit), fillw(nearD, 0.10));
  float rim = 1.0 - smoothstep(0.02, 0.105, abs(d + 0.048));
  float face = clamp(0.72 - 0.62 * v.x + 0.22 * v.y, 0.0, 1.0);
  paint = mix(paint, c2, rim * face * 0.92);
  paint = mix(paint, c1, (1.0 - smoothstep(-0.32, 0.0, v.y)) * 0.5);
  return vec4(inked(paint, d * 1.7), fillw(d, 0.075));
}`,
});

// A pair of glowing animal eyes that blink shut: p_open 1 is wide, near 0 is a slit.
export const headlightEyes = defineShape({
  name: 'headlight-eyes',
  about: 'Two glowing eyes side by side that narrow to slits when they blink.',
  params: { open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.04, 1.0);
  vec2 q = vec2(abs(uv.x) - 0.38, uv.y);
  vec2 r = vec2(0.28, 0.36 * op);
  float k = length(q / r) - 1.0;
  float d = k * min(r.x, r.y);
  vec3 paint = mix(c1, c0, 1.0 - smoothstep(-0.75, 0.0, k));
  float a = max(fillw(d, 0.16), EDGE * 0.62 * halo(max(d, 0.0), 0.18) * op);
  float ink = d * 1.6;
  // In a flat theme keep the ink a sliver so the eye stays bright.
  if (uStyle.x > 0.5) ink = d * 3.2;
  return vec4(inked(paint, ink), a);
}`,
});

// The creature's dark cast shadow on the road. p_stretch stretches it along the dash when it leaps.
export const headlightShadow = defineShape({
  name: 'headlight-shadow',
  about: 'A soft dark pool cast on the road beneath a creature, stretching as it leaps.',
  params: { stretch: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float st = clamp(p_stretch, 0.0, 1.0);
  vec2 rad = vec2(0.84, 0.78 * (1.0 - 0.20 * st));
  float d = (length(uv / rad) - 1.0) * min(rad.x, rad.y);
  float a = fillw(d, 1.0);
  vec3 paint = mix(c0, c1, smoothstep(-0.55, 0.0, d));
  return vec4(paint, a);
}`,
});
