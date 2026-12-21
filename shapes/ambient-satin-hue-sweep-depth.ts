import { defineShape } from '../core/define.ts';

// Depth shape for ambient.satin-hue-sweep: the colour wave spilling off the hem of the hanging satin onto the floor
// in front of it. The pool echoes the hem's fold scallops and carries the same descending dye wave and sliding
// sheen, with a deep contact shade where the cloth meets the floor.
export const satinFloor = defineShape({
  name: 'ambient-satin-hue-sweep-depth',
  about: 'A soft pool of dye-coloured light cast on the floor beneath the scalloped hem of a hanging satin cloak.',
  params: { folds: 4.5, flare: 0.25, bands: 1.24, shine: 0.48, slant: 0.12, seed: 0, travel: 0, hem: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float seedAngle = tau * p_seed;
  // Cloth-normalised x across the hem: the hem hangs about 0.89 of the cloth quad's half-width.
  float x = (uv.x * 0.89 - 0.045 * sin(4.606 + seedAngle)) / (0.9036 - 0.0178 * p_flare);
  float crease = 0.5 * (x + 1.0) * p_folds + p_seed;
  crease += 0.12 * sin(4.4 * x + 3.038) + 0.075 * sin(8.0 * x - 3.92 + seedAngle);
  float ridge = cos(tau * crease);
  // p_hem is the hem line in quad uv; front grows toward the viewer (downward in the flat view).
  float front = p_hem - uv.y;
  float ry = 0.52 + 0.14 * (0.5 + 0.5 * ridge) + 0.05 * sin(3.2 * x + seedAngle);
  float rx = 0.92 + 0.03 * sin(4.4 * x + seedAngle);
  vec2 q = vec2(uv.x / rx, (front - 0.34) / ry);
  float r = length(q);
  float d = (r - 1.0) * 0.55;
  // The dye wave carries on from the hem: the colour peaks that paint the cloth flow across the floor.
  float v = 0.98 + front * 0.80;
  float phase = tau * (v * p_bands - p_travel + p_slant * x - 0.047 * ridge - 0.08 * x * x);
  float wave = cos(phase);
  vec3 dye = mix(c2, c1, smoothstep(-0.8, 0.08, wave));
  dye = mix(dye, c0, smoothstep(-0.18, 0.94, wave + 0.24 * sin(phase)));
  // Folds light the spill, and the cloth presses a soft contact shade onto the floor right under its hem.
  float face = 0.5 + 0.5 * ridge;
  float ahead = max(front, 0.0);
  float shade = 1.0 - 0.42 * exp(-ahead * 6.0);
  float fall = clamp(1.06 - 0.42 * ahead, 0.0, 1.0);
  float band = 0.82 + 0.40 * smoothstep(-0.6, 0.65, wave);
  vec3 col = dye * (0.95 + 0.5 * face) * shade * fall * band;
  // A sliding sheen from the lustre pass catches the pool as each colour wave passes the hem.
  float flash = 0.5 + 0.5 * cos(phase - 0.56);
  float sheen = pow(flash, 4.0) * exp(-1.25 * ahead) * (0.35 + 0.65 * face);
  vec3 gloss = mix(c0, c1, 0.35) * (0.95 + 0.55 * p_shine);
  col = mix(col, gloss, clamp(sheen * 0.72, 0.0, 1.0));
  // Fade everything before the quad's border so no hard edge shows.
  float edge = smoothstep(-0.92, -0.74, uv.y) * (1.0 - smoothstep(0.78, 0.93, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.94, uv.y));
  return vec4(inked(col, d * 3.0), fillw(d, 0.85) * edge);
}`,
});
