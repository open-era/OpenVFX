// Shapes for a stormy hilltop where lightning flashes reveal a monster silhouette.
// All WGSL-portable: bounded loops, no break/continue, no literal colour vectors.
import { defineShape } from '../core/define.ts';

/**
 * A bank of storm clouds filling the sky behind the hill, its wavy underside hanging low over the
 * crest. It stays dark at rest and lights up around the strike when the flash burns.
 * c0 is the cloud body in shadow (secondary), c1 the lit storm sky (primary), c2 the electric glare (accent).
 */
export const stormSky = defineShape({
  name: 'lightning-monster-sky',
  about: 'A bank of storm clouds behind the hill that flashes open around a lightning strike.',
  params: { focus: 0, flash: 0, seed: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = fract(p_seed * 7.31);
  float n = fbm(vec2(uv.x * 1.9 + sd * 3.0, uv.y * 2.1 + 0.5));
  float n2 = vnoise(vec2(uv.x * 4.7 - sd * 2.0, uv.y * 4.1 + 1.3));
  float topEdge = 0.82 + 0.06 * sin(uv.x * 3.3 + sd * 6.28) + 0.05 * sin(uv.x * 6.7 - 1.4) + 0.06 * (n2 - 0.5);
  float bottomEdge = -0.56 + 0.13 * sin(uv.x * 2.6 + sd * 6.28) + 0.26 * (n - 0.5) + 0.06 * sin(uv.x * 5.3 + 1.1);
  float sideEdge = 0.86 + 0.09 * (vnoise(vec2(uv.y * 4.5 + sd, 2.3)) - 0.5) + 0.03 * sin(uv.y * 5.0 + sd * 3.0);
  float d = max(uv.y - topEdge, max(bottomEdge - uv.y, abs(uv.x) - sideEdge));
  float cloud = fillw(d, 0.5);
  vec2 e = vec2((uv.x - p_focus) * 0.95, (uv.y - 0.22) * 0.8);
  float glow = exp(-dot(e, e) * 2.6 / max(p_spread, 0.3));
  float fl = clamp(p_flash, 0.0, 1.5);
  float lit = clamp(fl * (0.2 + 1.1 * glow), 0.0, 1.0);
  float billow = 0.55 + 0.45 * n + 0.2 * (n2 - 0.5);
  vec3 base = c0 * (0.42 + 0.34 * billow);
  vec3 bright = mix(c1, c2, smoothstep(0.22, 0.85, glow));
  bright = mix(bright, c1 * (0.75 + 0.5 * billow), 0.35 * (1.0 - glow));
  vec3 col = mix(base, bright, lit);
  float rim = (1.0 - smoothstep(0.0, 0.16, abs(d))) * lit;
  col = mix(col, c2, rim * 0.65);
  col += c2 * lit * glow * 0.25;
  return vec4(inked(col, d), cloud);
}`,
});

/**
 * A slanted glowing beast eye that blazes open with the flash.
 * c0 is the hot centre (core), c1 the coloured corona (accent).
 */
export const beastEye = defineShape({
  name: 'lightning-monster-eye',
  about: 'A slanted glowing beast eye that blazes open with the lightning flash.',
  params: { glow: 0, slant: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_slant), sn = sin(p_slant);
  vec2 r = vec2(uv.x * cs + uv.y * sn, -uv.x * sn + uv.y * cs);
  r.x /= 0.86;
  float lid = 1.0 - r.x * r.x;
  float d = max(abs(r.y) * 1.55 - lid * 0.42, abs(r.x) - 1.0) * 1.9;
  float level = clamp(p_glow, 0.0, 1.2);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float on = mix(step(0.22, level), clamp(level * 1.2, 0.0, 1.0), soft);
  float core = fillw(d, 0.28);
  float edgeFade = (1.0 - smoothstep(0.66, 0.94, max(abs(uv.x), abs(uv.y))));
  float bloom = EDGE * halo(max(d, 0.0), 0.65) * 0.7 * level * edgeFade;
  vec3 col = mix(c1, c0, fillw(d + 0.16, 0.14));
  return vec4(col, clamp(core * on + bloom, 0.0, 1.0));
}`,
});

/**
 * A pool of lightning light washed across the ground around the foot of the hill.
 * c0 is the outer wash (accent), c1 the hot centre (primary).
 */
export const groundFlash = defineShape({
  name: 'lightning-monster-ground',
  about: 'A pool of lightning light washed across the ground beneath the hill.',
  params: { glow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.93;
  float level = clamp(p_glow, 0.0, 1.3);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float body = fillw(d, 1.0);
  float fall = pow(clamp(1.0 - r, 0.0, 1.0), 1.5);
  float aSoft = level * (0.62 * body * (0.35 + 0.65 * fall) + 0.34 * halo(max(r - 0.72, 0.0), 0.42)) * 0.92;
  float aFlat = step(0.25, level) * body * 0.92;
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.9, r));
  return vec4(inked(col, d), clamp(mix(aFlat, aSoft, soft), 0.0, 1.0));
}`,
});
