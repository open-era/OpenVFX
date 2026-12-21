import { defineShape } from '../core/define.ts';

/** The lower image is broken into slivers by the meniscus, not a second bead. */
export const skimBead = defineShape({
  name: 'skim-bead',
  about: 'A lens of water with a moving sky reflection and a bright lower crescent.',
  params: { roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.84, 0.81);
  q.x += 0.07 * q.y;
  float r = length(q);
  float d = max(r - 1.0, -q.y - 0.84);
  float sky = smoothstep(-0.25, 0.45, q.y + 0.32 * q.x * q.x);
  vec3 col = mix(c1, c0, 0.18 + 0.72 * sky);
  float lens = length((q - vec2(0.10, 0.23)) * vec2(1.0, 1.08));
  float caustic = smoothstep(0.83, 0.94, lens) * (1.0 - smoothstep(0.70, 0.91, r));
  col = mix(col, c0, caustic);
  col = mix(col, c2, 0.57 * smoothstep(0.81, 0.97, r));
  vec2 glint = rot2(-0.48) * (q - vec2(-0.33 + p_roll, 0.48));
  float spec = fillw(length(glint * vec2(0.65, 1.2)) - 0.205, 0.2);
  float dotLight = fillw(length(q - vec2(0.14 + p_roll, 0.63)) - 0.102, 0.11);
  col = mix(col, c2, max(spec, dotLight));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

export const skimWake = defineShape({
  name: 'skim-wake',
  about: 'Paired capillary crests curl out from the contact point and taper to silence.',
  params: { width: 0.09, bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(0.5 - uv.x * 0.61, 0.0, 1.0);
  float arc = sin(s * 3.14159265);
  float y = uv.y - s * p_bend;
  float fan = 0.14 + 0.42 * s + 0.13 * arc;
  float d = abs(abs(y) - fan) - p_width * sqrt(max(0.0, arc));
  d = max(d, abs(uv.x) - 0.82);
  vec3 tint = mix(y > 0.0 ? c0 : c1, c2, s * s);
  return vec4(tint, fillw(d, 0.08));
}`,
});

export const skimMirror = defineShape({
  name: 'skim-mirror',
  about: 'A compressed reflection split by still horizontal water lines.',
  params: { shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x += 0.055 * sin(13.0 * uv.y + p_shift);
  float d = length(q) - 0.65;
  float gap = min(abs(uv.y + 0.34) - 0.09, abs(uv.y - 0.22) - 0.05);
  float band = max(d, -gap);
  vec3 col = mix(c0, c1, smoothstep(-0.55, 0.80, uv.y));
  return vec4(col, fillw(band, 0.16));
}`,
});
