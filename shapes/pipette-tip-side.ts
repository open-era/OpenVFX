import { defineShape } from '../core/define.ts';

// Single fluted pipette tip scaled tightly to its own width (halfW = 1.15 * r) for orthogonal 3D crossing planes.
export const pipetteTipSide = defineShape({
  name: 'pipette-tip-side',
  about: 'A single tightly-framed fluted socket and hollow conical pipette tip matching pipette-tips.',
  params: { halfW: 0.14, length: 0.59, r: 0.12, bore: 0.16, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_halfW;
  float h = p_length;
  float y = uv.y / h;
  float r = p_r;
  float seed = sin(p_phase);
  float lip = max(r * p_bore, min(r * 0.31, PIXEL * 0.55));
  float z = clamp((y + 1.0) / 1.38, 0.0, 1.0);
  float radius = mix(lip, r * 0.8, z * (0.64 + 0.36 * z));
  float side = x / radius;
  float axial = 0.07 * seed - 0.48;
  float cone = max(abs(x) - radius, max(-1.0 - y, y - 0.42) * h);
  float socket = max(abs(x) - r * 0.92, (abs(y - 0.66) - 0.28) * h);
  float roll = max(abs(x) - r * 1.1, (abs(y - 0.94) - 0.065) * h);
  float ridge = max(abs(x) - r, (abs(y - 0.41) - 0.036) * h);
  float body = min(min(socket, cone), min(roll, ridge));
  float a = x / r;
  float wall = smoothstep(0.46, 0.91, abs(side));
  float strip = 1.0 - smoothstep(0.06, 0.24, abs(side - axial));
  vec3 glass = mix(c1, c0, 0.22 + 0.68 * wall);
  glass = mix(glass, c2, 0.82 * strip + 0.12 * z);
  float grooves = smoothstep(-0.48, 0.42, cos(17.0 * a));
  vec3 grip = mix(c1, c0, (0.34 + 0.56 * grooves) * (1.0 - 0.6 * abs(a)));
  grip = mix(grip, c2, 0.73 * (1.0 - smoothstep(0.06, 0.17, abs(a - axial))));
  vec3 paint = mix(glass, grip, step(0.38, y));
  float band = min(roll, ridge);
  paint = mix(paint, mix(c0, c2, 0.54 - 0.38 * a), fillw(band, 0.035));
  float hole = length(vec2(a, (y - 0.968) * 16.0)) - 0.86;
  paint = mix(paint, c1, fillw(hole * r * 0.38, 0.038));
  paint = mix(paint, c2, 1.0 - smoothstep(0.012, 0.048, abs(y + 0.974)));
  return vec4(inked(paint, body * 7.0), fillw(body, 0.11));
}`,
});
