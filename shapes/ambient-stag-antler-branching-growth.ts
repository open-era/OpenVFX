// Custom shape for ambient.stag-antler-branching-growth: a noble front-facing bare stag head silhouette with bold
// leaf-shaped ears, sculpted cheekbones, crisp tapered muzzle, sleek heraldic bust neck, and warming brow pedicles.
import { defineShape } from '../core/define.ts';

/** Symmetrical bare stag head and neck silhouette whose brow pedicles light up as the first antler tines emerge. */
export const stagHead = defineShape({
  name: 'stag-head',
  about: 'A bare front-facing stag head silhouette with wide leaf-shaped ears and glowing brow pedicle buds.',
  params: { bud: 0.5, bloom: 0.6 },
  glsl: `float sdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 q = vec2(abs(uv.x), uv.y);

  // Sleek sculpted heraldic stag bust: tapered collar point at bottom, clean slender neck, sculpted cheekbones & muzzle.
  float chestT = smoothstep(-0.56, -0.26, q.y);
  float dChest = sdCap(q, vec2(0.0, -0.56), vec2(0.0, -0.24), mix(0.055, 0.19, chestT));
  float dNeck = sdCap(q, vec2(0.0, -0.34), vec2(0.0, -0.02), mix(0.155, 0.135, smoothstep(-0.34, -0.02, q.y)));
  float dSkull = sdCap(q, vec2(0.0, -0.02), vec2(0.0, 0.22), mix(0.22, 0.195, smoothstep(-0.02, 0.22, q.y)));
  float dCheek = sdCap(q, vec2(0.09, 0.04), vec2(0.18, 0.14), 0.095);
  float dMuzzle = sdCap(q, vec2(0.0, -0.24), vec2(0.0, 0.02), mix(0.078, 0.165, smoothstep(-0.24, 0.02, q.y)));

  // Bold leaf-shaped stag ears sweeping out horizontally-upward cleanly below the antler pedicles.
  vec2 earA = vec2(0.18, 0.13);
  vec2 earB = vec2(0.60, 0.25);
  vec2 earDir = earB - earA;
  float earT = clamp(dot(q - earA, earDir) / max(dot(earDir, earDir), 1e-5), 0.0, 1.0);
  float earRad = mix(0.082, 0.018, pow(earT, 0.9)) * (0.76 + 0.52 * sin(earT * 3.14159));
  float dEar = sdCap(q, earA, earB, earRad);

  // Twin subtle brow pedicle nubs where the main antler beams sprout.
  float dPed = length(q - vec2(0.14, 0.28)) - 0.056;

  float dHead = smin(dSkull, dMuzzle, 0.075);
  dHead = smin(dHead, dCheek, 0.075);
  dHead = smin(dHead, dNeck, 0.07);
  dHead = smin(dHead, dChest, 0.075);
  dHead = smin(dHead, dPed, 0.045);
  float d = min(dHead, dEar);

  // Sculptural inner rim light along nose bridge, jaw edge, and inner ear cup (c1), plus glowing brow pedicles (c2).
  float ridge = (1.0 - smoothstep(0.0, 0.058, abs(q.x - 0.015))) * smoothstep(-0.22, 0.20, q.y) * (1.0 - smoothstep(0.18, 0.26, q.y));
  float earCup = (1.0 - smoothstep(-0.01, 0.02, dEar)) * smoothstep(0.24, 0.48, q.x) * 0.72;
  float edgeRim = smoothstep(-0.085, -0.01, d) * smoothstep(-0.40, 0.30, q.y);
  float pedGlow = (1.0 - smoothstep(0.028, 0.095, length(q - vec2(0.14, 0.28)))) * clamp(p_bud, 0.0, 1.5);
  float eyeSpot = 1.0 - smoothstep(0.024, 0.04, length(q - vec2(0.14, 0.055)));

  // Paint roles: c0 sculpted stag silhouette (secondary), c1 brow/ridge/ear rim highlights (primary), c2 pedicle glow (accent).
  vec3 col = mix(c0, c1, clamp(edgeRim * 0.42 + ridge * 0.48 + earCup * 0.56, 0.0, 0.86));
  col = mix(col, c2, clamp(pedGlow * 0.92 + eyeSpot * 0.62, 0.0, 0.95));

  float body = fillw(d, 0.2);
  float pedHalo = EDGE * 0.48 * p_bloom * clamp(p_bud, 0.0, 1.4) * halo(max(dPed, 0.0), 0.12);
  float rimHalo = EDGE * 0.28 * p_bloom * halo(max(d, 0.0), 0.09);
  float alpha = mix(max(body, max(pedHalo, rimHalo)), body, flatMode);
  return vec4(inked(col, d), alpha);
}`,
});
