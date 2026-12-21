// Shapes for impact.stacked-bottles-wobble: the flat-host stand-in for a bottle column mesh.
import { defineShape } from '../core/define.ts';

/**
 * Upright glass bottle silhouette used where a host draws the mesh stand-in instead of the column itself.
 * `c0` glass body, `c1` shaded edges, `c2` bright cap, label and glass highlights.
 */
export const bottleSilhouette = defineShape({
  name: 'bottle-silhouette',
  about: 'An upright glass bottle with rounded base, tapered shoulder, narrow neck, capped lip, paper label and bright glass streaks.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bx = abs(q.x);
  // Rounded body with a soft shoulder tapering into the neck.
  float body = length(max(vec2(bx - 0.31, abs(q.y + 0.36) - 0.36), 0.0)) - 0.12;
  float sy = clamp((q.y - 0.12) / 0.22, 0.0, 1.0);
  float shoulder = max(bx - mix(0.43, 0.14, sy), max(0.12 - q.y, q.y - 0.34));
  float neck = max(bx - 0.14, max(0.34 - q.y, q.y - 0.77));
  float lip = length(max(vec2(max(bx - 0.145, 0.0), max(abs(q.y - 0.81) - 0.035, 0.0)), 0.0)) - 0.035;
  float d = min(min(body, shoulder), min(neck, lip));
  // Glass body shading: bright centre, darker edges.
  vec3 paint = mix(c1, c0, clamp(0.18 + 0.82 * (1.0 - bx / 0.43), 0.0, 1.0));
  // Paper label around the belly.
  float label = length(max(vec2(bx - 0.27, abs(q.y + 0.34) - 0.16), 0.0)) - 0.04;
  paint = mix(paint, mix(c2, c0, 0.45), fillw(label, 0.26));
  // Capped lip and neck collar.
  float cap = max(bx - 0.16, abs(q.y - 0.81) - 0.055);
  paint = mix(paint, c2, fillw(cap, 0.2));
  // Vertical glass streaks on the body and neck.
  float streak = length(max(vec2(abs(q.x + 0.28) - 0.022, abs(q.y + 0.36) - 0.28), 0.0)) - 0.02;
  paint = mix(paint, c2, 0.8 * fillw(streak, 0.15));
  float nstreak = length(max(vec2(abs(q.x + 0.07) - 0.013, abs(q.y - 0.55) - 0.12), 0.0)) - 0.012;
  paint = mix(paint, c2, 0.6 * fillw(nstreak, 0.1));
  return vec4(inked(paint, d * 1.3), fill(d));
}`,
});
