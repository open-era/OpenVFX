import { defineShape } from '../core/define.ts';

const PETAL_METRIC = `
float petalHalfW(float t, float wid) {
  float s = sin(3.14159265 * pow(clamp(t, 0.0, 1.0), 1.16));
  return wid * pow(max(s, 0.0), 0.54) * (0.72 + 0.28 * clamp(t, 0.0, 1.0));
}
float petalDistance(vec2 uv, float petals, float spin, float sway, float seed, float width, float curl, out vec2 q, out float u, out float across, out float len) {
  float tau = 6.2831853;
  float n = max(3.0, floor(petals + 0.5));
  float sector = tau / n;
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - spin - 0.055 * sway * sin(tau * U + seed * tau);
  float cell = floor(ang / sector + 0.5);
  float f = ang - sector * cell;
  q = vec2(r * cos(f), r * sin(f));
  float idx = mod(cell, n);
  len = 0.9 * (0.85 + 0.15 * hash21(vec2(idx, seed * 17.3)));
  float wid = len * width * (0.9 + 0.14 * hash21(vec2(idx + 3.1, seed * 9.7)));
  float bend = curl * sin(idx * 2.3 + seed * 6.2831853) * (0.35 + 0.65 * hash21(vec2(idx + 7.7, seed * 4.1)));
  float t = q.x / len;
  u = clamp(t, 0.0, 1.0);
  q.y -= bend * len * t * t;
  float hw = petalHalfW(u, wid);
  float dx = max(q.x - len, -q.x);
  float dy = abs(q.y) - hw;
  across = clamp(q.y / max(hw, 0.002), -1.0, 1.0);
  return length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
}
`;

/** The body of one free satin flower: separated cupped petals with soft creases and a shaded satin nap. */
export const satinPetals = defineShape({
  name: 'petal-satin-sheen-petals',
  about: 'Free satin flower petals radiating from a heart, gently curled and creased so highlights glide over them.',
  params: { petals: 6, width: 0.44, fold: 0.34, curl: 0.16, spin: 0, sway: 0.45, seed: 0 },
  glsl: `${PETAL_METRIC}
vec4 shape(vec2 uv) {
  vec2 q;
  float u;
  float across;
  float len;
  float d = petalDistance(uv, p_petals, p_spin, p_sway, p_seed, p_width, p_curl, q, u, across, len);
  // Cupped volume: one flank lit and one flank shaded, with a soft satin nap along the crease.
  float cup = 1.0 - p_fold * across * across;
  float crease = cos(across * (3.4 + 2.4 * p_fold) + 1.4 * p_seed + u * 2.2);
  float flank = 0.84 + 0.16 * clamp(across, -1.0, 1.0);
  float shade = clamp((0.52 + 0.48 * cup + 0.05 * p_fold * crease) * flank, 0.26, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.02, 0.95, u + 0.1 * across * across));
  float rim = smoothstep(0.58, 1.0, abs(across));
  body = mix(body, c2, 0.34 * rim * (0.3 + 0.7 * u) + 0.16 * smoothstep(0.74, 1.0, u));
  float lit = (1.0 - smoothstep(0.04, 0.52, abs(across - 0.34 + 0.08 * sin(u * 4.6 + p_seed * 6.2831853)))) * (0.25 + 0.75 * u);
  body = mix(body, c2, 0.36 * lit);
  return vec4(inked(body * shade, d), fill(d));
}`,
});

/** Soft shifting satin highlights that travel out along each free petal, riding the petal's curved nap. */
export const petalSheen = defineShape({
  name: 'petal-satin-sheen-highlights',
  about: 'Soft bands of satin light travelling along free petals, shifting tone from one flank to the crest.',
  params: { petals: 6, width: 0.44, curl: 0.16, bands: 2, slant: 0.16, sheen: 0.55, travel: 0, spin: 0, sway: 0.45, seed: 0 },
  glsl: `${PETAL_METRIC}
vec4 shape(vec2 uv) {
  vec2 q;
  float u;
  float across;
  float len;
  float d = petalDistance(uv, p_petals, p_spin, p_sway, p_seed, p_width, p_curl, q, u, across, len);
  float phase = 6.2831853 * (p_bands * u - p_travel + p_slant * across * 0.55 + p_seed);
  float wave = 0.5 + 0.5 * cos(phase);
  float band = smoothstep(1.0 - 0.9 * p_sheen, 1.0, wave);
  float halo = smoothstep(0.12, 1.0, wave);
  float gloss = 0.58 + 0.42 * cos(across * 1.9 + 0.7);
  float glowAmt = clamp((band + 0.26 * halo) * gloss, 0.0, 1.0);
  vec3 tint = mix(c2, c1, smoothstep(0.1, 0.9, wave));
  tint = mix(tint, c0, smoothstep(0.38, 1.0, wave) * (0.45 + 0.55 * gloss));
  if (EDGE < 0.2) glowAmt = step(0.26, glowAmt);
  return vec4(tint, glowAmt * fill(d));
}`,
});
