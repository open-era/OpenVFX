import { defineShape } from '../core/define.ts';

// Orthographic fallback for the four rotations in a batch of crystal sites.
export const crystalQuartet = defineShape({
  name: 'crystal-quartet',
  about: 'Four faceted crystal points or sockets at quarter turns around a common centre.',
  params: { right: 0, away: 0, height: 0.2, lean: 0, base: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 site = vec2(p_right, p_away);
    float h = max(0.00001, p_height);
    float d = 4.0;
    vec3 paint = c0;
    for (int i = 0; i < 4; ++i) {
      vec2 q = uv - site * vec2(1.0, 0.5);
      q.x -= q.y * p_lean;
      float side = abs(q.x);
      float facet = p_base > 0.5 ? side + 1.65 * abs(q.y) - h : max(side + 0.22 * q.y - 0.22 * h, side * 0.42 - q.y - 0.08 * h);
      if (facet < d) {
        d = facet;
        paint = q.x < 0.0 ? c0 : c1;
        if (side < 0.045 * h) paint = c2;
      }
      site = vec2(-site.y, site.x);
    }
    return vec4(inked(paint, d * 4.0), fillw(d, h) * step(0.0001, p_height));
  }`,
});
