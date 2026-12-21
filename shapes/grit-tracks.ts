import { defineShape } from '../core/define.ts';

// Both passes share the same ground coordinates so loose banks meet the cut edges.
export const gritTracks = defineShape({
  name: 'grit-tracks',
  about: 'Paired tread impressions with ragged berms and a moving front of deposited grit.',
  params: { gap: 0.3, breadth: 0.13, pitch: 11, phase: 0, front: -1, cover: 0, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = dot(uv, vec2(0.8660254, 0.5));
  float y = dot(uv, vec2(-0.5, 0.8660254));
  vec2 q = vec2(x, y) + vec2(p_phase, 1.7 * p_phase);
  float coarse = vnoise(q * vec2(12.0, 23.0));
  float grit = hash21(floor(q * 64.0));
  float fine = vnoise(q * 42.0);
  float dy = y - sign(y) * p_gap;
  float lane = dy / p_breadth;
  float rim = abs(lane) + (coarse - 0.5) * 0.29 + (fine - 0.5) * 0.21;
  float endCut = abs(x) - 0.75 + 0.04 * lane * lane + 0.15 * (coarse - 0.5);
  float edge = max((rim - 1.0) * p_breadth, endCut);
  float dissolve = (1.0 - p_open) * 0.38 - 0.23 + 0.14 * (coarse - 0.5) + 0.06 * (grit - 0.5);
  float front = x - p_front + 0.31 * y + 0.24 * (coarse - 0.5) + 0.07 * (grit - 0.5);
  float d;
  vec3 paint;
  if (p_cover < 0.5) {
    // Broad interlocking cleats sink into a darker floor between raised shoulders.
    float tooth = abs(fract(x * p_pitch + 0.33 * abs(lane) + 0.08 * fine) - 0.5);
    float cut = smoothstep(0.19, 0.26, tooth) * (1.0 - smoothstep(0.6, 0.8, rim));
    vec3 floorColor = mix(c0, c1, 0.06 + 0.21 * fine + 0.57 * cut) * (0.53 + 0.47 * cut);
    float bank = smoothstep(0.63, 0.8, rim);
    paint = mix(floorColor, mix(c1, c2, clamp(0.43 + 0.32 * lane + 0.25 * grit, 0.0, 1.0)), bank);
    float stones = hash21(floor(q * 39.0));
    float chips = max(edge - 0.115 * coarse, (0.77 - stones) * 0.19);
    paint = mix(paint, mix(c0, c2, grit), smoothstep(0.0, 0.02, edge));
    d = min(edge, chips);
  } else {
    float ripples = sin(49.0 * x + 5.0 * lane + 8.0 * coarse);
    float sand = clamp(0.18 + 0.43 * coarse + 0.19 * grit + 0.14 * ripples, 0.0, 1.0);
    paint = mix(c0, c1, sand);
    paint = mix(paint, c2, 0.62 * smoothstep(-0.12, -0.01, front) + 0.22 * step(0.9, grit));
    d = max(edge + 0.014 - 0.032 * fine, front);
  }
  d = max(d, dissolve);
  return vec4(inked(paint, 2.8 * d), fillw(d, 0.18));
}`,
});
