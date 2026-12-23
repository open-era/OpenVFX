// Shapes for Baton Twirl Catch (`ambient.baton-twirl-catch`):
// 1. `batonCrescent`: the pair of tapering motion-blur crescents trailing both ends of the spinning stick on a
//    tilted, foreshortened spin plane.
// 2. `batonRod`: the lacquered baton itself, a tapered rod with a wrapped handle at the grip and a heavy knob at one
//    end, projected from the tilted spin plane.
// 3. `gripFist`: the gloved fist that grips the middle of the baton and catches it.
import { defineShape } from '../core/define.ts';

/** Two trailing motion-blur crescents, half a turn apart, on an elliptical spin plane. */
export const batonCrescent = defineShape({
  name: 'baton-crescent',
  about: 'A pair of tapering motion-blur crescents trailing the two ends of a spinning stick on a tilted spin plane.',
  params: { angle: 0, squash: 1, radius: 0.78, width: 0.16, span: 2, dir: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(p_squash, 0.12);
  vec2 q = vec2(uv.x, uv.y / sq);
  float r = length(q);
  float a = atan(q.y, q.x);
  float span = max(p_span, 0.1);
  // Behind each of the two opposite tips, in the direction of spin (p_dir).
  float b1 = mod((a - p_angle) * p_dir + 6.2831853, 6.2831853);
  float b2 = mod((a - p_angle - 3.14159265) * p_dir + 6.2831853, 6.2831853);
  float b = min(b1, b2);
  float t = clamp(1.0 - b / span, 0.0, 1.0);
  float lead = smoothstep(0.0, 0.13, b);
  float w = p_width * pow(t, 0.72) * lead;
  float dBand = abs(r - p_radius) - w * 0.5;
  float arc = w > 0.004 ? fillw(dBand, 0.25) : 0.0;
  // Soft light at the heads and along the smear only on soft themes (EDGE is tiny in flat ones).
  vec2 tip = vec2(cos(p_angle), sin(p_angle)) * p_radius;
  float dTip = min(length(q - tip), length(q + tip));
  float glow = EDGE * p_bloom * halo(dTip, p_width * 1.5 + 0.07);
  float bandGlow = EDGE * p_bloom * 0.4 * halo(max(dBand, 0.0), 0.08) * lead * t;
  float cov = max(arc, max(glow * 0.85, bandGlow));
  float radial = clamp((r - (p_radius - w * 0.5)) / max(w, 0.0001), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.06, 0.72, radial));
  float core = exp(-pow(abs((r - p_radius) / max(w * 0.24, 0.012)), 2.0));
  vec3 col = mix(body, c2, clamp(core * 0.72 * (0.35 + 0.65 * t), 0.0, 0.92));
  col = mix(col, c2, clamp(0.55 * t * t, 0.0, 0.8));
  col = mix(mix(c0, c2, 0.55), col, clamp(arc, 0.0, 1.0));
  return vec4(col, cov);
}`,
});

/** The baton: a tapered rod with a wrapped handle at the grip and a heavy knob at one end. */
export const batonRod = defineShape({
  name: 'baton-rod',
  about: 'A lacquered baton with a wrapped handle near the grip and a heavy knob at one end, seen spinning on a tilted plane.',
  params: { angle: 0, squash: 1, len: 0.85, width: 0.06, grip: 0.2, knob: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(p_squash, 0.12);
  vec2 pd = vec2(cos(p_angle), sin(p_angle) * sq);
  float fl = max(length(pd), 0.0001);
  vec2 dir = pd / fl;
  float hl = p_len * fl;
  float along = dot(uv, dir);
  float ac = clamp(along, -hl, hl);
  vec2 off = uv - dir * ac;
  float perp = length(off);
  float lat = dot(off, vec2(-dir.y, dir.x));
  float at = clamp(along / max(hl, 0.0001), -1.0, 1.0);
  float rad = p_width * (0.80 + 0.38 * (at * 0.5 + 0.5));
  float dRod = perp - rad;
  float knobR = p_width * 1.85 * p_knob;
  float dKnob = length(uv - dir * hl) - knobR;
  float dGrip = max(perp - p_width * 1.24, abs(along) - p_grip * hl);
  float d = min(min(dRod, dKnob), dGrip);
  float cov = fillw(d, 0.36);
  float isKnob = step(dKnob, dRod) * step(dKnob, dGrip);
  float isGrip = step(dGrip, dRod) * step(dGrip, dKnob);
  // Shading across the rod: c0 body, c1 shade toward the far side, c2 highlight stripe toward the light.
  float h = clamp(lat / max(rad, 0.0001), -1.0, 1.0);
  float shine = exp(-pow(abs((h + 0.34) / 0.38), 2.0));
  float shade = smoothstep(0.2, 0.95, h);
  vec3 col = mix(c0, c1, 0.55 * shade);
  col = mix(col, c2, 0.72 * shine);
  // Wrapped handle band.
  float wrap = 0.5 + 0.5 * sin(along * 58.0 + lat * 30.0);
  vec3 gcol = mix(c1, c0, 0.30 + 0.42 * wrap);
  gcol = mix(gcol, c2, 0.30 * shine);
  col = mix(col, gcol, isGrip);
  // Heavy end knob.
  float kh = clamp((lat + knobR * 0.3) / max(knobR, 0.0001), -1.0, 1.0);
  float kshine = exp(-pow(abs((kh + 0.32) / 0.42), 2.0));
  vec3 kcol = mix(c0, c2, 0.35 + 0.60 * kshine);
  kcol = mix(kcol, c1, 0.55 * smoothstep(0.15, 1.0, kh));
  col = mix(col, kcol, isKnob);
  // Dark rim of the silhouette, scaled to the quad.
  float rim = 0.018 / max(min(SIZE.x, SIZE.y), 0.05);
  float rimM = smoothstep(-rim, -rim * 0.3, d);
  col = mix(col, c1, 0.9 * rimM);
  return vec4(col, cov);
}`,
});

/** The gloved fist gripping the middle of the baton. */
export const gripFist = defineShape({
  name: 'baton-fist',
  about: 'A gloved fist wrapped around the grip of a twirling baton, with curled fingers, thumb and a short cuff.',
  params: { rim: 0.026 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float joinPalm(float a, float b, float k) {
  float f = max(0.0, k - abs(a - b));
  return min(a, b) - f * f * 0.25 / k;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // Palm and cuff.
  float dPalm = sdRoundBox(p - vec2(0.04, 0.06), vec2(0.60, 0.56), 0.28);
  float dCuff = sdRoundBox(p - vec2(-0.02, -0.68), vec2(0.44, 0.30), 0.13);
  float dBody = joinPalm(dPalm, dCuff, 0.16);
  // Three finger rolls curled across the right side of the fist.
  float dF1 = sdCap(p, vec2(0.02, 0.40), vec2(0.58, 0.35), 0.145);
  float dF2 = sdCap(p, vec2(0.04, 0.09), vec2(0.60, 0.04), 0.150);
  float dF3 = sdCap(p, vec2(0.02, -0.22), vec2(0.56, -0.27), 0.140);
  float dFing = min(dF1, min(dF2, dF3));
  // Thumb laid across the lower left.
  float dThumb = sdCap(p, vec2(-0.52, -0.30), vec2(0.08, 0.04), 0.185);
  float d = joinPalm(joinPalm(dBody, dFing, 0.05), dThumb, 0.05);
  float cov = fillw(d, 0.5);
  // Glove leather: c0 deep base, c1 lit leather, c2 hot highlight.
  float light = clamp(0.55 - p.y * 0.55 - p.x * 0.30, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.18 + 0.52 * light);
  // Cuff: darker, with a raised border stripe.
  float inCuff = fillw(dCuff + 0.02, 0.4) * fillw(p.y + 0.48, 0.4);
  col = mix(col, mix(c0, c1, 0.10), inCuff * 0.85);
  float band = fillw(abs(p.y + 0.60) - 0.055, 0.25) * inCuff;
  col = mix(col, c1, 0.75 * band);
  // Finger rolls: brighter leather with a dark groove under each roll.
  float fm = fillw(dFing, 0.28);
  float fy = (dF1 <= dF2 && dF1 <= dF3) ? p.y - 0.375 : ((dF2 <= dF3) ? p.y - 0.065 : p.y + 0.245);
  vec3 fcol = mix(c1, c2, 0.55 * clamp(0.45 - fy * 2.2, 0.0, 1.0));
  fcol = mix(fcol, c0, 0.62 * clamp(0.02 + fy * 3.0, 0.0, 1.0));
  col = mix(col, fcol, fm * 0.96);
  // Thumb: brighter roll with its own top highlight and under shade.
  float tm = fillw(dThumb, 0.28);
  float ty = dot(p - vec2(-0.20, -0.12), vec2(-0.56, 0.83));
  vec3 tcol = mix(c1, c2, 0.58 * clamp(0.50 + ty * 2.6, 0.0, 1.0));
  tcol = mix(tcol, c0, 0.58 * clamp(0.08 - ty * 2.8, 0.0, 1.0));
  col = mix(col, tcol, tm * 0.95);
  // Deep rim of the silhouette.
  float rim = p_rim / max(min(SIZE.x, SIZE.y), 0.05);
  float rimM = smoothstep(-rim, -rim * 0.3, d);
  col = mix(col, c0, 0.95 * rimM);
  return vec4(col, cov);
}`,
});
