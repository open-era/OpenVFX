// Shape for ice.climbing-reed-frost: hoarfrost pooling on the ground around the foot of a dry reed.
import { defineShape } from '../core/define.ts';

export const frostPatch = defineShape({
  name: 'reed-frost-patch',
  about:
    'Hoarfrost creeping out over the ground from a central root: a frosted body with crystal veins and feathered ' +
    'needle arms, bright core at the growing rim. Animate grow from 0 to 1 and back for a patch that spreads and ' +
    'recedes.',
  params: { grow: 0.9, arms: 7, rough: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float turn = ang / TURN + p_phase;
  float arms = max(3.0, floor(p_arms + 0.5));
  // Feathered crystal arms: long primary needles with a shorter fringe between them.
  float lobe = 0.5 + 0.5 * cos(turn * TURN * arms + 0.4 * sin(ang * 2.0 + p_phase * TURN));
  float arm = pow(lobe, 5.0);
  float fine = pow(0.5 + 0.5 * cos(turn * TURN * (arms * 2.0 + 1.0) + p_phase * 11.0), 10.0);
  float jag = vnoise(vec2(turn * 11.0, p_phase * 17.0) + uv * 2.5) - 0.5;
  float jag2 = vnoise(vec2(turn * 27.0, p_phase * 5.0) + uv * 5.0) - 0.5;
  float spread = p_rough * (0.16 * arm + 0.1 * fine + 0.12 * jag + 0.05 * jag2);
  float grow = clamp(p_grow, 0.0, 1.0);
  float R = min(0.9, grow * (0.5 + spread));
  float d = r - R;
  float inside = smoothstep(0.0, 0.12, -d);
  // Radial crystal veins and faceted frost mottling inside the patch.
  float vein = pow(0.5 + 0.5 * cos(turn * TURN * arms * 3.0 + p_phase * TURN), 6.0);
  float vein2 = pow(0.5 + 0.5 * cos(turn * TURN * (arms * 4.0 + 2.0) + p_phase * 7.0), 12.0);
  float frost = 0.5 + 0.5 * vnoise(uv * 5.0 + p_phase * 19.0);
  vec3 col = mix(c1, c0, clamp(smoothstep(0.0, 0.5, -d) * (0.5 + 0.5 * frost), 0.0, 1.0));
  float glint = clamp(0.55 * vein + 0.45 * vein2 + 0.6 * arm, 0.0, 1.0) * inside;
  col = mix(col, c2, glint * (0.45 + 0.55 * smoothstep(0.0, 0.1, -d)));
  float a = fillw(d, 0.16) * smoothstep(0.0, 0.05, grow);
  return vec4(inked(col, d), a);
}`,
});
