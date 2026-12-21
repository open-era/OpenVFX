import { defineShape } from '../core/define.ts';

export const slantLight = defineShape({
  name: 'moth-sunshaft',
  about: 'A widening shaft of broken sunlight, with long streaks between the brighter folds.',
  params: { shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 0.5 - uv.y * 0.5;
  float x = uv.x / (0.39 + 0.60 * t);
  float endCap = smoothstep(0.0, 0.17, t) * (1.0 - smoothstep(0.64, 1.0, t));
  float split = x + 0.045 * sin(p_shift + x * 3.0);
  float sun = abs(split + 0.09) - 0.31;
  float side = min(abs(split - 0.43) - 0.105, abs(split + 0.61) - 0.065);
  float blade = min(sun, side);
  float d = max(blade, abs(uv.y) - 0.97);
  float stripe = 1.0 - smoothstep(0.0, 0.12, abs(split + 0.19));
  vec3 ray = mix(c0, c1, 0.48 * stripe + 0.39 * (1.0 - t));
  ray = mix(ray, c2, 0.48 * smoothstep(0.2, 0.65, abs(split)));
  if (EDGE < 0.2) {
    float cut = max(blade + 0.31 * (1.0 - smoothstep(0.0, 0.18, t)), abs(uv.y) - 0.88 + 0.055 * sin(5.0 * split));
    return vec4(ray, fillw(cut, 0.16));
  }
  float fog = max(0.0, 1.0 - x * x);
  float lit = 0.34 * fillw(d, 0.34) + 0.40 * fog * fog + 0.24 * stripe;
  return vec4(ray, endCap * lit);
}`,
});

export const sunMoth = defineShape({
  name: 'sunbeam-moth',
  about: 'Two swept forewings with crescent bands, spotted fan tails and a pair of feelers.',
  params: { open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(abs(uv.x), uv.y);
  float x = a.x / p_open;
  float y = a.y - (1.0 - p_open) * x * 0.37;
  float lead = 0.16 + 0.65 * x - 0.24 * x * x;
  float lower = -0.14 - 0.44 * x + 0.86 * x * x;
  float front = max(max(y - lead, lower - y), x + 0.62 * (y - 0.39) * (y - 0.39) - 0.91);
  vec2 lobe = vec2(x - 0.34, y + 0.21 + 0.25 * (x - 0.34));
  float tail = length(lobe * vec2(1.05, 0.87)) - 0.281;
  float wing = min(front, tail) * p_open;
  float body = length(a * vec2(1.0, 0.27)) - 0.098;
  vec2 v = a - vec2(0.035, 0.24);
  vec2 stem = vec2(0.18, 0.26);
  float feeler = length(v - stem * clamp(dot(v, stem) / dot(stem, stem), 0.0, 1.0)) - 0.025;
  float d = min(wing, min(body, feeler));
  float border = abs(x + 0.33 * (y - 0.37) * (y - 0.37) - 0.71) - 0.058;
  float eye = length(vec2(x - 0.4, y + 0.31)) - 0.095;
  vec3 paint = mix(c0, c1, 0.83 * fillw(tail, 0.3));
  paint = mix(paint, c2, fillw(min(border, eye), 0.12));
  paint = mix(paint, c1, fillw(min(body, feeler), 0.14));
  return vec4(inked(paint, d), fillw(d, 0.45));
}`,
});
