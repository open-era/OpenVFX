import { defineShape } from '../core/define.ts';

/** Four floor tiles around a cross mortar joint, with bevelled ceramic edges and gritty mortar. */
export const tileBed = defineShape({
  name: 'tile-bed',
  about: 'Four glazed floor tiles meeting at a cross mortar joint.',
  params: { gap: 0.062, bevel: 0.032, outer: 0.92, grain: 15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float outer = p_outer;
  float gap = p_gap;
  float dOuter = max(q.x, q.y) - outer;
  // Each tile is a rounded quadrant box running from the joint out to the patch rim.
  vec2 c = vec2((gap + outer) * 0.5);
  vec2 hh = vec2((outer - gap) * 0.5);
  vec2 p = q - c;
  float r = 0.03;
  vec2 b = abs(p) - (hh - vec2(r));
  float dTile = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - r;
  float tile = fillw(dTile, 0.2);
  float dEdge = min(q.x - gap, q.y - gap);
  float bevel = 1.0 - smoothstep(0.0, p_bevel, dEdge);
  float lip = 1.0 - smoothstep(0.004, 0.03, abs(dEdge - p_bevel * 0.7));
  float edge = 1.0 - smoothstep(0.0, 0.016, dEdge);
  // Each of the four tiles gets a slightly different glaze tone.
  float quad = step(0.0, uv.x) + 2.0 * step(0.0, uv.y);
  float qtone = 0.9 + 0.14 * hash21(vec2(quad, 7.0));
  // Gritty mortar bed in the cross joint.
  float m1 = vnoise(uv * 14.0 + 4.7);
  float m2 = hash21(floor(uv * p_grain * 2.4 + 3.0));
  vec3 mortar = mix(c1 * 0.68, c1, 0.32 + 0.58 * m1);
  mortar = mix(mortar, c2, 0.28 * m2);
  mortar *= 0.82 + 0.26 * smoothstep(0.0, gap * 1.5, min(q.x, q.y));
  // Glazed ceramic face: diagonal sheen, glaze grain, accent bevel lip and a dark joint line.
  float sheen = clamp(0.5 + 0.5 * (uv.y - uv.x) * 0.9, 0.0, 1.0);
  float g1 = vnoise(uv * 5.5 + 11.3);
  vec3 face = mix(c0 * 0.74, c0, 0.5 + 0.5 * sheen) * qtone;
  face = mix(face, c2, 0.07 + 0.1 * g1);
  face = mix(face, c2, bevel * 0.42);
  face = mix(face, c2, lip * 0.75);
  face = mix(face, c1 * 0.5, edge * 0.72);
  vec3 col = mix(mortar, face, tile);
  return vec4(inked(col, dOuter), fill(dOuter));
}`,
});

/** The empty cross-shaped socket and crumbled rim left in the mortar after the spacer is pulled. */
export const spacerSocket = defineShape({
  name: 'spacer-socket',
  about: 'A stamped cross slot in wet mortar with a raised crumbled rim.',
  params: { span: 0.72, arm: 0.2, rough: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float L = p_span;
  float a = p_arm;
  // Union of a horizontal and a vertical bar gives the cross socket.
  float d1 = max(q.x - L, q.y - a);
  float d2 = max(q.y - L, q.x - a);
  float dCross = min(d1, d2);
  float n = vnoise(uv * 10.0 + 2.3) - 0.5;
  float d = dCross + n * p_rough * 0.1;
  float inside = fillw(d, 0.22);
  float rim = 1.0 - smoothstep(0.0, 0.1, abs(d - 0.034));
  float grain = hash21(floor(uv * 48.0 + 5.0));
  float tone = 0.3 + 0.55 * vnoise(uv * 17.0 + 6.1);
  vec3 inner = mix(c0 * 0.32, c0 * 0.72, tone);
  inner = mix(inner, c2, 0.22 * step(0.74, grain));
  vec3 col = mix(inner, c1, rim * 0.9);
  float edgeMask = 1.0 - smoothstep(0.9, 0.995, max(q.x, q.y));
  float alpha = max(inside, rim * 0.92) * edgeMask;
  return vec4(col, alpha);
}`,
});
