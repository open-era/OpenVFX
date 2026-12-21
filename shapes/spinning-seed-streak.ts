import { defineShape } from '../core/define.ts';

/** The papery vane of a samara: a thick leading rib and a fan of finer veins. */
export const samaraVane = defineShape({
  name: 'samara-vane',
  about: 'A curved, single seed wing with a narrow throat and rounded outer lobe.',
  params: { bank: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(0.5 + 0.55 * uv.x, 0.0, 1.0);
  float bow = t * (1.0 - t);
  float y = uv.y - 1.35 * bow + 0.16;
  float chord = 0.21 + 0.83 * t;
  vec2 q = vec2(uv.x * 1.12, y / chord);
  float d = (length(q) - 1.0) * chord;
  float rib = y - 1.48 * bow;
  float fan = abs(fract(4.2 * t + 0.74 * rib - 0.36 * rib * rib) - 0.5);
  float vein = (1.0 - smoothstep(0.04, 0.125, fan)) * smoothstep(0.04, 0.2, -rib);
  vec3 pigment = mix(c1, c0, smoothstep(-0.35, 0.4, y + 0.16 * p_bank));
  pigment = mix(pigment, c2, 0.41 * vein);
  pigment = mix(pigment, c2, 0.92 * stroke(rib, 0.12));
  return vec4(inked(pigment, d), fill(d));
}`,
});

export const samaraNut = defineShape({
  name: 'samara-nut',
  about: 'A plump tapered kernel with a curved husk seam and a bright oil spot.',
  params: { bank: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 1.13, uv.y / (0.67 - 0.23 * uv.x));
  float d = (length(q) - 1.0) * 0.72;
  float seam = q.y + 0.42 * (1.0 - q.x * q.x) - 0.22 * p_bank;
  vec3 skin = mix(c1, c0, smoothstep(-0.28, 0.48, seam));
  skin = mix(skin, c2, 0.68 * stroke(seam, 0.082));
  float shine = length((q - vec2(-0.24, 0.4 + 0.14 * p_bank)) * vec2(0.72, 1.52));
  skin = mix(skin, c2, fillw(shine - 0.24, 0.3));
  return vec4(inked(skin, d), fill(d));
}`,
});
