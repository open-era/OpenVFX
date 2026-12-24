// Shapes for the still-water reef mirror (water.reef-mirror): the glowing fronds, their inverted image on the glass
// surface and the wavelets and glints that cross that surface.
import { defineShape } from '../core/define.ts';

/** One coral branch segment: signed distance, bead highlight, tip glow and position along it. */
const CORAL = `
vec4 coralSeg(vec2 q, vec2 a, vec2 b, float w, float flow, float count) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  float l2 = max(dot(ba, ba), 1e-5);
  float h = clamp(dot(pa, ba) / l2, 0.0, 1.0);
  float d = length(pa - ba * h) - w;
  float g = 0.5 + 0.5 * cos(h * count * 6.2831853 - flow);
  return vec4(d, pow(g, 5.0), h, sqrt(l2));
}
// A cluster of four branching coral fronds rooted at uv.y = -0.95: min distance, bead light and tip light.
vec4 coralGarden(vec2 uv, float seed, float phase, float sway, float reach, float spread, float density, float thick) {
  float dMin = 2.0;
  float bead = 0.0;
  float tip = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 1.7 + 1.0, seed * 13.0 + 2.0));
    float h2 = hash21(vec2(fi * 2.3 + 5.0, seed * 17.0 + 7.0));
    float h3 = hash21(vec2(fi * 3.1 + 9.0, seed * 11.0 + 4.0));
    float bx = mix(-0.48, 0.48, (fi + 0.5) * 0.25 + (h1 - 0.5) * 0.08) * spread;
    float top = -0.95 + 1.8 * reach * mix(0.52, 1.0, h2);
    float lean = (h3 - 0.5) * 0.48;
    float wob = sin(phase + fi * 1.7 + seed * 6.0) * 0.04 * sway;
    vec2 a0 = vec2(bx, -0.95);
    vec2 a1 = vec2(bx + lean * 0.42 + wob * 0.45, mix(-0.95, top, 0.56));
    vec2 a2 = vec2(bx + lean + wob * 1.5, top);
    float sgn = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
    vec2 m1 = mix(a0, a1, 0.52);
    vec2 e1 = m1 + vec2(sgn * (0.26 + 0.08 * h1), 0.30 * reach * (0.4 + 0.5 * h3));
    vec2 m2 = mix(a1, a2, 0.46);
    vec2 e2 = m2 + vec2(-sgn * (0.22 + 0.08 * h2), 0.22 * reach * (0.5 + 0.4 * h1));
    float w = 0.046 * (0.85 + 0.35 * h1) * thick;
    vec4 s0 = coralSeg(uv, a0, a1, w, phase * 2.0 + fi, 1.6 * density);
    vec4 s1 = coralSeg(uv, a1, a2, w * 0.8, phase * 2.0 + fi + 1.3, 1.5 * density);
    vec4 s2 = coralSeg(uv, m1, e1, w * 0.62, phase * 2.0 + fi + 0.6, 1.9 * density);
    vec4 s3 = coralSeg(uv, m2, e2, w * 0.56, phase * 2.0 + fi + 2.1, 1.8 * density);
    dMin = min(min(dMin, min(s0.x, s1.x)), min(s2.x, s3.x));
    bead = max(bead, max(max(s0.y * (1.0 - smoothstep(0.0, 0.055, s0.x)), s1.y * (1.0 - smoothstep(0.0, 0.055, s1.x))),
      max(s2.y * (1.0 - smoothstep(0.0, 0.05, s2.x)), s3.y * (1.0 - smoothstep(0.0, 0.05, s3.x)))));
    tip = max(tip, max(smoothstep(0.8, 1.0, s1.z), max(0.85 * smoothstep(0.74, 1.0, s2.z), 0.85 * smoothstep(0.74, 1.0, s3.z))));
  }
  return vec4(dMin, bead, tip, 0.0);
}
vec3 coralColor(vec4 g) {
  vec3 col = mix(c0, c1, clamp(0.2 + 0.55 * g.z, 0.0, 1.0));
  return mix(col, c2, clamp(0.52 * g.y + 0.24 * g.z, 0.0, 1.0));
}
`;

/** The upright glowing coral fronds that rise over the surface. */
export const reefGarden = defineShape({
  name: 'reef-mirror-garden',
  about: 'A cluster of glowing branching coral fronds with beaded polyps, rooted at the bottom of the quad.',
  params: { seed: 0, phase: 0, sway: 1, reach: 1, spread: 1, density: 1, thick: 1 },
  glsl: `${CORAL}
vec4 shape(vec2 uv) {
  vec4 g = coralGarden(uv * 1.12, p_seed, p_phase, p_sway, p_reach, p_spread, p_density, p_thick);
  float d = g.x * 1.12;
  vec3 col = coralColor(g);
  float cov = fillw(d, 0.12);
  cov = max(cov, EDGE * 0.32 * halo(max(d, 0.0), 0.2) * (0.4 + 0.6 * clamp(g.y + g.z, 0.0, 1.0)));
  return vec4(col, cov);
}`,
});

/** The whole inverted reef: coral-head mounds and fronds mirrored in the still surface below the waterline. */
export const reefMirror = defineShape({
  name: 'reef-mirror-reflection',
  about: 'An inverted glowing coral reef (head mounds and branching fronds) rippling on a glassy water surface, crossed by pale sheen.',
  params: { seed: 0, phase: 0, sway: 1, reach: 1, spread: 1, density: 1, thick: 1, waveAmp: 1, waveFreq: 1, reflect: 1 },
  glsl: `${CORAL}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, -uv.y) * 1.18;
  float w1 = sin(uv.y * (8.0 + 6.0 * p_waveFreq) + p_phase + p_seed * 7.0);
  float w2 = sin(uv.y * (17.0 * p_waveFreq) - p_phase * 2.0 + uv.x * 3.2 + 1.7);
  float dist = 0.3 + 0.7 * (0.5 - 0.5 * uv.y);
  q.x += p_waveAmp * dist * (0.042 * w1 + 0.016 * w2);
  q.y += p_waveAmp * 0.024 * sin(uv.x * 6.0 * p_waveFreq + p_phase + 0.8 * w1);
  // Inverted coral-head mounds rooted along the waterline, echoing the upright coral solids.
  float dM = 2.0;
  float moundTone = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float h1 = hash21(vec2(fi * 1.7 + 1.0, p_seed * 13.0 + 2.0));
    float h2 = hash21(vec2(fi * 2.3 + 5.0, p_seed * 17.0 + 7.0));
    float bx = mix(-0.48, 0.48, (fi + 0.5) * 0.25 + (h1 - 0.5) * 0.08) * p_spread;
    float r = (0.17 + 0.09 * h2) * p_reach;
    vec2 c = vec2(bx, -0.95 + r * 0.75);
    vec2 v = q - c;
    float ang = atan(v.y, v.x);
    float bump = 1.0 + 0.14 * sin(ang * 5.0 + fi * 2.0 + p_seed * 4.0);
    float dm = length(v) - r * bump;
    if (dm < dM) { dM = dm; moundTone = h1; }
  }
  vec4 g = coralGarden(q, p_seed, p_phase + 2.6, p_sway * 0.7, p_reach, p_spread, p_density, p_thick);
  // Mounds fill the lower foot, fronds rise through and above them.
  vec3 frond = coralColor(g);
  vec3 body = mix(c0, c1, clamp(0.3 + 0.35 * moundTone + 0.3 * smoothstep(-0.85, -0.35, q.y), 0.0, 1.0));
  float d = min(g.x, dM);
  vec3 col = g.x < dM ? frond : body;
  // The glass deepens and cools the reflection; pale wave crests cut streaks across it.
  col = mix(c0 * 0.86, col, 0.86);
  float sheen = 0.5 + 0.5 * sin(uv.y * (20.0 + 12.0 * p_waveFreq) - p_phase * 2.0 + 1.3 * w1);
  float streak = smoothstep(0.62, 1.0, sheen) * clamp(p_reflect, 0.0, 1.5);
  col = mix(col, c2, clamp(0.4 * streak + 0.2 * p_reflect * smoothstep(-0.1, 0.95, uv.y), 0.0, 1.0));
  float cov = fillw(d, 0.13);
  cov = max(cov, EDGE * 0.36 * halo(max(d, 0.0), 0.22) * (0.35 + 0.65 * clamp(p_reflect, 0.0, 1.5)));
  return vec4(col, cov);
}`,
});

/** Wavelets, the glass waterline and twinkling glints on the foreground water. pass 0 ripples, pass 1 glints. */
export const surfaceGlass = defineShape({
  name: 'reef-mirror-glass',
  about: 'A glowing wavy waterline with soft ripples spreading around it (pass 0), and small four-point glints twinkling on the foreground water (pass 1).',
  params: { pass: 0, seed: 0, phase: 0, freq: 1, amp: 1, amount: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_pass < 0.5) {
    float r = length(vec2(uv.x * 0.9, uv.y * 1.25));
    float front = smoothstep(0.03, -0.08, uv.y) * smoothstep(1.02, 0.7, r) * smoothstep(0.08, 0.3, r);
    float wave = sin(r * (16.0 + 12.0 * p_freq) - p_phase * 2.0 + 0.5 * sin(uv.x * 6.0 + p_phase));
    float crest = (0.52 - wave + (1.0 - front) * 4.0) * 0.45 * p_amp;
    float cov = fillw(crest, 0.22);
    float wl = abs(uv.y - 0.015 * sin(uv.x * 7.0 + p_phase) - 0.01) - 0.03;
    float along = smoothstep(0.98, 0.55, abs(uv.x));
    float lineCov = fillw((wl + (1.0 - along) * 3.0) * 0.9, 0.16);
    cov = max(cov, lineCov);
    vec3 col = mix(c0, c2, clamp(smoothstep(0.15, 1.0, wave) * 0.55 + 0.65 * lineCov, 0.0, 1.0));
    col = mix(col, c1, 0.3);
    float glowA = EDGE * 0.34 * (halo(max(crest, 0.0), 0.4) * smoothstep(1.0, 0.6, r) + halo(max(wl, 0.0), 0.2) * along);
    return vec4(col, max(cov, glowA));
  }
  vec2 g = uv * 7.5 + vec2(3.7, 1.9);
  vec2 ci = floor(g);
  vec2 cf = fract(g) - 0.5;
  float h = hash21(ci + p_seed * 17.0 + 4.0);
  float h2 = hash21(ci * 1.7 + 11.0 + p_seed * 9.0);
  float present = step(1.0 - p_amount, h);
  vec2 q = cf - vec2(0.6 * (h2 - 0.5), 0.6 * (h - 0.5) * 2.0);
  float tw = pow(0.5 + 0.5 * sin(p_phase * 3.0 + h * 12.5663706), 2.0);
  float rad = (0.04 + 0.07 * h2) * (0.45 + 0.55 * tw);
  float env = smoothstep(0.02, -0.12, uv.y) * smoothstep(-1.02, -0.72, uv.y) * smoothstep(0.95, 0.45, abs(uv.x));
  float d = length(q) - rad;
  float arm = min(abs(q.x) * 4.0 + abs(q.y), abs(q.y) * 4.0 + abs(q.x)) - rad * 0.42;
  float dd = min(d, arm) + (1.0 - env) * 3.0;
  float cov = fillw(dd, 0.12) * present;
  vec3 col = mix(c1, c0, clamp(tw * 1.1, 0.0, 1.0));
  float glowA = EDGE * 0.42 * halo(max(dd, 0.0), rad * 2.4 + 0.14) * present * (0.35 + 0.65 * tw) * env;
  return vec4(col, max(cov, glowA));
}`,
});
