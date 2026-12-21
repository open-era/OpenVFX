import { defineShape } from '../core/define.ts';

/** A six-sided sugar tablet with cut shoulders and sugar grains embedded in the face. */
export const sugarHex = defineShape({
  name: 'sugar-hex',
  about: 'A hexagonal boiled sweet with six bevels, granulated frosting and a travelling reflection.',
  params: { cut: 0.19, shine: 0, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float slant = dot(a, vec2(0.5, 0.8660254));
  float h = max(a.x, slant);
  float d = h - 0.78;
  vec2 normal = sign(uv) * (a.x > slant ? vec2(1.0, 0.0) : vec2(0.5, 0.8660254));
  float light = 0.5 + 0.5 * dot(normal, vec2(-0.6, 0.8));
  vec3 bevel = mix(c1, c2, light * light);
  vec3 face = mix(c0, c1, 0.15 + 0.28 * h - 0.15 * uv.y);
  vec2 g = uv * 5.5 + vec2(SEED * 17.0, SEED * 7.0);
  float grit = hash21(floor(g));
  vec2 cell = abs(fract(g) - 0.5);
  float grain = fillw((cell.x + cell.y - 0.32 * grit) / 5.5, 0.06);
  face = mix(face, c2, grain * p_grain);
  float band = abs(uv.x + uv.y * 0.48 - p_shine);
  face = mix(face, c2, 0.72 * (1.0 - smoothstep(0.04, 0.21, band)));
  vec3 rgb = mix(face, bevel, fillw(-d - p_cut, 0.11));
  rgb = mix(rgb, c2, stroke(d + p_cut, 0.036) * 0.8);
  rgb = mix(rgb, c1, fillw(-d - 0.048, 0.05));
  return vec4(inked(rgb, d), fillw(d, 0.25));
}`,
});
