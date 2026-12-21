import { defineShape } from '../core/define.ts';

/** A circular rim, or a tapered segment of it centred on the positive x axis. */
export const jumpingDotRim = defineShape({
  name: 'jumping-dot-rim',
  about: 'A two-tone rim with a rounded glint that narrows towards its tips.',
  params: { radius: 0.78, width: 0.09, arc: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float radial = abs(r - p_radius);
  if (p_arc > 0.0) {
    float angle = atan(abs(uv.y), uv.x + 0.00001);
    float t = clamp(2.0 * angle / p_arc, 0.0, 1.0);
    float curve = 1.0 - t*t;
    float end = (angle - 0.5 * p_arc) * p_radius;
    float d = max(radial - 0.5 * p_width * curve, end);
    return vec4(mix(c0, c1, curve), fillw(d, 0.14));
  }
  float d = radial - 0.5 * p_width;
  float side = smoothstep(-0.56, 0.56, uv.x - 0.45 * uv.y);
  vec3 paint = mix(c0, c1, side);
  float a = max(fillw(d, 0.2), EDGE * 0.38 * halo(max(d, 0.0), p_width * 1.6));
  return vec4(inked(paint, d * max(1.0, 0.22 / p_width)), a);
}`,
});
