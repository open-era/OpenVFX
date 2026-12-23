// The rope ladder's shapes (nature.treehouses): the two side ropes, the rungs, and the coil on its plank at the hatch.
// The ropes and rungs share one quad that stands from just above the hatch to below the ladder's foot, centred on the
// ladder: x is in effect units across the ladder, and `depth` is how far below the hatch a point is, so both shapes
// agree on where the ladder is, how far it has unrolled, and how it sways.
import { defineShape } from '../core/define.ts';

/**
 * Shared by the ropes and the rungs. The quad's top edge stands `top` units above the hatch.
 *   f      how far down the free end has fallen (0 to `drop`); h how far up the hauled-in end has come back (above
 *          `drop` while the ladder hangs), so the ladder is drawn down to min(f, h).
 *   land   the time (seconds) the end touches ground: before it the ladder pays out with a small swing, after it the
 *          slack runs up the ropes in a wave that dies away.
 */
const LADDER = `float depthOf(vec2 uv) { return SIZE.y * (1.0 - uv.y) - p_top; }
float visible() { return min(p_f, p_h); }
float swayAt(float depth) {
  float after = max(T - p_land, 0.0);
  float amp = p_sway * (0.12 + 0.88 * exp(-after * 2.2) * step(p_land, T));
  float k = clamp(depth / max(p_drop, 0.1), 0.0, 1.0);
  return amp * 0.35 * k * (sin(depth * 2.4 - T * 8.0) + 0.6 * sin(T * 5.0));
}
// Half the gap between the ropes at this depth: a free end (still falling, or being hauled up) gathers in a little.
float gapAt(float depth) {
  float free = max(smoothstep(0.0, 0.4, p_drop - p_f), smoothstep(0.0, 0.4, p_drop - p_h));
  return p_gap * (1.0 - 0.55 * free * smoothstep(visible() - 0.9, visible(), depth));
}
`;

/**
 * The two side ropes. Paint with color 'primary', color2 'secondary', color3 'core': a twisted body of c0 with diagonal
 * strands of c1 and a thin highlight of c2 along one side. `ink` 1 draws a dark edge in themes with outlines.
 */
export const ladderRopes = defineShape({
  name: 'ladder-ropes',
  about: 'The two side ropes of a hanging rope ladder, twisted strands of c0 and c1 with a thin c2 highlight, drawn from the hatch down to the end that has fallen (f) or been hauled back (h), swaying after it lands.',
  params: { f: 0, h: 9, drop: 3, gap: 0.45, thick: 0.045, sway: 0.6, land: 0.7, top: 0.35, ink: 0 },
  thin: 'thick',
  glsl: `${LADDER}
vec4 shape(vec2 uv) {
  float depth = depthOf(uv);
  float x = uv.x * SIZE.x;
  float sw = swayAt(depth);
  float g = gapAt(depth);
  float side = x - sw < 0.0 ? -1.0 : 1.0;
  float local = x - sw - side * g;
  float d = abs(local) - p_thick;
  // The ropes start at the hatch and end where the ladder has unrolled to.
  float dd = max(d, max(-depth, depth - visible()));
  float cov = fillw(dd / SIZE.x, 0.12) * step(0.02, visible());
  float band = step(0.5, fract(depth * 6.0 + local * 10.0));
  vec3 col = mix(c0, c1, 0.6 * band);
  col = mix(col, c2, 0.75 * step(abs(local + p_thick * 0.4), p_thick * 0.2));
  col = mix(col, INK, p_ink * step(-p_thick * 0.3, d));
  return vec4(col, cov);
}`,
});

/**
 * The rungs. Paint with color 'accent', color2 'secondary', color3 'core': a bar of c0, shaded c1 along its lower edge,
 * lit c2 along its top, tied to each rope with a knot of c1. A rung appears as the falling end passes it and snaps out
 * to its full length with a small overshoot while it is briefly thicker.
 */
export const ladderRungs = defineShape({
  name: 'ladder-rungs',
  about: 'The rungs of a hanging rope ladder: bars of c0 shaded with c1 and lit with c2, one every `spacing` units, each snapping out to full length as the falling end passes it, with a knot of c1 at each rope.',
  params: { f: 0, h: 9, drop: 3, gap: 0.45, thick: 0.045, sway: 0.6, land: 0.7, top: 0.35, spacing: 0.55, ink: 0 },
  thin: 'thick',
  glsl: `${LADDER}
vec4 shape(vec2 uv) {
  float depth = depthOf(uv);
  float x = uv.x * SIZE.x;
  float idx = floor(depth / p_spacing - 0.1);
  float di = p_spacing * (idx + 0.6);
  float local = depth - di;
  float a = p_f - di;
  float on = step(0.0, idx) * step(0.0, a) * step(di, p_h) * step(di, p_drop - 0.12);
  float t = clamp(a / 0.45, 0.0, 1.0);
  float back = 1.0 + 2.70158 * pow(t - 1.0, 3.0) + 1.70158 * pow(abs(t - 1.0), 2.0);
  float g = gapAt(di);
  float cx = swayAt(di);
  float len = (g + p_thick) * back;
  float th = p_thick * 1.15 * (1.0 + 0.9 * exp(-a * 7.0));
  float dBar = max(abs(x - cx) - len, abs(local) - th);
  float dKnot = length(vec2(abs(abs(x - cx) - g), local)) - p_thick * 1.5 * min(1.0, back);
  float cov = max(fillw(dBar / SIZE.x, 0.12), fillw(dKnot / SIZE.x, 0.12)) * on;
  vec3 col = mix(c0, c2, 0.7 * step(local, -th * 0.35));
  col = mix(col, c1, 0.75 * step(th * 0.35, local));
  col = mix(col, c1, step(dKnot, 0.0) * 0.8);
  col = mix(col, INK, p_ink * step(-p_thick * 0.3, dBar) * step(0.0, dKnot));
  return vec4(col, cov);
}`,
});

/**
 * The coil and the plank under it: a coiled rope of rings (c0 and c1 in turn) that shrinks as the ladder pays out, on a
 * plank of c2 shaded c1 that spans the ladder at the hatch. `rem` is the share of the rope still coiled (0 to 1) and
 * `plank` the plank's thickness as a share of its full size. Paint with color 'primary', color2 'secondary', color3
 * 'accent'. The quad's centre stands at `cy` units above the hatch.
 */
export const ropeCoil = defineShape({
  name: 'rope-coil',
  about: 'A coil of rope on a plank at the hatch: rings of c0 and c1, shrinking as rem goes from 1 to 0, on a plank of c2 shaded c1 that spans plankW units either side of the middle.',
  params: { rem: 1, plank: 1, radius: 0.5, plankW: 1.2, cy: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * SIZE.x;
  float y = p_cy + uv.y * SIZE.y;
  // The plank, from just under the hatch to just over it.
  float pt = 0.07 * p_plank;
  float dPlank = max(abs(x) - p_plankW, abs(y + 0.02) - pt - 0.0001);
  float plank = fillw(dPlank / SIZE.x, 0.2) * step(0.001, p_plank);
  vec3 pc = mix(c2, c1, 0.7 * step(y, -0.02 - pt * 0.2));
  // The coil: an ellipse standing on the plank whose radius follows the rope that is left.
  float rad = p_radius * p_rem * p_plank;
  float ry = rad * 0.75;
  vec2 q = vec2(x / max(rad, 0.001), (y - (0.05 + ry)) / max(ry, 0.001));
  float r = length(q);
  float coil = fill((r - 1.0) * rad / SIZE.x) * step(0.04, p_rem) * step(0.001, p_plank);
  float ring = step(0.5, fract(r * 3.2 - 0.3));
  vec3 cc = mix(c0, c1, ring);
  cc = mix(cc, c1, step(r, 0.2));
  float cov = max(plank, coil);
  return vec4(coil > 0.5 ? cc : pc, cov);
}`,
});
