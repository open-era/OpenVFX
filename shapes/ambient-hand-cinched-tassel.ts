import { defineShape } from '../core/index.ts';

// A rounded cord binding wound in diagonal coils around the neck of a tassel as it is drawn tight.
// c0: main cord colour, c1: shade and groove, c2: raised coil ridges.
export const cinchWrap = defineShape({
  name: 'cinch-wrap',
  about: 'A rounded binding band with diagonal coils pulled tight around a neck.',
  params: { coils: 3, tie: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Capsule occupying uv x in +-0.92 and y in +-0.78, so the quad stays close to the band.
  vec2 q = abs(uv) - vec2(0.14, 0.0);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.78;
  float lx = clamp(uv.x / 0.92, -1.0, 1.0);
  float ly = clamp(uv.y / 0.78, -1.0, 1.0);
  // Coil turns angled across the band, revealed left to right as the binding draws tight.
  float along = (uv.x + uv.y * 0.42) / 1.84 + 0.5;
  float reveal = clamp((p_tie * 1.16 - along) / 0.12, 0.0, 1.0);
  float turns = max(1.0, floor(p_coils + 0.5));
  float cell = fract(along * turns);
  float ridge = smoothstep(0.24, 0.40, cell) * (1.0 - smoothstep(0.60, 0.76, cell)) * reveal;
  float groove = (1.0 - smoothstep(0.0, 0.12, abs(cell - 0.24))) * reveal;
  float crest = (1.0 - smoothstep(0.0, 0.10, abs(cell - 0.68))) * reveal;
  // Rounded shading across the band and darker ends.
  float shade = smoothstep(-0.72, 0.62, ly + 0.16 * lx);
  vec3 col = mix(c1, c0, 0.22 + 0.78 * shade);
  col = mix(col, c1 * 0.62, groove * 0.55);
  col = mix(col, c2, ridge * 0.74);
  col = mix(col, c0, crest * 0.55);
  float side = smoothstep(0.38, 0.92, abs(lx));
  col = mix(col, c1, side * 0.32);
  return vec4(inked(col, d), fill(d));
}`,
});
