import { defineShape } from '../core/define.ts';

/** Coordinates are measured in plate heights, with the axle at the origin. */
export const floorMarker = defineShape({
  name: 'floor-marker-flip',
  about: 'A recessed floor socket, pivoting enamel plate, inset numerals and knurled hinge.',
  params: { layer: 0, tilt: 0, span: 0.49, depth: 0.36, glyph: 1, trim: 0.06, left: 0, right: 7, shine: 0.4, teeth: 5 },
  glsl: `float fmBox(vec2 p, vec2 b, float cut) {
  vec2 d = abs(p) - b;
  return max(max(d.x, d.y), (d.x + d.y + cut) * 0.7071);
}
float fmBar(vec2 p, float halfLen) {
  return max(abs(p.y) - 0.143, (abs(p.x) + abs(p.y) - halfLen - 0.058) * 0.7071);
}
float fmDigit(vec2 p, float code) {
  float d = 2.0;
  if (mod(code, 2.0) > 0.5) d = min(d, fmBar(p - vec2(0.0, 0.84), 0.42));
  if (mod(floor(code / 2.0), 2.0) > 0.5) d = min(d, fmBar(p.yx - vec2(0.42, 0.42), 0.42));
  if (mod(floor(code / 4.0), 2.0) > 0.5) d = min(d, fmBar(p.yx - vec2(-0.42, 0.42), 0.42));
  if (mod(floor(code / 8.0), 2.0) > 0.5) d = min(d, fmBar(p + vec2(0.0, 0.84), 0.42));
  if (mod(floor(code / 16.0), 2.0) > 0.5) d = min(d, fmBar(p.yx + vec2(0.42, 0.42), 0.42));
  if (mod(floor(code / 32.0), 2.0) > 0.5) d = min(d, fmBar(p.yx - vec2(0.42, -0.42), 0.42));
  if (code >= 64.0) d = min(d, fmBar(p, 0.42));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 0.9 + vec2(0.0, 0.30);
  float w = p_span;
  float lean = cos(p_tilt);
  float rise = sin(p_tilt) - p_depth * lean;
  if (p_layer < 0.5) {
    float z = clamp(-q.y / p_depth, 0.0, 1.0);
    vec2 b = vec2((q.x - 0.125 * z) / (1.0 + 0.12 * z), q.y + 0.5 * p_depth);
    float edge = fmBox(b, vec2(w + 0.064, p_depth * 0.5 + 0.053), 0.065);
    float bottom = fmBox(b - vec2(0.0, -0.045), vec2(w + 0.064, p_depth * 0.5 + 0.053), 0.065);
    float lip = min(edge, bottom);
    vec3 paint = mix(c0 * 0.29, c0 * 0.66, fillw(edge, 0.1));
    paint = mix(paint, c1, stroke(edge + 0.026, 0.025));
    float notch = abs(b.y + 0.25 * abs(b.x) - 0.04) - 0.021;
    paint = mix(paint, c2, fillw(max(notch, abs(b.x) - w * 0.55), 0.06));
    return vec4(inked(paint, lip * 2.4), fillw(lip, 0.12));
  }
  if (p_layer > 2.5) {
    vec2 a = vec2(abs(q.x), q.y);
    float spindle = fmBox(a, vec2(w + 0.095, 0.038), 0.014);
    float collar = fmBox(a - vec2(w * 0.78, 0.0), vec2(w * 0.21, 0.071), 0.024);
    float d = min(spindle, collar);
    vec3 metal = mix(c0, c1, fillw(collar, 0.08));
    metal *= 0.48 + 0.52 * smoothstep(-0.046, 0.018, q.y);
    metal = mix(metal, c2, stroke(q.y - 0.019, 0.017));
    float grooves = abs(fract((a.x / w - 0.57) * p_teeth / 0.42) - 0.5);
    metal *= 1.0 - 0.55 * fillw(max(collar + 0.01, 0.04 * (grooves - 0.14)), 0.03);
    return vec4(inked(metal, d * 2.9), fillw(d, 0.07));
  }
  // Invert the rotating plane so that the number and border stay glued to the plate.
  float v = q.y / (rise < 0.0 ? min(-0.001, rise) : max(0.001, rise));
  float x = (q.x - 0.125 * lean * clamp(v, 0.0, 1.0)) / (1.0 + 0.12 * lean * clamp(v, 0.0, 1.0));
  vec2 face = vec2(x, v - 0.5);
  float edge = fmBox(face, vec2(w, 0.5), 0.095);
  if (p_layer < 1.5) {
    float shine = abs(x + 0.28 * v - p_shine);
    vec3 paint = c0 * (0.33 + 0.20 * v + 0.18 * fillw(shine - 0.068, 0.18));
    paint = mix(paint, c1, fillw(-edge - p_trim, 0.065));
    paint = mix(paint, c2, stroke(edge + p_trim + 0.024, 0.014));
    if (rise < 0.0) {
      float ribs = abs(fract(7.0 * v) - 0.5);
      paint = mix(paint, c1, fillw(max(ribs - 0.10, abs(x) - w * 0.64), 0.05));
    }
    float cap = fmBox(q - vec2(0.125 * lean, rise), vec2((w - 0.089) * (1.0 + 0.12 * lean), 0.024 * abs(lean) + 0.004), 0.012);
    paint = mix(paint, mix(c1, c2, 0.55), fillw(cap, 0.042));
    float outside = min(edge, cap);
    return vec4(inked(paint, outside * 3.2), fillw(outside, 0.08));
  }
  if (rise < 0.025) return vec4(c0, 0.0);
  bool pair = p_left > 0.5;
  float pitch = pair ? 0.82 : 0.0;
  float code = pair && x < 0.0 ? p_left : p_right;
  float fit = p_glyph * (1.0 - 1.35 * max(0.0, p_trim - 0.055));
  vec2 digit = vec2(x / w * (pair ? 2.35 : 1.25), (v - 0.515) * 3.16) / fit;
  digit.x += x < 0.0 ? pitch : -pitch;
  if (code == 6.0) digit.x += 0.42;
  float d = fmDigit(digit, code);
  vec3 lamp = mix(c0, c1, 0.32 * smoothstep(0.1, 0.9, v));
  return vec4(lamp, fillw(d, 0.13));
}`,
});
