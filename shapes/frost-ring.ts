import { defineShape } from '../core/define.ts';

/**
 * A glowing frost ring on the floor: a bright band fringed with uneven crystal teeth growing outward, one inner echo
 * ripple and a soft bloom in soft themes. Radius, width, tooth and echo are in uv units; alive closes the ring to
 * nothing in pixel themes.
 */
export const frostRing = defineShape({
  name: 'frost-ring',
  about: 'A glowing crystalline frost ring with uneven outward ice teeth and an inner echo ripple, for cold floor ripples.',
  params: { radius: 0.7, width: 0.13, spokes: 12, tooth: 0.15, echo: 0.55, phase: 0, alive: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float turn = (ang / 6.2831853 + 0.5) * p_spokes + p_phase;
  float cell = floor(turn);
  float f = abs(fract(turn) - 0.5) * 2.0;
  float jag = hash21(vec2(cell, floor(PLAY * 91.0)));
  float live = clamp(p_alive * 2.5, 0.0, 1.0);
  float px = PIXEL * live;
  float band = max(p_width * 0.5, px * 0.9);
  // Every sector grows one narrow ice tooth off the outer edge, long or short from a fixed per-play hash.
  float tooth = p_tooth * pow(1.0 - f, 3.0) * (0.25 + 0.75 * jag) * clamp(p_alive * 2.0, 0.0, 1.0);
  float dOut = r - p_radius - band - tooth;
  float dIn = p_radius - band - r;
  float d = max(dOut, dIn);
  float main = fill(d);
  float cw = max(band * 0.34, px * 0.4);
  float core = fill(max(abs(r - p_radius) - cw, d));
  float wallow = clamp(p_echo * 4.0, 0.0, 1.0);
  float ew = max(p_width * 0.2 * p_echo, px * 0.5);
  float echo = wallow * fillw(abs(r - p_radius * 0.64) - ew, 0.5);
  float edge = clamp(1.0 - abs(r - p_radius) / max(band + tooth, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0, c1, edge * 0.7);
  col = mix(col, c2, clamp(core * 1.15, 0.0, 1.0) * 0.85);
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  col = inked(col, inkD);
  float ea = echo * (1.0 - main);
  vec3 echoCol = mix(c0, c1, 0.35);
  float a = max(main, ea);
  col = mix(echoCol, col, main / max(a, 1e-4));
  // Soft themes add a faint bloom around the band; hard themes stay crisp.
  float bloom = EDGE * 0.5 * halo(max(d, 0.0), band * 2.4 + 0.05) * live;
  col = mix(col, c0, clamp(bloom / max(a + bloom, 1e-4), 0.0, 1.0));
  a = max(a, bloom);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
