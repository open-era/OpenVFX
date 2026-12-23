// Shapes for the slate-splitting effect: a slab of layered stone with a rough split face, a chisel, and a shaft of light.
import { defineShape } from '../core/define.ts';

/**
 * A slab of slate, seen from the side: a box with faint wavy layers, a chipped edge and a rough, bright split face on
 * its top or bottom edge. Sizes are in units, so the effect sets the real size of the stone. c0 is the stone, c1 the
 * lines of its layers and c2 the bright split face.
 */
export const slateSlab = defineShape({
  name: 'slate-slab',
  about: 'A slab of layered stone with a rough split face on one long edge: slate, shale, flagstone.',
  params: { hw: 1.2, hh: 0.4, cut: 1, rough: 0.05, layers: 6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = max(SIZE.x, SIZE.y);
  vec2 h = vec2(p_hw, p_hh);
  vec2 a = abs(q) - h;
  float box = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0);

  // Distance to the split face along y: 0 at the face, growing into the stone.
  float dc = h.y - p_cut * q.y;
  float near = 1.0 - smoothstep(0.0, 0.2, dc);
  float torn = (vnoise(vec2(q.x * 6.0 + PLAY * 31.0, 1.7)) - 0.5) * p_rough * 2.0 * near;
  float chip = (vnoise(q * 9.0 + PLAY * 17.0) - 0.5) * 0.03;
  float d = (box + torn + chip) / k;

  // Faint wavy layers running along the stone.
  float band = q.y * p_layers + 0.7 * vnoise(vec2(q.x * 0.9, q.y * 2.0 + PLAY * 9.0));
  float line = smoothstep(0.72, 0.9, abs(fract(band) * 2.0 - 1.0));
  float grain = 0.5 + 0.5 * vnoise(q * vec2(5.0, 14.0) + PLAY * 5.0);
  vec3 col = mix(c0, c1, 0.3 + 0.14 * grain + 0.3 * line);

  // The split face: a thin bright edge that a flat theme draws as a hard band.
  float face = 1.0 - smoothstep(0.0, 0.05 + 0.05 * (1.0 - EDGE), dc + torn);
  col = mix(col, c2, face * 0.85);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A chisel, pointing along +x with its tip at the right end of its quad. c0 is the steel blade, c1 the handle end and
 * c2 the collar between them. Sizes are in units, so the effect sets the real length.
 */
export const chisel = defineShape({
  name: 'chisel',
  about: 'A stonemason\'s chisel: a tapered steel blade, a collar and a handle, tip to the right.',
  params: { len: 0.7, wide: 0.1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float k = max(SIZE.x, SIZE.y);
  float x = q.x;
  float blade = smoothstep(-p_len * 0.25, p_len, x);
  float hw = mix(p_wide * 0.8, 0.012, blade);
  hw = mix(p_wide, hw, step(-p_len * 0.25, x));
  float d = max(abs(q.y) - hw, max(-p_len - x, x - p_len)) / k;
  float collar = (1.0 - smoothstep(0.0, 0.03, abs(x + p_len * 0.25) - 0.045));
  float steel = step(-p_len * 0.25, x);
  vec3 col = mix(c1, c0, steel);
  col = mix(col, c2, collar);
  col = mix(col, c0, steel * 0.25 * (1.0 - smoothstep(0.0, 1.0, (q.y / max(hw, 0.01)) * 0.5 + 0.5)));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A shaft of light along the quad's x axis, narrowing at both ends. Soft themes draw a broad, gently streaked beam;
 * flat themes draw `rays` thin bright lines instead, since they have no see-through paint. c0 is the beam's heart and
 * c1 its edge.
 */
export const lightShaft = defineShape({
  name: 'light-shaft',
  about: 'A slanted shaft of light: a soft streaked beam, or a few thin rays in a flat style.',
  params: { rays: 3, gap: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float along = (1.0 - smoothstep(0.45, 1.0, abs(uv.x)));
  float across = 1.0 - abs(uv.y);
  float body = across * across * (3.0 - 2.0 * across);
  float streak = 0.55 + 0.45 * vnoise(vec2(uv.y * 5.0 + PLAY * 13.0, uv.x * 0.6 + 3.0));
  float softA = body * along * streak * 0.55;
  vec3 softC = mix(c1, c0, body * body);

  // Thin rays for flat styles: p_rays lines spread across the beam, each narrowing toward the ends.
  float r = max(p_rays, 2.0);
  float step1 = p_gap * 2.0 / (r - 1.0);
  float i = floor((uv.y + p_gap) / step1 + 0.5);
  float yc = clamp(i, 0.0, r - 1.0) * step1 - p_gap;
  float dLine = abs(uv.y - yc);
  float w = 0.09 * along * (1.0 - 0.25 * abs(yc));
  float lines = fillw(dLine - w, 0.05);
  vec3 lineC = mix(c0, c1, abs(yc));

  float s = smoothstep(0.2, 0.5, EDGE);
  return vec4(mix(lineC, softC, s), mix(lines, softA, s));
}`,
});
