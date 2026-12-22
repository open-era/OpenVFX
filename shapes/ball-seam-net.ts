import { defineShape } from '../core/index.ts';

// The ball's seam pattern on its lit face: two bowed meridian seams (a lens in front view) and the
// equatorial seam across the middle. Flat and lite hosts draw this in place of the raised solid bands.
export const ballSeamNet = defineShape({
  name: 'ball-seam-net',
  about: 'A round ball face crossed by two bowed meridian seams and a straight equator seam.',
  params: { bow: 0.56, width: 0.085, glow: 0.4 },
  glsl: `
vec4 shape(vec2 uv) {
  float inside = fillw(length(uv) - 0.975, 0.07);
  float root = sqrt(max(0.0, 1.0 - uv.y * uv.y));
  float d = abs(uv.y);
  d = min(d, abs(abs(uv.x) - p_bow * root));
  float w = max(p_width, PIXEL * 1.1);
  float line = stroke(d, w);
  float soft = smoothstep(0.2, 0.5, EDGE);
  float aura = halo(max(d - w * 0.4, 0.0), 0.22) * p_glow * soft;
  float cov = max(line, aura) * inside;
  vec3 col = mix(c1, c0, line);
  return vec4(col, cov);
}`,
});
