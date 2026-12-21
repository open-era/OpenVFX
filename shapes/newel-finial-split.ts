import { defineShape } from '../core/define.ts';

// The saddle, bead and square shoulder stay on the rail after the ornament comes off.
export const newelSeat = defineShape({
  name: 'newel-seat',
  about: 'A panelled stair newel with a turned foot for the finial and a stepped cornice.',
  params: { grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float shaft = max(x - 0.62, abs(y + 0.37) - 0.59);
  float bevel = max(x - 0.72 - 0.52 * (y - 0.19), abs(y - 0.25) - 0.13);
  float lip = max(x - 0.94, abs(y - 0.44) - 0.10);
  float neck = max(x - 0.39 - 2.8 * (y - 0.74) * (y - 0.74), abs(y - 0.72) - 0.20);
  float bead = length(vec2(uv.x, (y - 0.78) * 5.5)) - 0.61;
  float d = min(min(shaft, bevel), min(lip, min(neck, bead * 0.32)));
  float panel = max(abs(uv.x + 0.09) - 0.33, abs(y + 0.42) - 0.40);
  float grain = sin(33.0 * uv.x + 2.7 * sin(y * 5.0 + p_grain));
  vec3 col = mix(c0, c1, 0.23 + 0.09 * grain + 0.62 * step(0.38, uv.x));
  col = mix(col, c1, 0.76 * fillw(panel, 0.2));
  col = mix(col, c2, stroke(panel, 0.052));
  if (y > 0.12) {
    col = mix(c1, c0, 0.7 * (1.0 - smoothstep(-0.4, 0.5, uv.x)));
    if (y > 0.34 && y < 0.54) col = mix(c0, c2, step(0.42, y));
    if (y > 0.54) col = mix(c1, c0, 1.0 - smoothstep(0.02, 0.62, abs(uv.x + 0.17)));
    if (bead < 0.0) col = mix(c2, c1, smoothstep(0.0, 0.60, uv.x));
  }
  return vec4(inked(col, d), fillw(d, 0.28));
}`,
});

export const stairRail = defineShape({
  name: 'newel-stair-rail',
  about: 'Raked handrail with a moulded edge and two recessed spindles.',
  params: { rake: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y - p_rake * uv.x - 0.15;
  float edge = abs(uv.x) - 0.95;
  float rail = max(abs(h) - 0.13, edge);
  float dx = min(abs(uv.x + 0.26), abs(uv.x - 0.55));
  float spindle = max(dx - 0.067 - 0.038 * smoothstep(-0.42, -0.28, h), max(h, -0.94 - uv.y));
  float d = min(rail, spindle);
  vec3 col = mix(c1, c0, 0.48 * (1.0 - smoothstep(0.01, 0.07, dx)));
  if (h > -0.13) col = mix(c1, c0, 0.7 * step(-0.055, h));
  if (h > 0.035) col = c2;
  return vec4(inked(col, d * 1.5), fillw(d, 0.15));
}`,
});

// Both sides sample the same cut in the unbroken turning. As the sides roll out,
// a second edge behind the cut reveals the depth of the exposed cross section.
export const carvedFinial = defineShape({
  name: 'carved-newel-finial',
  about: 'A fluted acorn turning with a crown bead and a running split along the grain.',
  params: { side: 0, run: 0, reveal: 0, knot: 0, flutes: 8 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x;
  float v = (y + 0.075) / 0.79;
  float radius = 0.815 - 0.13 * v;
  float nx = x / radius;
  float z = sqrt(max(0.0, 1.0 - nx * nx - v * v));
  float az = atan(nx, max(0.01, z));
  float flute = cos(az * p_flutes + p_knot);
  float body = (length(vec2(nx, v)) - 1.0) * 0.77;
  body += 0.025 * flute * smoothstep(-0.35, -0.2, y);
  float bead = max(abs(x) - 0.29, abs(y - 0.65) - 0.065);
  float tip = length(vec2(x, y - 0.79)) - 0.156;
  float d = min(body, min(bead, tip));
  float lip = y + 0.29 + 0.12 * z;
  float shade = clamp(0.56 * z - 0.45 * nx + 0.26 * v + 0.36, 0.0, 1.0);
  vec3 col = mix(c1, c0, shade * (0.78 - 0.22 * flute));
  col = mix(col, c2, 0.76 * smoothstep(0.66, 0.96, shade - 0.23 * flute));
  if (lip < -0.07) col = mix(c1, c0, 0.18 + 0.45 * shade);
  if (abs(lip) < 0.078 || bead < 0.0) col = mix(c1, c2, 0.36 + 0.64 * shade);
  if (tip < 0.0 && y > 0.70) col = mix(c1, c2, clamp(0.5 + 3.7 * (y - 0.79 - x), 0.0, 1.0));
  float saw = abs(fract(1.93 * y + 0.48 + p_knot * 0.13) - 0.5) - 0.25;
  float tooth = abs(fract(4.21 * y + p_knot) - 0.5) - 0.25;
  float seam = x - (0.55 * saw + 0.18 * tooth + 0.045 * p_knot) * (1.0 - 0.79 * y * y);
  if (p_side == 0.0) {
    float openCut = smoothstep(0.97 - 1.98 * p_run, 1.06 - 1.98 * p_run, y);
    col = mix(col, c2, openCut * stroke(seam - 0.046, 0.065));
    col = mix(col, c1 * 0.20, openCut * stroke(seam, 0.069));
  } else {
    float cut = p_side * seam;
    float depth = p_reveal * 0.34 * z;
    float fibre = 0.5 + 0.5 * sin(64.0 * cut + 9.0 * y + 2.0 * sin(11.0 * y));
    vec3 heart = mix(c1 * 0.41, c2, (0.12 + 0.33 * fibre) * z);
    col = mix(col, heart, fillw(cut - depth, 0.12));
    col = mix(col, c2, stroke(cut - depth, 0.056));
    d = max(d, -cut);
  }
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});
