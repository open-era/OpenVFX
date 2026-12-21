import { defineShape } from '../core/define.ts';

// The cast floor shadow that keeps the ward in space: the same notched band as the brass race, laid on the floor
// beneath it. Its plates open their gap in the same order as the race above, lifting and thinning until the ring is
// gone. Kept soft and dark so it grounds the floating ring without competing with it.
export const brassRaceShadow = defineShape({
  name: 'brass-race-shadow',
  about: 'A soft cast floor shadow of the brass race band: its notched plates open in order and fade away as the ring breaks.',
  params: { count: 8, width: 0.23, radius: 1.04, first: 0.09, crack: 0.054, phase: 0, hw: 1.3, ratio: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // uv is the floor quad, squashed along the ground's depth axis by its half-heights (see the layer's size).
  vec2 l = uv * p_hw;
  float rho = length(l);
  float a = atan(uv.y, uv.x + 0.00001) - p_phase;
  float turn = fract(a / 6.2831853 + 0.5 / p_count) * p_count;
  float side = abs(fract(turn) - 0.5);
  float rel = (T - p_first) / max(0.0001, p_crack);
  float open = smoothstep(0.0, 1.0, rel - floor(turn));
  // Same band, same widening cut as the brass race above it; a plate's shadow slides outward as the plate lifts.
  float slid = open * 0.14 * p_radius;
  float band = abs(rho - slid - p_radius) - 0.5 * p_width;
  float cut = (side - 0.485 + open * 0.56) * (6.2831853 * (p_radius + slid) / max(1.0, p_count));
  float d = max(band, cut);
  // A plate's shadow thins out and dissolves as the plate peels away from the ring.
  float gone = 1.0 - smoothstep(0.78, 0.99, open);
  float pen = mix(0.028, 0.062, open);
  float inner = 1.0 - smoothstep(-pen * 1.8, -pen * 0.2, d);
  float cov = 1.0 - smoothstep(-pen, pen, d);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // Soft styles: a feathered penumbra with a darker umbra at the heart of the band.
  float aSoft = cov * mix(0.42, 0.82, inner);
  vec3 colSoft = mix(mix(c0, c1, 0.45) * 0.50, mix(c0, c1, 0.30) * 0.22, inner);
  // Flat styles: two opaque tones, a deeper umbra inside the lighter penumbra, so it never reads as a grey ghost.
  float fill = fillw(d, 0.16);
  vec3 colFlat = mix(mix(c0, c1, 0.42) * 0.58, mix(c0, c1, 0.30) * 0.30, inner);
  return vec4(mix(colFlat, colSoft, softTheme), mix(fill, aSoft, softTheme) * gone);
}`,
});
