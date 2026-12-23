// A contour feather whose barbs hook shut one by one. Drawn as a shaft plus individual barbs: a barb that has not
// been caught yet is thin and flung out at its own angle (ruffled); once the zip front p_zip passes its root it
// swings to the common sweep angle and thickens until the neighbours touch and make a solid vane.
import { defineShape } from '../core/define.ts';

export const featherZip = defineShape({
  name: 'feather-zip',
  about:
    'A feather along a tilted axis. c0 vane, c1 shaft and loose barbs, c2 vane edge. zip is how far the hooks have caught ' +
    '(0 at the base, about 1.2 when every barb is shut); the feather fills the quad, so leave the whole quad for it.',
  params: {
    /** Barbs along the shaft. Rounded; 6 to 24. */
    hooks: 16,
    /** How far the zip front has climbed, in feather lengths (below 0 nothing is shut; 1.2 and up is all of it). */
    zip: 0,
    /** Disorder of the barbs that are still open, 0 to 1. */
    ruffle: 0.8,
    /** Half-width of the vane, as a share of the quad. */
    fat: 0.3,
    /** Angle of a shut barb to the shaft, radians. */
    sweep: 0.85,
    /** Angle of the shaft to the quad's x axis, radians. */
    tilt: 0.96,
    /** One side's vane wider than the other, 0 to 0.5. */
    asym: 0.2,
    /** Constant per-play number that picks which barbs stick out where. */
    salt: 0,
  },
  glsl: `
float featEnv(float x, float fat) {
  float t = clamp((x + 0.8) / 1.76, 0.0, 1.0);
  return fat * pow(4.0 * t * (1.0 - t) + 1e-3, 0.6) * (1.0 - 0.2 * t);
}
float featSeg(vec2 p, vec2 a, vec2 b, out float h) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  vec2 q = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);
  float n = clamp(floor(p_hooks + 0.5), 4.0, 24.0);
  float sp = 1.6 / n;
  float i0 = floor((q.x + 0.8) / sp);
  float dBarb = 1e3;
  float hBest = 0.0;
  float cBest = 1.0;
  float salt = floor(p_salt * 64.0);
  for (int k = -5; k <= 2; k++) {
    float i = i0 + float(k);
    float valid = (i < 0.0 || i > n - 1.0) ? 1000.0 : 0.0;
    float xr = -0.8 + (i + 0.5) * sp;
    float t = (i + 0.5) / n;
    float r1 = hash21(vec2(i, salt + 3.0));
    float r2 = hash21(vec2(i + 41.0, salt + 7.0));
    float r3 = hash21(vec2(i + 83.0, salt + 11.0));
    float c = smoothstep(0.0, 1.0, clamp((p_zip - t - 0.03 * r1) / 0.1, 0.0, 1.0));
    float open = (1.0 - c) * p_ruffle;
    for (int j = 0; j < 2; j++) {
      float s = j == 0 ? 1.0 : -1.0;
      float side = 1.0 + s * p_asym;
      float ac = p_sweep;
      float l0 = featEnv(xr, p_fat) * side / sin(ac);
      float lc = featEnv(xr + l0 * cos(ac), p_fat) * side / sin(ac);
      float rr = j == 0 ? r2 : r3;
      float aOpen = mix(0.3, 2.3, rr);
      float a = mix(ac, aOpen, open) + open * 0.1 * sin(T * 11.0 + r1 * 6.2831853);
      float len = lc * mix(1.0, 0.5 + 0.95 * r1, open);
      vec2 root = vec2(xr, 0.0);
      vec2 tip = root + len * vec2(cos(a), s * sin(a));
      float h;
      float ds = featSeg(q, root, tip, h);
      float wc = 1.35 * sp * sin(ac);
      float w = mix(max(0.02, 0.7 * PIXEL), max(wc, 0.7 * PIXEL), c);
      float d = ds - w + valid;
      if (d < dBarb) { dBarb = d; hBest = h; cBest = c; }
    }
  }
  float tx = clamp((q.x + 0.98) / 1.9, 0.0, 1.0);
  float hw = mix(0.04, 0.014, tx) + 0.022 * (1.0 - smoothstep(-0.98, -0.55, q.x));
  hw = max(hw, 0.6 * PIXEL);
  float dShaft = max(abs(q.y) - hw, max(q.x - 0.92, -0.99 - q.x));
  vec3 vane = mix(mix(c1, c0, smoothstep(0.05, 0.55, hBest)), c2, smoothstep(0.6, 1.0, hBest));
  vane = mix(c1, vane, 0.35 + 0.65 * cBest);
  vec3 shaft = mix(c2, c0, 0.45);
  float d = min(dBarb, dShaft);
  vec3 col = dShaft <= dBarb + 0.004 ? shaft : vane;
  float a = max(fillw(d, 0.12), EDGE * 0.3 * halo(max(d, 0.0), 0.07));
  return vec4(inked(col, d), a);
}`,
});
