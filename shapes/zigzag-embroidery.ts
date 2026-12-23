import { defineShape } from '../core/index.ts';

// Shared stitch geometry: two zigzag threads woven across one band, then pulled loose from one end.
const seam = `
float zzTri(float t) { return 1.0 - 4.0 * abs(fract(t + 0.25) - 0.5); }

float zzRelease(float u) {
  float front = 1.0 - p_ravel * 1.55;
  return smoothstep(front, front + 0.55, u);
}

float zzCurve(float u, float th, float rel) {
  float zig = zzTri(u * p_teeth);
  float amp = p_amp * (1.0 - 0.86 * rel);
  float d = mix(p_sep, p_open, rel);
  float y = th > 0.5 ? (d + amp * zig) : (-d - amp * zig);
  float w = 0.30 * sin(u * 8.5 + p_phase * 6.2831853 + th * 1.9)
          + 0.13 * sin(u * 19.0 + p_phase * 4.1 + th * 2.7);
  y -= p_loose * rel * (0.56 + w) * (th > 0.5 ? 1.0 : 1.12);
  return y;
}
`;

export const zigzagBands = defineShape({
  name: 'zigzag-bands',
  about: 'Two twisted embroidery threads stitched in zigzags that slide together into an interlocked braid and then unravel loose.',
  params: {
    span: 1.5, amp: 0.32, sep: 0.42, open: 0.45, thick: 0.08, teeth: 6,
    sew: 0, ravel: 0, rev: 1, loose: 0.55, twist: 3, phase: 0, flat: 0,
  },
  glsl: `${seam}
float zzThread(float x, float y, float th, out float lat, out float thick, out float uOut) {
  float u = (x + p_span) / (2.0 * p_span);
  uOut = u;
  float ue = clamp(u, 0.0, clamp(p_sew, 0.0, 1.0));
  float rel = zzRelease(ue);
  thick = p_thick * (1.0 - smoothstep(0.66, 1.0, rel));
  lat = 0.0;
  if (thick <= 1e-5) return 1.0;
  float f = zzCurve(ue, th, rel);
  float e = 0.003;
  float ua = max(0.0, ue - e);
  float ub = min(1.0, ue + e);
  float du = ub - ua;
  float sl = du > 1e-6 ? (zzCurve(ub, th, rel) - zzCurve(ua, th, rel)) / (2.0 * p_span * du) : 0.0;
  float xe = -p_span + 2.0 * p_span * ue;
  float dx = x - xe;
  float vdist = abs(y - f) / sqrt(1.0 + sl * sl);
  float cdist = length(vec2(dx, y - f));
  float dist = abs(dx) > 1e-4 ? cdist : vdist;
  lat = clamp((y - f) / thick, -1.0, 1.0);
  return dist - thick;
}

vec4 shape(vec2 uv) {
  float x = uv.x * ASPECT * p_rev;
  float y = uv.y;
  float latA = 0.0, latB = 0.0, thickA = 0.0, thickB = 0.0, uA = 0.0, uB = 0.0;
  float dA = zzThread(x, y, 0.0, latA, thickA, uA);
  float dB = zzThread(x, y, 1.0, latB, thickB, uB);
  float cA = fillw(dA, max(thickA * 1.4, 0.018));
  float cB = fillw(dB, max(thickB * 1.4, 0.018));
  float uu = clamp(uA, 0.0, 1.0);
  float tw = 6.2831853 * (uu * p_teeth * p_twist * mix(1.0, 0.62, p_flat) + p_phase);
  float loSh = mix(-0.35, 0.22, p_flat);
  float hiSh = mix(0.92, 0.98, p_flat);
  float shA = smoothstep(loSh, hiSh, sin(tw + latA * 4.5));
  float shB = smoothstep(loSh, hiSh, sin(tw * 0.86 + latB * 4.5 + 2.1));
  float sheenMix = mix(0.68, 0.52, p_flat);
  vec3 colA = mix(c0 * mix(0.70, 0.84, p_flat), c0, smoothstep(-0.95, 0.35, latA));
  colA = mix(colA, c2, shA * sheenMix);
  colA *= mix(0.86 + 0.14 * (1.0 - abs(latA)), 0.94 + 0.06 * (1.0 - abs(latA)), p_flat);
  vec3 colB = mix(c1 * mix(0.70, 0.84, p_flat), c1, smoothstep(-0.95, 0.35, latB));
  colB = mix(colB, c2, shB * sheenMix);
  colB *= mix(0.86 + 0.14 * (1.0 - abs(latB)), 0.94 + 0.06 * (1.0 - abs(latB)), p_flat);
  float par = mod(floor(uu * p_teeth * 4.0 + 0.001), 2.0);
  float aOver = step(par, 0.5);
  float rA = max(thickA * 1.8, 0.02);
  float rB = max(thickB * 1.8, 0.02);
  float depthSh = mix(0.42, 0.26, p_flat);
  float sh1 = 1.0 - depthSh * (1.0 - smoothstep(0.0, rA, dA));
  float sh2 = 1.0 - depthSh * (1.0 - smoothstep(0.0, rB, dB));
  colA *= mix(sh2, 1.0, aOver);
  colB *= mix(1.0, sh1, aOver);
  vec3 inkA = inked(colA, dA);
  vec3 inkB = inked(colB, dB);
  vec3 rgb = aOver > 0.5 ? mix(inkB, inkA, cA) : mix(inkA, inkB, cB);
  float cov = cA + cB - cA * cB;
  return vec4(rgb, cov);
}`,
});

export const zigzagKnots = defineShape({
  name: 'zigzag-knots',
  about: 'Small satin knots stitched at every turning point of two interlocking zigzag threads.',
  params: {
    span: 1.5, amp: 0.32, sep: 0.42, open: 0.45, teeth: 6,
    sew: 0, ravel: 0, rev: 1, loose: 0.55, phase: 0, radius: 0.05, flat: 0,
  },
  glsl: `${seam}
vec4 shape(vec2 uv) {
  float x = uv.x * ASPECT * p_rev;
  float y = uv.y;
  float u = (x + p_span) / (2.0 * p_span);
  float cell = floor(u * p_teeth * 2.0);
  float best = 10.0;
  for (int i = -1; i <= 1; i++) {
    float k = cell + float(i);
    float uk = (k + 0.5) / (2.0 * p_teeth);
    float rel = zzRelease(uk);
    float inBand = smoothstep(-0.02, 0.02, uk) * (1.0 - smoothstep(0.98, 1.02, uk));
    float appear = smoothstep(0.0, 0.05, p_sew - uk) * inBand;
    float vanish = 1.0 - smoothstep(0.10, 0.44, rel);
    float rad = p_radius * appear * vanish;
    if (rad > 1e-4) {
      float cu = clamp(uk, 0.0, 1.0);
      float xk = -p_span + 2.0 * p_span * uk;
      float da = length(vec2(x - xk, y - zzCurve(cu, 0.0, rel))) / rad;
      float db = length(vec2(x - xk, y - zzCurve(cu, 1.0, rel))) / rad;
      best = min(best, min(da, db));
    }
  }
  float d = (best - 1.0) * p_radius;
  vec3 col = mix(c1, c0, smoothstep(0.15, 0.95, best));
  col = mix(col, c2, (1.0 - smoothstep(0.08, 0.62, best)) * mix(0.85, 0.52, p_flat));
  return vec4(col, fillw(d, max(p_radius * 1.5, 0.018)));
}`,
});
