// Dune golem silhouette for earth.dune-golem-blown-apart: a monolithic sand-bound figure (blocky brow and eyes,
// boulder shoulders, broad chest, heavy hanging arms, pillar legs) with strata bands and glowing core veins,
// eroded by wind-driven noise from the windward (left) side until the whole silhouette has crumbled away.
import { defineShape } from '../core/define.ts';

export const duneGolem = defineShape({
  name: 'dune-golem',
  about: 'Monolithic standing sand golem silhouette: blocky head with glowing eye slits, boulder shoulders, broad chest, heavy hanging arms and pillar legs with strata and glowing core veins, eaten away by windward noise erosion.',
  params: {
    /** World-space quad half extents (uv * vec2(hx, hy)) that the figure is designed in. */
    hx: 1.85,
    hy: 1.95,
    /** How far the top of the body leans downwind, 0 upright to 1 bent over (times 0.55 units). */
    lean: 0,
    /** Noise erosion, 0 intact to 1 fully gone. Eats the windward left side first. */
    erode: 0,
    /** Random per-play phase for the noise and strata pattern, 0..1. */
    phase: 0.37,
    /** Brightness of the glowing core veins and eyes, 0 none to 1 full. */
    veins: 0.85,
    /** Strength of the sandstone strata shading, 0 flat to 1 strong bands. */
    strata: 1,
  },
  glsl: `float gCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float gBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 d = abs(p - c) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float gUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float gOrb(vec2 p, vec2 c, float rx, float ry) {
  vec2 d = (p - c) / vec2(rx, ry);
  return (length(d) - 1.0) * min(rx, ry);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * vec2(p_hx, p_hy);
  // The gust bends the whole body over: head and shoulders shift downwind, the feet stay planted.
  float bend = smoothstep(-1.25, 1.1, w.y);
  vec2 p = vec2(w.x - p_lean * 0.55 * bend, w.y);

  // Carved monolith body: pillar legs and feet, waist, broad chest, boulder shoulders, heavy arms and blocky head.
  float footL = gBox(p, vec2(-0.36, -1.22), vec2(0.22, 0.1), 0.07);
  float footR = gBox(p, vec2( 0.36, -1.22), vec2(0.22, 0.1), 0.07);
  float legL = gCap(p, vec2(-0.29, -0.46), vec2(-0.35, -1.12), 0.2);
  float legR = gCap(p, vec2( 0.29, -0.46), vec2( 0.35, -1.12), 0.2);
  float waist = gBox(p, vec2(0.0, -0.3), vec2(0.3, 0.18), 0.1);
  float chest = gBox(p, vec2(0.0, 0.16), vec2(0.5, 0.36), 0.13);
  float shoulderL = gOrb(p, vec2(-0.56, 0.36), 0.27, 0.23);
  float shoulderR = gOrb(p, vec2( 0.56, 0.36), 0.27, 0.23);
  float head = gBox(p, vec2(0.02, 0.84), vec2(0.19, 0.19), 0.09);
  float jaw = gBox(p, vec2(0.02, 0.72), vec2(0.23, 0.1), 0.08);
  float armLU = gCap(p, vec2(-0.68, 0.26), vec2(-0.92, -0.2), 0.19);
  float armLL = gCap(p, vec2(-0.92, -0.2), vec2(-0.88, -0.66), 0.18);
  float fistL = gOrb(p, vec2(-0.87, -0.82), 0.2, 0.18);
  float armRU = gCap(p, vec2( 0.68, 0.26), vec2( 0.94, -0.16), 0.19);
  float armRL = gCap(p, vec2( 0.94, -0.16), vec2( 0.9, -0.62), 0.18);
  float fistR = gOrb(p, vec2( 0.89, -0.78), 0.2, 0.18);

  float d = gUnion(legL, legR, 0.08);
  d = gUnion(d, gUnion(footL, footR, 0.06), 0.07);
  d = gUnion(d, waist, 0.1);
  d = gUnion(d, chest, 0.12);
  d = gUnion(d, gUnion(shoulderL, shoulderR, 0.08), 0.1);
  d = gUnion(d, gUnion(head, jaw, 0.07), 0.08);
  d = gUnion(d, gUnion(armLU, gUnion(armLL, fistL, 0.07), 0.08), 0.09);
  d = gUnion(d, gUnion(armRU, gUnion(armRL, fistR, 0.07), 0.08), 0.09);

  // Erosion: crumbs of noise eat the windward (left) side first, sweeping downwind across the silhouette.
  float n = fbm(w * 2.7 + vec2(p_phase * 9.0, p_phase * 5.0));
  float n2 = vnoise(w * 8.1 + p_phase * 17.0);
  float side = clamp((w.x + 1.05) / 2.1, 0.0, 1.0);
  float alive = n * 0.72 + n2 * 0.28 + 0.55 + side * 0.42 - p_erode * 2.08;
  float dE = max(d, (0.42 - alive) * 0.5);

  // Sandstone strata bands, sunlit top and glowing core veins between the blocks.
  float veinN = fbm(w * 3.7 + vec2(3.1, p_phase * 13.0));
  float vein = (1.0 - smoothstep(0.015, 0.085, abs(veinN - 0.47))) * p_veins;
  float band = 0.5 + 0.5 * sin(w.y * 12.0 + n * 3.4 + p_phase * 6.0);
  float tone = smoothstep(0.22, 0.78, band);
  vec3 col = mix(c1, c0, mix(0.45, tone, clamp(p_strata, 0.0, 1.0)));
  col = mix(col, c2, smoothstep(0.35, 1.05, w.y) * 0.2);
  col = mix(col, c2, vein * 0.9);
  // Two slanted glowing eye slits in the head.
  vec2 eyeL = (p - vec2(-0.085, 0.86)) * vec2(1.0, 1.0);
  vec2 eyeR = (p - vec2( 0.125, 0.86)) * vec2(1.0, 1.0);
  float eye = max((1.0 - smoothstep(0.025, 0.075, length(eyeL * vec2(1.7, 0.9)))), (1.0 - smoothstep(0.025, 0.075, length(eyeR * vec2(1.7, 0.9)))));
  col = mix(col, c2, eye * p_veins);
  return vec4(inked(col, dE), fill(dE));
}`,
});
