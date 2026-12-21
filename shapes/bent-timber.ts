import { defineShape } from '../core/define.ts';

// x runs along the timber. Unbend the face before cutting the growth rings so
// that even the smallest details travel with the wood as it takes the load.
export const bentTimber = defineShape({
  name: 'bent-timber',
  about: 'A bowing strip of timber with a planed edge, an oval knot and wavy growth lines.',
  params: { bow: 0.35, depth: 0.25, knot: -0.53, lines: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.9;
  float y = (uv.y - p_bow * (0.43 - x*x)) / p_depth;
  float end = (abs(x - 0.034*y) - 1.0) * 0.9;
  float side = (abs(y) - 1.0) * p_depth;
  float d = max(max(end, side), 0.707 * (end + side + 0.021));
  float dx = x - p_knot;
  float dy = y + 0.19 + 0.05*sin(p_phase);
  float radius = length(vec2(dx * 6.7, dy * 2.9));
  float sweep = 0.095*sin(6.3*x + p_phase) + 0.034*sin(17.0*x + 2.0*y + p_phase);
  float grain = dy - sweep + 0.42 * dy / (0.32 + radius*radius);
  float cycle = grain*p_lines + 0.06*sin(25.0*x + 7.0*y);
  float groove = abs(fract(cycle + 0.5) - 0.5);
  float cut = 1.0 - smoothstep(0.035, 0.14, groove);
  float streak = smoothstep(-0.35, 0.88, sin(8.2*x + 11.0*y + p_phase));
  vec3 face = mix(c0, c2, 0.13 + 0.15*y + 0.14*streak);
  face = mix(face, c1 * 0.58, cut*(0.14 + 0.32*streak));
  float ring = abs(radius - 0.81 + 0.06*sin(9.0*dy));
  face = mix(face, c1 * 0.46, 1.0 - smoothstep(0.036, 0.14, ring));
  face = mix(face, c1 * 0.34, 1.0 - smoothstep(0.38, 0.53, radius));
  face = mix(face, c2, 1.0 - smoothstep(0.017, 0.065, abs(y - 0.85)));
  vec3 edge = mix(c1, c0, 0.25 + 0.14*sin(5.0*x)) * (0.67 - 0.21*cut);
  face = mix(edge, face, smoothstep(-0.65, -0.60, y));
  face = mix(face, c2*0.87, 1.0 - smoothstep(0.01, 0.055, abs(y + 0.6)));
  return vec4(inked(face, d*2.5), fillw(d, 0.18));
}`,
});
