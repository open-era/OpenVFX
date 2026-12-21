import { defineShape } from '../core/define.ts';

/** Reflect a single framed tile across the horizontal centre of its column. */
export const pulseTile = defineShape({
  name: 'mirrored-pulse-tile',
  about: 'Two square frames with inset contacts separated from their rims by a shaded channel.',
  params: { rim: 0.23, charge: 0.5, offset: 2 },
  glsl: `vec4 shape(vec2 uv) {
    // Evaluate both axes in tile radii, including the padding around each pair.
    float x = abs(uv.x) * 1.5;
    float y = abs(abs(uv.y) * (p_offset + 1.5) - p_offset);
    float box = max(x, y);
    float edge = box - 0.92;
    float rim = max(p_rim, min(0.38, PIXEL * 1.5));
    float tile = box - (0.92 - rim) * (0.54 + 0.32 * p_charge);
    vec3 paint = mix(c2, c1, fillw(tile, 0.28));
    paint = mix(c0, paint, fillw(edge + rim, 0.28));
    return vec4(inked(paint, edge), fillw(edge, 0.5));
  }`,
});
