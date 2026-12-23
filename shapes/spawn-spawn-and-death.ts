// Shapes for an arrival through a pool of ink: a falling teardrop, the pool with its lobed edge, and a figure that
// rises out of the pool. All colour comes from c0, c1 and c2 (the layer's roles); none is written here.
import { defineShape } from '../core/define.ts';

/** Distance to a teardrop: round at the bottom, drawn out to a point above it. Shared by the drop and the figure. */
const UNEVEN = `
// Round at p = (0, 0) with radius r1, tapering to radius r2 at (0, h).
float inkUneven(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(max(1.0 - b * b, 0.0));
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}
`;

/** A falling drop of ink with a bright spot on its shoulder. */
export const inkDrop = defineShape({
  name: 'spawn-spawn-and-death-ink-drop',
  about:
    'A teardrop of ink, round below and drawn out to a point above: c0 body, c1 the spot of light on its shoulder, ' +
    'c2 the wet edge. tail is the length of the point; the drop is about 0.3 of the quad half-size wide.',
  params: { tail: 0.6 },
  glsl: `${UNEVEN}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float d = inkUneven(q - vec2(0.0, -0.58), 0.27, 0.03, p_tail);
  float spot = length(q - vec2(-0.09, -0.52)) - 0.06;
  vec3 col = mix(c0, c2, smoothstep(-0.07, 0.0, d));
  col = mix(col, c1, fillw(spot, 0.1));
  float a = max(fill(d), EDGE * 0.4 * halo(max(d, 0.0), 0.16));
  return vec4(inked(col, d), a);
}`,
});

/** The pool of ink: a disc with a lobed, slowly turning edge, a bright rim and a curved sheen. */
export const inkPool = defineShape({
  name: 'spawn-spawn-and-death-ink-pool',
  about:
    'A pool of ink seen from above: c0 the body, c1 the bright rim just inside the edge, c2 the curved sheen. radius ' +
    'is a fraction of the quad half-size; lobes (a whole number, 0 for a round pool) set how many bulges the edge has.',
  params: { radius: 0.7, lobes: 5, wobble: 0.07, rim: 0.1, sheen: 1 },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = floor(p_lobes + 0.5);
  float edge = p_radius * (1.0 + p_wobble * (sin(a * n + T * 2.2 + SEED * 6.2831853) + 0.5 * sin(a * (n + 2.0) - T * 1.7)) * step(0.5, n));
  float d = (r - edge) * 0.85;
  float inside = clamp(-d / max(p_rim * p_radius, 0.01), 0.0, 1.0);
  vec3 col = mix(c1, c0 * (0.45 + 0.55 * smoothstep(0.0, edge, r)), smoothstep(0.0, 1.0, inside));
  // A curved sheen, brighter on the upper left, like light on a wet surface.
  float lit = clamp(dot(uv / max(r, 0.001), vec2(-0.6, 0.8)) * 0.5 + 0.5, 0.0, 1.0);
  float sh = fillw(abs(r - 0.58 * edge) - 0.02 * p_radius, 0.06) * smoothstep(0.35, 0.9, lit) * p_sheen * step(0.12, edge);
  col = mix(col, c2, sh);
  float al = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), al);
}`,
});

/** A figure of ink, standing in a pool and cut off at the pool's surface, that rises out of it. */
export const inkFigure = defineShape({
  name: 'ink-figure',
  about:
    'A standing figure of ink, a head over rounded shoulders, hidden below a line at the lower part of the quad (the ' +
    'pool surface): c0 body, c1 the bright edge, c2 the wet foot. sink lowers it under that line: 0 stands, 1.7 is hidden.',
  params: { sink: 0, build: 1 },
  glsl: `
float inkSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float inkRound(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  q.y += p_sink;
  float w = 0.38 * p_build;
  float body = inkRound(q - vec2(0.0, -0.55), vec2(w, 0.6), min(0.3, w));
  vec2 pa = q - vec2(0.0, 0.0);
  float neck = length(pa - vec2(0.0, clamp(pa.y, 0.0, 0.3))) - 0.15;
  float head = length(q - vec2(0.0, 0.46)) - 0.23;
  float d = inkSmin(inkSmin(body, neck, 0.16), head, 0.1);
  float cut = -(uv.y + 0.8);
  float rimBand = (1.0 - smoothstep(0.0, 0.07, -d));
  vec3 col = mix(c0, c1, rimBand);
  col = mix(col, c2, (1.0 - smoothstep(-0.85, -0.45, q.y)) * 0.8);
  return vec4(inked(col, d), fill(max(d, cut)));
}`,
});
