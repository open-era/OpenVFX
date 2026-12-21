import { defineShape } from '../core/define.ts';

/** One piece of cloth folded over a rail; both hems are measured from the fold. */
export const foldedScarf = defineShape({
  name: 'wind-folded-scarf',
  about: 'Two rippling knitted tails with woven borders, a rolled top and loose tassels.',
  params: { phase: 0, swing: 0.4, ripple: 0.08, breadth: 0.2, fringe: 0.09, shortEnd: 0.7, side: 1, drop: 1, pattern: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float depth = (0.86 - uv.y) / (1.55 * max(p_drop, 0.001));
  vec3 dye = c0;
  float cover = 0.0;
  for (int i = 0; i < 2; ++i) {
    float front = float(i);
    float reach = mix(1.0, p_shortEnd, front);
    float hand = (2.0 * front - 1.0) * p_side;
    float a = p_phase + front * 0.36;
    float bend = sin(a - 1.55 * reach);
    float t = clamp(depth / reach, 0.0, 1.12);
    float wave = sin(a * 2.0 - 7.2 * depth + front);
    float sweep = p_swing * depth * (0.84 * sin(a - 1.55 * depth) + 0.16 * sin(2.0 * a - depth));
    float spread = hand * p_breadth * (0.1 + 0.68 * smoothstep(0.0, 0.53, t));
    float mid = spread + sweep + p_ripple * wave * smoothstep(0.0, 0.75, t);
    float w = max(0.001, p_breadth * (1.0 - 0.14 * sin(3.5 * depth) + 0.09 * wave * t));
    float x = uv.x - mid;
    float across = x / w;
    float end = reach * (1.0 - 0.22 * p_swing * bend * bend) + x * (0.14 * bend + hand * 0.07);
    float hem = depth - end;
    float cap = -depth - 0.046 + 0.024 * across * across;
    float body = max(abs(x) - w, 1.55 * max(cap, hem));
    // The ends of the warp continue below the hem in individually knotted bundles.
    float bundles = PIXEL > 0.0 ? 3.0 : 5.0;
    float lane = 0.5 * bundles * (across + 1.0) + 0.1 * sin(22.0 * hem + a) * smoothstep(0.0, 0.07, hem);
    float yarn = abs(fract(lane) - 0.5) - 0.38;
    float tip = p_fringe * (0.89 + 0.1 * cos(3.1 * floor(lane) + a));
    float threads = max(max(yarn * w * 2.0 / bundles, abs(x) - w), 1.55 * max(-hem - 0.012, hem - tip));
    float dist = min(body, threads);
    float rib = cos(4.7 * across + wave * 0.6);
    float piping = smoothstep(0.71, 0.78, abs(across));
    float edge = -hem;
    float stripe = max(1.0 - smoothstep(0.018, 0.024, abs(edge - 0.041)),
                       1.0 - smoothstep(0.007, 0.013, abs(edge - 0.093)));
    float diamond = abs(across) + abs(edge - 0.17) * 11.5;
    float motif = (1.0 - smoothstep(0.10, 0.17, abs(diamond - 0.57))) * p_pattern;
    vec3 cloth = mix(c0, c1, 0.12 * piping + 0.10 * (1.0 - rib));
    cloth = mix(cloth, c1, max(stripe, motif));
    cloth = mix(cloth, c2, 0.72 * (1.0 - smoothstep(0.025, 0.065, abs(across + 0.66))));
    cloth *= (0.73 + 0.27 * front) * (0.91 + 0.09 * rib);
    cloth = mix(cloth, c1, smoothstep(-0.004, 0.005, hem));
    float roll = 1.0 - smoothstep(0.0, 0.095, depth);
    cloth = mix(cloth, c2, roll * (0.36 + 0.28 * cos(44.0 * depth)));
    float coverage = fillw(dist, 0.09);
    vec3 fiber = inked(cloth, dist * (hem > 0.0 ? 4.0 : 1.8));
    dye = mix(dye, fiber, cover > 0.0 ? coverage : 1.0);
    cover = max(cover, coverage);
  }
  return vec4(dye, cover * smoothstep(0.0, 0.025, p_drop));
}`,
});
