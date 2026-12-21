import { defineShape } from '../core/define.ts';

/** A billowed sail panel with a curved leech, sewn canvas panels and a stitched accent hem. */
export const sailCloth = defineShape({
  name: 'sail-cloth',
  about: 'A billowed sail panel with a curved free edge, sewn canvas folds and a stitched accent hem.',
  params: { radius: 1.55, waves: 2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 2.4, 0.05 + uv.y * 2.05);
  float r = p_radius;
  float dy = p.y - 0.05;
  float semi = sqrt(max(r * r - dy * dy, 0.0001));
  float arcX = 0.05 + semi;
  // Perpendicular distance inside the curved leech (positive inside the cloth).
  float inward = (arcX - p.x) * (r / semi);
  float xr = 0.05 + r * 0.43837;
  float yt = 0.05 + r * 0.89879;
  float yb = 0.05 - r * 0.89879;
  float ux = clamp((p.x + 1.75) / (xr + 1.75), 0.0, 1.0);
  float head = mix(yt - 0.62, yt, ux) + 0.08 * sin(3.14159 * ux);
  float foot = mix(yb + 0.42, yb, ux) - 0.12 * sin(3.14159 * ux);
  float luff = (p.y - 0.05) / 1.35;
  float luffX = -1.75 + 0.10 * luff * luff;
  float dArc = -inward;
  float dLeft = luffX - p.x;
  float dTop = p.y - head;
  float dBot = foot - p.y;
  float dW = max(max(dArc, dLeft), max(dBot, dTop));
  float d = dW / 2.22;
  float ang = atan(p.y - 0.05, p.x - 0.05);
  float t = clamp((ang + 1.117) / 2.234, 0.0, 1.0);
  // Sewn canvas panels with dark seams and broad billowing folds.
  float sy = p.x + 0.16 * sin(p.y * 1.35 + 0.7);
  float panel = sy / 0.62;
  float pid = floor(panel);
  float pf = fract(panel);
  float ptone = hash21(vec2(pid, 3.1));
  float seam = 1.0 - smoothstep(0.0, 0.05, min(pf, 1.0 - pf));
  float fold = 0.5 + 0.5 * sin(p.x * 2.25 + 1.7 * sin(p.y * 1.12 + 0.65) + 0.9);
  float fold2 = 0.5 + 0.5 * sin(p.x * 4.1 - p.y * 0.85 + 2.1);
  float tone = clamp(0.18 + 0.28 * ptone + 0.26 * fold + 0.18 * fold2 - 0.06 * t, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, tone);
  rgb = mix(rgb, c2, 0.12 * smoothstep(0.6, 0.98, fold));
  rgb = mix(rgb, c1, seam * 0.5);
  // Broad accent binding tape along the luff, head and foot of the sail.
  float dOther = max(dLeft, max(dBot, dTop));
  float rim = smoothstep(-0.15, -0.115, dOther) * (1.0 - smoothstep(-0.010, 0.004, dOther));
  rgb = mix(rgb, mix(c2, c0, 0.06 + 0.10 * fold), rim * 0.92);
  // Wide stitched accent hem band and bright rope lip along the curved leech.
  float hem = smoothstep(-0.015, 0.012, inward) * (1.0 - smoothstep(0.15, 0.195, inward));
  float lip = smoothstep(-0.012, 0.008, inward) * (1.0 - smoothstep(0.016, 0.036, inward));
  float sc = fract(t * 44.0 + 0.1);
  float dash = smoothstep(0.18, 0.27, sc) * (1.0 - smoothstep(0.67, 0.76, sc));
  float band = smoothstep(0.052, 0.07, inward) * (1.0 - smoothstep(0.105, 0.125, inward));
  float gleam = pow(max(0.0, cos(6.2831853 * (t * 0.5 - U * p_waves + 0.15))), 10.0);
  vec3 trim = mix(c2, c0, 0.06 + 0.12 * fold + gleam * 0.35);
  trim = mix(trim, c1, dash * band * 0.85);
  rgb = mix(rgb, trim, hem);
  rgb = mix(rgb, mix(c2, c0, 0.45 + 0.25 * gleam), lip);
  return vec4(inked(rgb, d), fillw(d, 0.22));
}`,
});

/** A run of tiny four-point glints twinkling in a wave along the curved sail hem. */
export const hemSparkle = defineShape({
  name: 'hem-sparkle',
  about: 'Tiny four-point glitter specks twinkling in a travelling wave along a curved edge.',
  params: { radius: 1.55, count: 36, reach: 1, waves: 2, spark: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 2.4, 0.05 + uv.y * 2.05);
  vec2 rel = p - vec2(0.05, 0.05);
  float rr = length(rel);
  float ang = atan(rel.y, rel.x);
  float t = (ang + 1.117) / 2.234;
  float tt = (t - (0.5 - 0.5 * p_reach)) / max(p_reach, 0.001);
  float ok = step(0.0, t) * step(t, 1.0) * step(0.0, tt) * step(tt, 1.0);
  float ct = clamp(tt, 0.0, 0.9999);
  float cells = max(1.0, floor(p_count));
  float x = ct * cells;
  float id = floor(x);
  float f = fract(x) - 0.5;
  float h1 = hash21(vec2(id, 4.3));
  float h2 = hash21(vec2(id, 9.1));
  float h3 = hash21(vec2(id, 17.7));
  float cellLen = (p_reach * 2.234 * p_radius) / cells;
  float along = f * cellLen + (h1 - 0.5) * cellLen * 0.5;
  float radial = rr - p_radius - mix(-0.08, 0.15, h2);
  float ph = fract(ct * 0.78 - U * p_waves + h3 * 0.18 + 1.2);
  float dph = abs(ph - 0.24);
  float pd = min(dph, 1.0 - dph);
  float pulse = max(0.0, 1.0 - pd / 0.26);
  pulse = 0.14 + 0.86 * pulse * pulse * (3.0 - 2.0 * pulse);
  float sz = p_spark * mix(0.35, 1.15, h1) * pulse;
  vec2 q = abs(vec2(along, radial) / max(sz, 0.0001));
  float r = length(q);
  float ray = min(q.x, q.y) - 0.36 * pow(max(0.0, 1.0 - r), 1.7);
  float dd = max(ray, r - 0.96) * max(sz, 0.0001) / 2.22;
  float a = max(fillw(dd, 0.16), halo(max(dd, 0.0), 0.045) * EDGE * 0.4);
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.0, 0.42, r));
  col = mix(col, c0, step(r, 0.3));
  return vec4(col, a * ok);
}`,
});

/** Big four-point star glints spaced along a curved edge, firing in a sweep. */
export const edgeGlints = defineShape({
  name: 'edge-glints',
  about: 'Four-point star glints spaced along a curved edge, each firing as a twinkle wave sweeps past.',
  params: { radius: 1.55, count: 8, reach: 1, waves: 2, spark: 0.34, swirl: 0.4, waist: 0.42, diag: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 2.4, 0.05 + uv.y * 2.05);
  vec2 rel = p - vec2(0.05, 0.05);
  float rr = length(rel);
  float ang = atan(rel.y, rel.x);
  float t = (ang + 1.117) / 2.234;
  float tt = (t - (0.5 - 0.5 * p_reach)) / max(p_reach, 0.001);
  float ok = step(0.0, t) * step(t, 1.0) * step(0.0, tt) * step(tt, 1.0);
  float cells = max(1.0, floor(p_count));
  float ct = clamp(tt, 0.0, 0.9999);
  float id = floor(ct * cells);
  float arcLen = p_reach * 2.234 * p_radius;
  float cellLen = arcLen / cells;
  float sArc = (ct - 0.5) * arcLen;
  float radialF = rr - p_radius;
  float w = max(0.004, EDGE * 0.05);
  vec3 best = vec3(0.0);
  float bestA = 0.0;
  for (int k = -2; k <= 2; ++k) {
    float ci = id + float(k);
    float valid = step(0.0, ci) * step(ci, cells - 1.0);
    float cc = clamp(ci, 0.0, cells - 1.0);
    float h1 = hash21(vec2(cc, 3.7));
    float h2 = hash21(vec2(cc, 9.3));
    float h3 = hash21(vec2(cc, 15.1));
    float h4 = hash21(vec2(cc, 21.7));
    float h5 = hash21(vec2(cc, 27.3));
    float h6 = hash21(vec2(cc, 33.1));
    float tti = (cc + 0.5 + (h1 - 0.5) * 0.3) / cells;
    float ph = fract(tti * 0.78 - U * p_waves + h3 * 0.16 + 1.2);
    float dph = abs(ph - 0.24);
    float pd = min(dph, 1.0 - dph);
    float px = max(0.0, 1.0 - pd / 0.32);
    float pulse = smoothstep(0.0, 0.45, px);
    float z = 0.55 * sin(3.14159 * tti) + (h4 - 0.5) * 0.44;
    float depth = 1.0 + 0.085 * z;
    float big = h5 < 0.25 ? 1.15 : 1.0;
    float sized = p_spark * mix(0.55, 1.05, h1) * depth * big;
    sized = min(sized, 0.52 * cellLen);
    float sz = max(sized * pulse, 0.0005);
    float along = sArc - (tti - 0.5) * arcLen;
    float radial = radialF - mix(-0.16, 0.3, h2);
    float rot = (h6 - 0.5) * 1.57 + p_swirl * sin(6.2831853 * (U + h5));
    float cs = cos(rot);
    float sn = sin(rot);
    vec2 loc = vec2(along * cs - radial * sn, along * sn + radial * cs);
    vec2 q = abs(loc) / sz;
    float r = length(q);
    float ray = min(q.x, q.y) - p_waist * pow(max(0.0, 1.0 - r), 1.7);
    vec2 dl = abs(vec2(q.x + q.y, q.x - q.y)) * 0.70710678;
    float rd = length(dl);
    float dia = min(dl.x, dl.y) - p_waist * p_diag * pow(max(0.0, 1.0 - rd * 1.28), 1.9);
    float dd = max(max(ray, dia), r - 0.94) * sz / 2.22;
    float a = EDGE > 0.2 ? 1.0 - smoothstep(-2.0 * w, 0.0, dd) : step(dd, 0.0);
    a = max(a, halo(max(dd, 0.0), 0.05) * EDGE * 0.3 * pulse);
    a *= valid;
    vec3 rayCol = mix(c2, c1, step(0.42, h6));
    vec3 col = mix(rayCol, c0, 1.0 - smoothstep(0.0, 0.4, r));
    if (a > bestA) { bestA = a; best = col; }
  }
  return vec4(best, bestA * ok);
}`,
});
