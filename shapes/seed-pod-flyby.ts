import { defineShape } from '../core/define.ts';

/** The two valves curl back from a common stem; the seam follows three swollen seed pockets. */
export const flybyPod = defineShape({
  name: 'flyby-pod',
  about: 'A ribbed, pointed seed case peeling into two curved valves.',
  params: { split: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = clamp((x + 0.83) / 1.66, 0.0, 1.0);
  float arch = 4.0 * t * (1.0 - t);
  float swell = 0.5 + 0.5 * cos(10.0 * x);
  float mid = 0.16 * arch - 0.07;
  float y = abs(uv.y - mid);
  float opening = p_split * t * (0.25 + 0.33 * t);
  float thick = arch * (0.35 + 0.13 * swell) * (1.0 - 0.13 * p_split);
  float d = max(max(y - opening - thick, opening - y - 0.012), abs(x) - 0.83);
  float stalk = length(vec2(x + 0.87, uv.y + 0.07 - 0.5 * (x + 0.83)) * vec2(0.46, 1.0)) - 0.047;
  d = min(d, stalk);
  float rib = (y - opening) / max(0.01, thick);
  vec3 body = mix(c1, c0, smoothstep(0.07, 0.45, rib) * (0.68 + 0.32 * swell));
  body = mix(body, c2, 1.0 - smoothstep(0.0, 0.045, abs(y - opening - 0.028)));
  body = mix(body, c2, 0.65 * fillw(abs(rib - 0.73) - 0.07, 0.12) * arch * step(mid, uv.y));
  return vec4(inked(body, d), fillw(d, 0.42));
}`,
});

export const flybySeed = defineShape({
  name: 'flyby-seed',
  about: 'A plump teardrop seed with a pale curved hilum and a glossy cap.',
  params: { wake: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.85 - vec2(0.82, 0.0);
  float s = clamp(1.0 + p.x / 2.56, 0.0, 1.0);
  float tail = max(abs(p.y) - 0.24 * s * s, max(p.x, -p.x - 2.56 * p_wake));
  vec2 v = vec2(p.x * cos(p_turn) - p.y * sin(p_turn), p.x * sin(p_turn) + p.y * cos(p_turn));
  vec2 q = vec2(v.x, v.y * (1.52 + 0.57 * v.x));
  float d = length(q) - 0.81;
  float hilum = length((q + vec2(0.18, 0.14)) * vec2(0.78, 1.25));
  vec3 coat = mix(c1, c0, smoothstep(-0.6, 0.14, q.y));
  coat = mix(coat, c2, fillw(abs(hilum - 0.38) - 0.072, 0.18) * step(q.y, -0.14));
  coat = mix(coat, c2, fillw(length((q - vec2(-0.23, 0.38)) * vec2(0.63, 1.2)) - 0.15, 0.2));
  vec3 paint = mix(mix(c1, c2, s), inked(coat, d), fillw(d, 0.55));
  return vec4(paint, fillw(min(d, tail), 0.5));
}`,
});
