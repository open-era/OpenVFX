import { defineShape } from '../core/define.ts';

export const spiralStairs = defineShape({
  name: 'spiral-stairs',
  about: 'A helical staircase wound around a newel post, drawn in an oblique view with wedge treads and their thickness.',
  params: {
    span: 3.6, steps: 7, turns: 1.25, drop: 2.7, radius: 1.55, inner: 0.34,
    post: 0.2, tilt: 0.3, thick: 0.13, phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pt = uv * p_span;
  float N = clamp(floor(p_steps + 0.5), 2.0, 8.0);
  float tilt = max(p_tilt, 0.06);
  float delta = p_turns * 6.2831853 / N;
  float yTop = p_drop * 0.5;
  float yBot = -p_drop * 0.5;
  float denom = max(N - 1.0, 1.0);
  float bestZ = 1e9;
  float bestEdge = 0.0;
  vec3 paint = vec3(0.0);
  for (int k = 0; k < 8; k++) {
    float i = float(k);
    if (i < N - 0.5) {
      float yi = mix(yTop, yBot, i / denom);
      float a0 = p_phase + i * delta;
      float zt = (pt.y - yi) / tilt;
      float r = length(vec2(pt.x, zt));
      float th = atan(zt, pt.x);
      float da = th - a0 - 6.2831853 * floor((th - a0) / 6.2831853);
      if (da <= delta && r >= p_inner && r <= p_radius) {
        if (zt < bestZ) {
          bestZ = zt;
          float eArc = p_radius - r;
          float eIn = r - p_inner;
          float eSide = min(da, delta - da) * max(r, 0.12);
          bestEdge = min(eArc, min(eIn, eSide));
          float t = clamp((r - p_inner) / max(p_radius - p_inner, 0.001), 0.0, 1.0);
          vec3 tread = mix(c0, c1, 0.12 + 0.34 * (1.0 - t));
          tread *= 0.86 + 0.14 * mod(i, 2.0);
          float nosing = min(eArc, eSide);
          tread = mix(tread, c2, 0.95 * (1.0 - smoothstep(0.02, 0.11, nosing)));
          tread *= 0.82 + 0.18 * (1.0 - smoothstep(-p_radius, p_radius, zt));
          tread *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.22, r - p_inner));
          paint = tread;
        }
      }
      float zs = (pt.y + p_thick - yi) / tilt;
      float rs = length(vec2(pt.x, zs));
      float ths = atan(zs, pt.x);
      float das = ths - a0 - 6.2831853 * floor((ths - a0) / 6.2831853);
      if (das <= delta && rs >= p_inner && rs <= p_radius) {
        if (zs < bestZ) {
          bestZ = zs;
          float eArc = p_radius - rs;
          float eIn = rs - p_inner;
          float eSide = min(das, delta - das) * max(rs, 0.12);
          bestEdge = min(eArc, min(eIn, eSide));
          float t = clamp((rs - p_inner) / max(p_radius - p_inner, 0.001), 0.0, 1.0);
          vec3 side = mix(c2, c1, 0.30 + 0.32 * t);
          side *= 0.62 + 0.20 * t;
          side = mix(side, c2, 0.35 * (1.0 - smoothstep(0.012, 0.05, eArc)));
          paint = side;
        }
      }
    }
  }
  float rp = max(p_post, 0.03);
  float postTop = yTop + 0.34;
  float postBot = yBot - 0.16;
  if (abs(pt.x) <= rp) {
    float zp = -sqrt(max(rp * rp - pt.x * pt.x, 0.0));
    float yp = pt.y - zp * tilt;
    if (yp >= postBot && yp <= postTop && zp < bestZ) {
      bestZ = zp;
      bestEdge = min(rp - abs(pt.x), min(yp - postBot, postTop - yp));
      float s = pt.x / rp;
      vec3 post = mix(c1, c0, 0.28 + 0.20 * smoothstep(-0.95, 0.15, s));
      post = mix(post, c2, 0.60 * (1.0 - smoothstep(0.0, 0.20, abs(s + 0.48))));
      post *= 0.72 + 0.28 * smoothstep(0.0, 1.4, s + 0.9);
      post *= 0.93 + 0.07 * (0.5 + 0.5 * sin(yp * 16.0));
      paint = post;
    }
  }
  float zc = (pt.y - postTop) / tilt;
  float rc = length(vec2(pt.x, zc));
  if (rc <= rp && zc < bestZ) {
    bestZ = zc;
    bestEdge = rp - rc;
    vec3 cap = mix(c0, c2, 0.55 + 0.25 * (1.0 - smoothstep(0.0, rp, rc)));
    cap = mix(cap, c1, 0.30 * smoothstep(0.55 * rp, rp, rc));
    paint = cap;
  }
  float rBase = rp * 1.75;
  float zb = (pt.y - postBot) / tilt;
  float rb = length(vec2(pt.x, zb));
  if (rb <= rBase && zb < bestZ) {
    bestZ = zb;
    bestEdge = rBase - rb;
    vec3 base = mix(c1, c0, 0.25 + 0.25 * (1.0 - rb / rBase));
    base = mix(base, c2, 0.5 * smoothstep(rBase * 0.72, rBase, rb));
    paint = base;
  }
  if (bestZ > 1e8) return vec4(0.0);
  float d = -bestEdge / p_span;
  return vec4(inked(paint, d), fillw(d, 0.16));
}`,
});

export const paperSheet = defineShape({
  name: 'paper-sheet',
  about: 'A loose ruled page with a dog-eared corner and a soft curl across its face.',
  params: { bend: 0.3, phase: 0, fold: 1, light: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float b = p_bend;
  float wob = sin(uv.y * 2.3 + p_phase) * 0.075 * b + sin(uv.y * 4.7 - p_phase * 1.6) * 0.03 * b;
  vec2 q = vec2(uv.x + wob, uv.y);
  float hw = 0.80;
  float hh = 0.88;
  float k = clamp(0.16 + 0.22 * p_fold, 0.12, 0.4);
  float cut = (hw - q.x) + (hh - q.y) - k;
  float cutD = -cut * 0.70710678;
  float d = max(max(abs(q.x) - hw, abs(q.y) - hh), cutD);
  float flapD = max(max((hw - k) - q.x, (hh - k) - q.y), q.x + q.y - (hw + hh - k));
  float cover = fill(d);
  float shade = smoothstep(-hw, hw, q.x);
  vec3 paper = mix(c0, c1, 0.10 + 0.26 * (1.0 - shade) + 0.10 * (0.88 - uv.y));
  float curl = exp(-pow(abs((q.x + 0.35 * sin(uv.y * 2.0 + p_phase)) * 2.1), 2.0));
  paper = mix(paper, c2, 0.20 * curl * p_light);
  float lh = max(0.026, PIXEL * 0.8);
  float xL = -0.60;
  float lines = 0.0;
  float hd = max(abs(q.y - 0.58) - 0.042, max(xL - q.x, q.x - 0.40));
  lines = max(lines, fillw(hd, 0.08));
  for (int i = 0; i < 5; i++) {
    float y0 = 0.34 - float(i) * 0.19;
    float xR = 0.52 + 0.07 * sin(float(i) * 2.1 + p_phase);
    float ld = max(abs(q.y - y0) - max(0.026, PIXEL * 0.8), max(xL - q.x, q.x - xR));
    lines = max(lines, fillw(ld, 0.07));
  }
  paper = mix(paper, c2, 0.88 * lines);
  float flap = fillw(flapD, 0.10);
  vec3 back = mix(c2, c1, 0.25);
  back = mix(back, c0, 0.22 * smoothstep(0.0, k, k - (hw - q.x) - (hh - q.y)));
  paper = mix(paper, back, flap * 0.95);
  float crease = stroke(cut * 0.70710678, max(0.020, PIXEL * 0.6));
  crease *= step(hw - k - 0.04, q.x) * step(hh - k - 0.04, q.y);
  paper = mix(paper, c2, 0.75 * crease);
  return vec4(inked(paper, d), cover);
}`,
});
