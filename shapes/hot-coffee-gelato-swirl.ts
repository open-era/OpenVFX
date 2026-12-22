import { defineShape } from '../core/define.ts';

/** A ground pool of melted coffee: a swirling crema body (layer 0) and its hot core and sheen (layer 1). */
export const coffeePool = defineShape({
  name: 'coffee-pool',
  about: 'A spreading pool of hot coffee with curling crema swirls and a bright melted core.',
  params: { radius: 0.86, swirl: 3.2, arms: 3, phase: 0, core: 0.24, wisp: 0.55, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Broad arms wound outward, broken up by a slower counter-winding fold so the swirl is not a pinwheel.
  float arm = sin(ang * p_arms + r * p_swirl - p_phase)
            + p_wisp * sin(ang * (p_arms + 2.0) - r * 2.4 + p_phase * 0.7);
  float R = p_radius * (1.0 + 0.035 * sin(ang * 2.0 - p_phase) + 0.02 * arm);
  float d = r - R;
  float dArm = (abs(arm) - 0.62) * r / (p_arms + 2.6);
  float fold = 0.55 + 0.45 * sin(r * 7.0 - p_phase * 1.4 + ang * 2.0);
  float crest = fillw(max(dArm, d + 0.06), 0.2);
  if (p_layer < 0.5) {
    vec3 body = mix(c1, c2, clamp(crest * fold, 0.0, 1.0));
    body = mix(body, c0, smoothstep(R * 0.42, R, r) * (1.0 - 0.6 * crest));
    float a = fill(d);
    return vec4(inked(body, d), a);
  }
  // Hot core eye where the pour lands, and a warm sheen along the crema crests.
  float eye = fillw(r - p_core, 0.25);
  float sheen = fillw(max(dArm + 0.03, d + 0.05), 0.14) * step(0.52, fold);
  float hot = max(eye, sheen) * fill(d - 0.02);
  vec3 col = mix(c1, c0, clamp(eye + sheen * 0.8, 0.0, 1.0));
  return vec4(col, hot);
}`,
});
