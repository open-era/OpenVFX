import { defineShape } from '../core/define.ts';

/** A stitched back with a continuous figure-eight knot and two diamond studs. */
export const loomCard = defineShape({
  name: 'loom-card',
  about: 'Round-cornered card with a foil hem, crossed silk loops and matching corner pips.',
  params: { shine: -2, twist: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.48, 0.77);
  float edge = length(max(q, vec2(0.0))) + min(max(q.x,q.y), 0.0) - 0.10;
  float darkThread = 1.0 - smoothstep(0.32, 0.95, length(c2));
  vec3 cloth = c0 * (0.42 + 0.16 * (uv.y + 0.9));
  vec3 stitch = mix(c2, 1.65 * c1 + 0.32 * c0, darkThread);
  float hem = max(fillw(-edge - 0.065, 0.10), stroke(edge + 0.145, 0.024));
  vec2 silk = vec2(uv.x + p_twist * uv.y, uv.y);
  float loopDist = abs(length(vec2(silk.x * 1.15, abs(silk.y) - 0.22)) - 0.22);
  float knot = stroke(loopDist, 0.058);
  float diamond = abs(uv.x) + 0.74 * abs(uv.y);
  float studs = abs(abs(uv.x) - 0.345) + abs(abs(uv.y) - 0.63) * 0.73;
  float foil = max(stroke(diamond - 0.38, 0.033), fillw(studs - 0.072, 0.08));
  // When a stitch takes up a whole art pixel, use one solid lozenge and
  // a plain hem instead of packing several parallel lines into that pixel.
  if (PIXEL > 0.08) {
    hem = fillw(-edge - 0.12, 0.12);
    foil = fillw(studs - 0.10, 0.10);
    knot = fillw(diamond - 0.23, 0.23);
    cloth = c0 * 0.84;
  }
  vec3 face = mix(cloth, c1, max(hem, foil));
  face = mix(face, stitch, max(knot, fillw(diamond - 0.10, 0.10)));
  float sweep = halo(abs(uv.y - 0.46 * uv.x - p_shine), 0.22);
  face = mix(face, c2, sweep * (0.24 + 0.55 * hem));
  return vec4(inked(face, edge), fillw(edge, 0.18));
}`,
});
