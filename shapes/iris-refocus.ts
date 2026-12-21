// The layered iris refocus wipe's screen shapes (transition.layered-iris-refocus): the staggered iris band covers,
// the bright rim round the hole, the out-of-focus hook the warp shape adds, the lens warp that pulls the revealed
// scene into focus, and the soft veil a host without a scene picture draws instead. uv is -1..1 across the whole
// screen; (uv - ANCHOR) * vec2(ASPECT, 1.0) gives round, effect-centred coordinates, in which the screen is 2 high.
import { defineShape } from '../core/define.ts';

/**
 * The hole's radius for a band layer: `open` 1 reaches a little past the screen's far corner (so an open iris leaves
 * nothing behind), 0 is shut and covers everything. `wave` adds seven slow scallops that fade out as the circle
 * reaches the corner; `phase` turns them, so two plays do not draw the same edge.
 */
const BAND_RADIUS = `float bandR(vec2 q) {
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR))) * 1.02;
  float r = p_open * reach;
  float wave = p_wave * (1.0 - smoothstep(0.84, 1.0, p_open));
  if (wave > 0.0) r *= 1.0 + wave * sin(atan(q.y, q.x + 1e-5) * 7.0 + p_phase);
  return r;
}
`;

/**
 * One band layer of the layered iris: the cover everywhere outside a closing circle. Three of these are drawn in
 * order from the innermost, earliest-closing band to the outermost, latest-closing cover, so each one shows as a
 * coloured band between its own edge and the next layer's.
 *
 * In the theme's own colours (`whole` 0) it is deep ink tinted toward c0 by `tint` x `depth`, deepening toward the
 * screen's edges and lit along the hole by c1, a solid step in flat themes. Recoloured (`whole` 1: the effect or this
 * part given one colour, a list or colour stops) it is drawn in the given colours: c0 body, deepening to c1 toward the
 * screen edges, c2 lighting the edge by the hole. `px` is the theme's art pixel size, so pixel themes decide each
 * art pixel whole. `soft` is the edge feather in themes with soft edges.
 */
export const irisBand = defineShape({
  name: 'iris-band',
  about: 'One band of a layered iris wipe: the cover outside a closing circle, in dark ink tinted toward c0 by tint and depth (lit along the hole by c1), or recoloured in c0 deepening to c1 toward the edges and lit by c2. Animate open from 1 to 0 to cover the screen.',
  params: { open: 1, soft: 1, wave: 0, phase: 0, tint: 0.5, depth: 0.5, whole: 0, px: 0 },
  glsl: `${BAND_RADIUS}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float d = bandR(q) - len;
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float cover = fillw(d, 0.5 * min(1.0, p_open * 6.0) * p_soft);
  cover = mix(cover, step(d, 0.0), hard);
  if (p_open <= 0.001) cover = 1.0;
  float far = mix(smoothstep(0.32, 1.45, len), step(1.05, len), cel);
  float beyond = max(0.0, -d);
  float lit = smoothstep(0.0, 0.06, p_open) * (1.0 - smoothstep(0.88, 1.0, p_open));
  vec3 col;
  if (p_whole > 0.5) {
    float glow = (1.0 - smoothstep(0.0, 0.36, beyond)) * 0.6 * lit;
    float edge = step(beyond, 0.155 * lit) * 0.55 * step(0.04, lit);
    float ridge = mix(glow, edge, cel);
    col = mix(c0, c1, 0.78 * far);
    col = mix(col, c2, ridge);
  } else {
    // A gentler ridge in the theme's own colours, so the bands read by hue and depth without flashing past a
    // brightness step between layers.
    float glow = (1.0 - smoothstep(0.0, 0.36, beyond)) * 0.32 * lit;
    float edge = step(beyond, 0.155 * lit) * 0.34 * step(0.04, lit);
    float ridge = mix(glow, edge, cel);
    float amt = clamp(p_tint * p_depth * (1.0 - 0.38 * far), 0.0, 1.0);
    vec3 base = mix(INK, c0, amt);
    // Slightly deeper toward the corners so a band's outer edge reads against the layer above it.
    base = mix(base, INK, 0.18 * far);
    vec3 hi = mix(c1, c0, 0.42);
    col = mix(base, hi, clamp(ridge * (0.5 + 0.5 * p_depth), 0.0, 1.0));
  }
  return vec4(col, cover);
}`,
});

/**
 * The rim: a bright ring round the hole of the innermost, fastest layer. `rim` is its half-width as a share of the
 * screen height at the effect's own size, where one effect unit is 1/`units` of half the screen, and UNIT (the play's
 * scale times this part's size) makes it grow and shrink with both. Paint it with color c0, or c1 with `hi` 1.
 */
export const irisRefocusRim = defineShape({
  name: 'iris-refocus-rim',
  about: 'The rim of a layered iris wipe: a ring of c0 (c1 with hi 1) round the hole, its width following the play\'s scale and the part\'s size. Animate open from 1 to 0 with the inner band.',
  params: { open: 1, rim: 0.028, units: 4.32, px: 0, wave: 0, phase: 0, hi: 0 },
  glsl: `${BAND_RADIUS}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float r = bandR(q);
  float d = r - len;
  float w = max(p_rim * 0.5 * (UNIT > 0.0 ? UNIT * p_units : 1.0), 1e-4);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Where the circle is passing a screen corner the cover there is a thin wedge: narrow the rim with it, so no speck
  // of rim is left on the first and last frames.
  vec2 corner = vec2(ASPECT * (q.x < 0.0 ? 1.0 + ANCHOR.x : 1.0 - ANCHOR.x), q.y < 0.0 ? 1.0 + ANCHOR.y : 1.0 - ANCHOR.y);
  float inside = length(corner) - r;
  float wf = min(w, 2.0 * max(0.0, inside - 0.5 * w));
  float soft = mix(stroke(d, w), step(abs(d), w), hard) * smoothstep(w, w + 3.0 * min(w, 0.035), inside);
  float solid = mix(stroke(d, wf), step(abs(d), wf), hard) * step(0.0001, wf);
  float a = mix(soft, solid, cel) * step(0.001, p_open);
  return vec4(p_hi > 0.5 ? c1 : c0, a);
}`,
});

/**
 * The refocus lens: a short soft blur that peaks while the screen is covered and eases to sharp as it opens. It is a
 * warp, so it bends the game's picture behind the iris; the holes of the band layers show the blurred scene and it
 * sharpens as the hole grows. `blur` 0..1 is the out-of-focus amount, `strength` the largest offset as a share of the
 * screen height. The offset blends a radial pull with a diagonal smear, so an unsharp picture reads as out of focus
 * rather than streaked.
 */
export const refocusLens = defineShape({
  name: 'refocus-lens',
  about: 'A soft out-of-focus blur over the picture, easing to sharp, strongest when blur is 1 and gone at 0. Use as a scene warp with a fallback veil; strength is the largest offset as a share of the screen height.',
  params: { blur: 0, strength: 0.05 },
  warp: true, taps: 13, symmetric: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q);
  vec2 dir = q / max(r, 0.0001);
  vec2 line = vec2(0.80, 0.60) * 0.68 + dir * 0.55;
  float amount = p_blur * p_strength * (0.55 + 0.45 * smoothstep(0.0, 0.95, r));
  return line * amount;
}`,
});

/**
 * The fallback for the refocus lens: a soft translucent bokeh haze inside the hole, standing in for the unsharp
 * picture where a host has no scene image to blur. It is drawn first, like the warp, so the band covers hide all of it
 * outside the hole. `hole` is the innermost band's openness (0 shut .. 1 open), `phase` turns the bokeh rings, and
 * the layer's own alpha curve fades it out at the first and last frames. The haze fades to nothing at the edges of
 * its quad so the quad never cuts it off.
 */
export const refocusVeil = defineShape({
  name: 'refocus-veil',
  about: 'A soft bokeh haze inside an iris hole that stands in for an out-of-focus picture where no scene can be blurred: fade its layer alpha to nothing at the ends.',
  params: { hole: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float len = length(q);
  float r = p_hole * 1.55;
  float inside = 1.0 - smoothstep(max(r - 0.1, 0.0), max(r, 0.02), len);
  float rings = 0.5 + 0.5 * cos(len * 8.5 - p_phase);
  float edge = 1.0 - smoothstep(0.72, 0.98, len);
  float a = inside * edge * (0.14 + 0.12 * rings);
  vec3 col = mix(c1, c0, 0.12 + 0.3 * smoothstep(0.0, max(r, 0.08), len));
  return vec4(col, a);
}`,
});
