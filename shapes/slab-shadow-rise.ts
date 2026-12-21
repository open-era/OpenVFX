import { defineShape } from '../core/define.ts';

export const liftedAshlar = defineShape({
  name: 'lifted-ashlar',
  about: 'A quarried block with a chipped lip, a split across the bed and recessed tooling on its face.',
  params: { seam: 0.24, grain: 2 },
  glsl: `vec4 shape(vec2 uv) {
  // Extrude the front rectangle along the receding edge, clipping all six corners.
  vec2 q = uv + vec2(0.13, 0.29);
  float slope = q.x - q.y * 0.4483;
  float d = max(max(abs(uv.x) - 0.91, abs(uv.y) - 0.81), (abs(slope) - 1.0131) * 0.91);
  d = max(d, (abs(uv.x + uv.y) - 1.62) * 0.707);
  float z = clamp((q.y - 0.52) / 0.58, 0.0, 1.0);
  float x = q.x - 0.26 * z;
  float y = q.y - 0.58 * z;
  float rough = vnoise(vec2(x * 15.0, uv.y * 6.0 + p_grain));
  float notch = max(abs(x + 0.49) * 2.4, abs(q.y - 0.52)) - 0.11;
  float corner = min(q.x - 0.78, slope - 0.547);
  float lip = q.y - 0.52 + max(0.0, -notch) * 0.8 + 0.036 * (rough - 0.5);
  float side = smoothstep(-0.018, 0.018, corner);
  float top = smoothstep(-0.015, 0.015, lip);
  float strata = vnoise(vec2(x * 3.4 + p_grain, uv.y * 12.0 + 1.8 * x));
  vec3 face = mix(c1, c0, 0.29 + 0.44 * strata);
  face *= 0.64 + 0.23 * smoothstep(-0.5, 0.48, y);
  float bevel = max(abs(q.x) - 0.715, abs(q.y) - 0.39);
  face = mix(face, c1 * 0.48, stroke(bevel, 0.043) * 0.87);
  face = mix(face, c0, stroke(bevel + 0.046, 0.026) * 0.53);
  vec3 rgb = mix(face, c1 * (0.36 + 0.32 * rough), side);
  rgb = mix(rgb, mix(c0, c2, 0.36 + 0.45 * strata), top);
  rgb = mix(rgb, c2, stroke(lip - 0.036, 0.078));
  // A single fissure turns the corner and tapers down the front.
  float fracture = x - p_seam + 0.19 * z - 0.15 * max(0.0, -lip) + 0.12 * abs(sin(uv.y * 9.0 + p_grain));
  float split = stroke(fracture, 0.032 + 0.018 * top) * smoothstep(-0.36, 0.16, uv.y);
  rgb = mix(rgb, c1 * 0.22, split);
  d += 0.018 * (rough - 0.5) + max(0.0, 0.064 - abs(x + 0.23) * 1.4) * (1.0 - top);
  return vec4(inked(rgb, d), fillw(d, 0.21));
}`,
});

export const ashlarLight = defineShape({
  name: 'ashlar-light',
  about: 'A low patch of raking light scattered by grit in the floor.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 floorUV = uv * vec2(19.0, 8.0) + p_grain;
  float grit = vnoise(floorUV);
  float r = length(uv) + 0.032 * (grit - 0.5);
  float d = r - 0.91;
  float edge = smoothstep(0.48, 0.92, r);
  vec3 rgb = mix(c1, c0, 0.24 + 0.61 * edge);
  rgb *= 0.53 + 0.16 * grit + 0.08 * smoothstep(0.76, 0.89, grit);
  return vec4(rgb, fill(d) * (1.0 - EDGE * edge * 0.93));
}`,
});

export const ashlarCast = defineShape({
  name: 'ashlar-cast',
  about: 'A chamfered footprint whose far edge slews as the light swings past the stone.',
  params: { skew: 0, softness: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x + p_skew * uv.y, uv.y);
  float d = max(max(abs(q.x) - 0.68, abs(q.y) - 0.77), (abs(q.x) + abs(q.y) - 1.34) * 0.707);
  float edge = smoothstep(-p_softness, 0.025, d);
  return vec4(mix(c0, c1, edge * 0.46), fillw(d, p_softness) * (1.0 - EDGE * edge * 0.46));
}`,
});
