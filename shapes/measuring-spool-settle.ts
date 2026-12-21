import { defineShape } from '../core/define.ts';

// Two pressed flanges. A short vertical extrusion gives the near lip a rolled edge.
export const spoolFlange = defineShape({
  name: 'measuring-spool-flange',
  about: 'Bevelled reel cheek with a recessed winding socket and a turned metal edge.',
  params: { depth: 0.23, bore: 0.28, gleam: -0.36 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 face = vec2(uv.x, (uv.y - 0.045) / p_depth);
  float r = length(face);
  float d = length(vec2(uv.x, max(abs(uv.y) - 0.045, 0.0) / p_depth)) - 0.82;
  float shine = exp(-38.0 * (uv.x - p_gleam) * (uv.x - p_gleam));
  vec3 lip = mix(c1, c0, 0.23 + 0.65 * shine);
  vec3 plate = mix(c0, c2, clamp(0.24 + face.y * 0.28 + 0.4 * shine, 0.0, 1.0));
  plate = mix(plate, c1, stroke(r - 0.69, 0.042) * 0.74);
  plate = mix(plate, c2, stroke(r - 0.745, 0.034));
  plate = mix(plate, c1, fillw(r - p_bore - 0.083, 0.14));
  plate = mix(plate, c2, stroke(r - p_bore - 0.035, 0.045));
  vec3 socket = mix(0.28 * c1, c0, 0.72 * smoothstep(-0.2, 0.92, -face.y / p_bore));
  plate = mix(plate, socket, fillw(r - p_bore, 0.075));
  vec3 paint = mix(lip, plate, fillw(r - 0.8, 0.15));
  return vec4(inked(paint, d * 1.45), fillw(d, 0.22));
}`,
});

export const measuringWrap = defineShape({
  name: 'measuring-spool-wrap',
  about: 'A graduated strip following the curved front of a reel, with a riveted end tab.',
  params: { half: 0.33, depth: 0.23, divisions: 16, phase: 0, tab: 0.43 },
  glsl: `vec4 shape(vec2 uv) {
  float x = clamp(uv.x / 0.71, -1.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - x*x));
  float y = uv.y + p_depth * 0.71 * z;
  float d = max(abs(uv.x) - 0.71, abs(y) - p_half);
  float v = y / p_half;
  float s = asin(x) * p_divisions / 3.14159265 + p_phase;
  float tick = abs(fract(s + 0.5) - 0.5);
  float major = 1.0 - step(0.5, abs(mod(floor(s + 0.5) + 2.0, 4.0) - 2.0));
  float dist = tick * 2.23 * z / p_divisions;
  float line = max(dist - max(0.017 + 0.011 * major, PIXEL * 0.46), (0.29 - major * 0.66 - v) * p_half);
  vec3 tape = mix(c1, c0, 0.20 + 0.8 * z);
  tape = mix(tape, c2, 0.27 * exp(-32.0 * (x + 0.39) * (x + 0.39)));
  vec3 printColor = c1 * 0.38;
  tape = mix(tape, printColor, fillw(line, 0.045));
  tape = mix(tape, printColor, stroke(y + 0.68 * p_half, 0.028));
  tape = mix(tape, c1, fillw((0.88 - abs(v)) * p_half, 0.08));
  float dx = uv.x - p_tab;
  float tab = max(abs(dx) - 0.079, abs(y) - p_half * 0.94);
  tape = mix(tape, c1, fillw(tab - 0.018, 0.08));
  tape = mix(tape, c2, fillw(tab, 0.08));
  float rivets = length(vec2(dx, abs(y) - p_half * 0.54));
  tape = mix(tape, c1, fillw(rivets - 0.036, 0.04));
  return vec4(inked(tape, d * 1.55), fillw(d, 0.24));
}`,
});
