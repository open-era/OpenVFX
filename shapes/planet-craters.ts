import { defineShape } from '../core/define.ts';

/**
 * A scatter of bare craters laid on the face of a planet globe. Each crater is a shadowed disc with a bright rim;
 * `dawn` is the screen-x position of the advancing day line in -1..1, and craters the light has passed turn bright.
 */
export const planetCraters = defineShape({
  name: 'planet-craters',
  about: 'A field of bare planet craters; dawn (-1..1) lights the rims of the craters it has swept over.',
  params: { count: 6, seed: 0.5, dawn: -1.4 },
  glsl: `vec4 shape(vec2 uv) {
  float inside = fillw(length(uv) - 0.94, 0.2);
  vec3 col = c0;
  float a = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float h1 = hash21(vec2(fi * 1.37 + 0.5, p_seed * 17.3 + 2.1));
    float h2 = hash21(vec2(p_seed * 11.7 + 4.3, fi * 2.11 + 0.7));
    float ang = fi * 2.39996 + p_seed * 6.28318 + h1 * 0.9;
    float rad0 = 0.14 + 0.60 * sqrt((fi + 0.7) / max(1.0, p_count + 0.4));
    vec2 ctr = vec2(cos(ang), sin(ang)) * rad0;
    float cr = 0.085 + 0.105 * h2;
    float dl = length(uv - ctr);
    float dIn = dl - cr;
    float dRim = abs(dl - cr * 0.82) - cr * 0.22;
    float lit = (1.0 - smoothstep(-0.12, 0.12, uv.x - p_dawn));
    vec3 inner = mix(c1, c0, 0.16 + 0.44 * lit);
    vec3 rim = mix(c0, c2, 0.28 + 0.72 * lit);
    float aIn = fillw(dIn, cr * 0.8) * on;
    float aRim = fillw(dRim, cr * 0.45) * on;
    col = mix(col, inner, aIn);
    col = mix(col, rim, aRim);
    a = max(a, max(aIn, aRim));
  }
  return vec4(col, a * inside);
}`,
});
