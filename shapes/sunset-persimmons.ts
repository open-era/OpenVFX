import { defineShape } from '../core/define.ts';

export const harvestSun = defineShape({
  name: 'harvest-sun',
  about: 'A low disc cut by narrow shelves of evening cloud, with a warm outer haze.',
  params: { drift: 0, haze: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.645;
  float x = uv.x - p_drift;
  float low = abs(uv.y + 0.39) - 0.023 + 0.04 * (x + 0.25) * (x + 0.25);
  float high = abs(uv.y + 0.245) - 0.015 + 0.048 * (x - 0.53) * (x - 0.53);
  float band = min(low, high);
  float edge = max(max(d, -band), -uv.y - 0.52);
  vec3 sky = mix(c1, c0, smoothstep(-0.61, -0.04, uv.y));
  sky = mix(sky, c2, smoothstep(-0.32, 0.55, uv.y));
  float mist = EDGE * p_haze * 0.5 * halo(max(0.0, d), 0.28) * smoothstep(-0.69, -0.39, uv.y);
  float body = fillw(edge, 0.22);
  return vec4(mix(c0, inked(sky, edge * 2.5), body), max(body, mist));
}`,
});

export const ripeKaki = defineShape({
  name: 'ripe-kaki',
  about: 'A squat, lobed persimmon with a folded four-point calyx and transmitted light through the skin.',
  params: { side: 0, rim: 0.12, turn: 0, plump: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y + 0.08) / p_plump);
  q.x *= 1.0 - 0.15 * q.y;
  q.y += 0.066 * exp(-18.0 * q.x * q.x) * smoothstep(0.1, 0.6, q.y);
  vec2 v = abs(q / vec2(0.83, 0.69));
  float d = (pow(pow(v.x, 2.45) + pow(v.y, 2.45), 1.0 / 2.45) - 1.0) * 0.71;
  float facing = dot(q, vec2(p_side, -0.86));
  float light = smoothstep(-p_rim * (2.6 + facing), -0.015, d);
  float seam = abs(abs(q.x - p_turn) - (0.41 - 0.55 * q.y * q.y));
  float lobe = 0.14 * (1.0 - smoothstep(0.0, 0.095, seam));
  vec3 skin = mix(c1 * 0.62, mix(c0, c2, 0.34), clamp(0.45 + 0.53 * facing + 0.26 * light - lobe, 0.0, 1.0));
  skin = mix(skin, c2, light * smoothstep(-0.48, 0.52, facing));
  vec2 glint = (q - vec2(0.43 * p_side + p_turn, 0.24)) / vec2(0.116, 0.056);
  skin = mix(skin, c2, 0.77 * fillw((length(glint) - 1.0) * 0.055, 0.1));
  vec2 a = (uv - vec2(p_turn * 0.45, 0.54 * p_plump)) / vec2(1.13, 1.16);
  float t = abs(a.x);
  float wing = max(abs(a.y - 0.18 * t + 0.51 * t * t) - 0.146 + 0.216 * t, t - 0.63);
  float front = abs(a.x + 0.29 * a.y) - 0.175 - 0.47 * a.y;
  front = max(front, max(a.y - 0.04, -a.y - 0.368));
  float back = max(abs(a.x - a.y * 0.63) - 0.156 + a.y * 0.53, -a.y);
  float cap = min(min(wing, front), back);
  vec3 leaf = c1 * (0.19 + 0.38 * smoothstep(-0.19, 0.18, a.y + 0.26 * a.x));
  leaf = mix(leaf, c0, 0.51 * fillw(abs(a.y + 0.14 * t) - 0.018, 0.06));
  float edge = min(d, cap);
  return vec4(inked(mix(skin, leaf, fillw(cap, 0.18)), edge), fillw(edge, 0.46));
}`,
});

export const kakiLeaf = defineShape({
  name: 'kaki-leaf',
  about: 'Tapered curling orchard leaf with a lit edge and an arched midrib.',
  params: { curl: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float arch = 1.0 - 1.44 * uv.x * uv.x;
  float y = uv.y - arch * p_curl;
  float d = abs(y) - 0.55 * arch * (1.0 - uv.x * 0.32);
  vec3 leaf = mix(c0 * 0.28, c1 * 0.64, smoothstep(-0.06, 0.02, y));
  leaf = mix(leaf, c2, 0.62 * max(fillw(abs(y) - 0.034, 0.12), smoothstep(-0.126, 0.0, d)));
  return vec4(inked(leaf, d), fillw(d, 0.5));
}`,
});
