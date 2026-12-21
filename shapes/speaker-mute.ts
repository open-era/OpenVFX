import { defineShape } from '../core/define.ts';

export const speakerHorn = defineShape({
  name: 'speaker-horn',
  about: 'A rounded driver housing and a flared, bevelled loudspeaker cone.',
  params: { mouth: 0.58 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv + vec2(0.535, 0.0)) - vec2(0.168, 0.175);
  float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05;
  float slope = (p_mouth - 0.22) / 0.44;
  float wall = (abs(uv.y) - 0.22 - slope * (uv.x + 0.44)) / sqrt(1.0 + slope*slope);
  vec2 b = vec2(abs(uv.x + 0.22) - 0.183, wall + 0.037);
  float horn = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.037;
  float d = min(horn, box);
  float face = smoothstep(-0.46, -0.43, uv.x);
  vec3 rgb = mix(c1, c0, face * (0.68 + 0.32 * smoothstep(-0.23, 0.18, uv.y)));
  rgb = mix(rgb, c2, 0.66 * smoothstep(-0.09, -0.075, uv.x));
  return vec4(inked(rgb, d), fillw(d, 0.4));
}`,
});

export const speakerWave = defineShape({
  name: 'speaker-wave',
  about: 'A short circular sound front with rounded tips.',
  params: { radius: 0.6, angle: 0.82, weight: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x + 0.085, abs(uv.y));
  vec2 tip = vec2(cos(p_angle), sin(p_angle));
  float axis = q.y * tip.x > q.x * tip.y ? length(q - p_radius * tip) : abs(length(q) - p_radius);
  float d = axis - p_weight;
  return vec4(inked(c0, d * 2.4), fillw(d, 0.12));
}`,
});

export const muteStroke = defineShape({
  name: 'mute-stroke',
  about: 'A luminous diagonal scored by a moving, star-shaped writing point.',
  params: { angle: 0.78, head: 1, weight: 0.063, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 dir = vec2(cos(p_angle), -sin(p_angle));
  vec2 local = 1.16 * vec2(dot(uv, dir), dot(uv, vec2(-dir.y, dir.x)));
  float endX = mix(-1.0, 1.0, p_head);
  vec2 q = vec2(local.x - clamp(local.x, -1.0, endX), local.y);
  float axis = length(q);
  float d = axis - p_weight;
  float edge = d - 0.027;
  vec3 rgb = mix(c0, c1, smoothstep(0.25, 0.6, axis / p_weight));
  rgb = mix(rgb, c2, smoothstep(-0.004, 0.006, d));
  float a = fillw(edge, 0.12);
  float light = EDGE * 0.8 * halo(max(0.0, edge), 0.135);
  rgb = mix(c1, rgb, a);
  vec2 point = abs(local - vec2(endX, 0.0));
  float star = min(point.x + 0.27 * point.y, point.y + 0.46 * point.x) - 0.055 * p_flare;
  float fringe = fillw(star + 0.06 - 0.074 * p_flare, 0.08);
  float shine = fillw(star + 0.06 * (1.0 - p_flare), 0.08);
  return vec4(mix(rgb, mix(c2, c0, shine), fringe), max(fringe, max(a, light)));
}`,
});
