import { defineShape } from '../core/define.ts';

export const sparkPouch = defineShape({
  name: 'spark-pouch',
  about: 'A gathered cloth pouch with a rolled lip, cinch and a stitched four-point star.',
  params: { bulge: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x / p_bulge;
  float fold = sin(14.0 * x + 1.6 * y);
  float belly = length(vec2(x / (0.77 - 0.34 * (y + 0.19)), (y + 0.19) / 0.69)) - 1.0;
  float pouch = belly * 0.63 + 0.024 * fold;
  float neck = max(abs(x) - (0.28 + 0.67 * (y - 0.38)), abs(y - 0.55) - 0.21);
  neck = max(neck, y - 0.73 - 0.06 * fold);
  float cord = length(vec2(x * 0.26, y - 0.39 + 0.06 * x)) - 0.105;
  float d = min(min(pouch, neck), cord);
  float pleat = sin(17.0 * x / (1.24 - 0.85 * y) + 0.65 * y);
  float shade = 0.56 - 0.46 * x + 0.33 * y + 0.18 * pleat;
  vec3 cloth = mix(c1, c0, smoothstep(0.18, 0.73, shade));
  cloth = mix(cloth, c1, 0.65 * smoothstep(-0.16, -0.04, pouch));
  vec2 q = abs(vec2(x + 0.06, y + 0.20));
  float star = q.x + 0.78 * q.y + 6.0 * q.x * q.y;
  float trim = max(fillw(star - 0.265, 0.18), fillw(cord, 0.13));
  vec3 fabric = mix(cloth, c2, trim);
  return vec4(inked(fabric, d), fillw(d, 0.34));
}`,
});
