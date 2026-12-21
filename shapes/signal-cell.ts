import { defineShape } from '../core/define.ts';

// Distances are in bar half-widths, so each step has the same corner radius.
export const signalCell = defineShape({
  name: 'signal-cell',
  about: 'A rounded reception slot, its illuminated insert and the reflection crossing its face.',
  params: { layer: 0, height: 3, corner: 0.25, power: 1, lit: 1, shine: 0.5, sweep: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.45, p_height + 0.45);
    vec2 boxSize = vec2(1.0, p_height);
    vec2 edge = abs(q) - boxSize + p_corner;
    float d = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - p_corner;
    float along = 0.5 + 0.5 * q.y / p_height;
    if (p_layer < 0.5) {
      vec3 rim = mix(c1, c0, 0.45 + 0.28 * along);
      float spill = EDGE > 0.2 ? halo(max(d, 0.0), 0.26) * p_power * p_lit * 0.48 : 0.0;
      return vec4(inked(rim * (0.35 + 0.32 * p_power * p_lit), d), max(fillw(d, 0.32), spill));
    }
    float level = mix(-p_height - 0.08, p_height + 0.08, p_lit);
    float inset = max(d + 0.12, q.y - level);
    float front = along - p_sweep + q.x * 0.055;
    if (p_layer < 1.5) {
      vec3 base = mix(c1, c0, smoothstep(0.0, 0.42, along));
      vec3 face = mix(base, c2, 0.62 * smoothstep(0.48, 0.94, along));
      return vec4(face * (0.44 + 0.56 * p_power), fillw(inset, 0.28));
    }
    float gleam = max(inset + 0.045, (abs(front) - p_shine) * p_height * 2.0);
    vec3 reflection = mix(c0, c1, smoothstep(-p_shine, p_shine, front));
    return vec4(reflection, fillw(gleam, 0.2));
  }`,
});
