import { defineShape } from '../core/define.ts';

/** The top hoop is centred at the play origin, with a radius of one in drum coordinates. */
export const rimDrum = defineShape({
  name: 'rim-drum',
  about: 'A pitched snare drum with a rolled hoop, shaded shell and paired tension lugs.',
  params: { tilt: 0.44, depth: 0.64, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.45;
  float x = q.x;
  float y = q.y;
  float arch = sqrt(max(0.0, 1.0 - x*x));
  float face = length(vec2(x, y / p_tilt));
  float sideY = -y - arch * p_tilt;
  float bottom = length(vec2(x, (y + p_depth) / p_tilt));
  float edge = min(min(face - 1.0, bottom - 1.0), max(abs(x) - 1.0, max(y, -y - p_depth)));
  float shine = pow(max(0.0, 1.0 - abs(x + 0.38)), 4.0);
  vec3 shell = mix(c1, c0, 0.12 + 0.6 * shine);
  float turn = asin(clamp(x, -1.0, 1.0)) * 1.91 + p_phase;
  float rod = abs(fract(turn + 0.5) - 0.5);
  float band = min(sideY, p_depth - sideY);
  float tab = 1.0 - smoothstep(0.045, 0.072, abs(band - 0.145));
  float lug = 1.0 - smoothstep(0.035 + 0.063 * tab, 0.063 + 0.063 * tab, rod);
  shell = mix(shell, mix(c0, c2, tab * 0.85), lug);
  shell = mix(shell, c1, 1.0 - smoothstep(0.078, 0.097, band));
  shell = mix(shell, mix(c0, c2, shine), 1.0 - smoothstep(0.04, 0.065, band));
  vec3 skin = mix(c0, c2, 0.62 - 0.33 * face - 0.16 * x);
  skin = mix(skin, c1, smoothstep(0.77, 0.85, face));
  skin = mix(skin, mix(c2, c0, 0.48 + 0.38 * sin(7.0 * x)), smoothstep(0.88, 0.91, face));
  vec3 paint = mix(skin, shell, smoothstep(0.988, 1.006, face));
  return vec4(inked(paint, edge * 1.8), fillw(edge, 0.14));
}`,
});
