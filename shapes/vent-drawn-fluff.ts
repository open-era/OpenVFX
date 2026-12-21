import { defineShape } from '../core/define.ts';

export const downClump = defineShape({
  name: 'fluff-clump',
  about: 'A torn clump of pillow down with soft overlapping lobes and loose curled strands.',
  params: { seed: 0, fray: 1 },
  glsl: `float clumpSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  uv *= 1.18;
  float seed = p_seed;
  float d = 1e3;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a = seed * 6.2831853 + fi * 1.047198 + 0.38 * sin(fi * 2.1 + seed * 17.0);
    float rad = 0.26 + 0.09 * sin(fi * 2.3 + seed * 11.0);
    vec2 c = vec2(cos(a) * rad * 0.95, sin(a) * rad);
    float lr = 0.42 + 0.10 * sin(fi * 3.1 + seed * 23.0);
    float dl = length(uv - c) - lr;
    d = i == 0 ? dl : clumpSmin(d, dl, 0.15);
  }
  float strands = 1e3;
  for (int j = 0; j < 5; j++) {
    float fj = float(j);
    float a = seed * 4.1 + fj * 1.256637 + 0.5;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 q = vec2(dot(uv, dir), dot(uv, vec2(-dir.y, dir.x)));
    float start = 0.30 + 0.08 * sin(fj * 2.7 + seed * 9.0);
    float reach = (0.98 + 0.10 * sin(fj * 1.9 + seed * 15.0)) * p_fray;
    float curve = 0.18 * sin((q.x - start) * 4.2 + fj * 1.9 + seed * 12.0);
    float t = clamp((q.x - start) / max(reach - start, 0.05), 0.0, 1.0);
    float w = max(mix(0.115, 0.04, t) * p_fray, 0.012 + PIXEL);
    float line = max(abs(q.y - curve) - w, max(start - q.x, q.x - reach));
    strands = min(strands, line);
  }
  float lift = clamp(0.5 + 0.55 * uv.y - 0.18 * uv.x, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 1.0, lift));
  col = mix(col, c2, 0.48 * (1.0 - smoothstep(-0.7, 0.35, uv.y)));
  col = mix(col, c0, 0.32 * (1.0 - smoothstep(0.0, 0.45, d)));
  float fringe = fillw(strands, 0.2);
  col = mix(col, mix(c2, c0, 0.22), 0.85 * fringe);
  float cover = max(fill(d), fringe);
  return vec4(inked(col, min(d, strands * 1.5) * 0.75), cover);
}`,
});

export const louvreVent = defineShape({
  name: 'louvre-vent',
  about: 'A wall intake grille with a rounded frame, four louvre slats and a slow spiral of suction inside.',
  params: { spin: 1 },
  glsl: `float ventBox(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dOuter = ventBox(uv, vec2(0.90, 0.76), 0.16);
  float dInner = ventBox(uv, vec2(0.66, 0.52), 0.09);
  float lit = clamp(0.72 + 0.28 * (uv.y * 0.7 - uv.x * 0.4), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, lit);
  float lip = fillw(max(dInner - 0.14, 0.02 - dInner), 0.4);
  rgb = mix(rgb, c2, 0.95 * lip);
  float throat = fillw(dInner - 0.005, 0.4);
  rgb = mix(rgb, c1, throat);
  vec2 q = uv * vec2(1.0, 1.15);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float spiral = sin(ang * 2.0 + r * 8.0 - U * 6.2831853 * 2.0 * p_spin - 1.1);
  float arcs = stroke(abs(spiral), 0.34);
  arcs *= fillw(max(r - 0.46, 0.10 - r), 0.35) * fillw(dInner - 0.05, 0.35);
  rgb = mix(rgb, c2, 0.95 * arcs);
  float slats = 1e3;
  for (int k = 0; k < 3; k++) {
    float yk = -0.30 + float(k) * 0.30;
    vec2 p = uv - vec2(0.0, yk);
    vec2 sq = abs(p) - vec2(0.56, 0.075) + 0.05;
    float ds = length(max(sq, vec2(0.0))) + min(max(sq.x, sq.y), 0.0) - 0.05;
    slats = min(slats, ds);
  }
  float bars = fillw(slats, 0.45) * fillw(dInner - 0.03, 0.35);
  vec3 slatCol = mix(c1, c0, clamp(0.72 + 0.28 * smoothstep(-0.55, 0.55, uv.y), 0.0, 1.0));
  rgb = mix(rgb, slatCol, bars);
  float bolts = min(length(uv - vec2(-0.80, 0.66)), length(uv - vec2(0.80, 0.66)));
  bolts = min(bolts, min(length(uv - vec2(-0.80, -0.66)), length(uv - vec2(0.80, -0.66))));
  rgb = mix(rgb, c1, fillw(bolts - 0.04, 0.22));
  return vec4(inked(rgb, dOuter), fill(dOuter));
}`,
});

export const tornCushion = defineShape({
  name: 'torn-cushion',
  about: 'A soft pillow with piped seams, a gentle breathing bulge and a jagged rip spilling down on its right side.',
  params: { rip: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float pulse = 0.015 * sin(U * 6.2831853);
  vec2 p = uv * 1.06 * (1.0 - pulse);
  vec2 a = abs(p);
  vec2 q = a - vec2(0.19 * a.y * a.y, 0.14 * a.x * a.x);
  vec2 box = q - vec2(0.68, 0.58);
  float d = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.13;
  float cord = abs(d + 0.095) - 0.038;
  float lift = clamp(0.48 + 0.46 * (p.y / 0.72) + 0.20 * (p.x / 0.86), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.0, 1.0, lift));
  rgb = mix(rgb, c2, fillw(cord, 0.25));
  float run = clamp((p.x - 0.22) / 0.58, 0.0, 1.0);
  float halfOpen = (0.08 + 0.30 * run) * p_rip;
  float zig = 0.05 * sin(p.y * 22.0 + p.x * 9.0);
  float tear = max(abs(p.y - 0.02) - (halfOpen + zig * run), 0.24 - p.x);
  rgb = mix(rgb, c1, fillw(tear, 0.35));
  float rim = stroke(tear - 0.03, 0.03) * fillw(0.20 - p.x, 0.3);
  rgb = mix(rgb, c2, 0.9 * clamp(rim, 0.0, 1.0));
  return vec4(inked(rgb, d), fill(d));
}`,
});
