import { defineShape } from '../core/define.ts';

// Fold a hexagonal growth front into six ridges. Truncating the tips makes
// each new arm start with a flat cleavage face before it grows to a point.
export const kelpHalite = defineShape({
  name: 'kelp-halite',
  about: 'A square seed crystal with six ridged arms and a travelling face reflection.',
  params: { growth: 1, breadth: 0.38, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float sector = 1.04719755;
    float a = mod(atan(uv.y, uv.x + 0.00001) + sector * 0.5, sector) - sector * 0.5;
    vec2 q = length(uv) * vec2(cos(a), sin(a));
    float h = p_breadth * 0.5;
    float run = 0.93 - 0.8660254 * p_breadth;
    float slope = dot(vec2(q.x - 0.93, abs(q.y)), normalize(vec2(h, run)));
    float arm = max(slope, q.x - (0.19 + 0.74 * p_growth));
    float seed = max(abs(uv.x), abs(uv.y)) - 0.235;
    float d = min(seed, arm);
    float side = smoothstep(-0.014, 0.014, q.y);
    vec3 col = mix(c1, c0, 0.28 + 0.72 * side);
    col = mix(col, c2, 0.76 * fillw(abs(q.y) - 0.032, 0.08));
    col = mix(col, mix(c2, c0, step(uv.y, uv.x) * 0.48), fillw(seed, 0.2));
    col = mix(col, c1, 0.82 * (1.0 - fillw(d + max(0.048, PIXEL * 0.65), 0.1)));
    float shine = abs(uv.x + uv.y * 0.42 + 1.24 - p_gleam * 2.48);
    col = mix(col, c2, fillw(shine - 0.115, 0.18));
    return vec4(inked(col, d), fillw(d, 0.24));
  }`,
});
