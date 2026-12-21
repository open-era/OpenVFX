import { defineShape } from '../core/define.ts';

// In oblique projection the back edge meets the foot of the next riser.
export const countingTread = defineShape({
  name: 'counting-tread',
  about: 'A stair with a shaded return, a bevel and two inset tracks that charge with its number.',
  params: { span: 2, run: 1, depth: 1, rise: 0.4, charge: 0, sweep: 0, polish: 0.5, stripe: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 box = vec2((p_span + p_run) * 0.53, p_depth * 0.55 + p_rise);
  vec2 p = uv * box;
  float back = p.y / p_depth + 0.5;
  float across = p.x - p_run * (back - 0.5);
  float halfSpan = p_span * 0.5;
  float along = (p.x - halfSpan) / p_run + 0.5;
  float frontY = p.y + 0.5 * p_depth;
  float sideY = frontY - along * p_depth;
  float top = max(abs(across) - halfSpan, abs(p.y) - 0.5 * p_depth);
  float face = max(abs(p.x + 0.5 * p_run) - halfSpan, abs(frontY + 0.5 * p_rise) - 0.5 * p_rise);
  float side = max(abs(p.x - halfSpan) - 0.5 * p_run, abs(sideY + 0.5 * p_rise) - 0.5 * p_rise);
  float d = min(top, min(face, side)) / box.y;
  float wave = (1.0 - smoothstep(0.0, 0.32, abs(across / halfSpan - p_sweep))) * p_polish;
  float track = (1.0 - smoothstep(0.025, 0.05, abs(abs(across) - halfSpan + 0.17)))
              * smoothstep(0.08, 0.16, min(back, 1.0 - back));
  vec3 stone = mix(c1, c0, 0.14 + 0.18 * (1.0 - clamp(back, 0.0, 1.0)) + 0.22 * p_charge);
  stone *= 0.52 + 0.22 * p_charge + 0.28 * wave;
  // A lit enamel inset gives the outlined numeral a clean field even on a dark riser.
  float inset = max(abs(p.x) - 0.41 * p_depth, abs(p.y) - 0.39 * p_depth);
  float plate = 1.0 - smoothstep(-0.025, 0.015, inset + 0.12 * (1.0 - p_charge));
  stone = mix(stone, mix(c0, c2, 0.24) * 1.28, plate * p_charge);
  stone = mix(stone, c2, track * (0.32 + 0.68 * p_charge));
  vec3 wall = c1 * (0.34 + 0.22 * p_charge);
  float bar = max(abs(p.x + 0.5 * p_run) - halfSpan * 0.93, abs(frontY + p_rise * 0.46) - p_rise * p_stripe * 0.5);
  float lit = 1.0 - smoothstep(p_charge - 0.08, p_charge, (p.x + 0.5 * p_run) / p_span + 0.46);
  wall = mix(wall, mix(c0, c2, 0.72), lit * fillw(bar / box.y, 0.08));
  vec3 end = mix(c1, c2, 0.64) * (0.58 + 0.34 * p_charge);
  vec3 rgb = side < face ? end : wall;
  if (top <= min(face, side)) rgb = stone;
  float bevel = 1.0 - smoothstep(0.015, 0.044, abs(frontY));
  rgb = mix(rgb, c0, bevel * (1.0 - smoothstep(0.0, 0.025, abs(p.x + 0.5 * p_run) - halfSpan)));
  return vec4(inked(rgb, d), fillw(d, 0.16));
}`,
});
