import { defineShape } from '../core/define.ts';

/** Eight glossy seeds seated in the carpels around the hub of a star anise pod. */
export const starAniseSeeds = defineShape({
  name: 'star-anise-seeds',
  about: 'Eight glossy oval seeds arranged around the hub, one in each carpel of a star anise pod.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) + 1.5707963;
  float sector = 0.78539816;
  float k = floor(a / sector + 0.5);
  float ang = a - k * sector;
  vec2 q = vec2(cos(ang), sin(ang)) * r;
  vec2 c = vec2((q.x - 0.54) / 0.2, q.y / 0.085);
  float e = length(c);
  float d = (e - 1.0) * 0.085;
  vec3 body = mix(c1, c0, smoothstep(0.05, 0.85, e));
  vec2 h = vec2((q.x - 0.59) / 0.065, (q.y - 0.028) / 0.034);
  float gl = (1.0 - smoothstep(0.0, 1.0, length(h)));
  vec3 col = mix(body, c2, 0.85 * gl);
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
