import { defineShape } from '../core/define.ts';

/** Vertical stack of sliding timber risers (front or back face) drawn in one pass. */
export const stairWall = defineShape({
  name: 'stair-wall',
  about: 'Up to five horizontal wooden stair risers with knots, long grain, bevels and catchlight.',
  params: {
    count: 4, step: 0.91, rise: 0.64, base: -1.46, right: 2.15,
    halfW: 3.5, halfH: 1.4, grain: 1, phase: 0, t: 0, cadence: 0.72,
    o0: 0, o1: 0, o2: 0, o3: 0, o4: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float wx = uv.x * p_halfW;
  float wy = uv.y * p_halfH;
  float cl = 1.0 - smoothstep(1.54, 1.95, p_t);
  vec4 outCol = vec4(0.0);
  float nMax = max(1.0, p_count - 1.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float at = p_cadence * fi / nMax;
    float sc = smoothstep(0.0, 0.105, max(0.0, p_t - at)) * cl;
    float on = step(fi, p_count - 0.5) * step(at, p_t) * step(0.002, sc);
    float ox = i == 0 ? p_o0 : i == 1 ? p_o1 : i == 2 ? p_o2 : i == 3 ? p_o3 : p_o4;
    float len = (p_count - fi) * p_step;
    float hw = max(0.001, 0.5 * len * sc);
    float hh = max(0.001, 0.5 * p_rise * sc);
    float cx = (p_right - 0.5 * len) * cl + ox;
    float cy = p_base + (fi * p_rise + 0.5 * p_rise) * cl;
    float w = max(0.001, len / max(0.001, p_rise));
    float x = ((wx - cx) / hw * 0.5 + 0.5) * w;
    float y = (wy - cy) / hh * 0.5 + 0.5;
    float d = max(max(-x, x - w), max(-y, y - 1.0));
    float edge = (d + 0.017) * 1.55;
    float alpha = fillw(edge, 0.24) * on;
    float a = p_phase + fi * 1.73;
    float knotPos = 0.25 + 0.51 * fract(sin(p_phase * 7.3 + fi * 19.7) * 43.1);
    vec2 v = vec2((x - knotPos * w) * 0.57, y - 0.48 - 0.15 * sin(a));
    float knot = length(v);
    float curl = v.y * 1.8 * exp(-6.3 * knot * knot);
    float fibre = 22.0 * (y + curl) + a + 0.78 * sin(2.5 * x + a) + 0.3 * sin(5.0 * x);
    float vein = smoothstep(0.42, 0.96, sin(fibre)) * (0.62 + 0.38 * sin(x + 0.3 * fibre));
    vein = clamp(vein + 0.78 * (1.0 - smoothstep(0.086, 0.13, knot)) + 0.5 * stroke(knot - 0.20, 0.045), 0.0, 1.0);
    vec3 wood = mix(c1, c0, clamp(0.32 + 0.58 * y, 0.0, 1.0));
    wood = mix(wood, c1 * 0.86, clamp(0.54 * p_grain * vein, 0.0, 0.78));
    wood = mix(wood, c1 * 0.72, 0.55 * (1.0 - smoothstep(0.0, 0.22, y)));
    wood = mix(wood, c2, 0.58 * smoothstep(0.87, 0.97, y));
    float seam = min(min(abs(x), abs(w - x)), min(abs(y), abs(1.0 - y)));
    wood *= 0.70 + 0.30 * smoothstep(0.0, 0.036, seam);
    float catchLight = 0.82 * (1.0 - smoothstep(0.0, 0.14, abs(p_t - at - 0.44)));
    wood = mix(wood, c2, catchLight * (1.0 - smoothstep(0.0, 0.16, seam)));
    vec3 col = inked(wood, edge);
    outCol.rgb = mix(outCol.rgb, col, alpha);
    outCol.a = max(outCol.a, alpha);
  }
  return outCol;
}`,
});

/** Horizontal plank top face (tread) for a wooden stair block, inset in its quad so the border stays clear. */
export const stairTread = defineShape({
  name: 'stair-tread',
  about: 'A rectangular wood plank tread with flowing grain and bevelled edges.',
  params: { grain: 1, phase: 0, catchLight: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float d = max(abs(q.x) - 1.0, abs(q.y) - 1.0);
  float t = q.y * 0.5 + 0.5;
  float z = q.x * 2.0 + t;
  float bands = sin(22.0 * t + p_phase + 1.1 * sin(1.7 * z + p_phase));
  vec3 wood = mix(c0, c2, 0.50 + 0.20 * t + 0.09 * p_grain * bands);
  wood = mix(wood, c1 * 0.9, 0.18 * (1.0 - smoothstep(0.0, 0.22, t)));
  float seam = min(1.0 - abs(q.x), 1.0 - abs(q.y));
  wood *= 0.68 + 0.32 * smoothstep(0.0, 0.06, seam);
  wood = mix(wood, c2, p_catchLight * (1.0 - smoothstep(0.0, 0.2, seam)));
  float edge = (d + 0.02) * 1.55;
  return vec4(inked(wood, edge), fillw(edge, 0.22));
}`,
});

/** Sawn end-grain face for the vertical YZ end of a wooden stair block, inset in its quad. */
export const stairEnd = defineShape({
  name: 'stair-end',
  about: 'A rectangular sawn wood end face with concentric growth rings and bevelled edges.',
  params: { grain: 1, phase: 0, catchLight: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float d = max(abs(q.x) - 1.0, abs(q.y) - 1.0);
  vec2 v = vec2(q.x * 0.5 - 0.1, q.y * 0.5 + 0.14 - 0.12 * cos(p_phase));
  float radius = length(v) + 0.019 * sin(12.0 * v.y + p_phase) * sin(8.0 * v.x);
  float ring = smoothstep(0.36, 0.95, cos(radius * 29.0));
  vec3 wood = mix(c1, c0, 0.22 + 0.16 * (q.y * 0.5 + 0.5)) * (0.86 - 0.24 * ring * p_grain);
  float seam = min(1.0 - abs(q.x), 1.0 - abs(q.y));
  wood *= 0.68 + 0.32 * smoothstep(0.0, 0.06, seam);
  wood = mix(wood, c2, p_catchLight * (1.0 - smoothstep(0.0, 0.2, seam)));
  float edge = (d + 0.02) * 1.55;
  return vec4(inked(wood, edge), fillw(edge, 0.22));
}`,
});
