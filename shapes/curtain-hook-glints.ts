// Shapes for light.curtain-hook-glints: a curtain rail, a sliding pleated drape, a row of metal hooks on the rail,
// and the sharp star glints that travel from hook to hook as the curtain slides.
import { defineShape } from '../core/define.ts';

/** A polished horizontal rail with rounded end finials and a soft specular line. */
export const hookRail = defineShape({
  name: 'hook-rail',
  about: 'A horizontal curtain rail with rounded finials, shaded as polished metal.',
  params: { span: 0.91, finial: 0.5, thick: 0.214, gleam: 0.85 },
  glsl: `float roundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float halfLen = p_span * ASPECT;
  float dRod = roundBox(q, vec2(halfLen, p_thick), 0.06);
  vec2 fq = vec2(q.x - clamp(q.x, -halfLen, halfLen), q.y);
  float dFin = length(fq) - p_finial;
  float dCollar = roundBox(vec2(abs(q.x) - (halfLen - 0.055), q.y), vec2(0.13, p_thick * 1.46), 0.05);
  float d = min(min(dRod, dFin), dCollar);
  float band = smoothstep(-0.34, 0.26, uv.y);
  vec3 base = mix(c1, c0, 0.25 + 0.62 * band);
  float spec = exp(-pow(abs((uv.y - 0.10) / 0.11), 2.0)) * p_gleam;
  base = mix(base, c2, 0.85 * spec);
  vec2 fn = fq / max(p_finial, 0.001);
  vec3 finCol = mix(c1, c0, clamp(0.52 + 0.52 * dot(fn, vec2(-0.45, 0.55)), 0.0, 1.0));
  float finSpec = pow(clamp(1.0 - length(fn - vec2(-0.30, 0.35)), 0.0, 1.0), 2.4);
  finCol = mix(finCol, c2, p_gleam * finSpec);
  vec3 rgb = mix(base, finCol, step(dFin, dRod));
  return vec4(inked(rgb, d), fillw(d, 0.22));
}`,
});

/** A hanging pleated curtain panel: gathered folds, a stitched header band, scalloped hem and a travelling sheen. */
export const hookDrape = defineShape({
  name: 'hook-drape',
  about: 'A pleated curtain panel with gathered folds, a stitched header band, hem trim and a travelling sheen.',
  params: { pleats: 6, depth: 0.65, phase: 0, hem: 0, sheenX: -3, sheen: 0, sway: 0, level: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pl = max(p_pleats, 1.0);
  float xf = uv.x - p_sway * 0.085 * (0.55 - 0.45 * uv.y) + 0.010 * sin(uv.y * 6.0 + p_phase);
  float f = xf * 3.14159265 * pl + p_phase;
  float ridge = 0.5 + 0.5 * cos(f);
  float shade = mix(0.5, pow(ridge, 0.85), clamp(p_depth, 0.0, 1.0));
  vec3 cloth = mix(c1, c0, 0.16 + 0.74 * shade);
  cloth = mix(cloth, c1, 0.45 * (1.0 - smoothstep(0.0, 0.28, ridge)) * p_depth);
  float crest = smoothstep(0.66, 0.96, ridge);
  cloth = mix(cloth, c2, 0.62 * crest * (0.4 + 0.6 * p_depth));
  float header = smoothstep(0.70, 0.745, uv.y) * (1.0 - smoothstep(0.925, 0.955, uv.y));
  float gather = 0.5 + 0.5 * cos(f * 2.0 + 0.6);
  vec3 bandCol = mix(c1, c2, 0.30 + 0.58 * gather);
  bandCol = mix(bandCol, c0, 0.22 * smoothstep(0.78, 0.93, uv.y));
  cloth = mix(cloth, bandCol, header * 0.94);
  cloth = mix(cloth, c2, 0.55 * (1.0 - smoothstep(0.0, 0.014, abs(uv.y - 0.938))));
  float hemY = -0.93 + 0.026 * cos(f * 0.5 + p_hem) + 0.012 * sin(f + p_phase);
  float trim = (1.0 - smoothstep(0.075, 0.105, uv.y - hemY)) * step(hemY, uv.y);
  cloth = mix(cloth, mix(c0, c2, 0.72), trim * 0.92);
  float under = exp(-pow(abs((uv.y - 0.665) / 0.05), 2.0));
  cloth = mix(cloth, c1, 0.38 * under * p_depth);
  cloth *= 0.86 + 0.18 * smoothstep(-0.92, 0.92, uv.y);
  float band = exp(-pow(abs((uv.x - p_sheenX) / 0.17), 2.0));
  float core = exp(-pow(abs((uv.x - p_sheenX) / 0.05), 2.0));
  vec3 sheenCol = mix(c0, c2, 0.55);
  cloth = mix(cloth, sheenCol, clamp(p_sheen * (0.30 * band + 0.40 * core * (0.4 + 0.6 * ridge)), 0.0, 1.0));
  float dSide = abs(uv.x) - 0.965;
  float dTop = uv.y - 0.955;
  float dHem = hemY - uv.y;
  float d = max(max(dSide, dTop), dHem);
  float raised = smoothstep(p_level - 0.26, p_level - 0.015, ridge);
  float mask = p_level == 0.0 ? 1.0 : raised * (1.0 - smoothstep(0.65, 0.90, uv.y));
  return vec4(inked(cloth, d), fill(d) * mask);
}`,
});

/** Metal curtain rings clipped to the rail, each lighting up as the glint wave reaches it. */
export const hookRings = defineShape({
  name: 'hook-rings',
  about: 'A row of metal rings around a curtain rail with small clip eyelets, brightening one at a time.',
  params: { hooks: 7, span: 5.2, outer: 0.57, inner: 0.36, start: 0.05, step: 0.07, flash: 0.15, phase: 0, back: 0 },
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float bump(float x) {
  if (x <= 0.0 || x >= 1.0) return 0.0;
  float rise = smoothstep(0.0, 0.16, x);
  float fall = 1.0 - smoothstep(0.24, 1.0, x);
  return rise * fall;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = max(p_hooks, 2.0);
  float span = max(p_span, 1e-4);
  float t = clamp((q.x + span) / (2.0 * span), 0.0, 1.0);
  float idx = floor(t * (n - 1.0) + 0.5);
  float cx = -span + idx * (2.0 * span / (n - 1.0));
  float dx = q.x - cx;
  float outer = max(p_outer, 0.05);
  float inner = clamp(p_inner, 0.0, outer - 0.02);
  float mid = 0.5 * (outer + inner);
  float hw = 0.5 * (outer - inner);
  float dRing = abs(length(vec2(dx, q.y)) - mid) - hw;
  float eyeR = max(0.13, hw * 1.05);
  float eyeY = -(outer + eyeR + 0.04);
  float neckTop = -outer + 0.02;
  float neckBot = eyeY + eyeR * 0.55;
  float dNeck = sdBox2(vec2(dx, q.y - 0.5 * (neckTop + neckBot)), vec2(max(0.045, hw * 0.42), max(0.015, 0.5 * (neckTop - neckBot))));
  float dEye = abs(length(vec2(dx, q.y - eyeY)) - eyeR * 0.6) - max(0.04, eyeR * 0.32);
  float d = p_back > 0.5 ? dRing : min(dRing, min(dNeck, dEye));
  float tau = (U - (p_start + idx * p_step)) / max(p_flash, 1e-4);
  float lit = bump(tau);
  float ang = atan(q.y, dx);
  float ny = clamp(q.y / outer, -1.0, 1.0);
  vec3 metal = mix(c1, c0, clamp(0.30 + 0.40 * ny + 0.20 * cos(ang + p_phase), 0.0, 1.0));
  float rim = pow(clamp(0.5 + 0.5 * cos(ang - 2.25), 0.0, 1.0), 2.0);
  metal = mix(metal, c0, 0.40 * rim);
  metal = mix(metal, c2, 0.16 * rim);
  metal = mix(metal, c2, clamp(lit * (0.45 + 0.55 * rim) + 0.10 * lit, 0.0, 1.0));
  metal = mix(metal, c1, 0.28 * (1.0 - smoothstep(-outer * 0.85, -outer * 0.55, q.y)));
  metal = mix(metal, c1, 0.72 * p_back);
  return vec4(inked(metal, d), fillw(d, 0.20));
}`,
});

/** A sharp four-point star glint with short diagonal rays, a hot core and two small satellites. */
export const hookGlint = defineShape({
  name: 'hook-glint',
  about: 'A four-point star glint with concave rays, a hot core, diagonal sparks and two small satellite twinkles.',
  params: { hooks: 7, span: 3.8, start: 0.05, step: 0.07, flash: 0.15, phase: 0 },
  glsl: `float bump(float x) {
  if (x <= 0.0 || x >= 1.0) return 0.0;
  float rise = smoothstep(0.0, 0.16, x);
  float fall = 1.0 - smoothstep(0.24, 1.0, x);
  return rise * fall;
}
float starDist(vec2 v, float rad, float width) {
  vec2 a = abs(v);
  float R = max(rad, 1e-4);
  float tx = pow(max(0.0, 1.0 - a.x / R), 1.15);
  float ty = pow(max(0.0, 1.0 - a.y / R), 1.15);
  float rayX = max(a.y - width * tx, a.x - R);
  float rayY = max(a.x - width * ty, a.y - R);
  vec2 r = vec2(a.x + a.y, a.y - a.x) * 0.70710678;
  float R2 = R * 0.56;
  float td = pow(max(0.0, 1.0 - abs(r.x) / max(R2, 1e-4)), 1.15);
  float rayD = max(abs(r.y) - width * 0.78 * td, abs(r.x) - R2);
  float core = length(v) - width * 1.8;
  return min(min(rayX, rayY), min(rayD, core));
}
vec4 starAt(vec2 dv, float lit, float seed, float scale) {
  if (lit <= 0.0) return vec4(0.0);
  float grow = mix(0.16, 1.0, lit);
  float R = 0.8 * grow * scale;
  float width = 0.18 * scale * mix(0.5, 1.0, lit) * (0.85 + 0.15 * sin(seed * 1.7));
  vec2 v = vec2(dv.x / 0.76, dv.y);
  float d = starDist(v, R, width);
  float cov = fillw(d, 0.16);
  float glow = EDGE * 0.8 * halo(max(d, 0.0), 0.17) * lit;
  float alpha = max(cov, glow);
  if (alpha <= 0.0) return vec4(0.0);
  float rr = length(v) / max(R, 1e-4);
  vec3 col = mix(c2, c0, 1.0 - smoothstep(0.55, 1.0, rr));
  col = mix(col, c1, 1.0 - smoothstep(0.0, 0.48, rr));
  return vec4(col, alpha);
}
vec4 overStar(vec4 dst, vec4 src) {
  float a = src.a + dst.a * (1.0 - src.a);
  vec3 rgb = src.rgb * src.a + dst.rgb * (1.0 - src.a);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float n = max(p_hooks, 2.0);
  float span = max(p_span, 1e-4);
  float t = clamp((q.x + span) / (2.0 * span), 0.0, 1.0);
  float base = floor(t * (n - 1.0) + 0.5);
  float stepX = 2.0 * span / (n - 1.0);
  vec4 acc = vec4(0.0);
  for (int k = -1; k <= 1; k++) {
    float idx = base + float(k);
    if (idx >= 0.0 && idx <= n - 1.0) {
      float cx = -span + idx * stepX;
      vec2 dv = q - vec2(cx, 0.0);
      float tau = (U - (p_start + idx * p_step)) / max(p_flash, 1e-4);
      float lit = bump(tau);
      if (lit > 0.0) {
        float ang = idx * 2.3999632 + p_phase;
        vec4 mainStar = starAt(dv, lit, ang, 1.0);
        float lit2 = clamp(lit * 1.2 - 0.08, 0.0, 1.0);
        vec2 o1 = 0.52 * vec2(cos(ang), sin(ang));
        vec2 o2 = 0.48 * vec2(cos(ang + 2.3), sin(ang + 2.3));
        vec4 s1 = starAt(dv - o1, lit2, ang + 1.1, 0.30);
        vec4 s2 = starAt(dv - o2, lit2 * 0.8, ang + 2.7, 0.23);
        acc = overStar(acc, mainStar);
        acc = overStar(acc, s1);
        acc = overStar(acc, s2);
      }
    }
  }
  if (acc.a <= 0.001) return vec4(0.0);
  return vec4(acc.rgb / acc.a, acc.a);
}`,
});
