import { defineShape } from '../core/define.ts';

export const orchardFlower = defineShape({
  name: 'orchard-flower',
  about: 'Five cupped petals with split tips, a throat and a ring of pollen grains.',
  params: { cup: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) * 1.14;
  float a = atan(uv.y, uv.x + 0.00001);
  float fold = mod(a + 0.628319, 1.256637) - 0.628319;
  vec2 q = r * vec2(cos(fold), abs(sin(fold)));
  float notch = 0.064 * exp(-q.y * 25.0);
  float d = length(vec2((q.x - 0.49 + notch) * 0.76, q.y / p_cup)) - 0.324;
  d = min(d, r - 0.235);
  float vein = smoothstep(0.0, 0.054, q.y) * smoothstep(0.24, 0.72, r);
  vec3 petal = mix(c0, c1, 0.14 + vein * 0.62);
  petal = mix(petal, c2, 1.0 - smoothstep(0.16, 0.40, r));
  float pollen = min(length(q - vec2(0.265, 0.082)) - 0.041, r - 0.108);
  petal = mix(petal, c1, fillw(pollen, 0.09));
  return vec4(inked(petal, d), fillw(d, 0.43));
}`,
});

export const orchardSnow = defineShape({
  name: 'orchard-snow',
  about: 'A cushion of fresh snow with a scalloped ridge and a shaded overhang.',
  params: { crest: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y - 0.05);
  float d = length(vec2(max(abs(p.x) - 0.52, 0.0), p.y)) - 0.38;
  d = min(d, length(p - vec2(-0.42, 0.20)) - 0.34);
  d = min(d, length(p - vec2(p_crest, 0.32)) - 0.46);
  d = min(d, length(p - vec2(0.46, 0.16)) - 0.32);
  float lip = p.y + 0.20 + 0.053 * sin(8.0 * p.x);
  vec3 snow = mix(c1, c0, smoothstep(-0.10, 0.05, lip));
  snow = mix(snow, c2, 0.32 * (1.0 - smoothstep(-0.18, -0.08, lip)));
  return vec4(inked(snow, d), fillw(d, 0.45));
}`,
});
