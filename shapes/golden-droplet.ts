// Golden droplet rising from foam: the glossy teardrop itself and the low heap of foam bubbles it breaks out of.
import { defineShape } from '../core/define.ts';

/**
 * An upright teardrop: a round bulb at the origin tapering to a drawn point above, with a hot lit sheen on the
 * upper left, a deeper shaded flank on the lower right and a soft outer halo in soft themes. Scale it with the
 * layer's `size`; the bulb radius is `bulb` of the half-size, so a world radius r needs size r / bulb.
 */
export const goldenDroplet = defineShape({
  name: 'golden-droplet',
  about: 'A glossy upright teardrop with a drawn point, a lit sheen and a soft outer halo.',
  params: {
    /** Bulb radius as a share of the quad half-size. */
    bulb: 0.42,
    /** Height of the drawn point above the bulb centre, in the same units. */
    height: 0.74,
    /** How sharply the neck draws in toward the point. */
    point: 0.74,
    /** Strength of the hot inner sheen. */
    sheen: 1,
    /** Strength of the soft outer halo on soft-edged themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float R = max(p_bulb, 0.05);
  float H = max(p_height, 0.05);
  float width;
  if (uv.y < 0.0) {
    width = R * sqrt(max(0.0, 1.0 - (uv.y * uv.y) / (R * R)));
  } else {
    float t = clamp(uv.y / H, 0.0, 1.0);
    width = R * pow(max(1.0 - t * t, 0.0), p_point);
  }
  float dx = abs(uv.x) - width;
  float dy = max(uv.y - H, -uv.y - R);
  float d = max(dx, dy);
  float body = fill(d);

  // Shade the body: c0 across the middle, c2 on the deep lower-right flank, c1 on the lit upper-left sheen.
  float low = clamp(0.5 + 0.5 * dot(uv, vec2(0.42, -0.91)) / R, 0.0, 1.0);
  vec3 col = mix(c0, c2, smoothstep(0.32, 0.98, low) * 0.86);
  vec2 sc = uv - vec2(-0.3 * R, 0.52 * R);
  float sh = halo(length(sc * vec2(1.0, 1.2)) - R * 0.14, R * 0.5) * p_sheen;
  col = mix(col, c1, clamp(sh * 0.82, 0.0, 1.0));
  // A crisp glint at the top of the sheen and a thin lit rim along the lower-right edge.
  vec2 gc = uv - vec2(-0.34 * R, 0.62 * R);
  float glint = fillw(length(gc * vec2(1.0, 1.9)) - R * 0.125, 0.25);
  col = mix(col, mix(c1, c0, 0.1), glint * 0.9);
  float rim = stroke(d + 0.048, 0.036) * smoothstep(0.06, 0.62, low);
  col = mix(col, c1, rim * 0.5);

  vec3 rgb = inked(col, d);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float haloA = soft * p_bloom * 0.28 * halo(max(d, 0.0), 0.09);
  float a = max(body, haloA);
  vec3 outC = mix(c0, rgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(outC, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A low heap of overlapping foam bubbles: a wide arch of round bubbles with bright crests, soft cell rims where
 * neighbouring bubbles meet, and a deeper band along the base. `open` lifts and parts the bubbles as the heap is
 * disturbed, and `bloom` adds a soft halo on soft-edged themes. The heap fills about nine tenths of the quad's width.
 */
export const foamMound = defineShape({
  name: 'foam-mound',
  about: 'A low heap of overlapping foam bubbles with lit crests, cell rims and a shaded underside.',
  params: {
    /** Sideways spread of the heap; 1 keeps the default wide arch. */
    spread: 1,
    /** Overall bubble size; 1 is the default heap. */
    rise: 1,
    /** 0 for a settled heap, 1 for bubbles lifted and parted as something breaks out of it. */
    open: 0,
    /** Soft halo strength on soft-edged themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float seed = PLAY * 37.0;
  float d = 4.0;
  float cell = 4.0;
  float hi = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float t = fi / 6.0;
    float arch = sin(3.14159265 * t);
    float r0 = (0.26 + 0.12 * hash21(vec2(fi + 1.3, seed))) * (0.78 + 0.26 * arch) * p_rise;
    vec2 c;
    c.x = mix(-0.5, 0.5, t) * p_spread * (1.0 + 0.26 * p_open);
    c.y = -0.3 + 0.36 * arch - 0.05 * p_open * arch;
    vec2 q = uv - c;
    float dist = length(q) - r0;
    d = min(d, dist);
    cell = min(cell, abs(dist));
    float gl = halo(length(q - vec2(-0.32 * r0, 0.34 * r0)) - r0 * 0.22, r0 * 0.72);
    hi = max(hi, gl * step(dist, 0.0));
  }
  float body = fill(d);
  // Vertical shade: c2 along the base, c0 through the heap, c1 on the lit crests.
  float up = clamp((uv.y + 0.58) / 0.98, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.0, 0.54, up));
  col = mix(col, c1, smoothstep(0.66, 1.0, up) * 0.5);
  // Cell rims where neighbouring bubbles meet, a touch inside each bubble edge.
  float rims = stroke(cell - 0.045, 0.028);
  col = mix(col, c1, rims * 0.45);
  col = mix(col, c1, hi * 0.62);
  // Deeper band along the base.
  float base = (1.0 - smoothstep(-0.55, -0.12, uv.y));
  col = mix(col, c2, base * 0.72);

  vec3 rgb = inked(col, d);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float haloA = soft * p_bloom * 0.22 * halo(max(d, 0.0), 0.09);
  float a = max(body, haloA);
  vec3 outC = mix(c0, rgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(outC, clamp(a, 0.0, 1.0));
}`,
});
