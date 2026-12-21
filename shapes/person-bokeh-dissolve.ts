// Shapes for a standing person dissolving into soft blurred lights: a plain figure silhouette whose body erodes
// from the feet up into bright rimmed edges and speckled holes, and the soft light bloom behind it.
import { defineShape } from '../core/define.ts';

/**
 * A standing figure seen from the front, feet at uv y = -0.86 and crown at uv y = 0.86, built from tapered
 * capsules: head, neck, shoulders, chest, waist, hips, hanging arms and slightly apart legs. `dissolve` 0..1 erodes
 * the body from the feet upward behind a ragged noise front and eats speckled holes into it; `rag` sets how ragged
 * the front and holes are; `glow` brightens the eroding edge and front. c0 is the lit body, c1 the shaded body, c2
 * the hot eroding glow. In soft styles a little light spills past the eroding contour; flat styles stay crisp.
 */
export const personDissolve = defineShape({
  name: 'person-dissolve',
  about: 'A standing figure silhouette eroding from the feet up into a bright ragged glow and speckled holes. c0 lit body, c1 shade, c2 glow.',
  params: { dissolve: 0, rag: 0.55, glow: 1 },
  glsl: `float pdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float pdSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  if (p_dissolve > 0.996) return vec4(0.0);
  vec2 q = uv;
  // A small per-play change in arm angle so every play stands a little differently.
  float pose = (fract(PLAY * 5.73) - 0.5) * 0.05;
  float dHead = (length((q - vec2(0.0, 0.71)) / vec2(0.105, 0.125)) - 1.0) * 0.11;
  float dNeck = pdSeg(q, vec2(0.0, 0.53), vec2(0.0, 0.63), 0.048, 0.052);
  float dShoulders = pdSeg(q, vec2(-0.27, 0.50), vec2(0.27, 0.50), 0.075, 0.075);
  float dChest = pdSeg(q, vec2(0.0, 0.47), vec2(0.0, 0.22), 0.165, 0.15);
  float dWaist = pdSeg(q, vec2(0.0, 0.22), vec2(0.0, 0.0), 0.15, 0.13);
  float dHips = pdSeg(q, vec2(0.0, 0.02), vec2(0.0, -0.10), 0.13, 0.155);
  float dArmL = min(pdSeg(q, vec2(-0.285, 0.47), vec2(-0.365 + pose, 0.14), 0.062, 0.052),
                    pdSeg(q, vec2(-0.365 + pose, 0.14), vec2(-0.40 + pose, -0.18), 0.052, 0.043));
  float dArmR = min(pdSeg(q, vec2(0.285, 0.47), vec2(0.355 - pose, 0.15), 0.062, 0.052),
                    pdSeg(q, vec2(0.355 - pose, 0.15), vec2(0.385 - pose, -0.16), 0.052, 0.043));
  float dHandL = length(q - vec2(-0.405 + pose, -0.215)) - 0.048;
  float dHandR = length(q - vec2(0.39 - pose, -0.195)) - 0.048;
  float dLegL = min(pdSeg(q, vec2(-0.085, -0.07), vec2(-0.105, -0.44), 0.082, 0.062),
                    pdSeg(q, vec2(-0.105, -0.44), vec2(-0.115, -0.78), 0.062, 0.048));
  float dLegR = min(pdSeg(q, vec2(0.085, -0.07), vec2(0.105, -0.44), 0.082, 0.062),
                    pdSeg(q, vec2(0.105, -0.44), vec2(0.115, -0.78), 0.062, 0.048));
  float dFootL = pdSeg(q, vec2(-0.115, -0.805), vec2(-0.185, -0.82), 0.040, 0.026);
  float dFootR = pdSeg(q, vec2(0.115, -0.805), vec2(0.185, -0.82), 0.040, 0.026);
  float d = pdSmin(dHead, dNeck, 0.03);
  d = pdSmin(d, dShoulders, 0.045);
  d = pdSmin(d, dChest, 0.05);
  d = pdSmin(d, dWaist, 0.05);
  d = pdSmin(d, dHips, 0.05);
  d = pdSmin(d, dArmL, 0.04);
  d = pdSmin(d, dArmR, 0.04);
  d = pdSmin(d, min(dHandL, dHandR), 0.03);
  d = pdSmin(d, min(dLegL, dLegR), 0.045);
  d = pdSmin(d, min(dFootL, dFootR), 0.03);

  // A ragged dissolving front climbs from the feet to the crown and speckled holes open across the body.
  vec2 seed = vec2(fract(PLAY * 11.73), fract(PLAY * 7.31)) * 23.0;
  float field = clamp((q.y + 0.86) / 1.72, 0.0, 1.0);
  float nBig = fbm(q * vec2(3.4, 2.7) + seed + vec2(0.0, p_dissolve * 1.7));
  float nFine = vnoise(q * 21.0 + seed * 1.3 + vec2(0.0, p_dissolve * 3.1));
  float rag = clamp(p_rag, 0.0, 1.0);
  float front = mix(-0.18, 1.42, p_dissolve);
  float cut = front + (nBig - 0.5) * (0.05 + 0.42 * rag) + (nFine - 0.5) * (0.02 + 0.20 * rag);
  float dCut = (cut - field) * 1.72;
  d = max(d, dCut);
  float speck = vnoise(q * 34.0 + seed * 2.1) * 0.6 + vnoise(q * 57.0 - seed * 1.7) * 0.4;
  d += p_dissolve * p_dissolve * (0.01 + 0.10 * rag) * (1.0 + 1.6 * speck);

  float body = fillw(d, 0.42);
  float innerRim = smoothstep(-0.085, -0.004, d);
  float cutGap = max(field - cut, 0.0);
  float frontBand = (1.0 - smoothstep(0.0, 0.24, cutGap)) * step(0.02, p_dissolve);
  float glowMix = clamp(max(innerRim * 0.45, frontBand * 0.85) * p_glow, 0.0, 1.0);

  float vert = smoothstep(-0.86, 0.86, q.y);
  float lit = clamp(0.14 + 0.48 * vert + 0.24 * smoothstep(-0.5, 0.5, -q.x * 0.8 + q.y), 0.0, 1.0);
  vec3 bodyRgb = mix(c1, c0, lit * 0.82);
  vec3 rgb = mix(bodyRgb, c2, glowMix);
  vec3 inkRgb = inked(rgb, d);

  float softFlag = step(0.2, EDGE);
  float quadSafe = 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  float spill = softFlag * EDGE * 0.55 * p_glow * halo(max(d, 0.0), 0.11) * quadSafe * (0.35 + 0.65 * p_dissolve);
  vec3 spillRgb = mix(c2, c1, 0.25);
  vec3 finalRgb = mix(spillRgb, inkRgb, body);
  float a = max(body, spill * (1.0 - body));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A soft ambient bloom behind the figure: a radial glow in soft styles, and in flat styles a clean ring halo so the
 * flat picture stays solid and linear. c0 is the hot centre, c1 the outer falloff and c2 the flat theme's ring.
 * `thin` shrinks the ring by its radius as the shape fades in flat themes.
 */
export const lightBloom = defineShape({
  name: 'person-bokeh-bloom',
  about: 'Ambient bloom behind the figure: radial glow in soft styles, ring halo in flat ones.',
  thin: 'radius',
  params: { radius: 0.85, power: 2.0, ring: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.001);
  float soft = step(0.2, EDGE);
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  float glowA = pow(x, p_power);
  float bandD = abs(r - rad * 0.62) - rad * p_ring;
  float ringA = fillw(bandD, 0.35);
  float a = mix(ringA, glowA, soft);
  vec3 softRgb = mix(c0, c1, smoothstep(0.0, rad, r));
  vec3 ringRgb = mix(c1, c2, smoothstep(rad * 0.54, rad * 0.7, r));
  vec3 rgb = mix(ringRgb, softRgb, soft);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
