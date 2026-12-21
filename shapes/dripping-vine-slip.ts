// Shapes for a wet vine slipping down a pole: a shaded wooden post and a ground puddle with expanding ripples.
import { defineShape } from '../core/define.ts';

/** A weathered wooden pole drawn as a round post with a rounded cap, vertical grain and a gloss streak. */
export const polePost = defineShape({
  name: 'pole-post',
  about: 'A round wooden pole with a rounded top, vertical grain, shaded edges and a gloss highlight.',
  params: { seed: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Rounded post silhouette kept inside the quad, with a slight footing flare at the base.
  float footT = clamp((-uv.y - 0.70) / 0.16, 0.0, 1.0);
  vec2 p = vec2(uv.x / (1.0 + 0.05 * footT * footT), uv.y);
  float corner = 0.09;
  vec2 q = abs(p) - vec2(0.88 - corner, 0.86 - corner);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  // Cylinder normal across the post, lit from the upper left.
  float nx = clamp(uv.x / 0.88, -1.0, 1.0);
  float nz = sqrt(max(1.0 - nx * nx, 0.0));
  float lit = smoothstep(-0.85, 0.80, nx * (-0.60) + nz * 0.58);
  vec3 col = c0 * mix(0.50, 1.0, lit);
  // Vertical wood grain: stretched noise bands plus a finer pore streak.
  float gn = vnoise(vec2(uv.x * 6.0 + p_seed * 3.1, uv.y * 1.9 + p_seed));
  float gn2 = vnoise(vec2(uv.x * 14.0 - p_seed, uv.y * 4.6 + p_seed * 2.0));
  float grain = smoothstep(0.46, 0.80, gn * 0.68 + gn2 * 0.32);
  col = mix(col, c1 * mix(0.55, 1.0, lit), grain * 0.24 * nz);
  // Narrow gloss streak down the lit side.
  float gloss = pow(max(nx * (-0.34) + nz * 0.94, 0.0), 12.0);
  col = mix(col, c2, gloss * 0.50 * p_gloss * (1.0 - 0.55 * footT));
  // Silhouette darkening and a shaded lip under the cap.
  col *= mix(0.52, 1.0, nz);
  col *= 1.0 - 0.34 * smoothstep(0.68, 0.86, uv.y);
  return vec4(col, fill(d));
}`,
});

/** A wet ground puddle around the pole base: wavy shoreline, contact stain, gloss sheen and expanding ripples. */
export const groundPuddle = defineShape({
  name: 'ground-puddle',
  about: 'A puddle on the floor with a wavy shoreline, a dark stain at its centre, a sheen and three expanding ripple rings.',
  params: { ripple: 0, seed: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float rim = 0.80 + 0.050 * sin(2.0 * ang + p_seed) + 0.040 * sin(3.0 * ang - 1.7 * p_seed)
    + 0.026 * sin(5.0 * ang + 0.8 * p_seed + 0.6) + 0.014 * sin(8.0 * ang + 2.1 * p_seed);
  float rad = length(uv);
  float d = rad - rim;
  float inner = clamp(rad / max(rim, 1e-3), 0.0, 1.0);
  // Deeper wet tone toward the rim, lighter water in the middle.
  vec3 col = mix(c0, c2, 0.22 + 0.58 * smoothstep(0.12, 1.0, inner));
  // Contact stain right under the pole.
  col *= mix(0.72, 1.0, smoothstep(0.10, 0.29, rad));
  // Glossy highlight on the upper left of the water.
  vec2 hp = (uv - vec2(-0.26, 0.20)) / vec2(0.30, 0.15);
  float sheen = (1.0 - smoothstep(0.45, 1.05, length(hp))) * (1.0 - smoothstep(0.60, 0.88, inner));
  col = mix(col, c1, sheen * 0.60 * p_gloss);
  // Three ripple rings spreading outward from the pole, fading as they reach the shore.
  float rings = 0.0;
  for (int k = 0; k < 3; k++) {
    float ph = fract(p_ripple + float(k) / 3.0 + p_seed * 0.27);
    float rr = 0.10 + ph * (rim - 0.14);
    float bw = 0.030 * (1.0 - 0.48 * ph);
    float band = max(abs(rad - rr) - bw, 0.0);
    float ringA = (1.0 - smoothstep(0.0, 0.026, band)) * sin(3.14159 * ph) * (1.0 - smoothstep(0.74, 0.97, inner));
    rings = max(rings, ringA);
  }
  col = mix(col, c1, rings * 0.90);
  return vec4(col, fill(d));
}`,
});
