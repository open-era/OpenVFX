import { defineShape } from '../core/define.ts';

// Measure each plate in its own frame, from the root pin along its centre line.
export const moltFan = defineShape({
  name: 'molt-fan',
  about: 'Paired fans of bevelled vanes that shed their outer tips in sequence.',
  params: { sweep: 0, spread: 0.18, shed: 0, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(abs(uv.x) - 0.135, uv.y - 0.075);
  float d = 2.0;
  vec3 metal = c0;
  for (int j = 0; j < 6; j++) {
    float i = float(j);
    float angle = p_sweep + (2.5 - i) * p_spread;
    vec2 axis = vec2(cos(angle), sin(angle));
    float x = dot(v, axis);
    float y = dot(v, vec2(-axis.y, axis.x));
    float cut = clamp(p_shed - abs(i - 2.0), 0.0, 1.0);
    float tip = 0.815 - 0.059 * i - 0.19 * cut;
    float w = 0.048 + 0.031 * x;
    float edge = max(max(abs(y) - w, -x), (x - tip + abs(y) * 1.75) * 0.5);
    if (edge < d) {
      float ridge = smoothstep(-0.009, 0.009, y);
      float gleam = 1.0 - smoothstep(0.0, 0.055, abs(x + y * 0.8 - p_glint + i * 0.035));
      metal = mix(c0 * 0.55, c0, ridge);
      metal = mix(metal, c1 * 0.77, 0.36 + 0.4 * (1.0 - smoothstep(0.14, 0.39, x)));
      metal = mix(metal, c2, 0.65 * gleam + 0.23 * ridge);
      if (abs(x - tip + 0.165) < 0.012 || abs(y) < 0.006) metal = c1 * 0.4;
      if (edge > -0.009) metal *= 0.44;
      d = edge;
    }
  }
  return vec4(inked(metal, d * 4.0), fillw(d, 0.12));
}`,
});

export const moltChassis = defineShape({
  name: 'molt-chassis',
  about: 'A helmeted bird with a pointed bill, pinned shoulders and split tail.',
  params: { turn: 0, tail: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float x = q.x;
  float y = q.y;
  float t = (-y - 0.25) / p_tail;
  float tail = max(max(abs(x - 0.18 * t) - 0.092, -t), t - 0.57 + abs(x - 0.18 * t) * 1.8);
  vec3 col = x > 0.18 * t ? c1 : c0;
  float d = tail;
  float body = max(length(vec2(x, y * 0.7)) - 0.317, x - 0.285 - 0.45 * y);
  if (body < d) {
    col = mix(c0 * 0.45, c0, smoothstep(-0.1, 0.25, uv.x + y));
    if (y < -0.13 && abs(fract((y - x * 0.6) * 9.0) - 0.5) < 0.12) col = c1 * 0.48;
    d = body;
  }
  vec2 h = uv - vec2(0.036, 0.474);
  float bill = max(abs(h.y + 0.028 + 0.16 * h.x) - 0.15 + 0.32 * h.x, 0.105 - h.x);
  float head = length(h * vec2(1.0, 1.08)) - 0.231;
  float crest = max(abs(h.y - 0.125 + h.x * 0.27) - 0.11 - 0.31 * h.x, h.x);
  if (min(bill, min(crest, head)) < 0.0) {
    col = h.y > 0.065 ? c2 : c0;
    if (head > 0.0) col = h.x > 0.0 ? c2 : c1;
    float eye = length(h - vec2(0.094, 0.022));
    if (eye < 0.093) col = c1 * 0.24;
    if (eye < max(0.047, 0.54 * PIXEL)) col = c2;
  }
  d = min(d, min(bill, min(crest, head)));
  vec2 pin = q - vec2(0.314, 0.167);
  float r = length(pin);
  d = min(d, r - 0.123);
  if (r < 0.126) {
    col = r < 0.086 ? c2 : c1 * 0.42;
    if (r < 0.05 && abs(pin.y - pin.x * 0.58) < 0.014) col = c1;
  }
  vec2 axle = uv + vec2(0.0, 0.045);
  float a = atan(axle.y, axle.x + 0.00001) + p_turn;
  float hub = length(axle);
  if (hub < 0.259) col = c1 * 0.32;
  if (hub < 0.186 + 0.043 * step(0.0, cos(8.0 * a))) col = c2;
  if (hub < 0.134) col = c1;
  if (hub < 0.063) col = c2;
  return vec4(inked(col, d * 1.7), fillw(d, 0.3));
}`,
});
