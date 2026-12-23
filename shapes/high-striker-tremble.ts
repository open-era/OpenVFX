// Fallback artwork for the high striker tower: the painted post, the bell and the sliding weight.
// The three.js hosts draw the solid meshes; 2D fallback hosts draw these shapes instead.
import { defineShape } from '../core/define.ts';

/** A vertical fairground post with a painted scale of tick bars. */
export const strikerPost = defineShape({
  name: 'striker-post',
  about: 'A shaded upright tower post with horizontal scale ticks across its face.',
  params: { marks: 9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Rounded bar filling the quad, with slightly chamfered top and foot.
  float d = max(abs(q.x) - 0.9, abs(q.y) - 0.985);
  float a = fill(d);
  // Turned cylinder light: a bright band left of centre, darker toward both edges.
  float lit = clamp(0.52 - q.x * 0.62, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.82, lit));
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.42, abs(q.x + 0.24))) * 0.55);
  col = mix(col, c1, smoothstep(0.66, 0.9, q.x) * 0.45);
  // Painted scale: bright tick bars across the face of the post.
  float n = max(p_marks, 2.0);
  float spacing = 1.44 / (n - 1.0);
  float yy = q.y + 0.68;
  float dline = abs(yy - spacing * floor(yy / spacing + 0.5));
  float tick = (1.0 - smoothstep(0.03, 0.095, dline)) * step(-0.72, q.y) * step(q.y, 0.84);
  tick *= (1.0 - smoothstep(0.62, 0.78, abs(q.x)));
  col = mix(col, c2, tick * 0.85);
  return vec4(inked(col, d), a);
}`,
});

/** A brass bell: flared mouth, domed crown and a bright lip. */
export const strikerBell = defineShape({
  name: 'striker-bell',
  about: 'A brass bell silhouette with a flared lip, domed crown and bright crown highlight.',
  params: { flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float shoulder = 0.16;
  float wx = mix(0.94, 0.5, smoothstep(-0.92, shoulder, q.y)) * p_flare;
  float body = max(max(abs(q.x) - wx, q.y - shoulder), -0.94 - q.y);
  float cap = length(q - vec2(0.0, shoulder)) - 0.5 * p_flare;
  float d = min(body, cap);
  float a = fill(d);
  float lit = clamp(0.55 - q.x * 0.6 - q.y * 0.18, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.78, lit));
  col = mix(col, c2, (1.0 - smoothstep(0.14, 0.55, length(q - vec2(-0.16, 0.24)))) * 0.6);
  col = mix(col, c2, (1.0 - smoothstep(0.03, 0.13, abs(q.y + 0.78))) * 0.8);
  col = mix(col, c1, smoothstep(0.72, 0.94, abs(q.x)) * 0.4);
  return vec4(inked(col, d), a);
}`,
});

/** The sliding weight: a round, glowing metal puck. */
export const strikerPuck = defineShape({
  name: 'striker-puck',
  about: 'A round metal puck weight with a bevel groove and a hot centre.',
  params: { groove: 0.56 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float a = fill(d);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.2, 0.88, r)));
  col = mix(col, c2, (1.0 - smoothstep(0.05, 0.62, r)) * 0.65);
  col = mix(col, c2, (1.0 - smoothstep(0.015, 0.075, abs(r - p_groove))) * 0.7);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.035, abs(uv.x))) * (1.0 - smoothstep(0.3, 0.5, abs(uv.y))) * 0.45);
  col = mix(col, c0, (1.0 - smoothstep(0.02, 0.3, length(uv - vec2(-0.28, 0.3)))) * 0.7);
  return vec4(inked(col, d), a);
}`,
});
