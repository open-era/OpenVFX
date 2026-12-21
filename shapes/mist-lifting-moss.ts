import { defineShape } from '../core/index.ts';

// A rolling bank of low mist that swells upward in soft lobes and settles back as the drift passes through.
export const mistBank = defineShape({
  name: 'mist-bank',
  about: 'A low rolling bank of mist with soft cumulus lobes and lifting veils.',
  params: { phase: 0, thick: 1, drift: 0, lift: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float thick = clamp(p_thick, 0.35, 1.7);
  float lift = clamp(p_lift, 0.0, 1.0);
  vec2 p = uv;
  float d = 10.0;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    float bx = -0.48 + 0.24 * fi + 0.05 * p_drift;
    float by = -0.5 + 0.07 * sin(t + fi * 1.9 + p_phase * 5.0)
      + 0.30 * lift * (0.25 + 0.45 * sin(3.14159 * (0.12 + 0.2 * fi)));
    float rx = (0.31 + 0.05 * sin(fi * 2.3 + p_phase * 6.0)) * (0.85 + 0.15 * thick);
    float ry = (0.20 + 0.15 * thick) * (0.86 + 0.24 * sin(t + fi * 1.3));
    vec2 q = (p - vec2(bx, by)) / vec2(rx, ry);
    d = min(d, (length(q) - 1.0) * min(rx, ry));
  }
  float n = fbm(p * vec2(2.6, 2.2) + vec2(p_phase * 4.0 + p_drift * 0.3 * sin(t), -0.3 * t));
  d += 0.12 * (n - 0.5) * thick;
  d = max(d, max(abs(uv.x) - 0.92, abs(uv.y) - 0.92));
  float crest = smoothstep(-0.75, 0.25, uv.y + lift * 0.32);
  if (EDGE < 0.2) {
    float lit = 0.5 + 0.5 * uv.y + 0.32 * (n - 0.5) + 0.08 * lift;
    vec3 fc = mix(c0, c1, step(0.24, lit));
    fc = mix(fc, c2, step(0.54, lit));
    float band = abs(uv.y - 0.0 - 0.12 * sin(6.5 * uv.x + 1.4 * t + p_phase * 9.0) - 0.06 * p_drift) - 0.065;
    fc = mix(fc, c1, fillw(band, 0.18) * step(0.42, n));
    return vec4(inked(fc, d), fillw(d, 0.28));
  }
  vec3 col = mix(c0, c1, clamp(0.2 + 0.6 * crest + 0.3 * (n - 0.5), 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.45, 0.85, crest + 0.4 * (n - 0.5)) * 0.9);
  float body = 1.0 - smoothstep(-0.04, 0.2, d);
  float dens = clamp(body * (0.5 + 0.65 * n), 0.0, 1.0);
  return vec4(col, dens * 0.66);
}`,
});

// A twisting plume of vapour: three thin tendrils that braid upward, taper at both ends and thin out.
export const mistCurl = defineShape({
  name: 'mist-curl',
  about: 'A rising wisp of mist made of braided curling tendrils.',
  params: { phase: 0, curl: 1, drift: 0, thick: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 6.2831853 * (U + p_phase);
  float d = 10.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float off = (fi - 1.0) * 0.18;
    float y = uv.y;
    float env = clamp(1.0 - abs(y) / 0.86, 0.0, 1.0);
    float spine = off * (0.55 + 0.45 * env)
      + p_curl * 0.18 * sin(y * 2.7 + t * 1.3 + fi * 2.1 + p_phase * 4.0) * env
      + p_drift * 0.14 * (0.5 - 0.5 * y) * (0.6 + 0.4 * fi);
    float w = p_thick * (0.10 + 0.07 * sin(y * 5.0 - t + fi * 1.7 + p_phase * 3.0))
      * sqrt(env);
    w = max(w, 0.012 * env);
    float e = abs(uv.x - spine) - w;
    e = max(e, -env * 0.9);
    d = min(d, e);
  }
  float n = fbm(uv * vec2(2.6, 2.2) + vec2(p_phase * 5.0, -0.6 * t));
  d += 0.085 * p_thick * (n - 0.5);
  d = max(d, max(abs(uv.x) - 0.86, abs(uv.y) - 0.86));
  float rise = clamp(0.5 + 0.5 * uv.y, 0.0, 1.0);
  if (EDGE < 0.2) {
    vec3 fc = mix(c0, c1, step(0.42, rise + 0.22 * (n - 0.5)));
    fc = mix(fc, c2, step(0.72, rise + 0.26 * (n - 0.5)));
    return vec4(inked(fc, d), fillw(d, 0.2));
  }
  vec3 col = mix(c0, c1, clamp(0.15 + 0.7 * rise + 0.3 * (n - 0.5), 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.5, 0.9, rise + 0.35 * (n - 0.5)) * 0.8);
  float body = 1.0 - smoothstep(-0.025, 0.065, d);
  return vec4(col, clamp(body * (0.42 + 0.7 * n), 0.0, 1.0) * 0.48);
}`,
});

// A hanging tassel of moss: three leafy fronds anchored at the bough that taper to leaf tips and sweep up when lifted.
export const mistedMoss = defineShape({
  name: 'misted-moss',
  about: 'A hanging tassel of moss with three scalloped fronds that lift and sweep sideways when mist rises through it.',
  params: { bend: 0, lift: 0, girth: 1, phase: 0, flutter: 1, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = 6.2831853 * p_phase;
  float lift = clamp(p_lift, 0.0, 1.0);
  float reach = clamp(p_reach, 0.0, 1.0);
  float v = (0.92 - uv.y) / 1.88;
  float d = 10.0;
  vec3 col = c0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float rootX = (fi - 1.0) * 0.18 * p_girth;
    float fph = ph + fi * 2.1;
    float len = reach * 0.94 * (0.78 + 0.22 * (fi == 1.0 ? 1.0 : 0.5 + 0.5 * sin(fph * 1.7)));
    float lenL = max(len * (1.0 - 0.34 * lift), 0.02);
    float s = clamp(v / lenL, 0.0, 1.0);
    float lean = rootX * (1.0 - 0.3 * s)
      + p_bend * pow(s, 1.45) * (0.75 + 0.25 * fi)
      + p_flutter * 0.07 * sin(s * 7.0 - ph + fi) * s
      + lift * 0.18 * s * s * s * (0.7 + 0.3 * fi);
    float w = p_girth * (0.06 + 0.105 * pow(1.0 - s, 0.75))
      * (0.74 + 0.26 * (0.5 + 0.5 * sin(s * 10.0 + fph) * sin(s * 23.0 + ph * 3.0)));
    float dx = abs(uv.x - lean) - w;
    float dy = max(-v, v - lenL) * 1.88;
    float e = max(dx, dy);
    if (e < d) {
      d = e;
      float rib = 0.5 + 0.5 * sin((uv.x - lean) / max(w * 1.4, 0.015) * 4.0 + s * 11.0 + fph);
      if (EDGE < 0.2) {
        vec3 tone = mix(c0, c1, step(0.42, s + 0.22 * rib));
        col = mix(tone, c2, step(0.74, s + 0.14 * rib));
      } else {
        vec3 tone = mix(c0, c1, clamp(0.18 + 0.55 * s + 0.30 * rib, 0.0, 1.0));
        col = mix(tone, c2, smoothstep(0.52, 0.92, s + 0.16 * rib) * 0.66);
      }
    }
  }
  d = max(d, max(max(abs(uv.x) - 0.9, abs(uv.y) - 0.94), -1.0 - uv.y));
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
