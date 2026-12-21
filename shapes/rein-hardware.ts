import { defineShape } from '../core/define.ts';

// The leather band, its stitches, the folded grip loop and the rim light are ribbons that run through space in the
// effect. The bit rings, the light spilling off them and the travelling sparkle stand on quads turned in space.

/** A polished bit ring: a metal band with a turning highlight and an ink rim. */
export const reinRing = defineShape({
  name: 'rein-ring',
  about: 'A polished bit ring with a turning metallic highlight.',
  params: { phase: 0.5, radius: 1, tube: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float radial = length(uv) * 1.97;
  float bit = radial - p_radius;
  float metal = abs(bit) - p_tube;
  float polish = clamp(0.52 + 0.44 * sin(atan(uv.y, uv.x) * 3.0 + p_phase) + bit / max(p_radius, 0.001), 0.0, 1.0);
  vec3 alloy = mix(c0, c1, polish);
  alloy = mix(alloy, c2, smoothstep(0.75, 1.0, polish));
  return vec4(inked(alloy, metal * 4.0), fillw(metal, 0.05));
}`,
});

/** Soft light spilling off the edge of a bit ring. Flat themes fill a tight band instead. */
export const reinRingHalo = defineShape({
  name: 'rein-ring-halo',
  about: 'Soft light spilling off the edge of a bit ring.',
  params: { eye: 0.102, half: 0.314, spread: 0.13, hot: 1, crest: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float radial = length(uv * p_half);
  float dist = abs(radial - p_eye) - p_eye * 0.22;
  float fog = halo(max(dist, 0.0), p_spread) * p_hot;
  if (EDGE < 0.2) fog = fillw(dist - p_spread * p_hot * 0.26, 0.04);
  return vec4(mix(c0, c1, p_crest), fog);
}`,
});

/** The four-ray sparkle that runs along the straps at the bright front. */
export const reinTwinkle = defineShape({
  name: 'rein-twinkle',
  about: 'A four-ray sparkle running along the strap at the bright front.',
  params: { energy: 1, reach: 0.19, bloom: 0.30, soft: 0.04, crest: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 d = uv * p_reach;
  float ray = pow(abs(d.x), 0.55) + pow(abs(d.y), 0.55);
  float tw = fillw(ray - p_bloom * p_energy, p_soft);
  vec3 tint = mix(c0, c1, p_crest);
  return vec4(mix(tint, c2, tw), tw);
}`,
});
