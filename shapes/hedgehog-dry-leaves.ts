import { defineShape } from '../core/index.ts';

// Shared distance helpers for the dry-leaf shapes: a curled pointed blade with a bent midrib, and small line bands.
const LEAF_GLSL = `
float leafBend(float x, float curl) {
  float t = clamp((x + 0.90) / 1.80, 0.0, 1.0);
  return curl * 0.24 * sin(3.141593 * t) * (0.35 + 0.65 * t);
}
float leafField(vec2 q, float curl, float width) {
  float t = clamp((q.x + 0.90) / 1.80, 0.0, 1.0);
  float env = pow(max(sin(3.141593 * t), 0.0), 0.82) * (1.0 - 0.28 * t);
  return max(abs(q.y - leafBend(q.x, curl)) - width * env, max(-0.92 - q.x, q.x - 0.92));
}
float band(float d, float inner, float outer) { return 1.0 - smoothstep(inner, outer, abs(d)); }
`;

export const dryLeaf = defineShape({
  name: 'dry-leaf',
  about: 'One curled dry leaf with a bent midrib, fanned side veins and a short stalk.',
  params: { curl: 0.5, width: 0.42 },
  glsl: `${LEAF_GLSL}
vec4 shape(vec2 uv) {
  float d = leafField(uv, p_curl, p_width);
  float y = uv.y - leafBend(uv.x, p_curl);
  vec3 col = mix(c1, c0, smoothstep(-0.35 * p_width, 0.25 * p_width, y));
  float inside = smoothstep(0.02, 0.07, abs(y)) * step(abs(uv.x + 0.08), 0.70);
  float vein = band(fract((uv.x - abs(y) * 1.15) * 4.5 + 0.5) - 0.5, 0.10, 0.28);
  col = mix(col, c1, vein * inside * 0.6);
  col = mix(col, c2, band(y, 0.018, 0.055) * step(abs(uv.x + 0.02), 0.80) * 0.85);
  float stem = max(abs(uv.y - 0.018) - 0.035, max(-0.995 - uv.x, uv.x + 0.84));
  d = min(d, stem);
  col = mix(col, c2, step(stem, 0.0) * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

export const leafLitter = defineShape({
  name: 'leaf-litter',
  about: 'A dry litter bed of overlapping curled leaves with a ragged edge and a pushed-aside clearing.',
  params: { part: 0.45, leaf: 0.22, snout: 0.12 },
  glsl: `${LEAF_GLSL}
vec2 spin(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec4 litterLeaf(vec2 uv, float j, float clearR, float pull) {
  float a = hash21(vec2(j + 1.7, 9.3)) * 6.283185;
  float rr = 0.08 + 0.82 * sqrt(fract(j * 0.381966 + 0.17));
  float an = j * 2.39996 + 0.6;
  vec2 c = vec2(cos(an), sin(an)) * rr + vec2(0.04, 0.02);
  float sz = p_leaf * (0.82 + 0.42 * hash21(vec2(j, 4.1)));
  vec2 q = spin(uv - c, a) / sz;
  float curl = 0.22 * sin(j * 2.7 + 0.4);
  float d = leafField(q, curl, 0.40) * sz;
  d = max(d, clearR - pull);
  float y = q.y - leafBend(q.x, curl);
  float w = hash21(vec2(j, 7.7));
  vec3 col = w < 0.34 ? c1 : (w < 0.68 ? c2 : c0);
  col = mix(col, col * 0.6, smoothstep(0.05, 0.30, -y) * 0.6);
  col = mix(col, c0, band(y, 0.02, 0.06) * 0.3);
  return vec4(col, d);
}
vec4 shape(vec2 uv) {
  float best = 2.0;
  vec3 col = c1;
  vec2 sn = uv - vec2(p_snout, 0.02);
  float pull = length(sn * vec2(0.92, 1.20));
  float clearR = p_part * (0.52 + 0.34 * vnoise(uv * 3.6 + 2.1));
  for (int i = 0; i < 8; i++) {
    float j = float(i);
    vec4 a = litterLeaf(uv, j, clearR, pull);
    vec4 b = litterLeaf(uv, j + 8.0, clearR, pull);
    vec4 c = litterLeaf(uv, j + 16.0, clearR, pull);
    vec4 d = litterLeaf(uv, j + 24.0, clearR, pull);
    if (a.a < 0.0) col = a.rgb;
    if (b.a < 0.0) col = b.rgb;
    if (c.a < 0.0) col = c.rgb;
    if (d.a < 0.0) col = d.rgb;
    best = min(best, min(min(a.a, b.a), min(c.a, d.a)));
  }
  float e = vnoise(uv * 2.7 + 5.0) * 0.14 + vnoise(uv * 6.1 - 1.7) * 0.06;
  float rim = length(uv * vec2(0.98, 1.04)) - (0.94 + e);
  best = max(best, rim);
  return vec4(inked(col, best), fill(best));
}`,
});

export const hedgehogFace = defineShape({
  name: 'hedgehog-face',
  about: 'A side-on hedgehog head: rounded skull and ear, long tapered snout, dark eye, nose and mouth.',
  params: { eye: 0.094, snout: 0.40 },
  glsl: `
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ellipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.71, 0.41);
  float head = ellipse(p, vec2(-0.18, -0.07), vec2(0.50, 0.34));
  float t = clamp((p.x + 0.10) / 0.80, 0.0, 1.0);
  float mid = -0.10 - 0.17 * t;
  float halfH = 0.24 * (1.0 - 0.64 * t);
  float snout = max(abs(p.y - mid) - halfH, abs(p.x - 0.30) - p_snout);
  float ear = length(p - vec2(-0.055, 0.27)) - 0.115;
  float d = smin(smin(head, snout, 0.11), ear, 0.06);
  vec3 col = c0;
  col = mix(col, c1, (1.0 - smoothstep(-0.37, -0.17, p.y)) * 0.55);
  col = mix(col, c2, smoothstep(0.12, 0.34, p.y) * (1.0 - smoothstep(-0.12, 0.24, p.x)) * 0.35);
  col = mix(col, c1 * 0.75, fillw(length(p - vec2(-0.055, 0.25)) - 0.062, 0.2) * 0.8);
  col = mix(col, c1 * 0.42, fillw(length(p - vec2(0.02, 0.0)) - p_eye, 0.18));
  col = mix(col, c2, fillw(length(p - vec2(0.052, 0.032)) - 0.026, 0.1));
  col = mix(col, c1 * 0.42, fillw(length(p - vec2(0.63, -0.26)) - 0.088, 0.2));
  col = mix(col, c2, fillw(length(p - vec2(0.61, -0.235)) - 0.028, 0.1) * 0.9);
  col = mix(col, c1 * 0.42, fillw(abs(seg(p, vec2(0.40, -0.305), vec2(0.565, -0.325))) - 0.026, 0.15) * 0.9);
  return vec4(inked(col, d), fill(d));
}`,
});

export const rustleMarks = defineShape({
  name: 'rustle-marks',
  about: 'Broken scratchy dashes and inner flecks of dry litter pushed out across the floor.',
  params: { reach: 0.62, width: 0.11, teeth: 14, gap: 0.55 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r < 0.02) return vec4(0.0);
  float a = atan(uv.y, uv.x) / 6.283185 + 0.5;
  float n = floor(p_teeth);
  float c = a * n;
  float cell = floor(c);
  float f = fract(c) - 0.5;
  float h = hash21(vec2(cell + 3.0, 7.0));
  float rad = p_reach * (0.80 + 0.26 * h);
  float arc = abs(r - rad) - p_width * (0.55 + 0.75 * h);
  float ang = (abs(f) - (0.12 + 0.20 * h) * p_gap) * rad * 6.283185 / n;
  float d = max(arc, ang);
  float cc = a * n * 2.0 + 0.35;
  float cell2 = floor(cc);
  float f2 = fract(cc) - 0.5;
  float h2 = hash21(vec2(cell2 + 17.0, 5.0));
  float rad2 = p_reach * (0.42 + 0.24 * h2);
  float arc2 = abs(r - rad2) - p_width * 0.55 * (0.5 + h2);
  float ang2 = (abs(f2) - 0.16) * rad2 * 6.283185 / (n * 2.0);
  d = min(d, max(arc2, ang2));
  float shade = hash21(vec2(cell + 5.0, 3.0));
  vec3 col = mix(c0, mix(c1, c2, 0.5), step(0.52, shade));
  return vec4(col, fill(d));
}`,
});
