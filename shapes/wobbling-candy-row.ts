import { defineShape } from '../core/define.ts';

export const candyTwists = defineShape({
  name: 'candy-row-twists',
  about: 'Two pinched fans of pleated foil with crimped cut edges.',
  params: { fan: 0.36, roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float t = clamp((x - 0.49) / 0.39, 0.0, 1.0);
  float h = 0.145 + t * (p_fan - 0.145);
  float y = uv.y + p_roll * uv.x * t * 0.07;
  float fold = y / h;
  float endCut = 0.92 - 0.048 * abs(fold) + 0.026 * cos(fold * 10.0);
  float d = max(max(0.38 - x, x - endCut), abs(y) - h);
  float ridge = cos(7.5 * fold + p_roll * 0.6);
  vec3 foil = mix(c1, c0, smoothstep(-0.9, 0.15, ridge));
  foil = mix(foil, c2, 0.48 * smoothstep(0.5, 1.0, ridge));
  return vec4(inked(foil, d), fillw(d, 0.36));
}`,
});

export const candyShell = defineShape({
  name: 'candy-row-shell',
  about: 'Polished boiled sugar with diagonal ribbons turning around an ellipsoid.',
  params: { roll: 0, bands: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.555, 0.49);
  float r = length(q);
  float d = (r - 1.0) * 0.49;
  vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q,q))));
  float stripe = cos((n.x + 0.54 * n.y + 0.32 * n.z + p_roll) * p_bands * 3.14159);
  vec3 sugar = mix(c0, c1, smoothstep(0.23, 0.48, stripe));
  float key = clamp(dot(n, vec3(-0.36, 0.65, 0.66)), 0.0, 1.0);
  sugar *= 0.58 + 0.42 * key;
  sugar = mix(sugar, c2, 0.32 * smoothstep(0.84, 1.0, r));
  vec2 glint = (q - vec2(-0.32, 0.51)) / vec2(0.31, 0.125);
  glint.y -= 0.98 * glint.x;
  float gleam = max(fillw((length(glint)-1.0)*0.07, 0.1), fillw(length(q-vec2(0.13,0.66))-0.09, 0.1));
  return vec4(inked(mix(sugar, c2, gleam), d), fillw(d, 0.55));
}`,
});
