import { defineShape } from '../core/define.ts';

/** Two rounded lobes tangent to a pair of straight folds at the point. */
export const kissHeart = defineShape({
  name: 'kiss-heart',
  about: 'A lacquered heart with a rolled rim, a curved reflection and a bright bead on one cheek.',
  params: { shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.16;
  vec2 q = vec2(abs(p.x) - 0.37, p.y - 0.25);
  float fold = (q.x - q.y) * 0.707107 - 0.43;
  float cap = length(q) - 0.43;
  // Inside the cleft, measure to its tip rather than extending the hidden arcs across the face.
  float cleft = -length(vec2(abs(p.x), q.y - 0.21909));
  float d = q.y > min(-q.x, -0.59214 * q.x) ? cap : max(fold, cleft);
  float edge = smoothstep(-0.19, -0.055, d);
  float cheek = smoothstep(-0.43, 0.43, p.y - 0.34 * p.x);
  vec3 body = mix(c1, c0, 0.19 + 0.81 * cheek);
  body = mix(body, c1, edge * 0.78);
  body = mix(body, c2, 0.72 * smoothstep(-0.087, -0.025, d));
  vec2 spot = p - vec2(-0.39, 0.28);
  float gleam = abs(length(spot) - 0.23) - 0.051;
  float crescent = max(gleam, 0.195 - dot(spot, vec2(-0.7, 0.92)));
  float bead = length(p - vec2(0.47, 0.4)) - 0.075;
  body = mix(body, c2, p_shine * fillw(min(crescent, bead), 0.11));
  float a = max(fillw(d, 0.38), 0.56 * EDGE * halo(max(d, 0.0), 0.15));
  return vec4(inked(body, d), a);
}`,
});
