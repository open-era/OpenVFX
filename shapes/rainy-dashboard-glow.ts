import { defineShape } from '../core/define.ts';

// A cell holds a drop with a domed foot and a thin channel above it. Both the
// reflection and the highlights sample this field in the coordinates of the glass.
const glass = `
vec3 channel(vec2 pos) {
  vec2 grid = vec2(p_lanes, 2.65);
  vec2 g = vec2(pos.x - p_slant * pos.y, pos.y) * grid;
  float lane = floor(g.x);
  float seed = hash21(vec2(lane, p_phase * 19.0));
  g.y = g.y * (0.78 + 0.44 * seed) + seed * 7.0;
  vec2 cell = floor(g);
  float h = hash21(cell + p_phase * 31.0);
  float t = fract(hash21(cell + p_phase * 13.0 + 4.2) + U * (1.0 + step(0.64, seed)) * p_motion);
  float run = smoothstep(0.14, 0.91, t);
  float alive = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.78, 1.0, t));
  vec2 q = fract(g) - vec2(0.28 + 0.44 * h, mix(0.80, 0.16, run));
  q.x += 0.047 * sin(8.0 * pos.y + lane) + 0.024 * sin(52.0 * pos.y + h * 12.0);
  q /= grid;
  float r = p_bead * (0.76 + 0.48 * seed) * alive;
  float tip = length(q * vec2(1.0, 0.68)) - r;
  float len = (0.053 + 0.231 * run) * (0.78 + 0.22 * h);
  float tail = max(abs(q.x) - r * (0.63 - 0.32 * smoothstep(0.0, 0.26, q.y)), abs(q.y - 0.5 * len) - 0.5 * len);
  float wet = fillw(min(tip, tail), 0.018) * alive;
  float catchLight = fillw(length(q + r * vec2(0.3, 0.55)) - r * 0.44, 0.012);
  return vec3(wet, catchLight * alive, q.x);
}
`;

export const dashDials = defineShape({
  name: 'rainy-dash-dials',
  about: 'Paired illuminated gauges, projected upside down and sheared by water in the reflected pass.',
  params: { motion: 1, lanes: 10, bead: 0.016, slant: 0.1, phase: 0, mirror: 0, lift: 0.28, sweep: 1, weight: 1, reflection: 0.68 },
  glsl: glass + `
vec4 shape(vec2 point) {
  vec2 uv = point * 1.18;
  vec2 p = uv;
  float wet = 0.0;
  if (p_mirror > 0.5) {
    vec3 water = channel(uv);
    wet = water.x;
    p.x += 0.09 * (uv.y - p_lift) + 0.008 * sin(37.0 * uv.x + p_phase * 21.0) + 2.5 * wet * water.z;
    p.y = -(uv.y - p_lift + 0.048 * wet + 0.008 * sin(44.0 * p.x)) / 0.78 - 0.46;
    p.x *= 0.91;
  }
  float rightDial = step(0.0, p.x);
  vec2 v = vec2(abs(p.x) - 0.373, (p.y + 0.46) * 1.08);
  v.x *= mix(-1.0, 1.0, rightDial);
  float r = length(v);
  float a = atan(v.x, v.y + 0.00001);
  float broad = max((EDGE < 0.2 ? 0.015 : 0.008) * p_weight, PIXEL * 0.56);
  float arc = max(abs(r - 0.30) - broad, (abs(a) - 2.28) * 0.24);
  float index = floor(a / 0.19 + 0.5);
  float major = 1.0 - step(0.5, mod(index, 3.0));
  float ticks = max(abs(a - 0.19 * index) * r - broad * (0.75 + 0.55 * major),
    max(abs(r - (0.258 - 0.014 * major)) - (0.017 + 0.014 * major), (abs(a) - 2.33) * 0.22));
  float time = 6.2831853 * (U + p_phase);
  float rev = sin(time) * 0.7 + 0.3 * sin(time * 2.0 + 0.7 * rightDial);
  float angle = mix(-0.38, 0.56, rightDial) + p_sweep * rev * mix(0.72, 1.1, rightDial);
  vec2 dir = vec2(sin(angle), cos(angle));
  float along = dot(v, dir);
  float needle = max(abs(dot(v, vec2(dir.y, -dir.x))) - broad * (1.95 - 5.0 * along), abs(along - 0.089) - 0.151);
  float hub = abs(r - 0.035) - broad * 1.45;
  float bar = max(abs(v.y + 0.13) - 0.018, abs(v.x) - 0.099);
  bar = max(bar, 0.004 - abs(mod(v.x + 0.016, 0.033) - 0.0165));
  float dial = min(min(arc, ticks), bar);
  float hand = min(needle, hub);
  float d = min(dial, hand);
  float redline = smoothstep(1.20, 1.38, a) * step(0.19, r);
  vec3 face = mix(c0, c2, max(redline, step(ticks, arc) * major * 0.78));
  vec3 rgb = mix(face, c1, max(step(hand, dial), step(bar, min(arc, ticks))));
  float light = fillw(d, 0.019);
  float haze = 0.62 * halo(max(0.0, d), 0.046) + 0.24 * halo(max(0.0, d), 0.14);
  float alpha = max(light, EDGE * haze);
  if (p_mirror > 0.5) {
    float bands = 0.82 + 0.18 * sin(88.0 * uv.x + 3.0 * sin(17.0 * uv.x));
    float sheen = p_reflection * bands * (1.0 + 0.6 * wet);
    alpha = EDGE > 0.2 ? min(1.0, sheen * (0.77 * light + 0.67 * haze)) : fillw(d + (1.0 - sheen) * 0.009, 0.01);
    rgb = mix(c0, rgb, 0.7 + 0.3 * wet);
  }
  if (EDGE < 0.2 && PIXEL == 0.0) {
    float line = d - (p_mirror > 0.5 ? 0.003 * p_reflection : 0.007);
    alpha = fillw(line, 0.02);
    rgb = inked(rgb, line * 3.5);
  }
  return vec4(rgb, alpha);
}`,
});

export const dashRain = defineShape({
  name: 'rainy-dash-channels',
  about: 'Beaded channels and fine clinging droplets catching the light above the dash.',
  params: { motion: 1, lanes: 10, bead: 0.016, slant: 0.1, phase: 0 },
  glsl: glass + `
vec4 shape(vec2 point) {
  vec2 uv = point * 1.18;
  float border = max(abs(uv.x) + 0.16 * uv.y - 0.94, abs(uv.y - 0.39) - 0.49 + 0.065 * uv.x * uv.x);
  vec3 w = channel(uv);
  vec2 g = uv * vec2(14.0, 12.0);
  vec2 cell = floor(g);
  float h = hash21(cell + p_phase);
  vec2 q = fract(g) - vec2(0.2 + 0.6 * h, 0.2 + 0.6 * hash21(cell + 5.2));
  float seedDrop = fillw(length(q) / 14.0 - p_bead * (0.2 + 0.47 * h), 0.008) * step(0.53, h);
  float alpha = max(w.x, seedDrop) * fillw(border, 0.03);
  vec3 rgb = mix(c0, c1, smoothstep(-0.004, 0.006, w.z));
  return vec4(mix(rgb, c2, max(w.y, seedDrop)), alpha);
}`,
});

export const dashBrow = defineShape({
  name: 'rainy-dash-brow',
  about: 'Curved dash lip and two sloping pillars outlining the windscreen.',
  params: { trim: 1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.18;
  float x = abs(uv.x);
  float brow = max(abs(uv.y + 0.082 + 0.077 * x * x) - 0.018 * p_trim, x - 0.95);
  float side = max(abs(x + 0.16 * uv.y - 0.937) - 0.015 * p_trim, abs(uv.y - 0.34) - 0.48);
  float base = max(abs(uv.y + 0.775 - 0.085 * x * x) - 0.011 * p_trim, x - 0.79);
  float d = min(base, min(side, brow));
  float light = fillw(d, 0.027);
  float bleed = EDGE * 0.45 * halo(max(0.0, d), 0.092);
  vec3 rgb = mix(c0, c1, 0.76 * (1.0 - x));
  return vec4(mix(rgb, c2, step(brow, min(base, side)) * 0.35), max(light, bleed));
}`,
});
