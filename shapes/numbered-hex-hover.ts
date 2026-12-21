import { defineShape } from '../core/define.ts';

// Point-up hexes, with centres one circumradius apart vertically plus half a radius.
export const hexSelector = defineShape({
  name: 'numbered-hex-selector',
  about: 'Seven neighbouring keys with cut-stroke numerals and a tracked selection bezel.',
  params: { layer: 0, active: 4, gap: 0.08, weight: 0.06, glyph: 1, reach: 0.34, pulse: 0.5, shine: 0 },
  glsl: `float keyStroke(vec2 v, vec2 a, vec2 b) {
  vec2 axis = b - a;
  return length(v - a - axis * clamp(dot(v - a, axis) / dot(axis, axis), 0.0, 1.0));
}
float keyNumber(vec2 v, int n) {
  vec2 tl = vec2(-0.19, 0.34), tr = vec2(0.19, 0.34);
  vec2 ml = vec2(-0.19, 0.0), mr = vec2(0.19, 0.0);
  vec2 bl = vec2(-0.19, -0.34), br = vec2(0.19, -0.34);
  float d = 2.0;
  if (n == 1) {
    d = keyStroke(v, vec2(-0.15, 0.21), vec2(0.035, 0.34));
    d = min(d, keyStroke(v, vec2(0.035, 0.34), vec2(0.035, -0.34)));
    return min(d, keyStroke(v, bl, br));
  }
  if (n == 4) {
    d = keyStroke(v, vec2(0.12, 0.34), vec2(0.12, -0.34));
    d = min(d, keyStroke(v, vec2(0.12, 0.34), vec2(-0.245, -0.085)));
    return min(d, keyStroke(v, vec2(-0.245, -0.085), vec2(0.225, -0.085)));
  }
  d = keyStroke(v, tl, tr);
  if (n == 7) return min(d, keyStroke(v, tr, vec2(-0.115, -0.34)));
  d = min(d, keyStroke(v, bl, br));
  d = min(d, keyStroke(v, ml, mr));
  if (n == 2 || n == 3) d = min(d, keyStroke(v, tr, mr));
  if (n == 5 || n == 6) d = min(d, keyStroke(v, tl, ml));
  if (n == 2 || n == 6) d = min(d, keyStroke(v, ml, bl));
  if (n != 2) d = min(d, keyStroke(v, mr, br));
  return d;
}
vec4 shape(vec2 uv) {
  vec2 v = uv * 2.7;
  float h = 0.8660254;
  float row = v.y < 0.0 ? -1.0 : 1.0;
  float col = clamp(floor(v.x / (2.0 * h) + 0.5), -1.0, 1.0);
  vec2 middle = v - vec2(col * 2.0 * h, 0.0);
  float side = v.x < 0.0 ? -1.0 : 1.0;
  vec2 outer = v - vec2(side * h, row * 1.5);
  bool across = dot(outer, outer) < dot(middle, middle);
  vec2 q = across ? outer : middle;
  int key = int(across ? (row > 0.0 ? 1.5 : 6.5) + 0.5 * side : 4.0 + col);
  bool hot = abs(float(key) - p_active) < 0.5;
  vec2 a = abs(q);
  float face = max(a.x, dot(a, vec2(0.5, h)));
  float radius = h - p_gap;
  float d = face - radius;
  float pix = PIXEL * 2.7;
  float rim = max(p_weight, pix);
  float beam = clamp(1.0 - abs(q.x + 0.45 * q.y - p_shine) * 3.0, 0.0, 1.0);
  if (p_layer < 0.5) {
    vec3 body = c0 * (0.32 + 0.22 * (q.y + 0.5));
    vec3 lip = mix(c1, c2, clamp(0.32 + q.y * 0.6, 0.0, 1.0));
    vec3 paint = mix(body, lip, fillw((-d - rim * 1.32) / 2.7, 0.04));
    return vec4(inked(paint, d * 1.8), fillw(d / 2.7, 0.09));
  }
  if (p_layer < 1.5) {
    if (!hot) return vec4(c0, 0.0);
    vec3 base = mix(c0, c1, clamp(0.44 - q.y * 0.45 + beam * 0.18, 0.0, 1.0));
    vec3 paint = mix(base, c2, fillw((-d - rim * 1.45) / 2.7, 0.05));
    return vec4(inked(paint, d * 1.8), fillw(d / 2.7, 0.09));
  }
  if (p_layer < 2.5) {
    float sz = p_glyph * radius * (hot ? 1.32 - 0.65 * p_weight : 1.12);
    float line = keyNumber(q / sz, key) * sz - max(0.078 * sz, pix * 0.52);
    vec3 bright = c0 / max(0.12, max(c0.r, max(c0.g, c0.b)));
    vec3 paint = hot ? c1 * 0.14 : sqrt(max(bright, vec3(0.0)));
    return vec4(paint, fillw(line / 2.7, 0.038));
  }
  if (!hot) return vec4(c0, 0.0);
  float along = a.x > dot(a, vec2(0.5, h)) ? a.y : abs(a.x * h - a.y * 0.5);
  float track = radius + p_gap * (0.35 + 0.55 * p_pulse);
  float arc = max(abs(face - track) - max(rim * 0.5, 0.025), track * (1.0 - p_reach) * 0.57735 - along);
  return vec4(mix(c0, c1, p_pulse), fillw(arc / 2.7, 0.045));
}`,
});
