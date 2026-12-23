import { defineShape } from '../core/index.ts';

/**
 * A stork seen soaring from below and flying toward +x: broad wings spread along +-y with fingered tips, a slim body,
 * a long neck stretched far forward into a heavy dagger beak, and two long legs trailing well behind the tail. c0 is
 * the body and inner wing, c1 the trailing band and inner coverts, c2 the outer primaries, beak and legs. `flap`
 * narrows the wing span and bobs the body in a slow beat, `flex` ripples the fingered primaries, `gleam` runs a
 * highlight along the wings.
 */
export const storkFlight = defineShape({
  name: 'stork-flight',
  about: 'A soaring stork seen from below: broad fingered wings, long stretched neck and dagger beak, trailing legs.',
  params: { flap: 0, flex: 0.3, gleam: 0 },
  glsl: `float stK(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float stUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float minR = max(0.016, PIXEL * 0.55);
  float f = clamp(p_flap, -1.0, 1.0);
  float bend = clamp(p_flex, 0.0, 1.0);
  vec2 q = uv - vec2(0.0, f * 0.025);

  // Slim body, short tail, long stretched neck, small head, heavy dagger beak and two long trailing legs.
  float dBody = stK(q, vec2(-0.20, 0.004), vec2(0.16, 0.012), 0.092, 0.070);
  float dTail = stK(q, vec2(-0.23, 0.008), vec2(-0.37, 0.018), 0.064, 0.028);
  float dNeck = stK(q, vec2(0.16, 0.014), vec2(0.58, 0.055), 0.056, 0.042);
  float dHead = length(q - vec2(0.63, 0.062)) - 0.058;
  float dBeak = stK(q, vec2(0.655, 0.056), vec2(0.99, 0.026), max(0.042, minR), max(0.010, minR * 0.4));
  float dLegA = stK(q, vec2(-0.20, 0.012), vec2(-0.86, 0.076), max(0.036, minR), max(0.022, minR * 0.6));
  float dLegB = stK(q, vec2(-0.20, -0.014), vec2(-0.80, -0.040), max(0.034, minR), max(0.020, minR * 0.6));
  float dFootA = stK(q, vec2(-0.86, 0.076), vec2(-0.97, 0.092), max(0.022, minR * 0.7), max(0.012, minR * 0.4));
  float dFootB = stK(q, vec2(-0.80, -0.040), vec2(-0.91, -0.052), max(0.020, minR * 0.7), max(0.011, minR * 0.4));
  float dTrunk = stUnion(dBody, dTail, 0.045);
  dTrunk = stUnion(dTrunk, dNeck, 0.032);
  dTrunk = stUnion(dTrunk, dHead, 0.020);
  dTrunk = stUnion(dTrunk, dBeak, 0.012);
  float dLegs = min(min(dLegA, dLegB), min(dFootA, dFootB));
  float dBodyAll = min(dTrunk, dLegs);

  // Broad soaring wing: arm to the wrist, then a broad hand whose trailing edge ends in fingered primaries.
  float span = 0.865 - 0.13 * abs(f);
  float ay = abs(q.y);
  float s = ay / span;
  float sC = clamp(s, 0.0, 1.0);
  float xL = 0.150 + 0.080 * sin(3.1416 * min(sC / 0.62, 1.0)) - 0.150 * smoothstep(0.48, 1.0, sC);
  float xT = -0.100 - 0.080 * sC - 0.245 * pow(sC, 1.8) + 0.022 * bend * sin(8.5 * sC);
  xT += 0.075 * smoothstep(0.46, 0.96, sC) * (0.5 + 0.5 * sin(42.0 * sC + 0.5 + 0.7 * bend));
  float dWing = max(max(q.x - xL, xT - q.x), ay - span);
  dWing -= 0.020 * (1.0 - smoothstep(0.05, 0.20, sC));
  float d = stUnion(dBodyAll, dWing, 0.030);

  // Three plumage bands: c0 inner wing, c1 trailing band and inner coverts, c2 outer primaries and warm parts.
  float edge = 1.0 - smoothstep(0.05, 0.16, q.x - xT);
  float outer = smoothstep(0.66, 0.84, sC);
  float lead = 1.0 - smoothstep(0.0, 0.060, xL - q.x);
  float covert = (1.0 - smoothstep(0.10, 0.42, sC)) * (1.0 - edge);
  vec3 wingCol = mix(c0, c1, clamp(edge * 0.92 + covert * 0.55, 0.0, 1.0));
  wingCol = mix(wingCol, c2, outer);
  wingCol = mix(wingCol, c2, 0.26 * lead * smoothstep(0.10, 0.34, sC));

  // Body stays c0 with a shaded underside; beak, legs and feet are c2.
  float warm = (1.0 - smoothstep(-0.014, 0.014, min(dBeak, dLegs)));
  vec3 bodyCol = mix(c0, c1, 0.34 * smoothstep(-0.05, 0.06, q.y));
  bodyCol = mix(bodyCol, c2, warm);
  float isWing = smoothstep(-0.014, 0.014, dBodyAll - dWing);
  vec3 col = mix(bodyCol, wingCol, isWing);

  col *= mix(0.84, 1.0, smoothstep(-0.9, 0.4, uv.y));
  float band = 1.0 - smoothstep(0.0, 0.46, abs(q.x - 0.02 + 0.15 * sC));
  col = mix(col, c2, clamp(p_gleam, 0.0, 1.0) * 0.28 * band * isWing * (1.0 - warm));
  return vec4(inked(col, d * 1.35), fillw(d, 0.16));
}`,
});
