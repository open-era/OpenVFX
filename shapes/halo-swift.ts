import { defineShape } from '../core/define.ts';

/** A swift seen from above, banking to show one wing more than the other. */
export const haloSwift = defineShape({
  name: 'halo-swift',
  about: 'Swept, beating wings, a bright breast and two fine tail streamers.',
  params: { beat: 0.5, bank: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sweep = 1.0 - p_beat;
  float span = (0.91 - 0.22 * sweep) * (1.0 + sign(uv.y) * p_bank);
  float y = abs(uv.y);
  float t = clamp(y / span, 0.0, 1.0);
  float leading = 0.11 + 0.22 * sin(3.14159 * t) - (0.41 + 0.33 * sweep) * t * t;
  float chord = (0.27 + 0.09 * sin(3.14159 * t)) * (1.0 - t * t);
  float wing = max(abs(uv.x - leading) - chord, y - span);
  float body = length(vec2((uv.x - 0.02) * 0.32, y)) - 0.164;
  float bill = abs(uv.x - 0.51) * 0.34 + y - 0.075;
  float fork = clamp((-uv.x - 0.19) / 0.62, 0.0, 1.0);
  float tail = max(abs(y - 0.24 * fork * fork) - 0.12 * (1.0 - fork), abs(uv.x + 0.5) - 0.31);
  float d = min(min(wing, tail), min(body, bill));
  vec3 plumage = mix(c0, c1, smoothstep(0.16, 0.87, t));
  plumage = mix(plumage, c2, 1.0 - smoothstep(-0.065, -0.01, min(body, bill)));
  return vec4(inked(plumage, d), fillw(d, 0.25));
}`,
});
