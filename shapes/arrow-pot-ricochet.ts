import { defineShape } from '../core/define.ts';

export const rimPot = defineShape({
  name: 'ricochet-pot',
  about: 'A handled cooking pot with an open mouth, rolled lip and a curved band of reflected light.',
  params: { gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float belly = length(vec2(x, (y - 0.02) * 0.92)) - 0.73;
  float side = max(ax - 0.73, -y);
  float base = -0.66 - y + 0.16 * x * x;
  float bowl = max(max(min(belly, side), base), y - 0.45);
  float foot = length(vec2(max(ax - 0.37, 0.0), (y + 0.65) * 1.25)) - 0.075;
  float handles = abs(length(vec2(ax - 0.748, (y - 0.18) * 1.12)) - 0.157) - 0.055;
  float body = min(min(bowl, foot), handles);
  float lathe = y + 0.23 - 0.26 * x * x;
  float band = fillw(abs(lathe) - 0.059, 0.1);
  float shine = fillw(abs(x + 0.41 + 0.37 * y * y) - 0.065, 0.1);
  float face = 0.19 + 0.69 * (1.0 - smoothstep(-0.24, 0.52, x)) - 0.15 * smoothstep(0.28, 0.62, ax);
  vec3 enamel = mix(c1, c0, face);
  enamel = mix(enamel, c2, 0.81 * band + shine * 0.35);
  enamel = mix(enamel, c1, 0.65 * smoothstep(0.08, 0.19, lathe - 0.26));
  vec3 pot = mix(c1, enamel, fillw(bowl, 0.2));
  float rim = (length(vec2(x, (y - 0.46) * 3.55)) - 0.79) * 0.4;
  float throat = (length(vec2(x, (y - 0.48) * 4.85)) - 0.675) * 0.35;
  float front = (length(vec2(x, (y - 0.375) * 3.55)) - 0.79) * 0.4;
  vec3 metal = mix(c0, c2, 0.54 + 0.42 * cos(8.0 * x + p_gleam));
  vec3 inside = mix(c1, c0, 0.24 * smoothstep(0.37, 0.59, y));
  vec3 lip = mix(metal, inside, fillw(throat, 0.08));
  pot = mix(pot, c1, fillw(front, 0.18));
  pot = mix(pot, lip, fillw(rim, 0.12));
  float d = min(body, min(front, rim));
  return vec4(inked(pot, d * 1.45), fillw(d, 0.3));
}`,
});

export const rimArrow = defineShape({
  name: 'ricochet-arrow',
  about: 'A straight shaft with bound nock, swept vanes and a two-faced barbed point.',
  params: { girth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float wood = max(max(-0.945 - x, x - 0.74), (y - 0.214 * p_girth) * 0.32);
  float head = max((x - 0.94 + y * 0.48) * 0.62, 0.607 - x - 0.135 * y);
  float vane = max(max(-0.844 - x - 0.11 * y, x + 0.484 + 0.235 * y), (y - 0.65) * 0.32);
  float cut = abs(x + 0.643 + 0.226 * y) - 0.016;
  vane = max(vane, -cut);
  float d = min(wood, min(head, vane));
  float wrap = min(abs(x - 0.55), abs(x + 0.407)) - 0.041;
  vec3 pole = mix(c0, c2, 0.54 * smoothstep(-0.1, 0.07, uv.y));
  pole = mix(pole, c1, fillw(wrap, 0.05));
  vec3 tail = mix(c1, c0, 0.37 * step(0.0, uv.y));
  vec3 point = mix(c0, c2, smoothstep(-0.04, 0.03, uv.y));
  vec3 arrow = mix(tail, pole, fillw(wood, 0.07));
  arrow = mix(arrow, point, fillw(head, 0.12));
  return vec4(inked(arrow, d * 1.7), fillw(d, 0.12));
}`,
});
