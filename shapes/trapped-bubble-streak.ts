import { defineShape } from '../core/define.ts';

// The two bevels meet at different angles. A thin plane of frost erases the ice
// from the narrow end rather than scaling the whole slab away under the bubbles.
export const cutIce = defineShape({
  name: 'cut-ice-seam',
  about: 'A sliver of ice with a chipped bevel, inset cleavage planes and a receding frosted edge.',
  params: { front: 1.2, bevel: 0.16, phase: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float top = 0.83 - abs(x + 0.13) * 0.19 - y;
  float base = 0.85 - abs(x - 0.36) * 0.23 + y;
  float left = min(x + 0.91 + y * 0.13, x + 0.96 - y * 0.39);
  float right = min(0.92 - x - y * 0.21, 0.97 - x + y * 0.34);
  float edge = min(min(top, base), min(left, right) * 2.3);
  float slice = x + 0.16 * y + 0.06 * abs(y - 0.24);
  float cut = min(edge, (p_front - slice) * 1.9);
  float ridge = abs(y + 0.14 - 0.24 * x);
  float facets = fract(x * 1.87 - ridge * 0.57 + p_phase + 0.14 * abs(x - 0.32));
  float stripe = smoothstep(0.54, 0.95, facets) * (1.0 - smoothstep(0.95, 1.0, facets));
  float split = abs(x + 0.39 + 0.18 * y - 0.47 * abs(y - 0.48));
  float crack = stroke(split, 0.012) * smoothstep(0.17, 0.68, y);
  crack += stroke(abs(x - 0.44 - 0.31 * abs(y + 0.46)), 0.009) * smoothstep(0.23, 0.64, -y);
  float under = step(base, top) * step(base, min(left, right) * 2.3);
  float rim = 1.0 - smoothstep(p_bevel - 0.015, p_bevel + 0.015, edge);
  float grain = vnoise(uv * vec2(14.0, 5.0) + vec2(p_phase));
  vec3 body = mix(c1, c0, 0.18 + 0.17 * (y + 0.75) + stripe * 0.26 + grain * 0.1);
  vec3 lip = mix(c2, c1, under * 0.86 + 0.1);
  vec3 ice = mix(body, lip, rim * (0.72 + 0.26 * grain));
  float line = stroke(edge - p_bevel, 0.024);
  ice = mix(ice, c2, max(line * 0.64, crack));
  float glass = mix(0.43 + stripe * 0.14 + rim * 0.34, 1.0, p_flat);
  return vec4(inked(ice, -cut), fillw(-cut, 0.26) * glass);
}`,
});

export const frozenPocket = defineShape({
  name: 'frozen-air-pocket',
  about: 'A hollow lens of trapped air with a shaded lower rim and a curved double reflection.',
  params: { rim: 0.17, flat: 0, gleam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.85;
  float light = smoothstep(-0.66, 0.68, uv.y - uv.x * 0.52);
  float shell = smoothstep(-p_rim - 0.05, -p_rim + 0.03, d);
  float bounce = smoothstep(0.18, 0.61, -uv.y + uv.x * 0.22);
  vec3 inside = mix(c1, c0, 0.34 + bounce * 0.58);
  vec3 rim = mix(c0, c2, 0.36 + 0.64 * light);
  float arc = length(uv + vec2(0.035, -0.055)) - 0.46;
  float shine = stroke(arc, 0.19) * smoothstep(0.32, 0.52, uv.y - uv.x * 0.65);
  float spot = fillw(length(uv - vec2(0.29, 0.36)) - 0.13, 0.14);
  vec3 rgb = mix(mix(inside, rim, shell), c2, max(shine, spot) * p_gleam);
  float a = mix(0.46, 1.0, max(p_flat, max(shell, max(shine, spot))));
  return vec4(inked(rgb, d), fillw(d, 0.24) * a);
}`,
});
