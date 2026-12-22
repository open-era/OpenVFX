import { defineShape } from '../core/index.ts';

export const dustPrint = defineShape({
  name: 'beetle-dust-print',
  about: 'A scattered pinch of fine and coarse grains left at one contact point.',
  params: { spread: 1, grain: 0.12, gap: 0.52, patch: 0.38, span: 1, ox: 0, oy: 0, a0: 0, a1: 0, age0: 0, age1: 2, lead: 1, has1: 0 },
  glsl: `vec4 dustOne(vec2 uv, float a, float age, float lead, float seedOff) {
  if (age < 0.0 || age > 1.0) return vec4(0.0);
  float c = cos(a), s = sin(a);
  vec2 ru = vec2(uv.x * c + uv.y * s, -uv.x * s + uv.y * c);
  float side = sign(ru.y);
  vec2 local = (ru - vec2(-0.306 * p_gap * side * lead, p_gap * side)) / p_patch;
  float d = 2.0;
  float tint = 0.0;
  for (int i = 0; i < 8; i++) {
    float n = float(i);
    vec2 h = vec2(hash21(vec2(n, (SEED + seedOff) * 24.0)), hash21(vec2((SEED + seedOff) * 13.0, n + 7.0)));
    vec2 at = (h - 0.5) * vec2(1.52, 1.22) * p_spread;
    float r = p_grain * (1.0 - n * 0.083) * (1.0 - smoothstep(0.47, 1.0, age + n * 0.018));
    vec2 delta = abs(local - side * at);
    float grain = mix(length(delta), delta.x + delta.y, h.x) - r;
    if (grain < d) { d = grain; tint = h.y; }
  }
  vec3 ore = mix(c0, c1, 0.76 * smoothstep(0.30, 0.88, tint));
  vec3 metal = mix(ore, c2, 0.46 * fillw(d + 0.075, 0.06));
  float vis = mix(0.45, 1.0, smoothstep(0.0, 0.08, age)) * (1.0 - smoothstep(0.56, 1.0, age));
  return vec4(inked(metal, d), fillw(d, 0.095) * vis);
}
vec4 shape(vec2 uv) {
  vec2 w = uv * p_span;
  vec4 p0 = dustOne(w + vec2(p_ox, p_oy), p_a0, p_age0, p_lead, 0.0);
  if (p_has1 < 0.5) return p0;
  vec4 p1 = dustOne(w - vec2(p_ox, p_oy), p_a1, p_age1, -p_lead, 0.37);
  float a = p1.a + p0.a * (1.0 - p1.a);
  if (a < 1e-4) return vec4(0.0);
  return vec4((p1.rgb * p1.a + p0.rgb * p0.a * (1.0 - p1.a)) / a, a);
}`,
});

export const dustGleam = defineShape({
  name: 'beetle-dust-gleam',
  about: 'Four pointed reflection on an isolated fleck of metal.',
  params: { span: 1, ox: 0, oy: 0, s0: 1, s1: 0, has1: 0 },
  glsl: `vec4 gleamOne(vec2 uv, float r) {
  if (r < 0.005) return vec4(0.0);
  vec2 a = abs(uv / r);
  float d = (a.x + 0.12) * (a.y + 0.12) - 0.12;
  return vec4(mix(c0, c1, fillw(length(uv / r) - 0.22, 0.18)), fillw(d, 0.14));
}
vec4 shape(vec2 uv) {
  vec2 w = uv * p_span;
  vec4 g0 = gleamOne(w + vec2(p_ox, p_oy), p_s0);
  if (p_has1 < 0.5) return g0;
  vec4 g1 = gleamOne(w - vec2(p_ox, p_oy), p_s1);
  float a = g1.a + g0.a * (1.0 - g1.a);
  if (a < 1e-4) return vec4(0.0);
  return vec4((g1.rgb * g1.a + g0.rgb * g0.a * (1.0 - g1.a)) / a, a);
}`,
});

export const dustBeetle = defineShape({
  name: 'dust-beetle',
  about: 'A jewel beetle seen from above, walking in alternating tripods with jointed feet and sweeping feelers.',
  params: { phase: 0, stride: 0.15, sweep: 0.5, layer: 0 },
  glsl: `float beetleLink(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
float beetleOval(vec2 q, vec2 r) { return (length(q / r) - 1.0) * min(r.x, r.y); }
vec4 shape(vec2 uv) {
  float side = sign(uv.y);
  vec2 q = vec2(uv.x, abs(uv.y));
  float walk = side * sin(p_phase);
  float lift = side * cos(p_phase);
  float inset = p_layer < 0.5 ? 0.0 : (p_layer < 1.5 ? 0.022 : (p_layer < 2.5 ? 0.056 : (p_layer < 3.5 ? 0.095 : (p_layer < 4.5 ? 0.145 : 0.20))));
  float shell = beetleOval(q + vec2(0.215, 0.0), vec2(0.495 - inset * 0.9, 0.368 - inset * 0.72));
  float bib = beetleOval(q - vec2(0.22, 0.0), vec2(0.208 - inset * 0.85, 0.302 - inset * 0.9));
  float head = beetleOval(q - vec2(0.444, 0.0), vec2(0.17 - inset * 0.85, 0.216 - inset * 0.9));
  float eye = length(q - vec2(0.493, 0.154)) - (0.064 - 0.15 * inset);
  float vault = clamp(-shell * 3.6 + p_layer * 0.12, 0.0, 1.0);
  vec3 wing = mix(c1, c0, 0.45 + 0.55 * vault);
  float seam = min(q.y - 0.023, abs(shell + 0.047) - 0.015);
  wing = mix(wing, c1, fillw(seam, 0.025));
  float spots = min(length(q - vec2(-0.39, 0.154)) - 0.078, length(q - vec2(-0.118, 0.228)) - 0.061);
  wing = mix(wing, c1, fillw(spots, 0.08));
  float rim = abs(shell + 0.075) - 0.022;
  wing = mix(wing, c2, 0.65 * fillw(rim, 0.05));
  float shine = abs(q.x - 0.36 * uv.y - p_sweep) - 0.068;
  wing = mix(wing, c2, 0.85 * fillw(shine, 0.09) * vault);
  if (p_layer > 0.5) {
    float body = shell;
    if (p_layer < 3.5) body = min(body, bib);
    if (p_layer < 2.5) body = min(body, min(head, eye));
    vec3 paint = wing;
    if (p_layer < 3.5) paint = mix(paint, mix(c1, c2, 0.78 * fillw(bib + 0.072, 0.16)), fillw(bib, 0.23));
    if (p_layer < 2.5) {
      paint = mix(paint, c1, fillw(head, 0.18));
      paint = mix(paint, c0, fillw(eye, 0.06));
      paint = mix(paint, c2, fillw(length(q - vec2(0.518, 0.158)) - 0.031, 0.03));
    }
    return vec4(paint, fillw(body, 0.14));
  }
  float joint = max(0.046, 0.61 * PIXEL);
  float limb = 1.0;
  for (int j = 0; j < 3; j++) {
    float row = float(j) - 1.0;
    float group = 2.0 * abs(row) - 1.0;
    float dx = p_stride * walk * group;
    vec2 hip = vec2(0.015 + 0.21 * row, 0.17);
    vec2 knee = vec2(0.36 * row + dx * 0.42, 0.53 - 0.045 * row * row);
    vec2 foot = vec2(0.53 * row + dx, 0.76 - 0.115 * row * row - 0.12 * max(0.0, lift * group));
    limb = min(limb, beetleLink(q, hip, knee) - 1.36 * joint);
    limb = min(limb, beetleLink(q, knee, foot) - joint);
    limb = min(limb, length(q - foot) - 1.32 * joint);
  }
  vec2 bend = vec2(0.69, 0.145 + 0.052 * walk);
  vec2 tip = vec2(0.87 + 0.035 * lift, 0.32 + 0.086 * walk);
  float wire = min(beetleLink(q, vec2(0.48, 0.095), bend), beetleLink(q, bend, tip));
  limb = min(limb, wire - 0.024);
  float knob = length(q - tip) - 0.055;
  float body = min(shell, min(bib, head));
  float d = min(min(limb, knob), min(body, eye));
  vec3 paint = mix(c1, c0, 0.34);
  paint = mix(paint, c0, fillw(knob, 0.05));
  paint = mix(paint, wing, fillw(shell, 0.35));
  paint = mix(paint, mix(c1, c2, 0.58 * fillw(bib + 0.072, 0.16)), fillw(bib, 0.23));
  paint = mix(paint, c1, fillw(head, 0.18));
  paint = mix(paint, c0, fillw(eye, 0.06));
  paint = mix(paint, c2, fillw(length(q - vec2(0.518, 0.158)) - 0.031, 0.03));
  return vec4(inked(paint, d), fillw(d, 0.11));
}`,
});
