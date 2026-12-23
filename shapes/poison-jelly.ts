// One tier of a jelly dessert for effects that show a soft body wobbling: a round-cornered slab that can lean.
// The quad is the tier's box, 1.4 times as wide as the slab to leave room for its lean: the effect sizes it as [1.4 x half-width, half-height], and the corners are worked out in
// real units, so they stay round at any proportion.
import { defineShape } from '../core/define.ts';

/** A rounded slab: body c0 shading to c2 at its foot, a gloss streak of c1 near the top, leaning sideways by `lean`. */
export const jellyTier = defineShape({
  name: 'poison-jelly',
  about: 'A round-cornered slab filling its box: body in c0 shading to c2 at the foot, a gloss streak of c1 up one side. lean (up to 0.25) slides the top sideways over the bottom, as a wobble does. The slab is 1/1.4 of the quad width.',
  params: { round: 0.75, lean: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Lean: the top of the slab slides sideways over its foot, by a share of the half-width.
  // The slab takes 1/1.4 of the quad's width, so a lean of up to 0.25 stays inside it.
  vec2 w = vec2((uv.x - p_lean * (uv.y * 0.5 + 0.5)) * 1.4, uv.y);
  vec2 half_ = vec2(SIZE.x / 1.4, SIZE.y);
  float m = 0.12 * min(half_.x, half_.y);
  float r = min(half_.x, half_.y) * clamp(p_round, 0.05, 1.0);
  vec2 q = abs(w * half_) - (half_ - vec2(r + m));
  float dUnits = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float d = dUnits / half_.y;
  vec3 body = mix(c0, c2, 0.8 * (1.0 - smoothstep(-1.0, 0.0, w.y)));
  // A soft gloss streak near the top left, kept to a sharp detail inside the large shape.
  float g = (length((w - vec2(-0.45, 0.45)) / vec2(0.32, 0.12)) - 1.0) * 0.12;
  body = mix(body, c1, fillw(g, 0.12) * 0.85 * step(0.5, p_gloss));
  return vec4(inked(body, d), fill(d));
}`,
});
