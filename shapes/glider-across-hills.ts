// Shapes for shadow.glider-across-hills: rolling hills as shaded relief on the ground, and the
// glider's long cast shadow that warps and stretches across those hills under a low sun.
import { defineShape } from '../core/define.ts';

// Shared rolling-hills height field, in effect units. Rounded mounds and saddles roll across x and y,
// so the relief reads as hills rather than straight furrows. The shadow shader samples the same field,
// so the cast shadow bends and stretches with exactly the hills drawn beneath it.
const HILLS_GLSL = `
float hillH(vec2 w) {
  float n = clamp(p_ridg, 1.0, 4.0);
  float spacing = 5.4 / n;
  float rx = 0.28 * spacing + 0.12;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < n) {
      float cx = (fi - 0.5 * (n - 1.0)) * spacing;
      float cy = 0.62 * sin(p_phase * (0.8 + 0.35 * fi) + fi * 1.7 + p_shift * 0.4);
      vec2 d = vec2((w.x - cx) / rx, (w.y - cy) / 1.25);
      s += exp(-dot(d, d));
    }
  }
  float ripple = 0.5 + 0.5 * sin(w.y * 1.35 + w.x * 0.55 + p_phase * 1.9);
  return p_hills * (0.82 * s + 0.12 * ripple * smoothstep(0.02, 0.45, s));
}
float hillSlope(vec2 w) {
  float e = 0.07;
  return (hillH(w + vec2(e, 0.0)) - hillH(w - vec2(e, 0.0))) / (2.0 * e);
}
float hillSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float hillSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/** Rolling hills seen from above as shaded relief on the receiving ground, lit by the low sun from -x. */
export const rollingHills = defineShape({
  name: 'rolling-hills',
  about: 'Rolling hills drawn as sunlit and shaded relief across the ground patch, with soft height contours.',
  params: { hills: 0.52, ridg: 3, phase: 0, shift: 0, light: 0.62, zoom: 1 },
  glsl: `${HILLS_GLSL}
vec4 shape(vec2 uv) {
  if (p_zoom <= 0.01 || p_hills <= 0.005) return vec4(0.0);
  vec2 uvz = uv / max(p_zoom, 0.01);
  vec2 q = abs(uvz) - vec2(0.72, 0.86);
  float m = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float mask = mix(step(m, -0.045), 1.0 - smoothstep(-0.32, -0.02, m), softMix);
  if (mask <= 0.001) return vec4(0.0);

  vec2 w = uv * SIZE / max(p_zoom, 0.01);
  float h = hillH(w);
  float dh = hillSlope(w);
  float l = clamp(0.5 + dh / max(p_hills, 0.05) * p_light, 0.0, 1.0);
  // Flat themes posterize the light into three bold bands; soft themes keep a smooth gradient.
  l = mix(clamp(floor(l * 3.0) / 2.0, 0.0, 1.0), l, softMix);

  // c0 mid turf, c1 shaded slope, c2 sunlit crest.
  vec3 rgb = mix(mix(c0, c1, 0.8), c0, smoothstep(0.08, 0.56, l));
  rgb = mix(rgb, c2, smoothstep(0.70, 1.0, l) * 0.62);

  // Soft height contours and turf grain, kept in theme roles only.
  float contour = abs(fract(h * 4.2 + 0.5) - 0.5) * 2.0;
  float line = 1.0 - smoothstep(0.0, 0.16, contour);
  rgb = mix(rgb, c1, line * 0.22 * softMix);
  float grain = vnoise(w * 2.6 + 4.0) - 0.5;
  rgb = mix(rgb, c2, clamp(grain * 0.2, -0.1, 0.12));
  rgb *= 0.92;

  rgb = inked(rgb, m + 0.045);
  return vec4(rgb, mask * mix(1.0, 0.95, softMix));
}`,
});

/**
 * The glider's long cast shadow on the hills. Each ground point samples the glider silhouette along
 * the low sun ray: where the terrain drops into a valley the shadow shifts further ahead and stretches,
 * over a crest it compresses, and a hill ridge between the ground and the glider cuts the shadow off.
 * c0 is the dark umbra, c1 the soft penumbra fringe, c2 a sunlit accent along the silhouette.
 */
export const gliderShadow = defineShape({
  name: 'glider-shadow',
  about: 'A long sailplane shadow cast across rolling hills, warping and stretching over the terrain and cut by ridges.',
  params: {
    hills: 0.52, ridg: 3, phase: 0, shift: 0,
    gx: -1.2, gy: 0, gz: 1.45, span: 2.2, sweep: 0.5, stretch: 0.78, soft: 0.5, zoom: 1,
  },
  glsl: `${HILLS_GLSL}
vec4 shape(vec2 uv) {
  if (p_zoom <= 0.01 || p_span <= 0.1 || p_gz <= 0.05) return vec4(0.0);
  vec2 uvz = uv / max(p_zoom, 0.01);
  vec2 q = abs(uvz) - vec2(0.72, 0.86);
  float m = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float mask = mix(step(m, -0.045), 1.0 - smoothstep(-0.32, -0.02, m), softMix);
  if (mask <= 0.001) return vec4(0.0);

  vec2 w = uv * SIZE / max(p_zoom, 0.01);
  float cs = p_span / 2.2;
  float hs = p_span * 0.5;
  float h = hillH(w);

  // Silhouette coordinates: follow the sun ray from the ground point up toward the glider plane.
  float b = w.y - p_gy;
  float ab = clamp(abs(b) / max(hs, 0.05), 0.0, 1.0);
  float dih = 0.075 * cs * pow(ab, 1.8);
  float a = w.x - p_gx - (p_gz + dih - h) * p_stretch;

  // Tapered swept wing.
  float halfChord = cs * (0.135 - 0.10 * pow(ab, 1.5));
  float centerA = -cs * (0.02 + p_sweep * 0.16 * pow(ab, 1.6));
  float rnd = 0.03 * cs;
  vec2 wq = vec2(abs(a - centerA) - max(halfChord - rnd, 0.002), abs(b) - max(hs - rnd, 0.01));
  float dWing = length(max(wq, 0.0)) + min(max(wq.x, wq.y), 0.0) - rnd;

  // Slender fuselage pod and T-tail stabilizer.
  vec2 lp = vec2(a, b);
  float dBody = min(
    hillSeg(lp, vec2(-0.50, 0.0) * cs, vec2(0.10, 0.0) * cs, 0.04 * cs, 0.058 * cs),
    hillSeg(lp, vec2(0.10, 0.0) * cs, vec2(0.54, 0.0) * cs, 0.058 * cs, 0.014 * cs));
  vec2 tq = vec2(abs(a + 0.47 * cs) - 0.078 * cs, abs(b) - 0.32 * cs);
  float dTail = length(max(tq + rnd, 0.0)) + min(max(tq.x, tq.y), 0.0) - rnd;
  float d = hillSmin(hillSmin(dWing, dBody, 0.035 * cs), dTail, 0.022 * cs);

  // Ridge occlusion: does any hill between this point and the glider rise above the sun ray?
  float s0 = max((p_gz + dih - h) * p_stretch, 0.0);
  float tanA = 1.0 / max(p_stretch, 0.05);
  float occ = 0.0;
  for (int i = 1; i <= 4; i++) {
    float s = s0 * (float(i) - 0.5) / 4.0;
    float ridge = hillH(w - vec2(s, 0.0));
    float ray = h + s * tanA;
    occ = max(occ, smoothstep(0.0, 0.09, ridge - ray));
  }
  float lit = mix(1.0 - step(0.42, occ), 1.0 - occ, softMix);

  // Coverage in effect units: the quad spans several units, so the prelude's quad-relative edge is far too wide.
  float aa = fwidth(d) * 0.75 + 0.002 * cs;
  float penW = mix(0.014, 0.04 + 0.14 * p_soft * clamp(p_gz - h, 0.0, 3.0) * 0.35, softMix) * cs;
  float umb = mix(step(d, 0.0), 1.0 - smoothstep(-aa, aa, d), softMix);
  float penCov = mix(step(d, penW * 1.6), 1.0 - smoothstep(-aa, aa, d - penW * 1.6), softMix);
  float rimOnly = clamp(penCov - umb, 0.0, 1.0);
  float haloA = softMix * halo(max(d, 0.0), penW * 2.8 + 0.05 * cs) * 0.26;
  float umbA = umb * mix(1.0, 0.92, softMix);
  float rimA = rimOnly * mix(1.0, 0.45, softMix);
  float alpha = max(umbA, max(rimA, haloA)) * lit * mask;
  if (alpha <= 0.001) return vec4(0.0);

  // Two-tone umbra with a feathered fringe; darkening keeps it clearly a shadow over the lit hills.
  float vanes = 0.5 + 0.5 * sin(b * 22.0 + a * 6.0);
  vec3 umbRgb = mix(c0, c2, clamp(vanes * 0.12, 0.0, 0.2)) * mix(0.3, 0.72, softMix * 0.35);
  vec3 penRgb = mix(c1, c2, 0.22) * 0.72;
  vec3 rgb = mix(penRgb, umbRgb, clamp(umb, 0.0, 1.0));
  rgb = inked(rgb, d - penW * 1.6);
  float solidShare = clamp(max(umb, rimOnly) / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(mix(c0, c1, 0.45) * 0.7, rgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});
