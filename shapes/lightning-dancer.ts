// Shapes for a storm cloud bank that flashes from within and picks out a dancer silhouette.
// All WGSL-portable: bounded expressions, no break/continue, no literal colour vectors.
import { defineShape } from '../core/define.ts';

/**
 * A wide bank of storm clouds spanning the sky behind the dancer. It stays dark and heavy at rest,
 * and a light inside the cloud spreads around the strike point when the flash burns.
 * c0 is the shaded cloud body (secondary), c1 the lit cloud body (primary), c2 the electric glare (accent).
 */
export const stormBank = defineShape({
  name: 'lightning-dancer-bank',
  about: 'A bank of storm clouds that lights up from within around a point when lightning flashes inside it.',
  params: { focus: 0, flash: 0, seed: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = fract(p_seed * 7.31);
  float n = fbm(vec2(uv.x * 1.5 + sd * 3.0, uv.y * 1.7 + 0.5));
  float n2 = vnoise(vec2(uv.x * 4.1 - sd * 2.0, uv.y * 3.7 + 1.3));
  float lobes = 0.17 * sin(uv.x * 2.2 + sd * 6.28 + 0.8) + 0.09 * sin(uv.x * 4.4 - 0.7 + sd * 2.1);
  float topEdge = 0.66 + 0.1 * sin(uv.x * 2.2 + sd * 6.28) + 0.06 * sin(uv.x * 4.7 + 0.4) + 0.22 * (n - 0.5) + 0.06 * (n2 - 0.5);
  float lowEdge = -0.32 + lobes + 0.34 * (n - 0.47) + 0.07 * sin(uv.x * 6.0 + 1.1) + 0.05 * (n2 - 0.5);
  float sideEdge = 0.82 + 0.14 * (vnoise(vec2(uv.y * 3.2 + sd, 2.3)) - 0.5) - 0.14 * uv.y * uv.y + 0.05 * sin(uv.y * 4.4 + sd * 3.0);
  float d = max(uv.y - topEdge, max(lowEdge - uv.y, abs(uv.x) - sideEdge));
  float cloud = fillw(d, 0.5);
  vec2 e = vec2((uv.x - p_focus) * 0.94, (uv.y + 0.04) * 0.78);
  float glow = exp(-dot(e, e) * 2.5 / max(p_spread, 0.28));
  float vein = fbm(vec2(uv.x * 5.4 + sd * 2.0, uv.y * 5.1 + 1.7));
  float core = smoothstep(0.48, 0.92, glow + 0.24 * (vein - 0.5));
  float fl = clamp(p_flash, 0.0, 1.5);
  float lit = clamp(fl * (0.15 + 1.08 * glow + 0.3 * (vein - 0.5) * glow), 0.0, 1.0);
  float billow = 0.55 + 0.45 * n + 0.2 * (n2 - 0.5);
  vec3 base = c0 * (0.42 + 0.32 * billow);
  vec3 bright = mix(c1, c2, core);
  bright = mix(bright, c1 * (0.72 + 0.5 * billow), 0.34 * (1.0 - glow));
  vec3 col = mix(base, bright, lit);
  float rim = (1.0 - smoothstep(0.0, 0.16, abs(d))) * lit;
  col = mix(col, c2, rim * 0.62);
  col += c2 * lit * glow * 0.2;
  return vec4(inked(col, d), cloud);
}`,
});

/**
 * A dark cast shadow on the floor, stretched from the dancer's feet toward the viewer.
 * Soft over a dark studio floor, a hard flat shape in the flat themes.
 */
export const castShadow = defineShape({
  name: 'lightning-dancer-shadow',
  about: 'A dark cast shadow lying on the floor, stretched away from the dancer feet.',
  params: { level: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float body = fillw(d, 1.0);
  float fall = pow(clamp(1.0 - r, 0.0, 1.0), 1.25);
  float lv = clamp(p_level, 0.0, 1.4);
  float aSoft = (0.46 + 0.36 * lv) * body * (0.35 + 0.65 * fall);
  float aFlat = body;
  return vec4(c0, mix(aFlat, aSoft, soft));
}`,
});

/**
 * A billowing cloud lobe that flashes from inside around its own centre. Used as the ordinary fallback
 * of the volumetric cloud boxes, and on its own in flat views.
 * c0 is the shaded cloud body (secondary), c1 the lit cloud body (primary), c2 the electric glare (accent).
 */
export const stormPuff = defineShape({
  name: 'lightning-dancer-puff',
  about: 'A rolling cloud lobe that lights up from within around its centre when lightning flashes.',
  params: { flash: 0, seed: 0, focus: 0, spread: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = fract(p_seed * 5.17);
  vec2 q = uv * 1.04;
  float n = fbm(q * 2.0 + vec2(19.0 * sd, 3.1));
  float n2 = vnoise(q * 4.6 + vec2(4.3, 11.7 * sd));
  float r = length(q * vec2(0.95, 1.08));
  float d = r - 0.7 - 0.26 * (n - 0.47) - 0.06 * (n2 - 0.5);
  float fl = clamp(p_flash, 0.0, 1.6);
  float billow = 0.5 + 0.5 * n + 0.2 * (n2 - 0.5);
  vec2 f = q - vec2(p_focus, -0.05);
  float glow = exp(-dot(f, f) * 3.0 / max(p_spread, 0.25));
  float lit = clamp(fl * (0.15 + 1.12 * glow), 0.0, 1.0);
  vec3 base = c0 * (0.55 + 0.33 * billow);
  vec3 bright = mix(c1, c2, smoothstep(0.16, 0.86, glow));
  bright = mix(bright, c1 * (0.78 + 0.46 * billow), 0.3 * (1.0 - glow));
  vec3 col = mix(base, bright, lit);
  float rim = (1.0 - smoothstep(0.0, 0.14, abs(d))) * lit;
  col = mix(col, c2, rim * 0.58);
  col += c2 * lit * glow * 0.2;
  return vec4(inked(col, d), fillw(d, 0.92));
}`,
});

/**
 * A pool of lightning light washed across the ground around the dancer's feet.
 * c0 is the outer wash (accent), c1 the hot centre (primary).
 */
export const floorWash = defineShape({
  name: 'lightning-dancer-floor',
  about: 'A pool of lightning light washed over the floor around the dancer.',
  params: { level: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.94;
  float lv = clamp(p_level, 0.0, 1.4);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float body = fillw(d, 1.0);
  float fall = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
  float aSoft = lv * (0.58 * body * (0.3 + 0.7 * fall) + 0.34 * halo(max(r - 0.66, 0.0), 0.44)) * 0.92;
  float aFlat = step(0.2, lv) * body * 0.92;
  float a = mix(aFlat, aSoft, soft);
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.85, 1.0 - r));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
