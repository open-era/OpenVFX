import { defineShape } from '../core/define.ts';

/** The clock's hub ring: a soft-haloed circle that fades to nothing before the edge of its own quad. */
export const hubRing = defineShape({
  name: 'hub-ring',
  about: 'A circle line with a soft bloom, fading out inside its quad.',
  params: { radius: 0.68, width: 0.35, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float d = abs(length(uv) - p_radius) - p_width * 0.5;
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 1.5 + 0.02));
  // The soft halo used to reach the quad border; ease it out so the quad never cuts it.
  a *= 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(mix(c0, c1, clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0)), inkD), a);
}`,
});
