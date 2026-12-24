import { defineShape } from '../core/define.ts';

/** A settled drift of spore powder on the floor: a soft irregular patch with brighter grains scattered in and around it. */
export const sporeDust = defineShape({
  name: 'spore-dust',
  about: 'A settled drift of spore powder on the floor: an irregular soft patch of powder with brighter grains in and around it.',
  params: { radius: 0.86, grains: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 0.075 * sin(a * 3.0 + PLAY * 6.2831853) + 0.045 * sin(a * 5.0 - PLAY * 2.7);
  float edge = p_radius * (0.84 + wob);
  float d = r - edge;
  float body = fill(d);
  vec3 dust = mix(c0, c1, 1.0 - smoothstep(0.0, max(edge, 0.001), r));
  // Rounded grains scattered across the drift and just past its edge.
  vec2 g = uv * 8.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(cell + floor(PLAY * 47.0));
  float h2 = hash21(cell * 1.7 + 11.0);
  float ga = h * 6.2831853;
  vec2 off = vec2(cos(ga), sin(ga)) * 0.26 * h2;
  float dotD = length(f - off) - mix(0.045, 0.09, h2) * p_grains;
  float inBand = step(0.45, h) * step(r, p_radius * 1.14);
  float grain = fillw(dotD, 0.16) * inBand;
  float alpha = max(body, grain * 0.92);
  vec3 col = mix(inked(dust, d), c2, grain);
  return vec4(col, alpha);
}`,
});
