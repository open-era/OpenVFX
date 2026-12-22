import { defineShape } from '../core/define.ts';

/** The front face of a corrugated roller shutter: horizontal slats with lit tops, shaded grooves and a bottom rail. */
export const shopShutterFace = defineShape({
  name: 'shop-shutter-face',
  about: 'Front face of a ribbed roller shutter. bands is the number of slats, rail the bottom rail share and beat brightens the contact lip.',
  params: { bands: 8, rail: 0.13, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.31578947;
  float d = max(abs(q.x), abs(q.y)) - 0.99;
  float y = clamp(q.y * 0.5 + 0.5, 0.0, 1.0);
  float rail = 1.0 - smoothstep(p_rail - 0.014, p_rail + 0.014, y);
  float t = clamp((y - p_rail) / max(0.02, 1.0 - p_rail), 0.0, 1.0);
  float f = fract(t * p_bands);
  float groove = 1.0 - smoothstep(0.08, 0.3, f);
  float lit = smoothstep(0.5, 0.66, f) * (1.0 - smoothstep(0.82, 0.96, f));
  vec3 rgb = c0;
  rgb = mix(rgb, c2, groove * 0.92);
  rgb = mix(rgb, c1, lit * (0.78 + 0.18 * clamp(p_beat, 0.0, 1.0)));
  rgb = mix(rgb, mix(c1, c0, 0.35), rail);
  rgb = mix(rgb, c2, (1.0 - smoothstep(0.0, 0.06, abs(y - p_rail))) * 0.9);
  float lip = (1.0 - smoothstep(0.0, 0.09, y)) * clamp(p_beat, 0.0, 1.0);
  rgb = mix(rgb, c1, lip * 0.85);
  return vec4(inked(rgb, d), fill(d));
}`,
});
