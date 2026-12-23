import { defineShape } from '../core/define.ts';

/** A lobed wash of wet pigment spreading across paper, with the tide mark pooled at the wet edge. */
export const watercolorBloom = defineShape({
  name: 'watercolor-bloom',
  about: 'A spreading watercolor blot with a pooled tide mark, granulated pigment and paper tooth.',
  params: { reach: 0.55, wet: 1, soak: 1, lobes: 0.35, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 paper = uv + vec2(PLAY * 7.3 + p_phase, PLAY * 3.1 - p_phase * 0.6);
  float pulp = vnoise(paper * 12.0);
  float grain = vnoise(paper * 54.0);
  float ang = atan(uv.y, uv.x);
  float wob = vnoise(vec2(ang * 1.9 + p_phase, p_phase * 0.7 + 3.0));
  float scal = vnoise(vec2(ang * 4.7 - p_phase, 6.1));
  float rad = 0.94 - p_lobes * (0.3 * (1.0 - wob) + 0.14 * (1.0 - scal));
  float r = length(uv * vec2(1.0, 1.07));
  float d = r - max(0.05, p_reach) * rad + (pulp - 0.5) * 0.06 + (grain - 0.5) * 0.03;
  float line = max(PIXEL * 1.15, 0.046 * p_wet * (0.6 + 0.8 * pulp));
  float rim = stroke(d + line * 0.5, line);
  float echo = stroke(d + 1.55 * line + 0.028 * (scal - 0.5), 0.3 * line) * smoothstep(0.32, 0.68, pulp);
  float pool = EDGE < 0.2 ? rim : max(rim, echo);
  float mottle = clamp(0.22 + 0.52 * fbm(paper * 3.4) + 0.26 * grain + 0.18 * pulp, 0.0, 1.0);
  float inside = fillw(d + 0.015, 0.18);
  float band = smoothstep(-0.16, 0.0, d) * inside;
  vec3 tint = mix(c0, c1, smoothstep(0.42, 0.9, mottle));
  vec3 paint = mix(tint, c2, max(pool, 0.5 * band));
  float wash = inside * (0.2 + 0.34 * mottle + 0.2 * band) * p_soak;
  float coverage = max(wash, pool * (0.78 + 0.22 * grain));
  if (EDGE < 0.2) {
    float patches = step(0.3 - 0.1 * (p_soak - 0.5), 0.56 * mottle + 0.24 * pulp + 0.18 * band);
    coverage = max(step(0.4, pool), patches * inside);
  }
  return vec4(inked(paint, d), coverage);
}`,
});

/** A soft lobed cloud with watercolor shading and pigment gathered along its wet silhouette. */
export const cloudBloom = defineShape({
  name: 'cloud-bloom',
  about: 'A soft lobed cloud shaded like wet watercolor, pigment gathered along the silhouette.',
  params: { age: 0.35, light: 0.8, phase: 0, relief: 1, lobes: 0.5, rim: 0.6 },
  glsl: `float plume(vec2 q) {
  vec2 p = q * 1.9 + vec2(p_phase, -p_age * 0.8);
  return 0.6 * fbm(p) + 0.4 * vnoise(rot2(0.75) * p + 6.4);
}
vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.16 - 0.16 * a);
  float n = plume(q);
  float h = 0.52 - dot(q, q) + (n - 0.48) * 0.95;
  float side = 0.2 + p_lobes * 0.08;
  float lobe = max(side - length((q - vec2(-0.5, -0.12)) * vec2(1.0, 0.95)) * 0.92,
                   side - length((q - vec2(0.54, -0.06)) * vec2(1.0, 0.9)) * 0.88);
  h = max(h, lobe + (n - 0.48) * 0.55);
  float d = -h;
  vec2 l = vec2(cos(p_light), sin(p_light));
  float slope = (n - plume(q + l * 0.08)) * p_relief * 2.6;
  float shade = clamp(0.68 + dot(q, l) * 0.38 + slope * 0.5, 0.0, 1.0);
  float s = 0.075 + EDGE * 0.22;
  vec3 rgb = mix(c2, c1, smoothstep(0.3 - s, 0.3 + s, shade));
  rgb = mix(rgb, c0, smoothstep(0.6 - s, 0.6 + s, shade));
  float gather = smoothstep(-0.18, -0.02, d) * (1.0 - smoothstep(0.0, 0.2, d)) * p_rim;
  rgb = mix(rgb, c2, clamp(gather, 0.0, 1.0) * 0.7);
  rgb *= 1.0 + (vnoise(uv * 26.0 + 3.7) - 0.5) * 0.1;
  return vec4(inked(rgb, d), fillw(d, 0.95));
}`,
});
