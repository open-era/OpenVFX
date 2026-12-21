import { defineShape } from '../core/define.ts';

export const boardwalk = defineShape({
  name: 'boardwalk-gap-shimmer',
  about: 'Parallel planks, a shaded current and its reflected crests share one cutout on the ground.',
  params: { boards: 5, gap: 0.27, ripples: 6, gleam: 0.75, phase: 0, tide: 0, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 1.84 / p_boards;
  float row = (uv.y + 0.92) / pitch;
  float plank = floor(row);
  float local = fract(row) - 0.5;
  float edge = (0.5 * (1.0 - p_gap) - abs(local)) * pitch;
  float seed = hash21(vec2(plank + 5.0, p_phase));
  float x = uv.x;
  if (p_pass > 1.5) {
    // Split grain flows around one knot on each board. A pair of recessed
    // fasteners at each end stays put while the water passes beneath.
    float end = abs(x + 0.025 * (seed - 0.5)) - (0.94 - seed * 0.045);
    float d = max(abs(uv.y) - 0.92, max(end, -edge));
    float knot = length(vec2((x - 1.25 * (seed - 0.5)) * 5.0, local - 0.08));
    float grain = local * 34.0 + sin(5.0 * x + 21.0 * seed) + 3.4 * exp(-knot * 3.0);
    float stria = 0.5 + 0.5 * sin(grain + 1.2 * sin(grain * 0.41 + seed));
    float rings = smoothstep(0.6, 0.92, sin(knot * 36.0)) * (1.0 - smoothstep(0.15, 0.35, knot));
    float lip = smoothstep(0.0, 0.018, edge);
    vec3 wood = mix(c0, c1, 0.23 + 0.18 * seed + 0.12 * stria);
    wood *= (0.37 + 0.32 * seed + 0.08 * stria - 0.21 * rings) * (0.48 + 0.52 * lip);
    wood = mix(wood, c2, 0.37 * (1.0 - lip) * step(0.0, local));
    float pin = length(vec2(abs(x) - 0.806, (abs(local) - 0.17) * pitch));
    wood *= 1.0 - 0.72 * fillw(pin - 0.021, 0.018);
    wood = mix(wood, c2, 0.57 * fillw(pin - 0.011, 0.009));
    return vec4(inked(wood, d * 3.5), fillw(d, 0.055));
  }
  // Only internal seams are open; neither outside edge reveals water.
  float seam = floor(row + 0.5);
  float across = (row - seam) * 2.0 / p_gap;
  float slit = max(edge, max(abs(x) - 0.88, abs(uv.y) - (0.92 - pitch * 0.5)));
  float mask = fillw(slit, 0.024);
  float a = x * 3.141593 * p_ripples + seam * 2.62 + p_phase;
  float swell = sin(a - p_tide + 0.8 * sin(0.43 * a + p_tide));
  float chop = sin(a * 2.37 + p_tide + 0.6 * across + seam);
  float ridge = across + 0.47 * swell + 0.17 * chop;
  float lightBand = 0.5 + 0.5 * cos(x * 6.0 + seam * 0.91 - p_tide);
  float sun = (0.5 + 0.5 * sin(a * 0.71 + seam + p_tide + 1.25 * chop)) * (0.58 + 0.42 * lightBand);
  if (p_pass < 0.5) {
    vec3 sea = mix(c0, c1, 0.38 + 0.2 * swell + 0.16 * chop);
    sea = mix(sea, c2, 0.35 + 0.6 * smoothstep(-0.55, 0.6, -ridge + 0.4 * sun));
    sea *= (0.29 + 0.71 * smoothstep(-0.96, -0.22, across)) * (0.54 + 0.46 * lightBand);
    return vec4(sea, mask);
  }
  float width = (0.09 + 0.66 * sun) * p_gleam;
  float crest = abs(ridge) - width;
  float streak = max(crest, 0.54 - sun);
  float echo = max(abs(ridge - 0.66) - 0.17 * p_gleam, sun - 0.15);
  float gleam = fillw(min(streak, echo) * pitch * p_gap * 0.5, 0.018);
  vec3 tint = mix(c2, c0, 0.42 + 0.58 * sun);
  tint = mix(tint, c1, smoothstep(0.51, 0.82, sun) * (1.0 - smoothstep(0.19, 0.57, abs(ridge))));
  return vec4(tint, gleam * mask);
}`,
});
