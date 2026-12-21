import { defineShape } from '../core/define.ts';

// One third of the flag. On each wing t runs from the crease to the free edge,
// even when the back of the cloth has turned towards the viewer.
export const flagPanel = defineShape({
  name: 'flag-panel',
  about: 'A hinged breadth of striped cloth with a reinforced hoist and compass rose.',
  params: { wing: 0, turn: 1, arch: 0, stack: 0, wave: 0, phase: 0, band: 0.2, rose: 0.3, underlap: 1, pass: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.91;
  float t = clamp(0.5 + 0.5 * x * p_wing * sign(p_turn), 0.0, 1.0);
  float along = mix(x, p_wing * (1.0 + 2.0 * t), abs(p_wing));
  float ripple = sin(2.1 * along + p_phase);
  float y = uv.y - p_wave * ripple - p_arch * t * (1.7 - 0.7 * t) - p_stack;
  float reverseSide = smoothstep(0.0, 0.75, -p_turn);
  // A little underlap keeps the antialiased boundaries from cutting the flag in three.
  float side = (abs(x) - 1.0) * abs(p_turn) - (1.0 - abs(p_wing)) * 0.05 * p_underlap;
  float edge = max(side, abs(y) - 0.48);
  float hem = abs(y) - 0.415;
  float seam = abs(p_wing) * (1.0 - smoothstep(0.0, 0.16, t));
  float shine = 0.5 + 0.5 * cos(3.7 * along + 0.6 * p_phase);
  float shade = 0.09 + 0.48 * (1.0 - abs(p_turn)) + 0.19 * seam + p_wave * 1.6 * (1.0 - shine);
  shade = min(0.88, shade + reverseSide * (0.11 + 0.28 * max(0.0, p_wing)));
  vec3 cloth = mix(c0, c1, shade);
  float coverage = fillw(edge, 0.19);
  if (p_pass < 0.5) {
    cloth = mix(cloth, c1, fillw(-hem, 0.05));
    cloth = mix(cloth, c2, 0.72 * fillw(abs(hem + 0.025) - 0.012, 0.02));
    float outline = max(abs(y) - 0.48, t > 0.5 && p_wing != 0.0 ? side : -1.0);
    return vec4(inked(cloth, outline * 2.0), coverage);
  }
  if (p_pass < 1.5) {
    float stripe = abs(y) - p_band;
    vec3 dye = mix(c0, c1, 0.74 * shade);
    return vec4(mix(dye, c2, fillw(abs(stripe) - 0.018, 0.035)), coverage * fillw(stripe - 0.018, 0.08));
  }
  vec2 q = vec2((t - 0.46) * 1.16, y) / p_rose;
  float r = length(q);
  vec2 a = abs(q);
  float star = max(a.x, a.y) + 2.45 * min(a.x, a.y) - 0.86;
  float border = abs(r - 0.94) - 0.045;
  vec3 badge = mix(c1, c0, fillw(min(star, border) * p_rose, 0.05));
  badge = mix(badge, c2, fillw((r - 0.16) * p_rose, 0.045));
  float tape = 0.88 - t;
  float eye = length(vec2((t - 0.94) * 1.2, abs(y) - 0.324));
  vec3 binding = mix(c2, c1, fillw(eye - 0.044, 0.04));
  binding = mix(binding, c0, fillw(eye - 0.021, 0.02));
  return vec4(mix(badge, binding, fillw(tape, 0.05)), coverage * fillw(min((r - 1.05) * p_rose, tape), 0.1));
}`,
});
