import { defineShape } from '../core/define.ts';

// Halite cleaves in right angles. Two shelves cut across the shaded side of the shaft.
export const saltPillar = defineShape({
  name: 'salt-pillar',
  about: 'A stepped salt prism splitting along a luminous fault through its waist.',
  params: { split: 0, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float roof = 0.91 - abs(x + 0.18) * 0.14;
  float foot = 0.91 - abs(x + 0.18) * 0.13;
  float d = max(y - roof, -y - foot);
  d = max(d, max(-x - 0.82, x - 0.83));
  d = max(d, min(x - 0.52, y - 0.56 - 0.12 * x));
  d = max(d, min(-x - 0.60, -y - 0.48 + 0.11 * x));
  float fault = x * p_lean + 0.19 * abs(x + 0.24) - 0.35 * abs(x - 0.12) + 0.34 * abs(x - 0.42) - 0.15;
  float gap = abs(y - fault) - p_split * (0.94 + 0.25 * abs(x));
  d = max(d, -gap);
  float side = step(-0.18, x);
  vec3 salt = mix(c0, c1, side);
  float bands = fract((y + abs(x + 0.18) * 0.13) * 3.4);
  salt = mix(salt, c2, 0.28 * step(0.87, bands));
  salt = mix(salt, c2, 0.73 * step(0.69 + abs(x + 0.18) * 0.13, y));
  salt = mix(salt, c2, 0.76 * step(abs(x + 0.18), 0.045));
  float rim = 1.0 - smoothstep(0.055, 0.12, gap);
  return vec4(mix(inked(salt, d), c2, rim * 0.94), fillw(d, 0.36));
}`,
});
