import { defineShape } from '../core/define.ts';

export const feltEdge = defineShape({
  name: 'felt-edge-shade',
  about: 'Brushed baize, an inward penumbra and a bound perimeter with evenly spaced running stitches.',
  params: { height: 0.66, corners: 0.52, reach: 0.66, depth: 0.88, nap: 0.68, stitches: 18, seed: 1, shade: 0, dyed: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 halfMat = vec2(0.94, 0.94 * p_height);
    float r = halfMat.y * p_corners;
    vec2 run = halfMat - r;
    vec2 q = abs(uv) - run;
    float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
    float hem = 0.084 * p_height;
    if (p_layer > 1.5) {
      // Arc length from the upper midpoint, mirrored across the two axes.
      float bend = r - hem * 0.55;
      float quarter = run.x + run.y + bend * 1.5707963;
      float along = run.x + bend * atan(max(0.0001, q.x), max(0.0001, q.y));
      if (q.x <= 0.0) along = abs(uv.x);
      if (q.y <= 0.0) along = quarter - abs(uv.y);
      float dash = abs(fract(along / quarter * p_stitches + 0.5) - 0.5);
      float seam = abs(d + hem * 0.55);
      float thread = (1.0 - smoothstep(0.22, 0.32, dash)) * fillw(seam - max(0.011, PIXEL * 0.46), 0.015);
      vec3 piping = mix(c1 * 0.19, c0 * 0.45, 1.0 - smoothstep(0.0, hem * 0.54, seam));
      return vec4(mix(piping * (1.0 - 0.38 * p_shade), c2 * 0.94, thread), fillw(seam - hem * 0.56, hem));
    }
    // Fibres stay registered to the cloth as the light changes.
    vec2 grain = uv + vec2(p_seed, -p_seed * 0.31);
    float pile = vnoise(grain * vec2(12.0, 17.0));
    float lint = vnoise(vec2(grain.x + grain.y * 0.35, grain.y) * vec2(125.0, 62.0));
    float fleck = hash21(mod(floor(grain * 185.0), 173.0));
    float brush = vnoise(vec2(grain.x * 6.0, (grain.y - 0.25 * grain.x) * 35.0));
    float tooth = (pile - 0.5) * 0.16 + (brush - 0.5) * 0.18 + (lint - 0.5) * 0.29 + (fleck - 0.5) * 0.14;
    float field = length(uv / halfMat) + 0.09 * (brush - 0.5);
    float pool = 1.0 - smoothstep(0.32, 0.79, field);
    float outer = smoothstep(0.58, 0.95, field);
    vec3 wool = mix(c0, c2, mix(0.07 + 0.12 * brush, 0.85 * pool, p_dyed));
    wool = mix(wool, c1, mix(0.08 + 0.07 * pile, 0.91 * outer, p_dyed)) * (0.66 + p_nap * tooth);
    float face = fillw(d + hem * 0.52, 0.11);
    if (p_layer < 0.5) return vec4(inked(wool, d * 2.0), face);
    float inward = max(0.0, -d - hem) / halfMat.y;
    float corners = smoothstep(0.4, 1.2, length(uv / halfMat));
    float front = p_reach * (0.12 + 0.88 * p_shade) * (0.88 + 0.24 * corners);
    float amount = (1.0 - smoothstep(0.0, front, inward)) * p_depth * (0.08 + 0.92 * p_shade);
    vec3 shadow = mix(c0, c1, 0.34) * (0.09 + 0.05 * lint);
    if (EDGE < 0.2) return vec4(mix(wool, shadow, amount), face * fillw(inward - front, 0.03));
    return vec4(shadow, face * amount);
  }`,
});
