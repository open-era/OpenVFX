import { defineShape } from '../core/index.ts';

// Suspended silt rolling in two counter-rotating eddies on the lee side of a bridge pier.
// Sampling noise in the unwound frame of each eddy keeps the billows and streaks moving together.
export const siltVeil = defineShape({
  name: 'silt-veil',
  about: 'Two counter-rotating rolls of suspended silt trail downstream from a pier and fray into wisps.',
  params: { phase: 0, curl: 1, fray: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  vec2 q = uv * vec2(1.667, 1.0);
  q.y += 0.075 * sin(t + q.x * 1.4) * smoothstep(-1.4, 1.4, q.x);
  q.x -= 0.05 * cos(t + q.y * 3.0);
  vec2 a = q - vec2(-0.38, 0.24);
  vec2 b = q - vec2(0.42, -0.26);
  vec2 aq = a * vec2(1.0, 1.12);
  vec2 bq = b * vec2(1.04, 1.22);
  float ra = length(aq);
  float rb = length(bq);
  float turnA = t + p_curl * (0.8 + 2.0 / (0.4 + ra * 1.7));
  float turnB = -t - p_curl * (0.8 + 1.8 / (0.4 + rb * 1.7));
  vec2 fa = rot2(turnA) * aq;
  vec2 fb = rot2(turnB) * bq;
  float side = smoothstep(0.0, 0.14, q.x);
  vec2 flow = mix(fa, fb, side);
  vec2 drift = vec2(0.80 * cos(t * 0.5 + PLAY * 6.0), 0.60 * sin(t * 0.5 + PLAY * 4.0));
  vec2 field = flow * 3.4 + drift;
  float billow = fbm(field) - 0.5;
  float grit = vnoise(field * 5.1 + 3.7) - 0.5;
  float armA = sin(atan(fa.y, fa.x + 1e-5) * 2.0 + ra * 7.5);
  float armB = sin(atan(fb.y, fb.x + 1e-5) * 2.0 + rb * 7.5 + 1.4);
  float swirl = mix(armA, armB, side);
  float root = length((q - vec2(-0.86, -0.02)) * vec2(1.35, 0.86)) - 0.40;
  float lobeA = ra - (0.40 + 0.045 * armA + 0.02 * sin(t + 0.8));
  float lobeB = rb - (0.34 + 0.045 * armB + 0.02 * cos(t + 2.1));
  float tail = length(vec2((q.x - 0.52) / 1.75, q.y - 0.02 + 0.07 * sin(q.x * 1.9 + t))) - 0.36;
  float body = min(min(root, lobeA), min(lobeB, tail));
  float fray = billow * (0.30 + 0.15 * smoothstep(-1.1, 1.1, q.x)) + grit * 0.065;
  float d = body - fray * p_fray * 1.5;
  float chanA = smoothstep(0.35, 0.9, armA) * (1.0 - smoothstep(0.16, 0.44, ra)) * smoothstep(0.07, 0.14, ra);
  float chanB = smoothstep(0.35, 0.9, armB) * (1.0 - smoothstep(0.14, 0.38, rb)) * smoothstep(0.06, 0.12, rb);
  d += mix(chanA, chanB, side) * 0.10 * p_curl;
  float eye = min((1.0 - smoothstep(0.02, 0.10, ra)), (1.0 - smoothstep(0.02, 0.09, rb)));
  d += eye * 0.14 * min(1.6, p_curl);
  d += (0.30 + 0.20 * smoothstep(0.25, 1.5, q.x)) * smoothstep(0.55, 1.55, q.x) * 0.9;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.95);
  float crest = 0.46 + billow * 1.5 + grit * 0.22 + swirl * 0.26 + (0.34 - q.y * 0.4) - q.x * 0.10 - mix(chanA, chanB, side) * 0.22;
  float mid = mix(smoothstep(0.18, 0.66, crest), step(0.43, crest), p_flat);
  float high = mix(smoothstep(0.64, 1.06, crest), step(0.84, crest), p_flat);
  vec3 silt = mix(mix(c2, c1, 0.40 + 0.60 * mid), c0, high * 0.75);
  float cover = mix(fillw(d, 0.42) * (0.62 + 0.36 * mid), fill(d), p_flat);
  return vec4(inked(silt, d), cover);
}`,
});

// Lit streamers wound through each eddy and a wandering thread along the wake.
export const wakeCurls = defineShape({
  name: 'wake-curls',
  about: 'Bright silt streamers spiralling in two counter-rotating eddies and a wavy thread behind the pier.',
  params: { phase: 0, curl: 1, thick: 1, flat: 0 },
  glsl: `float spiralArm(vec2 p, float r0, float r1, float a0, float dir, float twist, float w) {
  float r = length(p);
  float ang = atan(p.y, p.x + 1e-5);
  float target = a0 + dir * twist * log(max(r, 0.03) / r0);
  float da = atan(sin(ang - target), cos(ang - target));
  float line = abs(da) * r;
  float taper = smoothstep(r0, r0 + 0.12, r) * smoothstep(r1, r1 - 0.18, r);
  return max(line - w * taper, max(r0 - r, r - r1));
}
vec4 shape(vec2 uv) {
  float t = p_phase;
  vec2 q = uv * vec2(1.667, 1.0);
  vec2 a = q - vec2(-0.38, 0.24);
  vec2 b = q - vec2(0.42, -0.26);
  float d = 2.0;
  d = min(d, spiralArm(a, 0.10, 0.58, t + 0.5, 1.0, 2.2 * p_curl, 0.105 * p_thick));
  d = min(d, spiralArm(a, 0.10, 0.52, t + 0.5 + 3.14159265, 1.0, 2.2 * p_curl, 0.078 * p_thick));
  d = min(d, spiralArm(b, 0.09, 0.50, -t + 1.3, -1.0, 1.9 * p_curl, 0.105 * p_thick));
  d = min(d, spiralArm(b, 0.09, 0.45, -t + 1.3 + 3.14159265, -1.0, 1.9 * p_curl, 0.078 * p_thick));
  float wave = abs(q.y - 0.02 - 0.26 * sin(q.x * 1.9 - t)) * 0.85;
  float thread = wave - 0.085 * p_thick * smoothstep(-0.95, -0.35, q.x) * (1.0 - smoothstep(0.45, 1.35, q.x));
  d = min(d, thread * 0.82);
  float brk = fbm(q * 2.6 + vec2(PLAY * 9.0, 0.0) + 0.6 * vec2(cos(t * 0.5), sin(t * 0.5))) - 0.5;
  float dd = d - brk * 0.11;
  dd = max(dd, max(abs(uv.x), abs(uv.y)) - 0.97);
  float bodyLine = (1.0 - smoothstep(0.02, 0.075, dd));
  float coreLine = (1.0 - smoothstep(0.0, 0.038, dd));
  vec3 col = mix(c1, mix(c0, c2, coreLine * 0.85), bodyLine);
  return vec4(inked(col, dd), mix(fillw(dd, 0.055) * 0.94, fill(dd), p_flat));
}`,
});

// Scoured silt collar and lee-side bar along the riverbed around the foot of the pier.
export const siltApron = defineShape({
  name: 'silt-apron',
  about: 'A settled silt collar and lee-side bar on the bed, with ripple arcs washed downstream of the pier.',
  params: { fray: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float t = U * 6.2831853;
  vec2 foot = q - vec2(-0.22, 0.0);
  float collar = length(foot * vec2(1.15, 0.74)) - 0.40;
  float bar = length((q - vec2(0.20, 0.02)) * vec2(0.50, 1.42)) - 0.36;
  float apron = min(collar, bar);
  float billow = fbm(q * vec2(2.8, 3.2) + vec2(PLAY * 7.0, 1.3)) - 0.5;
  float grain = vnoise(q * vec2(9.0, 11.0) + PLAY * 5.0) - 0.5;
  float d = apron - billow * 0.30 * p_fray - grain * 0.03;
  float r = length((q - vec2(-0.16, 0.0)) * vec2(0.78, 1.12));
  float ripples = sin(r * 21.0 - t * 2.0 + billow * 3.4);
  float band = smoothstep(0.62, 0.94, ripples) * smoothstep(0.26, 0.40, r) * (1.0 - smoothstep(0.52, 0.86, r));
  d -= band * 0.04;
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.96);
  float crest = 0.46 + billow * 1.15 + band * 0.55 + (0.08 - q.y * 0.55) + (0.22 - q.x * 0.20) + grain * 0.18;
  float mid = mix(smoothstep(0.18, 0.68, crest), step(0.45, crest), p_flat);
  float high = mix(smoothstep(0.66, 1.05, crest), step(0.85, crest), p_flat);
  vec3 bed = mix(mix(c0, c1, 0.32 + 0.68 * mid), c2, high * 0.7);
  float cover = mix(fillw(d, 0.36) * (0.68 + 0.32 * mid), fill(d), p_flat);
  return vec4(inked(bed, d), cover);
}`,
});

// Upright stone pier silhouette for hosts that draw no meshes, matching the column's flat projection.
export const pierPost = defineShape({
  name: 'pier-post',
  about: 'A weathered stone bridge pier seen from the side, with masonry courses and a lit downstream face.',
  params: { bands: 7, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float halfW = 0.84 + 0.05 * smoothstep(-0.2, 0.9, q.y);
  float d = abs(q.x) - halfW;
  d = max(d, max(q.y - 0.97, -0.98 - q.y));
  float course = fract((q.y + 1.0) * p_bands * 0.5 + 0.07 * sin(q.x * 3.2 + PLAY * 4.0));
  float mortar = smoothstep(0.0, 0.05, course) * (1.0 - smoothstep(0.06, 0.12, course));
  float shade = 0.5 + 0.5 * q.x / max(halfW, 0.1);
  float grain = vnoise(q * vec2(8.0, 5.0) + vec2(PLAY * 5.0, 2.0)) - 0.5;
  float cap = exp(-max(0.0, q.y - 0.74) * 10.0);
  float tone = 0.36 + 0.44 * shade + 0.14 * grain - 0.20 * (1.0 - mortar) + 0.12 * cap;
  float mid = mix(smoothstep(0.34, 0.64, tone), step(0.5, tone), p_flat);
  float high = mix(smoothstep(0.60, 0.86, tone), step(0.74, tone), p_flat);
  vec3 stone = mix(mix(c0, c1, mid), c2, high * 0.62);
  return vec4(inked(stone, d), fill(d));
}`,
});
