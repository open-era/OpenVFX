import { defineShape } from '../core/define.ts';

// A patch of light on staggered planks. The projection can be hidden independently of the ropes.
export const riggingDeck = defineShape({
  name: 'rigging-deck',
  about: 'Staggered deck boards with caulked joints, paired plugs and long grain.',
  params: { boards: 8, cut: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += 0.085 * uv.x;
  float strip = q.y * p_boards / 1.56 + 0.5 * p_boards;
  float row = floor(strip);
  float lane = fract(strip) - 0.5;
  float h = hash21(vec2(row + 11.0, p_seed));
  float joint = fract(q.x * 0.76 + row * 0.38 + p_seed + h * 0.17) - 0.5;
  float across = 0.5 - abs(joint);
  float edge = (abs(lane) - 0.482) * 1.56 / p_boards;
  float seam = 0.005 - across / 0.76;
  float tip = abs(q.x + (h - 0.5) * 0.09) - (0.84 + h * 0.08);
  float pool = length(q * vec2(0.93, 1.04)) - 1.02 * p_cut;
  float d = max(pool, max(max(edge, seam), max(tip, abs(q.y) - 0.771)));
  float grain = vnoise(vec2(q.x * 2.1 + h * 11.0, strip * 10.0 + 0.45 * sin(q.x * 7.0 + row)));
  float fleck = smoothstep(0.58, 0.78, grain);
  vec3 wood = mix(c0, c1, 0.18 + 0.58 * h);
  wood = mix(wood, c2, 0.12 + 0.19 * grain + 0.34 * smoothstep(0.36,0.435,lane));
  float plug = length(vec2((across - 0.039) / 0.76, (abs(lane) - 0.22) * 1.56 / p_boards)) - 0.015;
  wood *= (0.82 - 0.21 * fleck - 0.19 * smoothstep(0.29,0.44,-lane)) * (1.0 - 0.67 * fillw(plug,0.025));
  return vec4(inked(wood, d * 5.5), fillw(d, 0.12));
}`,
});
