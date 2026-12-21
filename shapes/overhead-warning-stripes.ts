import { defineShape } from '../core/define.ts';

// Intersect the view ray with the two walls of an open cylinder. Unwrap each hit by
// azimuth, rather than sliding a flat pattern across the projected ellipse.
export const cautionBand = defineShape({
  name: 'overhead-caution-band',
  about: 'One wall of a tilted cylinder wrapped in diagonal safety tape.',
  params: { face: 1, depth: 0.4, halfHeight: 0.16, count: 11, phase: 0, lean: 0.5, trim: 0.15, shade: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.91;
  float z = p_face * sqrt(max(0.0, 1.0 - x*x));
  float y = uv.y + 0.91 * p_depth * z;
  float d = max(abs(uv.x)-0.91, abs(y)-p_halfHeight);
  float v = y / max(p_halfHeight, 0.001);
  float turn = atan(x, z) / 6.2831853;
  float cell = turn*p_count - p_phase - v*p_lean*0.5;
  float stripeD = (abs(fract(cell)-0.5)-0.26) * (5.72 / p_count) * max(0.08,abs(z));
  float stripe = fillw(stripeD, 0.09);
  float rim = fillw((1.0-abs(v)-p_trim)*p_halfHeight, 0.045);
  float light = 0.62 + 0.38*abs(z);
  vec3 paint = mix(c1*p_shade, c0, stripe);
  paint = mix(paint, c2, rim) * light;
  paint *= p_face > 0.0 ? 1.0 : 0.60;
  return vec4(inked(paint, d*2.8),fillw(d,0.16));
}`,
});

export const cautionBadge = defineShape({
  name: 'overhead-caution-badge',
  about: 'A bevelled triangular warning sign with a tapered exclamation mark.',
  params: { border: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float d = max(abs(uv.x)*0.866 + uv.y*0.5 - 0.375, -uv.y - 0.58) - 0.065;
  float edge = fillw(d+p_border,0.13);
  float stem = max(abs(uv.x)-(0.076+uv.y*0.046), abs(uv.y-0.09)-0.26);
  float dotD = length(uv-vec2(0.0,-0.337))-0.086;
  vec3 paint = mix(c1*0.22,mix(c0,c2,clamp(uv.y*0.52+0.23,0.0,0.7)),edge);
  paint = mix(paint,c1*0.12,fillw(min(stem,dotD),0.08));
  return vec4(inked(paint,d),fillw(d,0.24));
}`,
});
