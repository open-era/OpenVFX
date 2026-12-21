import { defineShape } from '../core/index.ts';

export const fadingEyeLight = defineShape({
  name: 'fading-eye-light',
  about: 'Spilled light from a slit of an eye, with a bright inner rim and a diffuse outer fringe.',
  params: { aperture: 0.5, spread: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = abs(uv.y);
    float h = (0.12 + 0.39 * p_aperture) * (0.74 + 0.26 * p_spread);
    float d = max(x - 0.51, y - h * (1.0 - 3.84 * x * x));
    float edge = max(0.0, d);
    float rim = fillw(d + 0.047, 0.35);
    vec3 colour = mix(c1, c0, 1.0 - smoothstep(0.0, 0.22, edge));
    colour = mix(colour, c2, rim);
    float spill = halo(edge, 0.21 * p_spread) * (1.0 - smoothstep(0.78, 0.98, length(uv)));
    float a = mix(0.72 * spill, fillw(d, 0.38), p_solid);
    return vec4(colour, a);
  }`,
});
