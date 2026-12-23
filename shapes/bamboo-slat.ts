// Shapes for the bamboo slat weave: the upright bamboo slat drawn where the column mesh cannot be, the row of
// node rings wrapping the slats, and the bound knot that rides at the cord's leading end.
// Colours arrive as roles: c0 body, c1 shade, c2 lit edge and highlights.
import { defineShape } from '../core/define.ts';

/** An upright bamboo slat: a rounded cane with raised node rings, a shaded flank and a pale lit strip. `aspect` is the
 * quad's half-width over half-height, `nodes` the number of raised node rings up its length. */
export const bambooSlat = defineShape({
  name: 'bamboo-slat',
  about: 'An upright bamboo slat with raised node rings and a shaded flank; the 2D fallback of the slat column mesh.',
  params: { aspect: 0.42, nodes: 3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float wx = 0.80 * p_aspect;
  float wy = 0.94;
  float rr = wx * 0.62;
  vec2 b = abs(q) - vec2(wx - rr, wy - rr);
  float sd = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - rr;
  // Vertical roll: lit on the left flank, shaded to the right, like the cylinder mesh.
  float across = clamp(q.x / max(wx, 0.001), -1.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(-0.2, 0.95, across) * 0.7);
  // Raised node rings at even gaps up the cane: a darker line with a pale lip under it.
  float ny = (uv.y * 0.5 + 0.5) * p_nodes + 0.5;
  float line = abs(fract(ny + 0.5) - 0.5);
  float ring = 1.0 - smoothstep(0.018, 0.052, line);
  float lip = smoothstep(0.052, 0.085, line) * (1.0 - smoothstep(0.085, 0.13, line));
  col = mix(col, c1, ring * 0.8);
  col = mix(col, c2, lip * 0.35 + ring * 0.12);
  // Pale highlight strip down the lit side.
  float hi = 1.0 - smoothstep(0.05, 0.40, abs(across + 0.44));
  col = mix(col, c2, hi * 0.45);
  return vec4(inked(col, sd * 1.4 * SIZE.y), fillw(sd, 0.5));
}`,
});

/** A row of raised node rings, one pair wrapping each bamboo slat: curved bands with a shaded underside and a pale
 * lip. One quad covers the whole row; the ring positions are passed in effect units, so it stays one draw item. */
export const bambooNodes = defineShape({
  name: 'bamboo-nodes',
  about: 'Two raised node rings wrapping each bamboo slat in the row, drawn together in one quad.',
  params: { n: 4, x0: -2.15, step: 1.433, rw: 0.374, sh: 1.472, depth: 0.2, cy: 0.756, thick: 0.052, dip: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  // 8 is farther than any point in the quad from a node; kept small so mix/add never loses precision.
  float best = 8.0;
  float off = 0.0;
  for (int k = 0; k < 8; k++) {
    float kf = float(k);
    float live = step(kf, p_n - 0.5);
    float dx = q.x - (p_x0 + kf * p_step);
    float sgn = 1.0 - 2.0 * mod(kf, 2.0);
    float yBase = sgn * 0.5 * p_depth - p_cy;
    float across = clamp(dx / max(p_rw, 0.0001), -1.0, 1.0);
    float bend = p_dip * sqrt(max(1.0 - across * across, 0.0));
    float edge = abs(dx) - p_rw * 0.92;
    float o1 = q.y - (p_sh * 0.30 + yBase - bend);
    float d1 = max(abs(o1) - p_thick, edge) + (1.0 - live) * 8.0;
    float p1 = step(d1, best);
    best = min(best, d1);
    off = mix(off, o1, p1);
    float o2 = q.y - (p_sh * 0.63 + yBase - bend);
    float d2 = max(abs(o2) - p_thick, edge) + (1.0 - live) * 8.0;
    float p2 = step(d2, best);
    best = min(best, d2);
    off = mix(off, o2, p2);
  }
  float n = off / max(p_thick, 0.0001);
  vec3 col = c0 * mix(0.52, 0.94, smoothstep(-0.8, 0.25, n));
  col = mix(col, c2, smoothstep(0.15, 0.8, n) * 0.9);
  return vec4(col, fillw(best / max(SIZE.y, 0.0001), 0.35));
}`,
});

/** The bound knot that leads the cord: a round bead with two slanted wraps and a small glint on its upper face. */
export const cordKnot = defineShape({
  name: 'cord-knot',
  about: 'A bound knot of cord: a shaded round bead with two slanted wraps and a small glint.',
  params: { wrap: 2.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.80;
  vec3 col = mix(c1, c0, smoothstep(0.10, 0.80, r));
  // Two slanted wraps of the cord binding the bead.
  float t = (uv.x * 1.05 + uv.y) * p_wrap + 0.5;
  float band = smoothstep(0.30, 0.36, abs(fract(t) - 0.5));
  col = mix(col, c2, band * 0.85 * (1.0 - smoothstep(0.68, 0.86, r)));
  float gl = 1.0 - smoothstep(0.07, 0.19, length(uv - vec2(-0.24, 0.30)));
  col = mix(col, c2, gl * 0.85);
  return vec4(inked(col, d * 1.5 * SIZE.y), fillw(d, 0.6));
}`,
});
