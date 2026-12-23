// Procedural faceted boulder shape for earth/stone effects.
// WGSL-safe: fixed 6-step loop, no break/continue, no literal vec3 colours (c0/c1/c2 only).
import { defineShape } from '../core/define.ts';

/**
 * An irregular six-faceted stone boulder with a chiseled highlight ridge, shadowed underside, and surface fracture
 * lines. Painted with c0 (main stone face), c1 (shadow facet and cracks) and c2 (lit mineral ridge and bevels).
 */
export const boulder = defineShape({
  name: 'rock-boulder',
  about: 'A jagged six-faceted boulder shaded across c0 (body), c1 (shadow and cracks) and c2 (lit bevel ridge).',
  params: { seed: 0, jagged: 0.6, squash: 0.82, cracks: 0.65, glow: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float sq = max(p_squash, 0.6);
  vec2 q = vec2(uv.x, uv.y / sq);
  float sd = mod(p_seed, 17.0);
  float d = -1.5;
  float sec = 6.2831853 / 6.0;
  float jag = clamp(p_jagged, 0.1, 1.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi + 1.37, sd + 0.41));
    float h2 = hash21(vec2(fi + 7.91, sd + 2.73));
    float ang = fi * sec + (h1 - 0.5) * 0.58 * jag;
    float rad = 0.66 - 0.21 * jag * h2;
    vec2 n = vec2(cos(ang), sin(ang));
    float plane = dot(q, n) - rad;
    float k = mix(0.10, 0.038, jag);
    float h = clamp(0.5 + 0.5 * (plane - d) / k, 0.0, 1.0);
    d = mix(d, plane, h) + k * h * (1.0 - h);
  }
  float ang0 = atan(q.y, q.x);
  d += 0.024 * jag * sin(ang0 * 3.0 + sd * 3.14159);

  float softF = mix(0.018, 0.085, EDGE);
  // Two intersecting stone facet planes give a crisp chiseled 3D rock silhouette.
  float topFace = dot(q, vec2(-0.50, 0.86)) + 0.14 * jag * sin(q.x * 4.8 - q.y * 3.6 + sd * 2.3);
  float sideFace = dot(q, vec2(0.82, -0.57)) + 0.11 * jag * cos(q.x * 4.2 + q.y * 4.7 + sd * 1.7);

  // Three-tone chiseled planes: shadowed underside/side (c1), mid stone body (c0), crisp lit crown ridge (c2).
  float shadowMask = max(smoothstep(0.02 + softF, -0.14 - softF, topFace), smoothstep(0.16 - softF, 0.34 + softF, sideFace) * 0.85);
  vec3 col = mix(c0, c1, shadowMask);
  float hiCrown = smoothstep(0.18 - softF, 0.30 + softF, topFace);
  float rimBevel = smoothstep(-0.18, -0.02, d) * smoothstep(0.02, 0.24, topFace);
  float hiWeight = clamp(hiCrown * 0.82 + rimBevel * 0.44, 0.0, 0.92);
  // Crisp step on flat themes keeps contrasting primary/accent roles clean without muddy mid-blend.
  float hiClean = mix(step(0.38, hiWeight), hiWeight, EDGE);
  col = mix(col, c2, hiClean);

  // Chisel fracture line (c1) with a crisp caught-light bevel lip (c2).
  float wv = sin(q.x * 5.0 + q.y * 3.2 + sd * 4.1) + 0.45 * cos(q.y * 5.8 - q.x * 2.8 + sd * 1.9);
  float inside = (1.0 - smoothstep(-0.12, -0.02, d));
  float crack = (1.0 - smoothstep(0.045, 0.135, abs(wv))) * p_cracks * inside;
  float lip = (1.0 - smoothstep(0.03, 0.095, abs(wv - 0.16))) * p_cracks * inside;
  col = mix(col, c1, crack * 0.85);
  col = mix(col, c2, lip * 0.62);

  // Smooth subtle mineral rim light on soft themes only; flat themes stay crisp solid inked stone.
  float rimGlow = EDGE * 0.22 * p_glow * halo(max(d, 0.0), 0.09);
  float body = fill(d);
  float alpha = max(body, rimGlow);
  vec3 outCol = mix(mix(c0, c2, 0.5), inked(col, d), smoothstep(0.0, 0.65, body));
  return vec4(outCol, alpha);
}`,
});
