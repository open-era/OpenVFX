import { defineShape } from '../core/define.ts';

export const chainBlossom = defineShape({
  name: 'chain-blossom',
  about: 'A whorl of cupped petals with a cleft tip, dark throat and raised pollen button.',
  params: { petals: 5, heart: 0.23 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sector = 6.2831853 / p_petals;
  float angle = atan(uv.y, uv.x + 0.00001);
  float a = mod(angle + sector * 0.5, sector) - sector * 0.5;
  vec2 q = r * vec2(cos(a), sin(a));
  float breadth = 0.55 * sin(sector * 0.5);
  float notch = 0.075 * (1.0 - smoothstep(0.0, 0.105, abs(q.y)));
  vec2 petal = vec2((q.x - 0.49 + notch) / 0.41, q.y / breadth);
  float d = min((length(petal) - 1.0) * breadth, r - 0.32);
  float fold = smoothstep(-breadth, breadth, q.y);
  float flare = smoothstep(0.27, 0.74, r + 0.14 * fold);
  vec3 paint = mix(c1, c0, 0.16 + 0.84 * flare);
  paint = mix(paint, c2, 0.35 * smoothstep(0.56, 0.84, q.x) * (1.0 - fold));
  float centre = r - p_heart;
  paint = mix(paint, c1, fillw(centre - 0.065, 0.22));
  vec3 pollen = mix(c2, c0, 0.36 * smoothstep(-p_heart, p_heart, uv.x - uv.y));
  paint = mix(paint, pollen, fillw(centre, 0.25));
  return vec4(inked(paint, d), fillw(d, 0.55));
}`,
});
