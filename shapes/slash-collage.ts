// A photograph cut along a jawline: two slabs of printed paper either side of a torn seam, a halftone skin on each,
// a mouth on the lower one, and a stripe of grey backing paper left showing in the gap between them.
//
// Everything is measured in quad units (-1..1). Torn edges are noise of the place along the seam, measured in real
// units through SIZE, so a bigger quad keeps the same size of tear. PLAY fixes the tear for the whole play.
import { defineShape } from '../core/define.ts';

export const jawSlabs = defineShape({
  name: 'jaw-slabs',
  about:
    'Two torn paper slabs either side of a curved seam: the upper in c0, the lower in c0 turning to c1 with tone, both ' +
    'printed with c2 halftone dots, a darkened c2 mouth on the lower slab, and a grey backing stripe between them.',
  params: {
    /** Half-length of each slab along the seam. */
    reach: 0.8,
    /** Thickness of each slab, measured away from the seam. */
    top: 0.3,
    /** Half-width of the grey stripe left between the slabs. */
    seam: 0.05,
    /** Extra gap the slabs stand apart, each side of the seam. */
    widen: 0,
    /** Sideways slide of the upper slab along the seam (the lower slides 0.6 times as far the other way). */
    slide: 0,
    /** Lift of the upper slab. */
    lift: 0,
    /** How far the lower slab is still below the seam. */
    drop: 0,
    /** Bow of the seam, a jawline: positive is a chin, negative is a brow. */
    curve: 0.25,
    /** Raggedness of every torn edge. */
    tear: 0.04,
    /** Size of a halftone dot cell. */
    dots: 0.06,
    /** How far the lower slab's skin is c1 rather than c0. */
    tone: 0.8,
    /** 0 composites the print; 1, 2 and 3 isolate the backing, lower and upper sheets. */
    sheet: 0,
  },
  glsl: `
float jawSeam(float x) {
  float xr = x / max(p_reach, 0.05);
  return p_curve * p_top * (xr * xr - 0.4);
}
float jawTorn(float x, float k) {
  float f = x * SIZE.x;
  float n = vnoise(vec2(f * 3.1 + k * 7.0, PLAY * 19.0 + k)) - 0.5;
  n += 0.5 * (vnoise(vec2(f * 11.0 + k * 3.0, PLAY * 5.0 + k * 2.0)) - 0.5);
  return n * p_tear;
}
float jawDots(vec2 q, float k) {
  float cs = max(p_dots, 0.012);
  vec2 g = rot2(0.5) * q / cs;
  vec2 f = fract(g) - 0.5;
  float r = mix(0.2, 0.47, clamp(k, 0.0, 1.0));
  return fillw((length(f) - r) * cs, 0.05);
}
// Straight-alpha "top over under".
vec4 jawOver(vec4 t, vec4 u) {
  float a = t.a + u.a * (1.0 - t.a);
  return vec4((t.rgb * t.a + u.rgb * u.a * (1.0 - t.a)) / max(a, 1e-4), a);
}
vec4 shape(vec2 uv) {
  float th = max(p_top, 0.05);
  // The upper slab: above the seam, shoved sideways and up.
  float xu = uv.x - p_slide;
  float yu = uv.y - p_lift;
  float eu = jawSeam(xu) + p_seam + p_widen + jawTorn(xu, 0.0);
  float tu = jawSeam(xu) + p_seam + th + 0.6 * jawTorn(xu, 5.0);
  float dU = max(max(eu - yu, yu - tu), abs(xu) - p_reach + 0.5 * jawTorn(yu * 3.0, 9.0));
  float kU = (yu - eu) / th;
  vec3 cu = mix(c0, c2, 0.8 * jawDots(vec2(xu, yu), kU));

  // The lower slab, still arriving from below the seam.
  float xl = uv.x + 0.6 * p_slide;
  float yl = uv.y + p_drop;
  float el = jawSeam(xl) - p_seam - p_widen + jawTorn(xl, 2.0);
  float bl = jawSeam(xl) - p_seam - th + 0.6 * jawTorn(xl, 7.0);
  float dL = max(max(yl - el, bl - yl), abs(xl) - p_reach * 0.96 + 0.5 * jawTorn(yl * 3.0, 4.0));
  float kL = (el - yl) / th;
  vec3 cl = mix(mix(c0, c1, p_tone), c2, 0.8 * jawDots(vec2(xl, yl) + vec2(0.37, 0.21), kL));
  // The mouth: a short smile on the lower slab, a darkened accent so it reads against the dots.
  float mw = 0.3 * p_reach;
  float mx = xl / max(mw, 0.02);
  float my = yl - (jawSeam(xl) - p_seam - 0.38 * th) - 0.3 * th * (mx * mx - 0.5) * 0.6;
  float dM = max(abs(my) - 0.09 * th, abs(xl) - mw);
  cl = mix(cl, c2 * 0.3, fillw(dM, 0.04));

  // The backing paper, a flat grey stripe along the seam.
  float dS = max(abs(uv.y - jawSeam(uv.x)) - (p_seam + p_tear * 0.3 + 0.008), abs(uv.x) - p_reach * 0.98);
  vec3 stripe = mix(mix(c1, c2, 0.3), vec3((c1.r + c1.g + c1.b) / 3.0), 0.75);

  vec4 r = vec4(inked(stripe, dS), fillw(dS, 0.1));
  vec4 lower = vec4(inked(cl, dL), fillw(dL, 0.12));
  vec4 upper = vec4(inked(cu, dU), fillw(dU, 0.12));
  if (p_sheet > 2.5) return upper;
  if (p_sheet > 1.5) return lower;
  if (p_sheet > 0.5) return r;
  return jawOver(upper, jawOver(lower, r));
}`,
});
