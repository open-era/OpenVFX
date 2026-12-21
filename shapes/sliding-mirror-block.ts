import { defineShape } from '../core/define.ts';

// Leave room for edge filtering even while the swatch is opening or closing.
export const swatchPad = 1.22;

/** A fixed swatch, its folded print, and the travelling crease, all in the same coordinates. */
export const mirrorBlock = defineShape({
  name: 'sliding-mirror-block',
  about: 'Reflect a print across a sliding vertical fold inside a rectangular swatch.',
  params: { layer: 0, axis: 0, spacing: 0.54, bend: 0.32, weight: 0.52, phase: 0, seam: 0.022 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * ${swatchPad};
  vec2 edge = abs(uv) - vec2(0.96, 0.93);
  float frame = max(edge.x, edge.y * 0.6);
  if (p_layer < 0.5) {
    return vec4(inked(c0, frame), fillw(frame, 0.18));
  }
  float dx = abs(uv.x - p_axis);
  float y = abs(uv.y);
  if (p_layer < 1.5) {
    // Left of the crease this is x; on the right it is the reflected point 2*axis - x.
    float source = p_axis - dx;
    float t = (source + p_bend * y + p_phase) / p_spacing;
    float broad = (abs(fract(t) - 0.5) - p_weight * 0.35) * p_spacing;
    float narrow = (abs(fract(t + 0.5) - 0.5) - p_weight * 0.15) * p_spacing;
    float paint = min(broad, narrow);
    vec3 pigment = mix(c0, c1, step(narrow, broad));
    return vec4(pigment, fillw(max(paint, frame + 0.035), 0.065));
  }
  float halfLine = max(p_seam, 0.55 * PIXEL);
  float capWidth = min(2.8 * halfLine, 0.925 - abs(p_axis));
  float cap = dx + (0.91 - y) * 0.55 - capWidth;
  float line = min(dx - halfLine, cap);
  float edgeWidth = max(0.012, 0.8 * PIXEL);
  vec3 crease = mix(c1, c0, fillw(line, 0.025));
  return vec4(crease, fillw(max(line - edgeWidth, frame + 0.018), 0.04));
}`,
});
