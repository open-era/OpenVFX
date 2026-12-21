import { defineShape } from '../core/define.ts';

/** A drop with a rounded foot, a pulling neck and a small returning capillary wave. */
export const ripplingBead = defineShape({
  name: 'rippling-bead',
  about: 'A bead of water with a moving meniscus and two window reflections on its curved surface.',
  params: { pull: 0, wobble: 0, tip: 0.3, shine: 0, glint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.70 - 0.11 * p_pull, 0.54 + 0.12 * p_pull);
  q.x -= 0.09 * p_wobble * q.y;
  float neck = smoothstep(-0.28, 1.25, q.y);
  q.y -= p_tip * neck * neck;
  q.x *= 1.0 + p_tip * neck * 1.85;
  float r = length(q);
  float d = (r - 1.0 + 0.055 * p_wobble * sin(5.6 * q.y + 0.8 * q.x)) * 0.55;
  if (p_shine > 0.5) {
    vec2 h = q - vec2(-0.44 + 0.06 * p_wobble, 0.41);
    vec2 v = vec2(h.x - 0.55 * h.y, h.y + 0.55 * h.x);
    float fleck = length(v * vec2(1.65, 0.8)) - 0.244 * p_glint;
    float pin = length(q - vec2(-0.13, 0.71)) - 0.086 * p_glint;
    float rim = abs(length(q + vec2(0.07, 0.09)) - 0.77) - 0.05 * p_glint;
    float light = min(min(fleck, pin), max(rim, 0.33 - q.x + 0.58 * q.y));
    return vec4(mix(c0, c1, smoothstep(-0.1, 0.5, q.x)), fillw(max(d, light * 0.55), 0.12));
  }
  float horizon = q.y + 0.22 - 0.28 * q.x * q.x + 0.075 * p_wobble * sin(q.x * 5.0);
  float band = smoothstep(-0.34, 0.18, horizon);
  float caustic = length((q - vec2(0.14, -0.52)) * vec2(0.83, 1.6));
  vec3 water = mix(c0, c1, band);
  water = mix(water, c2, 1.0 - smoothstep(0.14, 0.70, caustic));
  water = mix(water, c1, smoothstep(0.74, 0.98, r));
  water = mix(water, c0, 0.68 * smoothstep(0.87, 0.97, r) * smoothstep(-0.4, 0.63, q.y));
  return vec4(inked(water, d), fillw(d, 0.42));
}`,
});
