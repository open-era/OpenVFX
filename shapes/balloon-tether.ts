import { defineShape } from '../core/index.ts';

// A tether plate lying on the floor: a hub collar around the ground stake, an outer tension
// ring and radial grip ticks whose reach grows as the ropes draw their slack out.
export const tetherHub = defineShape({
  name: 'balloon-tether-hub',
  about: 'A floor anchor plate with a hub collar, a tension ring and radial ticks that reach out as the ropes pull taut.',
  params: { radius: 0.8, width: 0.09, spokes: 12, grip: 0.5, inner: 0.28 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float f = fract(a * p_spokes);
  float arc = abs(f - 0.5) * (6.2831853 / p_spokes) * r;
  float rIn = p_inner + p_width * 0.5;
  float rOut = mix(rIn + 0.12, p_radius - p_width * 0.9, p_grip);
  float tick = max(arc - p_width * 0.36, max(rIn - r, r - rOut));
  float ring = abs(r - p_radius) - p_width * 0.5;
  float collar = abs(r - p_inner) - p_width * 0.44;
  float d = min(tick, min(ring, collar));
  vec3 paint = mix(c0, c1, step(tick, min(ring, collar)));
  paint = mix(paint, c2, step(collar, min(tick, ring)));
  float glow = EDGE * 0.42 * halo(max(d, 0.0), p_width * 0.9 + 0.02);
  return vec4(paint, max(fill(d), glow));
}`,
});
