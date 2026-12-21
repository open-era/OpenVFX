import { defineShape } from '../core/define.ts';

export const tambourineHoop = defineShape({
  name: 'tambourine-hoop',
  about: 'Open drum frame with rolled lips and a row of rivets between the jingles.',
  params: { band: 0.17, pairs: 8, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.28;
  float r = length(q);
  float d = abs(r - 1.0) - p_band;
  float side = (r - 1.0) / p_band;
  float a = atan(q.y, q.x + 0.00001);
  float key = 0.5 + 0.5 * sin(a - 0.45);
  float lip = smoothstep(0.54, 0.64, abs(side));
  vec3 wood = mix(c1, c0, 0.26 + 0.53 * key);
  wood = mix(wood, mix(c0, c2, 0.28 + 0.57 * key), lip);
  float bead = abs(fract((a - p_turn) * p_pairs / 6.2831853) - 0.5) * 6.2831853 / p_pairs;
  float stud = length(vec2(bead, r - 1.0));
  wood = mix(wood, c1 * 0.48, fillw(stud - 0.061, 0.07));
  wood = mix(wood, c2, fillw(stud - 0.037, 0.05));
  float grip = abs(fract((a - p_turn) / 6.2831853 + 0.5) - 0.5) * p_pairs;
  float wrap = 0.5 + 0.5 * cos(grip * 40.0 + side * 0.91);
  wood = mix(wood, mix(c1 * 0.5, c0, 0.44 * wrap), 1.0 - smoothstep(0.36, 0.38, grip));
  return vec4(inked(wood, d * 1.35), fillw(d, 0.32));
}`,
});

export const tambourinePair = defineShape({
  name: 'tambourine-pair',
  about: 'Two dished metal plates rocking on a common spindle in a dark seat.',
  params: { gap: 0.21, rock: 0, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 box = abs(uv) - vec2(0.47, 0.48);
  float slot = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.12;
  float axle = max(abs(uv.x) - 0.055, abs(uv.y) - 0.70);
  vec3 paint = mix(c1 * 0.35, c0, fillw(axle, 0.12));
  float d = min(slot, axle);
  for (int i = 0; i < 2; ++i) {
    float signY = float(i) * 2.0 - 1.0;
    vec2 q = vec2(uv.x, (uv.y - signY * p_gap - p_rock * uv.x * signY) / 0.29);
    float rim = (length(q) - 0.89) * 0.29;
    float sweep = abs(q.x + 0.19 * q.y + 0.48 - 0.88 * p_gleam);
    float mirror = 1.0 - smoothstep(0.04, 0.30, sweep);
    float lip = smoothstep(0.62, 0.8, length(q));
    vec3 disc = mix(c0, c2, 0.36 + 0.36 * q.y + 0.24 * mirror);
    disc = mix(disc, c1, lip * (0.54 - 0.42 * q.y));
    disc = mix(disc, c2, mirror * (0.4 + 0.6 * p_gleam));
    disc = mix(disc, c1, fillw(length(q * vec2(1.0, 0.44)) - 0.115, 0.12));
    paint = mix(paint, inked(disc, rim), fillw(rim, 0.22));
    d = min(d, rim);
  }
  return vec4(inked(paint, d), fillw(d, 0.26));
}`,
});

export const tambourineStar = defineShape({
  name: 'tambourine-star',
  about: 'A four-point specular glint with scooped sides and a bright central facet.',
  params: { breadth: 0.074 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.27, 1.0);
  float r = length(q);
  float h = max(q.x, q.y);
  float d = min(q.x, q.y) - p_breadth * (1.0 - h) / (h + 0.18) - 0.024;
  d = max(d, h - 0.94);
  vec3 paint = mix(c2, mix(c0, c1, smoothstep(0.26, 0.84, r)), smoothstep(0.12, 0.35, r));
  float haloA = EDGE * 0.53 * halo(r, 0.67);
  return vec4(paint, max(fillw(d, 0.18), haloA));
}`,
});
