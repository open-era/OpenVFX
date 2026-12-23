// Shapes for a tallow candle wick dipped into melted wax and coming up in a glossy amber coat:
// a turning rod, a looped cotton wick, the climbing amber coating with its bead and glints,
// the dipping pan, its molten wax surface and the slow rings that spread across it.
import { defineShape } from '../core/define.ts';

/** A rounded wooden dipping rod with a lit top face and darker end caps. */
export const dippingRod = defineShape({
  name: 'dipping-rod',
  about: 'A rounded wooden dipping rod with a lit top face, grain and darker end caps.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float R = 0.54;
  float ex = max(ASPECT * 0.92 - R, 0.05);
  float d = length(vec2(max(abs(q.x) - ex, 0.0), q.y)) - R;
  float grain = 0.5 + 0.5 * sin(q.x * 1.9 + PLAY * 6.2831853);
  vec3 col = mix(c0, c1, 0.08 + 0.26 * smoothstep(-0.5, 0.45, q.y) * (0.7 + 0.3 * grain));
  col = mix(col, c1, 0.55 * fillw(abs(q.y - 0.17) - 0.10, 0.3));
  col = mix(col, c2, 0.4 * fillw(abs(q.y + 0.30) - 0.09, 0.28) * grain);
  float endK = smoothstep(0.45, 0.9, abs(q.x) / max(ASPECT, 0.001));
  col = mix(col, c1, 0.5 * endK * smoothstep(-0.2, 0.4, q.y));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.3));
}`,
});

/** A bare braided cotton wick: a small hanging loop over the rod and a twisted cord below it. */
export const bareWick = defineShape({
  name: 'bare-wick',
  about: 'A bare cotton wick with a small loop at the rod and a braided cord hanging to a blunt tip.',
  params: { loop: 0.18, tip: -0.746, unit: 1.587 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float lf = max(p_loop, 0.02);
  float cord = 0.048 * p_unit;
  float lr = lf * 0.70;
  float lcy = 0.94 - lr - cord;
  float dl = abs(length(q - vec2(0.0, lcy)) - lr) - cord * 0.95;
  float yTop = 1.0 - 2.0 * lf;
  float wob = 0.011 * p_unit * sin(q.y * 13.0 + PLAY * 6.2831853);
  float wy = q.x - wob;
  float dc = abs(wy) - cord * (1.0 + 0.12 * sin(q.y * 32.0 + PLAY * 12.566));
  dc = max(dc, max(q.y - yTop, p_tip - q.y));
  float d = min(dl, dc);
  float side = clamp(wy / max(cord, 0.001), -1.0, 1.0);
  float ridge = 0.5 + 0.5 * sin(q.y * 34.0 + wy * 9.0 + PLAY * 6.2831853);
  vec3 col = mix(c0, c1, 0.12 + 0.40 * ridge * (0.55 - 0.45 * side));
  col = mix(col, c2, 0.45 * fillw(abs(side - 0.34) - 0.2, 0.14));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.26));
}`,
});

/** The molten wax coating climbing up the wick: a glossy film that warms from pale to amber, a bead at the tip, glints. */
export const amberCoat = defineShape({
  name: 'amber-coat',
  about: 'A thick glossy coat climbing up a dipped wick, with a fresh pale film, a bead at the tip and twinkling glints.',
  params: { loop: 0.18, tip: -0.746, unit: 1.587, coat: 0.8, thick: 0.6, warm: 0.4, gloss: 0.7, bead: 0.5, rise: 0, amount: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ct = clamp(p_coat, 0.0, 1.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float u = max(p_unit, 0.01);
  float yTop = 1.0 - 2.0 * max(p_loop, 0.02);
  float tip = p_tip;
  float coatTop = mix(tip, yTop, ct);
  float cw = (0.080 + 0.062 * p_thick) * u;
  vec3 col = vec3(0.0);
  float aa = 0.0;
  if (ct >= 0.004) {
    float v = clamp((q.y - tip) / max(coatTop - tip, 0.0001), 0.0, 1.0);
    float prof = smoothstep(0.0, 0.18, v) * (1.0 - 0.88 * smoothstep(0.82, 1.0, v));
    float w = cw * (0.78 + 0.32 * smoothstep(0.0, 0.5, v)) * prof;
    float edge = q.x - 0.010 * u * sin(q.y * 14.0 + PLAY * 6.2831853);
    float dc = abs(edge) - w;
    dc = max(dc, max(q.y - coatTop, tip - q.y));
    float rb = (0.070 + 0.058 * p_bead) * u;
    vec2 bq = vec2(edge, (q.y - (tip + rb * 0.92)) * 1.1);
    float db = length(bq) - rb * 1.1;
    float d = min(dc, db);
    aa = fillw(d, 0.2);
    float wide = max(max(w, rb), 0.001);
    float side = clamp(edge / wide, -1.0, 1.0);
    float rim = smoothstep(-0.42 * cw, 0.0, d);
    col = mix(c0, c1, 0.20 + 0.40 * rim + 0.14 * side * side);
    float film = (1.0 - clamp(p_warm, 0.0, 1.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.85, v));
    float gx = (side + 0.36) / 0.16;
    float streak = exp(-gx * gx) * smoothstep(0.03, 0.42, v);
    float glossA = clamp(streak * (0.12 + 0.58 * p_gloss) + 0.06 * p_gloss * (1.0 - rim), 0.0, 1.0);
    col = mix(col, c2, clamp(film * 0.92 + glossA * 0.9, 0.0, 1.0));
    vec2 gp = q - vec2(-rb * 0.3, tip + rb * 0.92 - rb * 0.25);
    float gl = length(gp) - rb * 0.26;
    col = mix(col, c1, 0.7 * fillw(gl, 0.1) * p_gloss);
    col = inked(col, d);
  }
  if (p_amount > 0.015) {
    float sd = 1.0;
    float tw = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float frac = 0.22 + 0.29 * fi;
      float yy = mix(tip + 0.06, coatTop, frac);
      float sgn = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      vec2 c = vec2(sgn * (0.062 + 0.026 * fi) * u, yy);
      float ph = p_rise * 1.45 - fi * 0.33;
      float pulse = 0.5 + 0.5 * sin(6.2831853 * ph);
      float rad = (0.030 + 0.024 * pulse) * u * clamp(p_amount, 0.0, 1.4);
      vec2 sp = q - c;
      float dia = abs(sp.x) + abs(sp.y) - rad;
      float spikeV = max(abs(sp.x) - rad * 0.2, abs(sp.y) - rad * 1.6);
      float spikeH = max(abs(sp.y) - rad * 0.2, abs(sp.x) - rad * 1.6);
      float ds = min(dia, min(spikeV, spikeH));
      if (ds < sd) { sd = ds; tw = pulse; }
    }
    float sa = fillw(sd, 0.1);
    vec3 sc = mix(c0, c2, 0.35 + 0.65 * clamp(tw, 0.0, 1.0));
    col = mix(col, sc, sa);
    aa = max(aa, sa);
  }
  if (aa < 0.002) return vec4(0.0);
  return vec4(col, aa);
}`,
});

/** A wide shallow dipping pan whose top opening is a hole that shows the molten wax drawn behind it. */
export const waxPan = defineShape({
  name: 'wax-pan',
  about: 'A wide shallow dipping pan with a rolled front lip, a sheen down its side and an oval opening for the wax.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  vec2 oq = vec2(uv.x / 0.643, (y - 0.3333) / 0.30);
  float dOpen = (length(oq) - 1.0) * 0.26;
  vec2 rq = vec2(uv.x / 0.857, (y - 0.3333) / 0.45);
  float dRimO = (length(rq) - 1.0) * 0.26;
  vec2 b = abs(vec2(uv.x, y + 0.22)) - vec2(0.624, 0.44);
  float dBody = length(max(b, 0.0)) - 0.18;
  float dOuter = min(dRimO, dBody);
  float d = max(dOuter, -dOpen);
  float band = clamp((y + 0.84) / 1.24, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.08 + 0.20 * band);
  col = mix(col, c1, 0.55 * fillw(abs(uv.x + 0.48) - 0.075, 0.15) * (1.0 - smoothstep(-0.34, -0.16, y)) * smoothstep(-0.80, -0.55, y));
  col = mix(col, c2, 0.8 * fillw(abs(y + 0.42) - 0.032, 0.12) * (1.0 - smoothstep(0.45, 0.70, abs(uv.x))));
  col = mix(col, c0, 0.7 * fillw(abs(y + 0.175) - 0.035, 0.12) * (1.0 - smoothstep(0.42, 0.72, abs(uv.x))));
  col = mix(col, c2, 0.85 * fillw(abs(y + 0.04) - 0.055, 0.12) * (1.0 - smoothstep(0.62, 0.82, abs(uv.x))));
  col = mix(col, c1, 0.9 * fillw(abs(y + 0.048) - 0.018, 0.1) * (1.0 - smoothstep(0.35, 0.60, abs(uv.x))));
  col = mix(col, c0, 0.45 * (1.0 - smoothstep(-0.84, -0.72, y)));
  col = inked(col, d);
  return vec4(col, fillw(d, 0.3));
}`,
});

/** The molten wax surface in the pan: a warm oval with darker swirls and a bright meniscus arc; `half` keeps only the front. */
export const waxSurface = defineShape({
  name: 'wax-surface',
  about: 'A molten wax surface: an oval with soft swirls and a bright meniscus at the rim, drawn in halves for a dipped wick.',
  params: { half: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = (r - 0.87) * 0.35;
  float ang = atan(uv.y, uv.x);
  vec3 col = mix(c1, c0, smoothstep(0.09, 0.80, r));
  float sw = cos(uv.x * 2.9 + uv.y * 3.6 + 1.4 * sin(ang * 1.5 + PLAY * 6.2831853) + PLAY * 6.2831853);
  col = mix(col, c1, 0.16 * smoothstep(0.22, 0.76, r) * (0.5 + 0.5 * sw));
  float arc = smoothstep(0.62, 0.84, r) * smoothstep(-0.18, 0.40, uv.y);
  col = mix(col, c2, 0.60 * arc);
  vec2 hp = vec2((uv.x + 0.27) / 0.24, (uv.y - 0.23) / 0.39);
  col = mix(col, c2, 0.62 * fillw(length(hp) - 1.0, 0.2) * smoothstep(0.07, 0.40, r) * (1.0 - smoothstep(0.64, 0.84, r)));
  if (p_half > 0.5) d = max(d, uv.y);
  col = inked(col, d);
  return vec4(col, fillw(d, 0.25));
}`,
});

/** Rings spreading across the molten wax around up to three wick positions: entry, echo, exit and drip rings. */
export const waxRipple = defineShape({
  name: 'wax-ripple',
  about: 'Concentric rings spreading across the wax surface around one to three wick positions, clipped to the pan oval.',
  params: {
    c1: 0, c2: 0, c3: 0, count: 1, echo: 0.16, exit: 0, drip: 0, spacing: 0.13, drips: 0,
    life: 0.42, radius: 0.11, reach: 1.0, width: 0.07,
  },
  glsl: `float waxRing(vec2 p, float t0, float life, float r0, float r1, float w0) {
  float ph = (T - t0) / max(life, 0.001);
  if (ph < 0.0 || ph > 1.0) return 1.0;
  float r = r0 + (r1 - r0) * (1.0 - (1.0 - ph) * (1.0 - ph));
  float w = w0 * (0.5 + 0.5 * (1.0 - ph));
  return abs(length(p) - r) - w;
}
vec4 shape(vec2 uv) {
  float d = 1.0;
  for (int j = 0; j < 3; j++) {
    if (float(j) < p_count) {
      float cx = p_c3;
      if (j == 0) cx = p_c1;
      else if (j == 1) cx = p_c2;
      vec2 p = vec2(uv.x - cx, uv.y);
      d = min(d, waxRing(p, 0.0, p_life, p_radius, p_reach, p_width));
      if (p_echo > 0.01) d = min(d, waxRing(p, p_echo, p_life, p_radius, p_reach, p_width));
      if (p_exit > 0.01) d = min(d, waxRing(p, p_exit, p_life, p_radius * 1.12, p_reach * 0.94, p_width * 0.95));
      for (int i = 0; i < 3; i++) {
        if (float(i) < p_drips) {
          d = min(d, waxRing(p, p_drip + float(i) * p_spacing, p_life * 0.68, p_radius * 0.8, p_reach * 0.9, p_width * 0.85));
        }
      }
    }
  }
  d = max(d, length(uv) - 0.84);
  float a = fillw(d, 0.2);
  float core = 1.0 - clamp(-d / max(p_width, 0.01), 0.0, 1.0);
  vec3 col = mix(c1, c0, core);
  return vec4(col, a);
}`,
});
