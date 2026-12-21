import { defineShape } from '../core/define.ts';

/**
 * A white-hot break flare: a long blade along the ribbon, an upright spike, short diagonal rays and a round core.
 * It is a flash of light, so it draws no ink outline; everything fits inside the quad, halo included.
 */
export const tearFlare = defineShape({
  name: 'tear-flare',
  about: 'A white-hot break flare with a long horizontal blade, an upright spike, short diagonal rays and a round core.',
  params: { span: 0.68, rise: 0.5, ray: 0.42, thick: 0.082, taper: 1.6, core: 0.2, heat: 0.56, bloom: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  // Horizontal blade: widest at the middle, tapering to a point at each end.
  float hw = p_thick * pow(max(1.0 - ax / max(p_span, 1e-3), 0.0), p_taper);
  float dh = max(ay - hw, ax - p_span);
  // Upright spike.
  float vw = p_thick * 0.82 * pow(max(1.0 - ay / max(p_rise, 1e-3), 0.0), p_taper);
  float dv = max(ax - vw, ay - p_rise);
  // Short diagonal rays, one in each quadrant.
  float along = (ax + ay) * 0.70710678;
  float across = abs(ax - ay) * 0.70710678;
  float rw = p_thick * 0.52 * pow(max(1.0 - along / max(p_ray, 1e-3), 0.0), p_taper);
  float dr = max(across - rw, along - p_ray);
  // Hot core.
  float dc = length(uv) - p_core;
  float d = min(min(dh, dv), min(dr, dc));
  float r = length(uv);
  float hot = 1.0 - smoothstep(p_core * 0.7, max(p_heat, p_core * 1.1), r);
  float a = max(fill(d), EDGE * p_bloom * halo(max(d, 0.0), 0.15));
  return vec4(mix(c1, c0, hot), a);
}`,
});

/**
 * A clean bright shock ring with no ink outline, so a white flash ring stays bright and crisp in flat styles.
 * It thins away cleanly: below about a pixel and a half wide it draws nothing.
 */
export const flashRing = defineShape({
  name: 'flash-ring',
  about: 'A clean shock ring without an ink outline: c0 outer half, c1 inner half. radius and width are fractions of the quad half-size.',
  params: { radius: 0.8, width: 0.14, bloom: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv) - p_radius;
  float w = p_width * 0.5;
  float d = abs(r) - w;
  float line = stroke(r, max(w, 0.75 * PIXEL)) * step(0.75 * px, w);
  float glow = EDGE * p_bloom * halo(max(d, 0.0), w * 1.6 + 0.02);
  return vec4(mix(c1, c0, clamp(0.5 + r / max(p_width, 1e-4), 0.0, 1.0)), clamp(line + glow, 0.0, 1.0));
}`,
});
