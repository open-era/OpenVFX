import { defineShape } from '../core/define.ts';

// A fan of sunbeams that springs from points along the curve of a grin, widening and tapering to a tip.
// Pass 0 draws the wide shaft of every beam, pass 1 the narrow hot core inside it.
export const grinFan = defineShape({
  name: 'grin-fan',
  about: 'Sunbeams fanning upward from the curve of a smile, or the hot bright cores of those beams.',
  params: {
    size: 3, cy: 0.8, total: 7, start: 0, halfW: 1.05, lift: 0.58, dip: -0.42, thick: 0.28,
    fan: 0.65, reach: 2.5, girth: 1, open: 1, grow: 1, fade: 1, pass: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_size, p_cy + uv.y * p_size);
  float soft = step(0.2, EDGE);
  float cnt = min(8.0, p_total - p_start);
  float bestFace = 0.0;
  float bestGlow = 0.0;
  float bestS = 0.0;
  float bestX = 1.0;
  float bestHot = 0.0;
  if (p_grow > 0.002 && p_fade > 0.002) {
    for (int i = 0; i < 8; ++i) {
      float fi = float(i);
      if (fi < cnt) {
        float n = p_start + fi;
        float t = p_total > 1.5 ? (n / (p_total - 1.0)) * 2.0 - 1.0 : 0.0;
        float h = hash21(vec2(n + 0.37, 3.1));
        float axb = abs(t) * 0.94;
        float tpb = pow(max(1.0 - axb * axb, 0.0), 0.66);
        vec2 base = vec2(t * p_halfW * 0.94, p_dip + p_lift * axb * axb + p_thick * tpb * 0.85);
        float ang = p_fan * t * p_open;
        vec2 dir = vec2(sin(ang), cos(ang));
        vec2 nrm = vec2(dir.y, -dir.x);
        float len = p_reach * p_grow * (0.90 + 0.10 * h);
        vec2 rel = q - base;
        float along = dot(rel, dir);
        float across = dot(rel, nrm);
        float s = along / max(len, 1e-3);
        float sc = clamp(s, 0.0, 1.0);
        float prof = (0.078 + 0.19 * pow(sc, 0.72)) * (1.0 - smoothstep(0.78, 1.0, sc)) * (0.88 + 0.24 * h);
        float tight = mix(1.0, 0.42, p_pass);
        float wScale = mix(p_fade, 0.94 + 0.06 * p_fade, soft);
        float w = p_girth * prof * tight * wScale + 1e-4;
        float d = max(max(abs(across) - w, along - len), -along);
        float face = fillw(d, 0.15);
        if (soft < 0.5) face *= step(0.06, p_fade);
        float glow = halo(max(d, 0.0), 0.07 + 0.16 * w);
        float tip = 1.0 - smoothstep(0.52, 1.0, sc);
        float env = mix(1.0, (0.55 + 0.45 * tip) * p_fade, soft);
        float f0 = face * env;
        float g0 = glow * env * soft;
        if (f0 > bestFace) {
          bestFace = f0;
          bestS = sc;
          bestX = abs(across) / max(w, 1e-4);
          bestHot = 1.0 - smoothstep(0.0, 0.55, sc);
        }
        bestGlow = max(bestGlow, g0);
      }
    }
  }
  vec3 col;
  if (p_pass > 0.5) {
    col = mix(c0, c1, smoothstep(0.22, 0.95, bestS));
    col = mix(col, c2, 0.5 * smoothstep(0.30, 0.95, bestX));
  } else {
    col = mix(c0, c1, smoothstep(0.32, 1.0, bestS));
    col = mix(col, c2, 0.45 * smoothstep(0.42, 0.95, bestX) + 0.22 * bestHot);
  }
  float a = clamp(max(bestFace, bestGlow * 0.72), 0.0, 1.0);
  return vec4(col, a);
}`,
});

// The grin itself: a crescent mouth with a row of bright teeth, a shaded lower lip and a star glint on the corner.
export const grinMouth = defineShape({
  name: 'grin-mouth',
  about: 'A wide upturned grin with a row of teeth, a glossy lower lip and a twinkling star glint on its corner.',
  params: {
    gw: 1.35, gy: -0.14, gh: 0.6, halfW: 1.05, lift: 0.58, dip: -0.42, thick: 0.2,
    teeth: 5, glide: 1, open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_gw, p_gy + uv.y * p_gh);
  float soft = step(0.2, EDGE);
  float x = q.x / max(p_halfW, 1e-3);
  float ax = clamp(abs(x), 0.0, 1.0);
  float yc = p_dip + p_lift * x * x;
  float taper = pow(max(1.0 - ax * ax, 0.0), 0.66);
  float th = p_thick * taper * p_open + 0.012;
  float dMouth = max((abs(x) - 1.0) * p_halfW, abs(q.y - yc) - th);
  float v = clamp((q.y - yc) / max(th, 1e-3), -1.35, 1.35);
  float tu = (clamp(x, -1.0, 1.0) * 0.5 + 0.5) * max(p_teeth, 1.0);
  float f = fract(tu);
  float gap = smoothstep(0.04, 0.11, min(f, 1.0 - f));
  float teethMask = smoothstep(-0.38, -0.22, v) * (1.0 - smoothstep(0.68, 0.84, v));
  float lip = 1.0 - smoothstep(-0.48, -0.30, v);
  vec3 lipCol = mix(c0, c1, 0.30 * smoothstep(-1.0, -0.35, v));
  vec3 toothCol = mix(c1, c2, gap);
  toothCol = mix(toothCol, c0, 0.22 * smoothstep(0.42, 0.82, v));
  vec3 col = mix(c0, lipCol, lip);
  col = mix(col, toothCol, teethMask);
  float lipHi = (1.0 - smoothstep(0.0, 0.38, abs(v + 0.70))) * (1.0 - smoothstep(0.12, 0.62, abs(x + 0.34)));
  col = mix(col, c2, 0.75 * lipHi);
  float mouthA = fill(dMouth);
  vec3 rgb = inked(col, dMouth * 0.8);
  vec2 g = q - vec2(p_halfW * 0.74, p_dip + p_lift * 0.548 + p_thick * 0.72);
  float sr = 0.015 + 0.11 * p_glide;
  float dStar = min(abs(g.x) * 0.38 + abs(g.y), abs(g.x) + abs(g.y) * 0.38) - sr;
  float starA = fillw(dStar, 0.12) * step(0.02, p_glide);
  float cover = max(mouthA, starA);
  if (soft > 0.5) {
    float outer = halo(max(dMouth, 0.0), 0.20);
    cover = max(cover, outer * 0.36);
  }
  vec3 outCol = mix(rgb, c2, starA);
  return vec4(outCol, clamp(cover, 0.0, 1.0));
}`,
});

// A warm pool of light thrown on the floor where the fan of beams lands, with ray dapples.
export const grinFloor = defineShape({
  name: 'grin-floor',
  about: 'An oval pool of warm light on the ground, dappled with radial rays beneath a sunbeam fan.',
  params: { rays: 7, spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  vec2 q = vec2(uv.x, uv.y * 1.15);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float sp = 0.5 + 0.5 * cos(ang * p_rays + p_spin);
  float dap = smoothstep(0.25, 0.75, sp);
  float body = fill(r - 0.84);
  float glowA = halo(max(r - 0.84, 0.0), 0.13);
  float rim = halo(abs(r - 0.66), 0.14);
  vec3 col = mix(c1, c0, 0.35 + 0.45 * dap * smoothstep(0.05, 0.75, r));
  col = mix(col, c2, 0.5 * rim * (0.3 + 0.7 * dap));
  float wedges = mix(step(0.27, sp + 0.08), 0.62 + 0.38 * dap, soft);
  float a = mix(body * wedges, clamp(body * (0.68 + 0.32 * dap) + glowA * 0.40, 0.0, 1.0), soft);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
