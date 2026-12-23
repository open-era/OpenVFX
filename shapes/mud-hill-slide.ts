// Shapes for earth.wet-mud-hill-slide: the wet mud apron pooled at the foot of the slope, and the clods that break
// loose and tumble down.
import { defineShape } from '../core/define.ts';

/**
 * A wet mud apron spread on the ground from the foot of the slope: flow folds roll outward, a glossy lip marks the
 * spreading front and drifting sheen streaks catch the light. `recede` 0..1 draws it back and breaks it away until
 * nothing is left.
 */
export const slidePool = defineShape({
  name: 'mud-slide-pool',
  about: 'A wet mud apron spread on the ground with flow folds and a glossy lip; recede 0..1 draws it back to nothing.',
  params: { recede: 0, phase: 0, wet: 0.7, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  vec2 sd = vec2(PLAY * 37.31, PLAY * 11.17);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  // Irregular splashed rim with soft fingers spreading from the foot, kept inside the quad.
  float edge = 0.66 + 0.06 * sin(3.0 * ang + 0.9) + 0.04 * sin(5.0 * ang - 1.7) + 0.02 * cos(8.0 * ang + 0.5)
    + (fbm(q * 2.8 + sd) - 0.47) * 0.26;
  float rag = (fbm(q * 3.7 + sd * 0.8 + vec2(p_recede * 0.7, 0.0)) - 0.47) * 0.5;
  float shrink = 1.0 - 2.3 * p_recede;
  float d = r - (edge + rag * p_recede) * shrink;
  float cov = fill(d);
  // Flow folds rolled out from under the hill foot.
  float wave = sin(r * 9.6 - p_phase * 5.0 + 1.1 * sin(ang * 3.0 + 1.1));
  float ridge = smoothstep(0.55, 0.95, wave) * (1.0 - smoothstep(0.12, 0.92, r));
  float trough = (1.0 - smoothstep(-0.90, -0.20, wave));
  float grit = fbm(q * 4.6 + sd * 1.4);
  vec3 col = mix(c2, c1, clamp(0.30 + 0.48 * smoothstep(0.10, 0.80, r) + ridge * 0.36 + 0.22 * (grit - 0.47), 0.0, 1.0));
  col = mix(col, c2, trough * 0.30);
  // Wet gloss along the spreading front lip and drifting sheen streaks.
  float lip = (1.0 - smoothstep(0.0, 0.12, abs(r - edge * shrink + 0.04))) * p_wet;
  float streak = smoothstep(0.54, 0.92, vnoise(vec2(q.x * 2.2 + q.y * 1.5 + p_phase * 0.5, q.y * 1.25 - p_phase * 0.35) + sd));
  col = mix(col, c0, clamp(lip * 0.55 + streak * 0.38 * p_wet * smoothstep(0.10, 0.56, r) + ridge * 0.09, 0.0, 0.66));
  return vec4(inked(col, d), cov);
}`,
});

/**
 * A lumpy wet mud clod sitting on the ground line (uv.y = -0.58), lit from the upper left (c0 glints, c1 body,
 * c2 shade). `wet` brightens the glossy flecks, `turn` turns it.
 */
export const mudClod = defineShape({
  name: 'mud-slide-clod',
  about: 'A lumpy wet mud clod on the ground line lit from the upper left; wet adds glossy glints.',
  params: { turn: 0, wet: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * vec2(uv.x, uv.y + 0.06);
  vec2 sd = vec2(PLAY * 29.11, PLAY * 7.33);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.00001);
  float lump = 0.52 + 0.10 * sin(3.0 * ang + 0.6) + 0.06 * sin(5.0 * ang - 1.3) + (fbm(q * 3.4 + sd) - 0.47) * 0.22;
  float d = r - lump;
  // Flat foot sitting on the ground line.
  d = max(d, -(uv.y + 0.58) * 1.6);
  float cov = fill(d);
  float n = vnoise(q * 4.6 + sd * 1.5);
  float lit = clamp(0.52 + 0.42 * dot(normalize(q + vec2(0.00001)), vec2(-0.55, 0.84)) + 0.18 * (n - 0.5), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.24, 0.62, lit));
  col = mix(col, c0, smoothstep(0.66, 0.93, lit) * 0.78);
  float glint = smoothstep(0.78, 0.95, lit + 0.2 * (n - 0.5)) * p_wet;
  col = mix(col, c0, glint * 0.55);
  return vec4(inked(col, d), cov);
}`,
});
