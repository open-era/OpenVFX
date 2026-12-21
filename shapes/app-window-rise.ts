import { defineShape } from '../core/define.ts';

// The effect supplies a 10% margin for filtering outside each visible rectangle.
// Measure in panel units so the corner radius stays round while the window opens.
export const appPane = defineShape({
  name: 'app-pane',
  about: 'A rounded panel with an inset rim and a brighter top edge.',
  params: { radius: 0.1, rim: 0, shade: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 bounds = SIZE / 1.1;
  float side = max(0.0001, min(bounds.x, bounds.y));
  float r = min(p_radius, side);
  vec2 q = abs(uv) * SIZE - bounds + r;
  float d = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r) / side;
  vec3 body = mix(c0, c1, p_shade * (0.5 + 0.5 * uv.y));
  if (p_rim > 0.0) {
    vec3 edge = mix(c1, c2, smoothstep(-0.6, 1.0, uv.y));
    body = mix(edge, body, fillw(d + p_rim / side, 0.06));
    body = inked(body, d * 2.0);
  }
  return vec4(body, fillw(d, 0.12));
}`,
});

export const appPreview = defineShape({
  name: 'app-preview',
  about: 'A play triangle cut into a softly rounded media tile.',
  params: { radius: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv * 1.1) - 1.0 + p_radius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_radius;
  vec2 icon = uv * SIZE / max(0.0001, min(SIZE.x, SIZE.y));
  float play = max(-icon.x - 0.32, 0.5 * (icon.x - 0.55) + 0.866 * abs(icon.y));
  vec3 tile = mix(c0, c1, 0.25 * (2.0 + uv.y - uv.x));
  return vec4(mix(tile, c2, fillw(play, 0.25)), fillw(d, 0.25));
}`,
});
