import { defineShape } from '../core/index.ts';

// Shapes for wind.kite-stripe-sequence: a striped diamond kite whose bands change colour one after another,
// the hot front that sweeps down the sail, and the pool of colour and ripple rings on the ground beneath it.
// Colours are only ever the layer's roles (c0, c1, c2).

// A diamond kite in quad uv units (-1..1): top and bottom tips on the spine, cross spar at y = cross.
const DIAMOND = `float kHalf(float y, float wide, float top, float bottom, float cross) {
  return y >= cross ? wide * (top - y) / max(top - cross, 1e-4) : wide * (y - bottom) / max(cross - bottom, 1e-4);
}
float kDist(vec2 uv, float wide, float top, float bottom, float cross) {
  float slope = uv.y >= cross ? -wide / max(top - cross, 1e-4) : wide / max(cross - bottom, 1e-4);
  return (abs(uv.x) - kHalf(uv.y, wide, top, bottom, cross)) / sqrt(1.0 + slope * slope);
}`;

const SAIL = { wide: 0.66, top: 0.94, bottom: -0.92, cross: 0.16, spar: 0.034, inset: 0.05 };

/** The kite's sail and frame: two fabric panels, a rim of shade, and a spine and cross spar over them. */
export const kiteSail = defineShape({
  name: 'kite-stripe-sail',
  about: 'The sail and wooden frame of a diamond kite; c0 and c1 are its two fabric panels, c2 the spars.',
  params: SAIL,
  glsl: `${DIAMOND}
vec4 shape(vec2 uv) {
  float d = kDist(uv, p_wide, p_top, p_bottom, p_cross);
  // Two fabric panels split along the spine: the right one catches more light, the lower one sits in shade.
  float side = smoothstep(-0.02, 0.02, uv.x);
  vec3 col = mix(mix(c0, c1, 0.5), mix(c1, c0, 0.1), side);
  col = mix(col, mix(col, c1, 0.5), 0.55 * (1.0 - smoothstep(p_cross - 0.05, p_cross + 0.05, uv.y)));
  // Rim shading along the border.
  float rim = smoothstep(-0.24, 0.0, d);
  col = mix(col, mix(col, c1, 0.6), 0.6 * rim);
  // Spine and cross spar.
  float wS = max(p_spar, 0.5 * PIXEL);
  float aa = fwidth(uv.x) * 0.9 + 0.004;
  float spine = 1.0 - smoothstep(wS, wS + aa, abs(uv.x));
  float cross = 1.0 - smoothstep(wS * 0.85, wS * 0.85 + aa, abs(uv.y - p_cross));
  float inside = step(d, -0.012);
  col = mix(col, c2, max(spine, cross) * inside);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The colour bands across the sail: each flips from its old colour (c0/c1, alternating) to c2 in turn. */
export const kiteStripes = defineShape({
  name: 'kite-stripe-bands',
  about: 'Striped bands clipped to a diamond sail; phase is the wave position in stripes, each band flips to c2 in turn.',
  params: { ...SAIL, stripes: 6, phase: -2, gap: 1 },
  glsl: `${DIAMOND}
vec4 shape(vec2 uv) {
  float d = kDist(uv, p_wide, p_top, p_bottom, p_cross);
  float n = max(p_stripes, 1.0);
  float s = clamp((p_top - uv.y) / max(p_top - p_bottom, 1e-4), 0.0, 0.9999) * n;
  float i = floor(s);
  float f = clamp(p_phase - i, 0.0, 1.0);
  f = f * f * (3.0 - 2.0 * f);
  // Alternating bands: one in c0, the next in a shaded c1, so every band reads as its own stripe.
  vec3 before = mix(c0, mix(c1, INK, 0.26), mod(i, 2.0));
  vec3 col = mix(before, c2, f);
  // A dark seam between neighbouring bands.
  float e = min(fract(s), 1.0 - fract(s));
  col = mix(col, INK, 0.55 * (1.0 - smoothstep(0.02, 0.075, e)));
  // Coverage inside the sail, leaving the spars showing through when the frame is drawn.
  float m = fill(d + p_inset);
  if (p_gap > 0.5) {
    float wS = max(p_spar * 0.8, 0.5 * PIXEL);
    float aa = fwidth(uv.x) * 0.9 + 0.004;
    float spine = 1.0 - smoothstep(wS, wS + aa, abs(uv.x));
    float cross = 1.0 - smoothstep(wS * 0.85, wS * 0.85 + aa, abs(uv.y - p_cross));
    m *= 1.0 - max(spine, cross);
  }
  return vec4(col, m);
}`,
});

/** The hot front sweeping down the sail across the bands, step by step. */
export const kiteCrest = defineShape({
  name: 'kite-stripe-crest',
  about: 'A bright band sweeping down a diamond sail as its stripes change colour; c0 is the hot centre, c1 and c2 its glow.',
  params: { ...SAIL, stripes: 6, progress: 0, show: 0, band: 0.12, lead: 0.048 },
  glsl: `${DIAMOND}
vec4 shape(vec2 uv) {
  float d = kDist(uv, p_wide, p_top, p_bottom, p_cross);
  float fr = clamp(p_progress / max(p_stripes, 1.0), 0.0, 1.0);
  float fy = mix(p_top, p_bottom, fr);
  float dy = uv.y - fy;
  float b = max(p_band, 1e-3);
  float l = max(p_lead, 1e-3);
  float band = exp(-(dy * dy) / (b * b));
  float lead = exp(-(dy * dy) / (l * l));
  float inside = fill(d + p_inset);
  if (EDGE > 0.2) {
    float a = (0.8 * band + 0.65 * lead) * p_show;
    vec3 col = mix(c2, c1, clamp(1.35 * band, 0.0, 1.0));
    col = mix(col, c0, clamp(lead + 0.28 * band, 0.0, 1.0));
    return vec4(col, clamp(a * inside, 0.0, 1.0));
  }
  // Flat styles: a solid bright band with a crisp leading edge, no see-through glow.
  float th = l * 1.7;
  float cov = (1.0 - smoothstep(th, th + 0.025, abs(dy))) * step(0.5, p_show) * inside;
  vec3 col = mix(c1, c0, 1.0 - smoothstep(0.0, th, abs(dy)));
  return vec4(col, cov);
}`,
});

/** The pool of coloured light and the ripple rings that step out on the ground under the kite. */
export const kitePool = defineShape({
  name: 'kite-stripe-pool',
  about: 'A soft pool of colour on the ground with one ripple ring per stripe that changed, rings stepping outward.',
  params: { stripes: 6, progress: -2, grow: 0.46, ringW: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = max(p_stripes, 1.0);
  float wm = clamp(p_progress / n, 0.0, 1.0);
  float rw = max(p_ringW, PIXEL * 1.2);
  vec3 base = mix(c0, c1, wm);
  float k0 = floor(p_progress);
  if (EDGE > 0.2) {
    float p00 = clamp(1.0 - r, 0.0, 1.0);
    float pa = 0.28 * pow(p00, 1.6) + 0.2 * halo(r, 1.0);
    vec3 acc = mix(base, c2, 0.22 * p00 * p00) * pa;
    float aa = pa;
    for (int j = 0; j < 6; j++) {
      float k = k0 - float(j);
      float age = p_progress - k;
      if (k >= 0.0 && k <= n - 1.0 && age >= 0.0 && age < 1.75) {
        float rr = 0.20 + age * p_grow;
        float ff = clamp(1.0 - age / 1.75, 0.0, 1.0);
        float w = halo(abs(r - rr), rw * (0.5 + 0.85 * ff)) * ff * 0.7;
        acc += mix(c1, c2, ff) * w;
        aa += w;
      }
    }
    return vec4(acc / max(aa, 1e-4), clamp(aa, 0.0, 1.0));
  }
  // Flat styles: a solid pool disc with crisp rings stepping out across it.
  float pd = r - 0.9;
  vec3 col = mix(base, c2, 0.55 * pow(clamp(1.0 - r / 0.9, 0.0, 1.0), 2.0));
  col = inked(col, pd);
  float cov = fill(pd);
  for (int j = 0; j < 6; j++) {
    float k = k0 - float(j);
    float age = p_progress - k;
    if (k >= 0.0 && k <= n - 1.0 && age >= 0.0 && age < 1.75) {
      float rr = 0.20 + age * p_grow;
      float ff = clamp(1.0 - age / 1.75, 0.0, 1.0);
      float rd = abs(r - rr) - rw * (0.55 + 0.6 * ff);
      float rc = fill(rd) * step(r, 0.985);
      if (rc > 0.001) {
        col = mix(col, inked(mix(c1, c2, ff), rd), rc);
        cov = max(cov, rc);
      }
    }
  }
  return vec4(col, cov);
}`,
});
