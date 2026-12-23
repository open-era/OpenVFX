// A small round-cornered figure with two eyes, for effects that show a body squashing and stretching. The quad is
// the figure's box: the effect sizes it as [half-width, half-height], so the figure squashes and stretches with it.
import { defineShape } from '../core/define.ts';

/** A rounded body, c0 on top shading to c1 at the feet, with two eyes in c2. `round` is the corner radius as a share of the box. */
export const figure = defineShape({
  name: 'ambient-figure',
  about: 'A small rounded figure filling its box: body shading from c0 (head) to c1 (feet), eyes in c2. Size the quad to squash and stretch it.',
  params: { round: 0.62, eyes: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float m = 0.045;
  float r = clamp(p_round, 0.05, 0.95 - m);
  vec2 q = abs(uv) - vec2(1.0 - r - m);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  vec3 body = mix(c0, c1, (1.0 - smoothstep(-0.95, 0.35, uv.y)));
  // Two upright oval eyes high on the body; a detail inside a large shape, so its edge is kept sharp.
  float ex = 0.38;
  vec2 e = vec2(abs(uv.x) - ex, uv.y - 0.34);
  float de = (length(e / vec2(0.17, 0.3)) - 1.0) * 0.17;
  float eye = fillw(de, 0.17) * step(0.5, p_eyes);
  body = mix(body, c2, eye);
  return vec4(inked(body, d), fill(d));
}`,
});
