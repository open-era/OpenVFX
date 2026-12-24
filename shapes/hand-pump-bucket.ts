import { defineShape } from '../core/define.ts';

/** The water surface inside the bucket: turns with the pour, rises, and carries the impact pulse and foam. */
export const handPumpWater = defineShape({
  name: 'hand-pump-water',
  about:
    'The water surface inside the bucket: c0 the lit centre, c1 the deeper rings, c2 the impact pulse, glint and foam at the rim.',
  params: { radius: 0.94, phase: 0, ripple: 0.75, pulse: 0, amp: 0, foam: 0.68, slosh: 0, sheen: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float rr = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.95, rr));
  float band = 0.5 + 0.5 * sin(rr * 12.0 - p_phase * 2.0 + p_slosh * 1.6);
  col = mix(col, c1, 0.36 * p_ripple * band * (1.0 - 0.5 * smoothstep(0.58, 1.0, rr)));
  float ring = 1.0 - smoothstep(0.015, 0.13, abs(rr - p_pulse));
  col = mix(col, c2, 0.9 * ring * (1.0 - clamp(p_pulse, 0.0, 1.0)) * p_amp);
  float glint = (1.0 - smoothstep(0.0, 0.1, abs(rr - 0.5 - 0.07 * p_slosh))) * smoothstep(-0.3, 0.35, uv.y) * p_sheen;
  col = mix(col, c2, 0.55 * glint);
  col = mix(col, c2, 0.65 * p_foam * smoothstep(0.84, 1.0, rr));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A shallow puddle spilled on the floor: a ragged wet patch with soft rings and a bright glint. */
export const handPumpPuddle = defineShape({
  name: 'hand-pump-puddle',
  about: 'A shallow spill of water on the floor: c0 the lit surface, c1 the deeper film, c2 the ripple bands, glint and wet edge.',
  params: { phase: 0, wave: 0.5, sheen: 0.55, edge: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float rim = p_edge + 0.055 * sin(a * 3.0 + p_phase) + 0.04 * sin(a * 5.0 - p_phase * 2.0)
    + 0.02 * sin(a * 7.0 + p_phase * 3.0);
  float d = r - rim;
  float rr = clamp(r / max(rim, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.25, 1.0, rr) * 0.85);
  float band = 0.5 + 0.5 * sin(rr * 10.0 - p_phase * 2.0);
  col = mix(col, c2, 0.2 * p_wave * band * (1.0 - smoothstep(0.5, 1.0, rr)));
  float glint = (1.0 - smoothstep(0.0, 0.07, abs(rr - 0.5))) * smoothstep(-0.05, 0.4, uv.x - uv.y * 0.6) * p_sheen;
  col = mix(col, c2, 0.42 * glint);
  col = mix(col, c2, 0.48 * smoothstep(0.86, 1.0, rr));
  return vec4(inked(col, d), fill(d));
}`,
});
