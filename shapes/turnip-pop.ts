import { defineShape } from '../core/define.ts';

export const turnipRoot = defineShape({
  name: 'turnip-root',
  about: 'Round-shouldered bulb with a pale belly, short grooves and a hooked taproot.',
  params: { cut: -1, bend: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float v = (uv.y + 0.13) / 0.39;
  float w = 0.48 + 0.10 * clamp(v, -1.0, 1.0);
  vec2 b = vec2(uv.x / w, v);
  float bulb = (length(b) - 1.0) * 0.4;
  float t = clamp((-uv.y - 0.38) / 0.47, 0.0, 1.0);
  float hook = p_bend * t * t - 0.045 * sin(4.5 * t);
  float tail = max(abs(uv.x - hook) - (0.012 + 0.19 * (1.0 - t) * (1.0 - t)), abs(uv.y + 0.615) - 0.235);
  float d = max(min(bulb, tail), p_cut - uv.y);
  float shoulder = smoothstep(-0.10, -0.04, uv.y - 0.23 * uv.x * uv.x + 0.018 * sin(16.0 * uv.x));
  float lightSide = smoothstep(-0.25, 0.92, dot(b, vec2(0.74, -0.65)));
  vec3 skin = mix(c0, c1, shoulder);
  skin = mix(skin, c2, 0.53 * lightSide);
  vec2 shine = (uv - vec2(-0.225, 0.116)) / vec2(0.086, 0.038);
  shine.y += 0.95 * shine.x;
  skin = mix(skin, c0, 0.85 * fillw((length(shine) - 1.0) * 0.04, 0.05));
  vec2 grooves = uv - vec2(0.19, -0.22);
  float g = min(max(abs(grooves.y - grooves.x * 0.17) - 0.013, abs(grooves.x) - 0.084),
                max(abs(grooves.y + 0.071 - grooves.x * 0.22) - 0.01, abs(grooves.x + 0.05) - 0.052));
  skin = mix(skin, c2, 0.7 * fillw(g, 0.03));
  return vec4(inked(skin, d * 1.6), fillw(d, 0.22));
}`,
});

export const turnipTops = defineShape({
  name: 'turnip-tops',
  about: 'Three fluted leaves opening on fleshy stalks, each folded along a pale rib.',
  params: { fan: 1, cut: -1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.17);
  float d = 2.0;
  vec3 col = c0;
  for (int i = 0; i < 3; i++) {
    float side = i == 0 ? -1.0 : (i == 1 ? 1.0 : 0.0);
    float a = side * p_fan + 0.1;
    vec2 axis = vec2(sin(a), cos(a));
    float h = i == 0 ? 0.66 : (i == 1 ? 0.61 : 0.75);
    float s = dot(q, axis) / h;
    float x = dot(q, vec2(axis.y, -axis.x)) - side * 0.055 * sin(3.14 * s);
    float width = 0.049 + 0.11 * smoothstep(0.19, 0.57, s) + 0.015 * sin(27.0 * s);
    float tip = length(vec2(x, max(0.0, (s - 0.8) * h))) - width;
    float leaf = max(-s * h, tip);
    if (leaf < d) {
      d = leaf;
      col = mix(c0, c1, 0.54 * smoothstep(-0.015, 0.015, x));
      col = mix(col, c2, 0.69 * fillw(max(abs(x) - 0.013, s - 0.79), 0.04));
    }
  }
  d = max(d, p_cut - uv.y);
  return vec4(inked(col, 1.7 * d), fillw(d, 0.13));
}`,
});

export const turnipFurrow = defineShape({
  name: 'turnip-furrow',
  about: 'Crumbled rim of a newly opened planting hole.',
  params: { split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float angle = atan(uv.y, uv.x);
  float grit = vnoise(uv * 8.0 + 16.0 * SEED);
  float r = length(uv) + 0.31 * (grit - 0.5) + 0.06 * sin(4.0 * angle + SEED);
  float d = r - 0.78;
  float bank = smoothstep(0.21, 0.31, r - 0.15 * p_split + uv.y * 0.19);
  float facets = floor(4.0 * grit) / 4.0;
  vec3 earth = mix(c0, c1, 0.06 + 0.65 * facets);
  return vec4(inked(mix(c2, earth, bank), d), fillw(d, 0.25));
}`,
});
