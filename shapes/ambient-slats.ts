// A pool of light cut into bars, the way blinds lay it on a wall or a face.
import { defineShape } from '../core/define.ts';

/**
 * Light through slatted blinds: a rounded patch of light crossed by horizontal bars of shadow. `slats` is how many
 * bars fit across the quad's height, `bar` the share of each one that is lit (the rest is the shadow of a slat),
 * `shift` slides the bars and `tilt` turns them. A bright spot, `glare`, passes sideways across the lit bars at
 * `glareAt` (-1 left of the quad, 1 right of it) and warms them toward c1. c0 is the light, c1 the lower bars, c2 the upper bars and the passing spot.
 */
export const slatLight = defineShape({
  name: 'slat-light',
  about: 'A patch of light cut into horizontal bars: slats across the height, bar the lit share, shift slides them (drift slides them steadily, in bars a second), tilt turns them, glare a spot of brighter light at glareAt.',
  params: { slats: 8, bar: 0.55, shift: 0, drift: 0, tilt: 0.1, glare: 0.5, glareAt: -2, width: 0.85, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // The patch: a rounded box, its corners well rounded so it reads as a pool and not a window.
  vec2 half_ = vec2(p_width, 0.8);
  vec2 q0 = abs(uv) - half_ + 0.3;
  float dPatch = length(max(q0, 0.0)) + min(max(q0.x, q0.y), 0.0) - 0.3;

  // Bars: cells of one slat each, turned by tilt, slid by shift. d is the distance to the edge of the lit bar, in uv.
  vec2 r = rot2(p_tilt) * uv;
  float cellsPerUv = 0.5 * p_slats;
  float v = r.y * cellsPerUv + p_shift + p_drift * T;
  float c = fract(v);
  float dBar = (abs(c - 0.5) - 0.5 * p_bar) / cellsPerUv;

  // A bar is a small detail inside the quad, so its edge softens in proportion to its own thickness.
  float a = fillw(dBar, 0.9 * p_bar / p_slats) * fill(dPatch);
  // In soft themes the patch is brightest at its middle and fades to nothing toward its edge.
  float vignette = mix(1.0, 1.0 - smoothstep(-0.35, 0.0, dPatch), EDGE * p_soft);
  a *= vignette;

  // The spot of passing light, in c2. The lower bars are c1; flat themes have no gradient, so there it is a step.
  float spot = exp(-pow(abs((uv.x - p_glareAt) / 0.32), 2.0));
  float heat = clamp(p_glare * spot, 0.0, 1.0) * (1.0 - 0.5 * smoothstep(0.0, 1.0, abs(uv.y)));
  float low = EDGE > 0.2 ? smoothstep(-0.2, 0.9, -uv.y) : step(0.15, -uv.y);
  float top = EDGE > 0.2 ? smoothstep(0.1, 0.8, uv.y) : step(0.4, uv.y);
  heat = EDGE > 0.2 ? heat : step(0.5, heat);
  vec3 rgb = mix(mix(mix(c0, c1, low), c2, top), c2, heat);
  // A bar thinned to nothing leaves no hairline behind.
  a *= smoothstep(0.0, 0.06, p_bar);
  return vec4(rgb, a);
}`,
});
