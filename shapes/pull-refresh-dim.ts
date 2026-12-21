import { defineShape } from '../core/define.ts';

// The entire scene dims at once. Only the reflected colour near the finger moves.
export const pullShade = defineShape({
  name: 'pull-refresh-shade',
  about: 'A cool translucent shade with a soft reflection under the pull.',
  params: { pull: 1, drop: 0.39, bias: 0, tint: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float y = 1.0 - uv.y;
  float x = uv.x * ASPECT - p_bias;
  float d = y - p_drop * p_pull;
  float pool = 1.0 / (1.0 + 2.4*x*x + 4.5*d*d);
  vec3 shade = mix(c1, mix(c0, c2, smoothstep(-0.7, 0.7, uv.x)), 0.2 + 0.64*pool);
  return vec4(shade * p_tint, 0.88 + 0.12*pool);
}`,
});

export const pullLip = defineShape({
  name: 'pull-refresh-lip',
  about: 'A flexible top edge with a narrow highlight that thins towards the corners.',
  params: { pull: 1, drop: 0.39, span: 0.52, bias: 0, weight: 0.01 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (uv.x * ASPECT - p_bias) / p_span;
  float reach = 1.0 / (1.0 + x*x*2.2);
  float line = (0.025 + p_drop * reach) * p_pull;
  float d = 1.0 - uv.y - line;
  float rim = fillw(abs(d) - p_weight*(0.25 + 0.75*reach), 0.018);
  float film = fillw(d, 0.05) * (0.14 + 0.24 * reach);
  vec3 edge = mix(c0, c2, smoothstep(-0.65, 0.65, x));
  return vec4(mix(c1, edge, rim), max(film, rim*(0.24 + 0.76*reach)));
}`,
});

export const pullArrow = defineShape({
  name: 'pull-refresh-arrow',
  about: 'A circular arrow drawing clockwise inside a round pull handle.',
  params: { pull: 1, drop: 0.39, bias: 0, radius: 0.13, turn: 0, weight: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*ASPECT - p_bias, uv.y - 1.0 + p_drop*p_pull) / p_radius;
  float r = length(q);
  float body = fillw((r - 1.0)*p_radius, p_radius);
  float rim = fillw((abs(r - 0.94) - 0.055)*p_radius, 0.025);
  float a = p_turn - 4.9*p_pull;
  vec2 h = vec2(cos(a), sin(a));
  vec2 local = vec2(dot(q, h), dot(q, vec2(-h.y, h.x)));
  float angle = atan(local.y, local.x + 0.00001);
  float arc = 0.55 + 4.18*p_pull;
  float sweep = mod(angle + 6.283185, 6.283185);
  vec2 tail = 0.52*vec2(cos(arc), sin(arc));
  float ring = sweep < arc ? abs(r - 0.52) : min(length(local - tail), length(local - vec2(0.52, 0.0)));
  vec2 tip = local - vec2(0.52, 0.0);
  float triangle = max(abs(tip.x) - 0.64*(tip.y + 0.39), tip.y - 0.11);
  float arrow = fillw(min(ring - p_weight, triangle)*p_radius, 0.025);
  vec3 base = mix(c1*0.20, c0, 0.08 + 0.12*(q.y + 1.0));
  return vec4(mix(mix(base, c0, rim), c2, arrow), max(body, rim));
}`,
});
