import { defineShape } from '../core/define.ts';

// A wind-rippled drift of sand and the iridescent light patches that slide across it.
// Both shapes share one footprint so the rainbow patches always lie on the sand drift.

const DUNE_GLSL = `float duneEdge(vec2 q, float ph, float tilt) {
  vec2 dir = vec2(cos(tilt), sin(tilt));
  float wob = vnoise(q * 1.25 + ph * 17.0);
  float fine = vnoise(q * 3.4 + vec2(5.7, 2.3) + ph * 9.0);
  float lobe = 0.72 + 0.17 * wob + 0.05 * fine;
  float shape = length(q * vec2(0.82, 1.06));
  return shape + 0.09 * sin(3.0 * atan(q.y, q.x) + ph * 12.0) * length(q) - lobe;
}
float joinPatches(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - k * h * h * 0.25;
}
vec3 hueCycle(float t, vec3 a, vec3 b, vec3 c) {
  float x = fract(t) * 3.0;
  if (x < 1.0) return mix(a, b, x);
  if (x < 2.0) return mix(b, c, x - 1.0);
  return mix(c, a, x - 2.0);
}`;

export const sandBed = defineShape({
  name: 'sand-bed',
  about: 'A low drift of wind-rippled sand with glinting grains lying on the ground.',
  params: { ripple: 0.55, phase: 0, tilt: 0.4, tint: 0.5 },
  glsl: `${DUNE_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 dir = vec2(cos(p_tilt), sin(p_tilt));
  float coord = dot(q, dir);
  float cross = dot(q, vec2(-dir.y, dir.x));
  float fine = vnoise(q * 3.4 + vec2(5.7, 2.3) + p_phase * 9.0);
  float dune = duneEdge(q, p_phase, p_tilt);
  // Wind ripples run across the dune with a gentle meander, catching a low raking light.
  float meander = 1.15 * vnoise(vec2(coord * 0.85, cross * 1.2) + p_phase * 7.0) + 0.45 * fine;
  float wave = sin(coord * 7.5 + meander * 4.6 + 0.5 * cross);
  float crest = smoothstep(-0.55, 0.85, wave);
  float depth = mix(0.48, crest, clamp(p_ripple, 0.0, 1.0));
  // Grain grit: tiny sand specks catch a little light along the crests.
  float grit = hash21(floor(q * 42.0 + p_phase * 11.0));
  float glint = step(0.93, grit) * (0.35 + 0.65 * crest);
  vec3 sand = mix(c1, c0, clamp(0.08 + 0.78 * depth + 0.16 * (fine - 0.5), 0.0, 1.0));
  sand = mix(sand, c2, 0.10 * crest * crest * p_ripple + 0.06 * fine * fine);
  sand *= p_tint * (0.66 + 0.34 * smoothstep(-0.55, 0.0, dune));
  sand = clamp(mix(sand, c0, glint * 0.55), 0.0, 1.0);
  vec3 body = EDGE > 0.2 ? sand : floor(sand * 5.0 + 0.5) / 5.0;
  float soft = max(0.03, 0.16 * (1.0 - 0.35 * p_ripple));
  float a = EDGE > 0.2 ? 1.0 - smoothstep(-soft, soft * 0.35, dune) : fillw(dune, 0.4);
  return vec4(inked(body, dune), a);
}`,
});

export const sandPrisms = defineShape({
  name: 'sand-prisms',
  about: 'Drifting spectral light patches over the sand: an iridescent body and warm caustic veins.',
  params: {
    count: 4, size: 0.30, spread: 0.55, drift: 0.16, bands: 1.6, flow: 2, warp: 0.42,
    mode: 0, phase: 0.3, sandPhase: 0.1, sandTilt: 0.4,
  },
  glsl: `${DUNE_GLSL}
vec4 shape(vec2 uv) {
  float turn = 6.2831853;
  float u = U;
  vec2 ct = vec2(cos(turn * u), sin(turn * u));
  vec2 q = uv * vec2(ASPECT, 1.0);
  float d = 4.0;
  float seedBase = p_phase * 53.0;
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    float on = step(n + 0.5, p_count);
    float h1 = hash21(vec2(n * 1.7 + 1.0, seedBase + 0.9));
    float h2 = hash21(vec2(n * 2.3 + 4.0, seedBase + 5.1));
    float h3 = hash21(vec2(n * 3.1 + 9.0, seedBase + 8.3));
    float phase = (h1 + n * 0.37) * turn;
    float f = fract((n + 0.31 + 0.55 * p_phase) / max(1.0, p_count));
    float ang = n * 2.39996 + p_phase * turn + h2 * 0.8;
    float ring = p_spread * sqrt(f);
    vec2 base = vec2(cos(ang), sin(ang) * 0.72) * ring;
    // Each patch glides in a slow closed path so the loop meets itself with no seam.
    vec2 slide = vec2(sin(turn * u + phase), 0.55 * cos(turn * u + phase + 0.8)) * p_drift * (0.65 + 0.5 * h3);
    vec2 c = base + slide;
    float r = p_size * (0.82 + 0.32 * h2) * (0.90 + 0.12 * sin(turn * u + phase * 1.7));
    vec2 v = q - c;
    vec2 ns = v * (2.4 / max(0.12, p_size)) + vec2(h1 * 9.0, h2 * 5.0) + ct * 0.4;
    v += p_warp * (vec2(vnoise(ns), vnoise(ns + vec2(3.7, 1.9))) - 0.5) * r * 0.85;
    float body = length(v * vec2(0.94, 1.0)) - r;
    vec2 ldir = vec2(cos(phase * 1.3), sin(phase * 1.3));
    float lobe = length(v - ldir * 0.60 * r) - 0.56 * r;
    float blob = joinPatches(body, lobe, 0.40 * r + 0.001);
    d = mix(d, joinPatches(d, blob, 0.34 * r + 0.001), on);
  }
  float dune = duneEdge(q, p_sandPhase, p_sandTilt);
  float duneMask = EDGE > 0.2 ? 1.0 - smoothstep(-0.05, 0.02, dune) : fillw(dune, 0.4);
  float soft = max(0.035, 0.18 * p_size);
  float cover = EDGE > 0.2 ? 1.0 - smoothstep(-soft, soft * 0.25, d) : fillw(d, 0.35);
  cover *= duneMask;
  float inner = clamp(-d / max(0.04, p_size * 1.1), 0.0, 1.0);
  float flatStyle = step(EDGE, 0.2);
  float dAng = p_phase * turn + 0.9;
  vec2 ddir = vec2(cos(dAng), sin(dAng));
  float phi = fract(dot(q, ddir) * p_bands * 1.15 + u * p_flow + 0.18 * vnoise(q * 2.0 + ct * 0.45 + p_phase * 6.0));
  float phi2 = fract(dot(q, ddir) * p_bands * 2.1 - u * p_flow + 0.31 + 0.20 * vnoise(q * 2.6 - ct * 0.4 + p_phase * 3.0));
  if (p_mode < 0.5) {
    float phiQ = mix(phi, floor(phi * 3.0) / 3.0, flatStyle);
    vec3 col = hueCycle(phiQ, c0, c1, c2);
    float heart = smoothstep(0.0, 0.9, inner);
    float sheen = 0.84 + 0.22 * heart + 0.08 * sin(dot(q, vec2(0.8, -0.6)) * 5.0 + turn * u * 2.0);
    col = clamp(col * sheen, 0.0, 1.0);
    float cov = cover * (EDGE > 0.2 ? 0.78 + 0.22 * smoothstep(0.02, 0.55, inner) : 1.0);
    return vec4(col, cov);
  }
  // Warm caustic veins: thin noise contours that slide and breathe inside the patches.
  float rn = 1.0 - abs(2.0 * vnoise(q * 2.7 + ct * 0.55 + p_phase * 9.0 + vec2(0.0, 2.1)) - 1.0);
  float rn2 = 1.0 - abs(2.0 * vnoise(q * 4.6 - ct * 0.4 + p_phase * 4.0 + vec2(4.3, 0.7)) - 1.0);
  float veins = clamp(smoothstep(0.86, 0.97, rn) * 0.85 + smoothstep(0.88, 0.98, rn2) * 0.4, 0.0, 1.0);
  float fil = EDGE > 0.2 ? veins : step(0.87, rn);
  float phi2Q = mix(phi2, floor(phi2 * 3.0) / 3.0, flatStyle);
  vec3 vcol = clamp(hueCycle(phi2Q, c0, c1, c2) * (0.82 + 0.20 * veins), 0.0, 1.0);
  return vec4(vcol, cover * fil);
}`,
});
